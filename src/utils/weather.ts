import type { BmkgWeatherSlot, WeatherPreset } from '../types/bmkg';

export function formatBmkgIconUrl(url?: string | null): string {
  if (!url) return '';
  return encodeURI(url.trim());
}

export function getTimezoneShort(timezone?: string): 'WIB' | 'WITA' | 'WIT' {
  if (timezone === 'Asia/Makassar') return 'WITA';
  if (timezone === 'Asia/Jayapura') return 'WIT';
  return 'WIB';
}

export function formatLocalClock(timezone?: string, now = new Date()): string {
  const tz = timezone || 'Asia/Jakarta';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(now);
  } catch {
    return now.toLocaleTimeString('id-ID', { hour12: false });
  }
}

export function formatLocalDateFull(timezone?: string, now = new Date()): string {
  const tz = timezone || 'Asia/Jakarta';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: tz,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
  } catch {
    return now.toLocaleDateString('id-ID');
  }
}

export function extractLocalTimeHM(localDatetime: string): string {
  const parts = localDatetime.split(' ');
  if (parts.length >= 2) {
    return parts[1].slice(0, 5);
  }
  return localDatetime;
}

export function extractLocalDateKey(localDatetime: string): string {
  return localDatetime.split(' ')[0] || localDatetime;
}

export function formatDayHeading(localDatetime: string, dayIdx: number): {
  title: string;
  subtitle: string;
} {
  const datePart = extractLocalDateKey(localDatetime);
  const parsed = new Date(`${datePart}T12:00:00Z`);
  const formatted = Number.isNaN(parsed.getTime())
    ? datePart
    : new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      }).format(parsed);

  if (dayIdx === 0) return { title: 'Hari Ini', subtitle: formatted };
  if (dayIdx === 1) return { title: 'Besok', subtitle: formatted };
  if (dayIdx === 2) return { title: 'Lusa', subtitle: formatted };
  return { title: formatted, subtitle: '' };
}

export function findClosestCurrentSlot(
  days: BmkgWeatherSlot[][],
  nowMs = Date.now()
): { slot: BmkgWeatherSlot; dayIndex: number; slotIndex: number } | null {
  let best: { slot: BmkgWeatherSlot; dayIndex: number; slotIndex: number; diff: number } | null =
    null;

  days.forEach((daySlots, dayIndex) => {
    daySlots.forEach((slot, slotIndex) => {
      const slotMs = Date.parse(slot.datetime);
      if (Number.isNaN(slotMs)) return;
      // Prefer the slot covering now or the closest upcoming/recent slot
      const diff = Math.abs(slotMs - nowMs);
      if (!best || diff < best.diff) {
        best = { slot, dayIndex, slotIndex, diff };
      }
    });
  });

  if (!best) return null;
  const { slot, dayIndex, slotIndex } = best;
  return { slot, dayIndex, slotIndex };
}

export function isNightSlot(slot?: BmkgWeatherSlot | null): boolean {
  if (!slot) return false;
  if (slot.image?.includes('-pm.svg')) return true;
  if (slot.image?.includes('-am.svg')) return false;
  const hm = extractLocalTimeHM(slot.local_datetime);
  const hour = Number(hm.split(':')[0]);
  return hour >= 18 || hour < 6;
}

export type WeatherAtmosphere = 'clear-day' | 'clear-night' | 'cloudy' | 'rain' | 'storm';

export function getWeatherAtmosphere(slot?: BmkgWeatherSlot | null): WeatherAtmosphere {
  if (!slot) return 'cloudy';
  const desc = slot.weather_desc.toLowerCase();
  const night = isNightSlot(slot);

  if (desc.includes('petir')) return 'storm';
  if (desc.includes('hujan')) return 'rain';
  if (desc.includes('berawan') || desc.includes('kabut') || desc.includes('udara kabur')) {
    return night ? 'clear-night' : 'cloudy';
  }
  return night ? 'clear-night' : 'clear-day';
}

export function getRainIntensity(tp: number): { label: string; tone: string } {
  if (tp <= 0) return { label: 'Tidak Hujan', tone: 'neutral' };
  if (tp < 1) return { label: 'Gerimis Tipis', tone: 'info' };
  if (tp < 5) return { label: 'Hujan Ringan', tone: 'info' };
  if (tp < 10) return { label: 'Hujan Sedang', tone: 'warn' };
  return { label: 'Hujan Lebat', tone: 'alert' };
}

