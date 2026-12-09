import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3001);

const BMKG_BASE = 'https://api.bmkg.go.id/publik/prakiraan-cuaca';
const WILAYAH_BASE = 'https://wilayah.id/api';

const WEATHER_TTL_MS = 3 * 60 * 1000; // 3 minutes cache
const WILAYAH_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours cache
const FETCH_TIMEOUT_MS = 10000;

const weatherCache = new Map();
const wilayahCache = new Map();

const ADM4_RE = /^\d{2}\.\d{2}\.\d{2}\.\d{4}$/;
const ADM1_RE = /^\d{2}$/;
const ADM2_RE = /^\d{2}\.\d{2}$/;
const ADM3_RE = /^\d{2}\.\d{2}\.\d{2}$/;

async function fetchJsonWithTimeout(url) {
  const start = Date.now();
  const res = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'BMKG-Realtime-Weather-Dashboard/1.0',
    },
  });
  const latencyMs = Date.now() - start;
  if (!res.ok) {
    const err = new Error(`Upstream HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  return { data, latencyMs };
}

async function getWeatherByAdm4(adm4, force = false) {
  const now = Date.now();
  const existing = weatherCache.get(adm4);
  if (!force && existing && now - existing.fetchedAt < WEATHER_TTL_MS) {
    return {
      ...existing.payload,
      _meta: {
        ...existing.payload._meta,
        cached: true,
        cacheAgeSeconds: Math.round((now - existing.fetchedAt) / 1000),
      },
    };
  }

  const sourceUrl = `${BMKG_BASE}?adm4=${encodeURIComponent(adm4)}`;
  try {
    const { data, latencyMs } = await fetchJsonWithTimeout(sourceUrl);
    if (!data?.lokasi || !Array.isArray(data?.data) || data.data.length === 0) {
      const err = new Error('Data cuaca untuk kode wilayah ini tidak tersedia di BMKG.');
      err.status = 404;
      throw err;
    }

    const payload = {
      ...data,
      _meta: {
        adm4,
        sourceUrl,
        fetchedAt: new Date(now).toISOString(),
        cached: false,
        cacheAgeSeconds: 0,
        latencyMs,
        stale: false,
      },
    };
    weatherCache.set(adm4, { fetchedAt: now, payload });
    return payload;
  } catch (err) {
    if (existing) {
      return {
        ...existing.payload,
        _meta: {
          ...existing.payload._meta,
          cached: true,
          stale: true,
          cacheAgeSeconds: Math.round((now - existing.fetchedAt) / 1000),
          warning: err.message,
        },
      };
    }
    throw err;
  }
}

async function getWilayahCached(key, url) {
  const now = Date.now();
  const existing = wilayahCache.get(key);
  if (existing && now - existing.fetchedAt < WILAYAH_TTL_MS) {
    return existing.data;
  }
  const { data } = await fetchJsonWithTimeout(url);
  const items = Array.isArray(data?.data) ? data.data : [];
  wilayahCache.set(key, { fetchedAt: now, data: items });
  return items;
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    weatherCacheSize: weatherCache.size,
    wilayahCacheSize: wilayahCache.size,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/weather', async (req, res) => {
  const adm4 = String(req.query.adm4 || '').trim();
  const force = req.query.force === '1' || req.query.force === 'true';

  if (!ADM4_RE.test(adm4)) {
    return res.status(400).json({
      error: 'Format kode wilayah adm4 tidak valid. Contoh yang benar: 31.71.03.1001',
    });
  }

  try {
    const payload = await getWeatherByAdm4(adm4, force);
    res.json(payload);
  } catch (err) {
    const status = err.status === 404 ? 404 : 502;
    res.status(status).json({
      error: err.message || 'Gagal mengambil data dari BMKG API.',
    });
  }
});

app.get('/api/weather/batch', async (req, res) => {
  const raw = String(req.query.codes || '');
  const codes = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => ADM4_RE.test(s))
    .slice(0, 10);

  if (codes.length === 0) {
    return res.status(400).json({ error: 'Minimal satu kode adm4 valid diperlukan.' });
  }

  const results = await Promise.allSettled(codes.map((code) => getWeatherByAdm4(code, false)));
  const items = results.map((result, idx) => {
    const adm4 = codes[idx];
    if (result.status === 'fulfilled') {
      return { adm4, ok: true, data: result.value };
    }
    return { adm4, ok: false, error: result.reason?.message || 'Gagal memuat' };
  });

  res.json({ items });
});

app.get('/api/wilayah/provinces', async (_req, res) => {
  try {
    const data = await getWilayahCached('provinces', `${WILAYAH_BASE}/provinces.json`);
    res.json({ data });
  } catch (err) {
    res.status(502).json({ error: `Gagal memuat daftar provinsi: ${err.message}` });
  }
});

app.get('/api/wilayah/regencies/:provinceCode', async (req, res) => {
  const { provinceCode } = req.params;
  if (!ADM1_RE.test(provinceCode)) {
    return res.status(400).json({ error: 'Kode provinsi tidak valid.' });
  }
  try {
    const data = await getWilayahCached(
      `regencies:${provinceCode}`,
      `${WILAYAH_BASE}/regencies/${provinceCode}.json`
    );
    res.json({ data });
  } catch (err) {
    res.status(502).json({ error: `Gagal memuat daftar kab/kota: ${err.message}` });
  }
});

app.get('/api/wilayah/districts/:regencyCode', async (req, res) => {
  const { regencyCode } = req.params;
  if (!ADM2_RE.test(regencyCode)) {
    return res.status(400).json({ error: 'Kode kab/kota tidak valid.' });
  }
  try {
    const data = await getWilayahCached(
      `districts:${regencyCode}`,
      `${WILAYAH_BASE}/districts/${regencyCode}.json`
    );
    res.json({ data });
  } catch (err) {
    res.status(502).json({ error: `Gagal memuat daftar kecamatan: ${err.message}` });
  }
});

app.get('/api/wilayah/villages/:districtCode', async (req, res) => {
  const { districtCode } = req.params;
  if (!ADM3_RE.test(districtCode)) {
    return res.status(400).json({ error: 'Kode kecamatan tidak valid.' });
  }
  try {
    const data = await getWilayahCached(
      `villages:${districtCode}`,
      `${WILAYAH_BASE}/villages/${districtCode}.json`
    );
    res.json({ data });
  } catch (err) {
    res.status(502).json({ error: `Gagal memuat daftar kelurahan/desa: ${err.message}` });
  }
});

const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`BMKG Weather proxy server listening on http://127.0.0.1:${PORT}`);
});
