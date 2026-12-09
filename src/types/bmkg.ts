export interface BmkgLokasi {
  adm1: string;
  adm2: string;
  adm3: string;
  adm4: string;
  provinsi: string;
  kotkab: string;
  kecamatan: string;
  desa: string;
  lon: number;
  lat: number;
  timezone: string;
}

export interface BmkgWeatherSlot {
  datetime: string;
  t: number;
  tcc: number;
  tp: number;
  weather: number;
  weather_desc: string;
  weather_desc_en: string;
  wd_deg: number;
  wd: string;
  wd_to: string;
  ws: number;
  hu: number;
  vs: number | null;
  vs_text: string | null;
  time_index: string;
  analysis_date: string;
  image: string;
  utc_datetime: string;
  local_datetime: string;
}

export interface BmkgApiMeta {
  adm4: string;
  sourceUrl: string;
  fetchedAt: string;
  cached: boolean;
  cacheAgeSeconds: number;
  latencyMs?: number;
  stale?: boolean;
  warning?: string;
}

export interface BmkgWeatherResponse {
  lokasi: BmkgLokasi;
  data: Array<{
    lokasi: BmkgLokasi;
    cuaca: BmkgWeatherSlot[][];
  }>;
  _meta?: BmkgApiMeta;
}

export interface WilayahItem {
  code: string;
  name: string;
}

export interface WeatherPreset {
  adm4: string;
  label: string;
  sublabel: string;
  lat: number;
  lon: number;
  tzShort: 'WIB' | 'WITA' | 'WIT';
}

export interface BatchWeatherItem {
  adm4: string;
  ok: boolean;
  data?: BmkgWeatherResponse;
  error?: string;
}

export type ChartMetric = 't' | 'hu' | 'tp' | 'ws';
