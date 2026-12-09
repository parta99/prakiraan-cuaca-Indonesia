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
