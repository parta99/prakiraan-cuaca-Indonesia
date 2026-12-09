import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Cloud,
  CloudRain,
  Compass,
  Crosshair,
  Database,
  Droplets,
  Eye,
  MapPin,
  RefreshCw,
  RotateCcw,
  Star,
  Thermometer,
  Clock,
} from 'lucide-react';
import { DEFAULT_PRESETS } from './data/presets';
import type {
  BatchWeatherItem,
  BmkgWeatherResponse,
  BmkgWeatherSlot,
  WeatherPreset,
} from './types/bmkg';
import {
  extractLocalTimeHM,
  findClosestCurrentSlot,
  findNearestPreset,
  formatAnalysisDate,
  formatDayHeading,
  formatLocalClock,
  formatLocalDateFull,
  getHumidityLabel,
  getRainIntensity,
  getTimezoneShort,
  getWeatherAtmosphere,
  isNightSlot,
} from './utils/weather';
import { WeatherIcon } from './components/WeatherIcon';
import { WindCompass } from './components/WindCompass';
import { ForecastChart } from './components/ForecastChart';
import { RegionSelectorModal } from './components/RegionSelectorModal';
import { ApiInspectorDrawer } from './components/ApiInspectorDrawer';

const AUTO_REFRESH_SECONDS = 180;
const FAVORITES_STORAGE_KEY = 'bmkg_weather_favorites_v1';
const LAST_ADM4_KEY = 'bmkg_weather_last_adm4_v1';

interface SavedFavorite {
  adm4: string;
  label: string;
  sublabel: string;
}