export function getHumidityLabel(hu: number): string {
  if (hu < 45) return 'Kering';
  if (hu <= 70) return 'Nyaman';
  if (hu <= 85) return 'Lembap';
  return 'Sangat Lembap';
}

const WIND_DIR_ID: Record<string, string> = {
  N: 'Utara',
  NNE: 'Utara Timur Laut',
  NE: 'Timur Laut',
  ENE: 'Timur Timur Laut',
  E: 'Timur',
  ESE: 'Timur Tenggara',
  SE: 'Tenggara',
  SSE: 'Selatan Tenggara',
  S: 'Selatan',
  SSW: 'Selatan Barat Daya',
  SW: 'Barat Daya',
  WSW: 'Barat Barat Daya',
  W: 'Barat',
  WNW: 'Barat Barat Laut',
  NW: 'Barat Laut',
  NNW: 'Utara Barat Laut',
  VARIABLE: 'Berubah-ubah',
};

export function getWindDirectionLabel(wd?: string): string {
  if (!wd) return '—';
  return WIND_DIR_ID[wd.toUpperCase()] || wd;
}

export function formatAnalysisDate(analysisDate?: string, timezone?: string): string {
  if (!analysisDate) return '—';
  // BMKG analysis_date looks like "2026-12-08T00:00:00" (UTC)
  const iso = analysisDate.endsWith('Z') ? analysisDate : `${analysisDate}Z`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return analysisDate;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: timezone || 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
  } catch {
    return analysisDate;
  }
}