function loadFavorites(): SavedFavorite[] {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [adm4, setAdm4] = useState<string>(() => {
    try {
      return localStorage.getItem(LAST_ADM4_KEY) || DEFAULT_PRESETS[0].adm4;
    } catch {
      return DEFAULT_PRESETS[0].adm4;
    }
  });

  const [weather, setWeather] = useState<BmkgWeatherResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [now, setNow] = useState<Date>(() => new Date());
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [countdown, setCountdown] = useState<number>(AUTO_REFRESH_SECONDS);

  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(0);
  const [inspectedSlot, setInspectedSlot] = useState<BmkgWeatherSlot | null>(null);

  const [favorites, setFavorites] = useState<SavedFavorite[]>(loadFavorites);
  const [regionModalOpen, setRegionModalOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  const [batchCities, setBatchCities] = useState<BatchWeatherItem[]>([]);
  const [batchLoading, setBatchLoading] = useState<boolean>(false);

  const fetchWeather = useCallback(
    async (targetAdm4: string, force = false) => {
      const isInitial = !weather || weather.lokasi?.adm4 !== targetAdm4;
      if (isInitial) setLoading(true);
      else setRefreshing(true);
      setError(null);

      try {
        const res = await fetch(
          `/api/weather?adm4=${encodeURIComponent(targetAdm4)}${force ? '&force=1' : ''}`
        );
        const json = await res.json();
        if (!res.ok || json.error) {
          throw new Error(json.error || 'Gagal mengambil data cuaca BMKG.');
        }
        setWeather(json);
        setCountdown(AUTO_REFRESH_SECONDS);
        setInspectedSlot(null);
        setSelectedDayIdx(0);
        try {
          localStorage.setItem(LAST_ADM4_KEY, targetAdm4);
        } catch {
          // ignore storage errors
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Terjadi kesalahan jaringan.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [weather]
  );

  // Initial and adm4-change fetch
  useEffect(() => {
    void fetchWeather(adm4, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adm4]);

  // Multi-city comparison fetch on mount
  const fetchBatchComparison = useCallback(async () => {
    setBatchLoading(true);
    try {
      const codes = DEFAULT_PRESETS.slice(0, 6)
        .map((p) => p.adm4)
        .join(',');
      const res = await fetch(`/api/weather/batch?codes=${encodeURIComponent(codes)}`);
      const json = await res.json();
      if (res.ok && Array.isArray(json.items)) {
        setBatchCities(json.items);
      }
    } catch {
      // non-blocking
    } finally {
      setBatchLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBatchComparison();
  }, [fetchBatchComparison]);

  // Live 1s clock + auto-refresh countdown
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
      if (autoRefresh) {
        setCountdown((prev) => {
          if (prev <= 1) {
            void fetchWeather(adm4, true);
            return AUTO_REFRESH_SECONDS;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, adm4, fetchWeather]);

  const days = useMemo(() => weather?.data?.[0]?.cuaca ?? [], [weather]);
  const allSlots = useMemo(() => days.flat(), [days]);

  const currentMatch = useMemo(() => findClosestCurrentSlot(days, now.getTime()), [days, now]);
  const activeSlot = inspectedSlot ?? currentMatch?.slot ?? allSlots[0] ?? null;
  const isInspectingFuture = Boolean(
    inspectedSlot && currentMatch && inspectedSlot.datetime !== currentMatch.slot.datetime
  );

  const lokasi = weather?.lokasi;
  const tzShort = getTimezoneShort(lokasi?.timezone);
  const atmosphere = getWeatherAtmosphere(activeSlot);

  const activeDaySlots = days[selectedDayIdx] ?? days[0] ?? [];
  const todayStats = useMemo(() => {
    const firstDay = days[selectedDayIdx] ?? days[0] ?? [];
    if (firstDay.length === 0) return null;
    const temps = firstDay.map((s) => s.t);
    const maxRain = Math.max(...firstDay.map((s) => s.tp));
    return {
      minT: Math.min(...temps),
      maxT: Math.max(...temps),
      maxRain,
    };
  }, [days, selectedDayIdx]);

  const isFavorite = useMemo(
    () => favorites.some((f) => f.adm4 === (lokasi?.adm4 || adm4)),
    [favorites, lokasi?.adm4, adm4]
  );

  function toggleFavorite() {
    if (!lokasi) return;
    const exists = favorites.some((f) => f.adm4 === lokasi.adm4);
    const next = exists
      ? favorites.filter((f) => f.adm4 !== lokasi.adm4)
      : [
          {
            adm4: lokasi.adm4,
            label: lokasi.desa,
            sublabel: `${lokasi.kotkab} • ${lokasi.provinsi}`,
          },
          ...favorites,
        ].slice(0, 8);
    setFavorites(next);
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function handleGeolocate() {
    if (!navigator.geolocation) {
      setGeoNotice('Browser Anda tidak mendukung geolokasi.');
      return;
    }
    setGeoNotice('Mendeteksi koordinat lokasi...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nearest: WeatherPreset | null = findNearestPreset(
          pos.coords.latitude,
          pos.coords.longitude,
          DEFAULT_PRESETS
        );
        if (nearest) {
          setAdm4(nearest.adm4);
          setGeoNotice(`Menampilkan kota terdekat: ${nearest.label} (${nearest.sublabel})`);
          window.setTimeout(() => setGeoNotice(null), 5000);
        }
      },
      () => {
        setGeoNotice('Izin lokasi ditolak. Silakan pilih wilayah secara manual.');
        window.setTimeout(() => setGeoNotice(null), 4500);
      },
      { timeout: 8000 }
    );
  }

  const rainInfo = getRainIntensity(activeSlot?.tp ?? 0);
  const visibilityDisplay =
    activeSlot?.vs_text ||
    (activeSlot?.vs !== null && activeSlot?.vs !== undefined
      ? `${(activeSlot.vs / 1000).toFixed(1)} km`
      : 'Tidak dilaporkan');

  return (
    <div className={`app-shell theme-${atmosphere}`}>
      <header className="topbar">
        <div className="container topbar-inner">
          <div className="brand">
            <div className="brand-badge" aria-hidden="true">
              <Cloud size={20} />
            </div>
            <div>
              <div className="brand-title-row">
                <h1 className="brand-title">Cuaca Realtime Indonesia</h1>
                <span className="live-pill">
                  <span className="live-dot" />
                  LIVE BMKG
                </span>
              </div>
              <p className="brand-subtitle">
                Pantauan & prakiraan cuaca resmi Badan Meteorologi, Klimatologi, dan Geofisika
              </p>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setRegionModalOpen(true)}
            >
              <MapPin size={16} />
              <span>Pilih Wilayah</span>
            </button>

            <button
              type="button"
              className="btn-ghost"
              onClick={handleGeolocate}
              title="Deteksi kota terdekat"
            >
              <Crosshair size={16} />
              <span className="hide-sm">Terdekat</span>
            </button>

            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                void fetchWeather(adm4, true);
                void fetchBatchComparison();
              }}
              disabled={refreshing || loading}
              title="Ambil data terbaru dari BMKG"
            >
              <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
              <span className="mono timer-text">
                {autoRefresh
                  ? `${Math.floor(countdown / 60)}:${String(countdown % 60).padStart(2, '0')}`
                  : 'Manual'}
              </span>
            </button>

            <button
              type="button"
              className={`btn-ghost ${autoRefresh ? 'is-on' : ''}`}
              onClick={() => setAutoRefresh((v) => !v)}
              title="Aktif/nonaktifkan pembaruan otomatis setiap 3 menit"
            >
              <Clock size={16} />
              <span className="hide-sm">{autoRefresh ? 'Auto ON' : 'Auto OFF'}</span>
            </button>

            <button
              type="button"
              className="btn-ghost"
              onClick={() => setInspectorOpen(true)}
              title="Inspeksi respon JSON dan status cache API BMKG"
            >
              <Database size={16} />
              <span className="hide-md">API Info</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container main-content">
        {geoNotice && <div className="notice-banner">{geoNotice}</div>}

        {/* Quick location switcher & favorites */}
        <section className="preset-strip" aria-label="Kota Populer dan Favorit">
          <div className="preset-scroll">
            {favorites.map((fav) => (
              <button
                key={`fav-${fav.adm4}`}
                type="button"
                className={`preset-chip is-fav ${adm4 === fav.adm4 ? 'is-active' : ''}`}
                onClick={() => setAdm4(fav.adm4)}
              >
                <Star size={13} className="fav-star-filled" />
                <span>{fav.label}</span>
              </button>
            ))}

            {DEFAULT_PRESETS.map((preset) => (
              <button
                key={preset.adm4}
                type="button"
                className={`preset-chip ${adm4 === preset.adm4 ? 'is-active' : ''}`}
                onClick={() => setAdm4(preset.adm4)}
              >
                <span>{preset.label}</span>
                <span className="preset-tz">{preset.tzShort}</span>
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div className="error-panel" role="alert">
            <div>
              <strong>Gagal memuat data BMKG:</strong> {error}
            </div>
            <button type="button" className="btn-primary" onClick={() => void fetchWeather(adm4, true)}>
              Coba Lagi
            </button>
          </div>
        )}

        {loading && !weather ? (
          <div className="loading-skeleton">
            <div className="skeleton-hero" />
            <div className="skeleton-grid">
              <div className="skeleton-card" />
              <div className="skeleton-card" />
              <div className="skeleton-card" />
              <div className="skeleton-card" />
            </div>
          </div>
        ) : weather && activeSlot && lokasi ? (
          <>
            {/* Atmospheric Current Weather Hero */}
            <section className={`hero-card atmosphere-${atmosphere}`} aria-label="Kondisi Cuaca Saat Ini">
              <div className="hero-top">
                <div className="hero-location-block">
                  <div className="hero-badges">
                    <span className="adm-badge mono">ADM4: {lokasi.adm4}</span>
                    <span className="tz-badge">
                      {formatLocalDateFull(lokasi.timezone, now)}
                    </span>
                  </div>
                  <h2 className="hero-city">
                    {lokasi.desa}, <span className="hero-kec">{lokasi.kecamatan}</span>
                  </h2>
                  <p className="hero-region">
                    {lokasi.kotkab} • Provinsi {lokasi.provinsi}
                  </p>
                </div>

                <div className="hero-clock-block">
                  <div className="hero-clock mono">
                    {formatLocalClock(lokasi.timezone, now)}{' '}
                    <span className="hero-clock-tz">{tzShort}</span>
                  </div>
                  <div className="hero-analysis">
                    Analisis BMKG: {formatAnalysisDate(activeSlot.analysis_date, lokasi.timezone)}{' '}
                    {tzShort}
                  </div>
                  <button
                    type="button"
                    className={`fav-toggle-btn ${isFavorite ? 'is-saved' : ''}`}
                    onClick={toggleFavorite}
                  >
                    <Star size={14} className={isFavorite ? 'fav-star-filled' : ''} />
                    <span>{isFavorite ? 'Tersimpan' : 'Simpan Lokasi'}</span>
                  </button>
                </div>
              </div>

              {isInspectingFuture && (
                <div className="slot-inspect-banner">
                  <span>
                    Menampilkan pratinjau prakiraan untuk pukul{' '}
                    <strong>
                      {extractLocalTimeHM(activeSlot.local_datetime)} {tzShort}
                    </strong>
                  </span>
                  <button
                    type="button"
                    className="btn-reset-slot"
                    onClick={() => setInspectedSlot(null)}
                  >
                    <RotateCcw size={14} />
                    <span>Kembali ke Waktu Saat Ini</span>
                  </button>
                </div>
              )}

              <div className="hero-main">
                <div className="hero-temp-cluster">
                  <WeatherIcon
                    src={activeSlot.image}
                    desc={activeSlot.weather_desc}
                    isNight={isNightSlot(activeSlot)}
                    size={96}
                    className="hero-weather-icon"
                  />
                  <div className="hero-temp-wrap">
                    <div className="hero-temp mono">
                      {activeSlot.t}
                      <span className="hero-deg">°C</span>
                    </div>
                    <div className="hero-condition">{activeSlot.weather_desc}</div>
                    <div className="hero-condition-en">{activeSlot.weather_desc_en}</div>
                  </div>
                </div>

                <div className="hero-quick-stats">
                  <div className="quick-stat">
                    <span className="quick-label">Slot Prakiraan</span>
                    <span className="quick-value mono">
                      {extractLocalTimeHM(activeSlot.local_datetime)} {tzShort}
                    </span>
                  </div>
                  {todayStats && (
                    <div className="quick-stat">
                      <span className="quick-label">Rentang Suhu</span>
                      <span className="quick-value mono">
                        {todayStats.minT}° – {todayStats.maxT}°C
                      </span>
                    </div>
                  )}
                  <div className="quick-stat">
                    <span className="quick-label">Kelembapan</span>
                    <span className="quick-value mono">{activeSlot.hu}%</span>
                  </div>
                  <div className="quick-stat">
                    <span className="quick-label">Angin</span>
                    <span className="quick-value mono">
                      {activeSlot.ws} km/j ({activeSlot.wd})
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Telemetry Metrics Grid */}
            <section className="telemetry-grid" aria-label="Detail Parameter Atmosfer">
              <article className="metric-card">
                <div className="metric-head">
                  <Droplets size={17} className="metric-icon text-cyan" />
                  <span>Kelembapan Udara</span>
                </div>
                <div className="metric-val mono">
                  {activeSlot.hu}
                  <span className="metric-unit">%</span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill bg-cyan"
                    style={{ width: `${Math.min(100, Math.max(0, activeSlot.hu))}%` }}
                  />
                </div>
                <p className="metric-foot">Kategori: {getHumidityLabel(activeSlot.hu)}</p>
              </article>

              <article className="metric-card metric-card-wind">
                <div className="metric-head">
                  <Compass size={17} className="metric-icon text-amber" />
                  <span>Arah & Kecepatan Angin</span>
                </div>
                <WindCompass
                  deg={activeSlot.wd_deg}
                  wd={activeSlot.wd}
                  wdTo={activeSlot.wd_to}
                  speedKmh={activeSlot.ws}
                />
              </article>

              <article className="metric-card">
                <div className="metric-head">
                  <CloudRain size={17} className="metric-icon text-blue" />
                  <span>Curah Hujan (3 Jam)</span>
                </div>
                <div className="metric-val mono">
                  {activeSlot.tp}
                  <span className="metric-unit">mm</span>
                </div>
                <div className={`intensity-pill tone-${rainInfo.tone}`}>{rainInfo.label}</div>
                <p className="metric-foot">Total presipitasi pada interval prakiraan</p>
              </article>

              <article className="metric-card">
                <div className="metric-head">
                  <Cloud size={17} className="metric-icon text-slate" />
                  <span>Tutupan Awan</span>
                </div>
                <div className="metric-val mono">
                  {activeSlot.tcc}
                  <span className="metric-unit">%</span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill bg-slate"
                    style={{ width: `${Math.min(100, Math.max(0, activeSlot.tcc))}%` }}
                  />
                </div>
                <p className="metric-foot">
                  {activeSlot.tcc >= 80
                    ? 'Langit tertutup awan tebal'
                    : activeSlot.tcc >= 40
                      ? 'Sebagian berawan'
                      : 'Langit relatif cerah'}
                </p>
              </article>

              <article className="metric-card">
                <div className="metric-head">
                  <Eye size={17} className="metric-icon text-emerald" />
                  <span>Jarak Pandang</span>
                </div>
                <div className="metric-val-sm mono">{visibilityDisplay}</div>
                <p className="metric-foot">
                  Estimasi visibilitas horizontal permukaan pada slot waktu terpilih
                </p>
              </article>

              <article className="metric-card">
                <div className="metric-head">
                  <Thermometer size={17} className="metric-icon text-rose" />
                  <span>Koordinat & Sinkronisasi</span>
                </div>
                <div className="coord-rows mono">
                  <div>
                    <span>Lintang</span>
                    <strong>{lokasi.lat.toFixed(4)}°</strong>
                  </div>
                  <div>
                    <span>Bujur</span>
                    <strong>{lokasi.lon.toFixed(4)}°</strong>
                  </div>
                  <div>
                    <span>Zona</span>
                    <strong>
                      {tzShort} ({lokasi.timezone})
                    </strong>
                  </div>
                </div>
              </article>
            </section>

            {/* Interactive Chart */}
            <ForecastChart
              slots={allSlots}
              tzShort={tzShort}
              selectedDatetime={activeSlot.datetime}
              onSelectSlot={(slot) => setInspectedSlot(slot)}
            />

            {/* 3-Day 3-Hourly Forecast Timeline */}
            <section className="panel" aria-label="Prakiraan 3 Hari Per 3 Jam">
              <div className="panel-header">
                <div>
                  <h2 className="panel-title">Prakiraan 3 Hari ke Depan</h2>
                  <p className="panel-subtitle">
                    Pilih hari dan klik kartu jam untuk meninjau detail atmosfer di jam tersebut
                  </p>
                </div>

                <div className="day-tabs" role="tablist" aria-label="Pilih Hari Prakiraan">
                  {days.map((daySlots, idx) => {
                    const first = daySlots[0];
                    if (!first) return null;
                    const heading = formatDayHeading(first.local_datetime, idx);
                    const minT = Math.min(...daySlots.map((s) => s.t));
                    const maxT = Math.max(...daySlots.map((s) => s.t));
                    return (
                      <button
                        key={idx}
                        type="button"
                        role="tab"
                        aria-selected={selectedDayIdx === idx}
                        className={`day-tab ${selectedDayIdx === idx ? 'is-active' : ''}`}
                        onClick={() => setSelectedDayIdx(idx)}
                      >
                        <span className="day-tab-title">{heading.title}</span>
                        <span className="day-tab-sub">
                          {heading.subtitle} • {minT}°/{maxT}°
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="slots-grid">
                {activeDaySlots.map((slot) => {
                  const isActive = slot.datetime === activeSlot.datetime;
                  const isNowSlot = currentMatch?.slot.datetime === slot.datetime;
                  return (
                    <button
                      key={slot.datetime}
                      type="button"
                      className={`slot-card ${isActive ? 'is-active' : ''}`}
                      onClick={() => setInspectedSlot(slot)}
                    >
                      <div className="slot-time-row">
                        <span className="slot-time mono">
                          {extractLocalTimeHM(slot.local_datetime)} {tzShort}
                        </span>
                        {isNowSlot && <span className="now-tag">SAAT INI</span>}
                      </div>

                      <WeatherIcon
                        src={slot.image}
                        desc={slot.weather_desc}
                        isNight={isNightSlot(slot)}
                        size={44}
                        className="slot-icon"
                      />

                      <div className="slot-temp mono">{slot.t}°C</div>
                      <div className="slot-desc">{slot.weather_desc}</div>

                      <div className="slot-meta mono">
                        <span>💧 {slot.hu}%</span>
                        <span>🌧 {slot.tp} mm</span>
                        <span>💨 {slot.ws} km/j</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Multi-city Live Comparison */}
            <section className="panel" aria-label="Pantauan Kota Besar Indonesia">
              <div className="panel-header">
                <div>
                  <h2 className="panel-title">Pantauan Cuaca Kota Besar Indonesia</h2>
                  <p className="panel-subtitle">
                    Perbandingan kondisi realtime dari API BMKG • Klik kota untuk membuka detail
                  </p>
                </div>
              </div>

              {batchLoading && batchCities.length === 0 ? (
                <div className="empty-inline">Memuat pantauan kota besar...</div>
              ) : (
                <div className="comparison-grid">
                  {batchCities.map((item) => {
                    if (!item.ok || !item.data) return null;
                    const cityDays = item.data.data?.[0]?.cuaca ?? [];
                    const match = findClosestCurrentSlot(cityDays, now.getTime());
                    const slot = match?.slot ?? cityDays[0]?.[0];
                    if (!slot) return null;
                    const loc = item.data.lokasi;
                    const cityTz = getTimezoneShort(loc.timezone);
                    const selected = loc.adm4 === lokasi.adm4;

                    return (
                      <button
                        key={loc.adm4}
                        type="button"
                        className={`compare-card ${selected ? 'is-selected' : ''}`}
                        onClick={() => setAdm4(loc.adm4)}
                      >
                        <div className="compare-top">
                          <div>
                            <div className="compare-city">{loc.kotkab}</div>
                            <div className="compare-sub">
                              {loc.desa} • {cityTz}
                            </div>
                          </div>
                          <WeatherIcon
                            src={slot.image}
                            desc={slot.weather_desc}
                            isNight={isNightSlot(slot)}
                            size={38}
                          />
                        </div>
                        <div className="compare-bottom">
                          <span className="compare-temp mono">{slot.t}°C</span>
                          <span className="compare-desc">{slot.weather_desc}</span>
                          <span className="compare-hu mono">💧 {slot.hu}%</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <div>
            <strong>Sumber Data Resmi:</strong>{' '}
            <a href="https://data.bmkg.go.id/" target="_blank" rel="noreferrer">
              BMKG (Badan Meteorologi, Klimatologi, dan Geofisika)
            </a>{' '}
            • Kode Wilayah Administrasi Kemendagri (ADM4).
          </div>
          <div className="footer-right">
            Endpoint: <code className="mono">api.bmkg.go.id/publik/prakiraan-cuaca</code>
          </div>
        </div>
      </footer>

      <RegionSelectorModal
        open={regionModalOpen}
        currentAdm4={adm4}
        onClose={() => setRegionModalOpen(false)}
        onSelectAdm4={(code) => setAdm4(code)}
      />

      <ApiInspectorDrawer
        open={inspectorOpen}
        weather={weather}
        onClose={() => setInspectorOpen(false)}
      />
    </div>
  );
}