export function findNearestPreset(
  lat: number,
  lon: number,
  presets: WeatherPreset[]
): WeatherPreset | null {
  if (presets.length === 0) return null;
  let nearest = presets[0];
  let minDist = Infinity;

  for (const p of presets) {
    const dLat = ((p.lat - lat) * Math.PI) / 180;
    const dLon = ((p.lon - lon) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat * Math.PI) / 180) *
        Math.cos((p.lat * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
    const dist = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (dist < minDist) {
      minDist = dist;
      nearest = p;
    }
  }
  return nearest;
}

const BMKG_BASE = 'https://api.bmkg.go.id/publik/prakiraan-cuaca';
const WILAYAH_BASE = 'https://wilayah.id/api';

const WEATHER_TTL_MS = 3 * 60 * 1000; // 3 menit
const WILAYAH_TTL_MS = 24 * 60 * 60 * 1000; // 24 jam
const FETCH_TIMEOUT_MS = 10000;

const ADM4_RE = /^\d{2}\.\d{2}\.\d{2}\.\d{4}$/;
const ADM1_RE = /^\d{2}$/;
const ADM2_RE = /^\d{2}\.\d{2}$/;
const ADM3_RE = /^\d{2}\.\d{2}\.\d{2}$/;

interface CacheEntry<T> {
  fetchedAt: number;
  data: T;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();

function readCache<T>(key: string, ttlMs: number): CacheEntry<T> | null {
  const now = Date.now();
  const mem = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (mem && now - mem.fetchedAt < ttlMs) {
    return mem;
  }

  try {
    const raw = sessionStorage.getItem(`bmkg_cache:${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (typeof parsed?.fetchedAt === 'number' && now - parsed.fetchedAt < ttlMs) {
      memoryCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
  return null;
}

function writeCache<T>(key: string, data: T): CacheEntry<T> {
  const entry: CacheEntry<T> = { fetchedAt: Date.now(), data };
  memoryCache.set(key, entry);
  try {
    sessionStorage.setItem(`bmkg_cache:${key}`, JSON.stringify(entry));
  } catch {
    // Abaikan jika kuota storage penuh
  }
  return entry;
}

async function fetchJsonWithTimeout<T>(url: string): Promise<{ data: T; latencyMs: number }> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
    const latencyMs = Date.now() - start;
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} saat memuat data`);
      (err as Error & { status?: number }).status = res.status;
      throw err;
    }
    const data = (await res.json()) as T;
    return { data, latencyMs };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchWeatherByAdm4<T = Record<string, unknown>>(
  adm4: string,
  force = false
): Promise<T> {
  const cleanAdm4 = adm4.trim();
  if (!ADM4_RE.test(cleanAdm4)) {
    throw new Error('Format kode wilayah adm4 tidak valid. Contoh: 31.71.03.1001');
  }

  const cacheKey = `weather:${cleanAdm4}`;
  const cached = !force ? readCache<T>(cacheKey, WEATHER_TTL_MS) : null;
  if (cached) {
    return {
      ...(cached.data as Record<string, unknown>),
      _meta: {
        ...((cached.data as { _meta?: Record<string, unknown> })._meta || {}),
        cached: true,
        cacheAgeSeconds: Math.round((Date.now() - cached.fetchedAt) / 1000),
      },
    } as T;
  }

  const sourceUrl = `${BMKG_BASE}?adm4=${encodeURIComponent(cleanAdm4)}`;
  const { data, latencyMs } = await fetchJsonWithTimeout<
    T & { lokasi?: unknown; data?: unknown[] }
  >(sourceUrl);

  if (!data?.lokasi || !Array.isArray(data?.data) || data.data.length === 0) {
    throw new Error('Data cuaca untuk kode wilayah ini tidak tersedia di BMKG.');
  }

  const payload = {
    ...data,
    _meta: {
      adm4: cleanAdm4,
      sourceUrl,
      fetchedAt: new Date().toISOString(),
      cached: false,
      cacheAgeSeconds: 0,
      latencyMs,
      stale: false,
    },
  } as T;

  writeCache(cacheKey, payload);
  return payload;
}

export async function fetchWeatherBatch<T = Record<string, unknown>>(codes: string[]) {
  const validCodes = codes
    .map((c) => c.trim())
    .filter((c) => ADM4_RE.test(c))
    .slice(0, 10);

  if (validCodes.length === 0) {
    throw new Error('Minimal satu kode adm4 valid diperlukan.');
  }

  const results = await Promise.allSettled(
    validCodes.map((code) => fetchWeatherByAdm4<T>(code, false))
  );

  return results.map((result, idx) => {
    const adm4 = validCodes[idx];
    if (result.status === 'fulfilled') {
      return { adm4, ok: true as const, data: result.value };
    }
    return {
      adm4,
      ok: false as const,
      error: result.reason instanceof Error ? result.reason.message : 'Gagal memuat',
    };
  });
}

export interface WilayahItem {
  code: string;
  name: string;
}

async function fetchWilayahCached(cacheKey: string, url: string): Promise<WilayahItem[]> {
  const cached = readCache<WilayahItem[]>(cacheKey, WILAYAH_TTL_MS);
  if (cached) return cached.data;

  const { data } = await fetchJsonWithTimeout<{ data?: WilayahItem[] }>(url);
  const items = Array.isArray(data?.data) ? data.data : [];
  writeCache(cacheKey, items);
  return items;
}

export function fetchProvinces(): Promise<WilayahItem[]> {
  return fetchWilayahCached('wilayah:provinces', `${WILAYAH_BASE}/provinces.json`);
}

export function fetchRegencies(provinceCode: string): Promise<WilayahItem[]> {
  if (!ADM1_RE.test(provinceCode)) {
    return Promise.reject(new Error('Kode provinsi tidak valid.'));
  }
  return fetchWilayahCached(
    `wilayah:regencies:${provinceCode}`,
    `${WILAYAH_BASE}/regencies/${provinceCode}.json`
  );
}

export function fetchDistricts(regencyCode: string): Promise<WilayahItem[]> {
  if (!ADM2_RE.test(regencyCode)) {
    return Promise.reject(new Error('Kode kab/kota tidak valid.'));
  }
  return fetchWilayahCached(
    `wilayah:districts:${regencyCode}`,
    `${WILAYAH_BASE}/districts/${regencyCode}.json`
  );
}

export function fetchVillages(districtCode: string): Promise<WilayahItem[]> {
  if (!ADM3_RE.test(districtCode)) {
    return Promise.reject(new Error('Kode kecamatan tidak valid.'));
  }
  return fetchWilayahCached(
    `wilayah:villages:${districtCode}`,
    `${WILAYAH_BASE}/villages/${districtCode}.json`
  );
}