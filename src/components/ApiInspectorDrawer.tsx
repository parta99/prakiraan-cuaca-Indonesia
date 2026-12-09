import { Database, ExternalLink, X } from 'lucide-react';
import type { BmkgWeatherResponse } from '../types/bmkg';

interface ApiInspectorDrawerProps {
  open: boolean;
  weather: BmkgWeatherResponse | null;
  onClose: () => void;
}

export function ApiInspectorDrawer({ open, weather, onClose }: ApiInspectorDrawerProps) {
  if (!open) return null;

  const meta = weather?._meta;
  const preview = weather
    ? JSON.stringify(
        {
          lokasi: weather.lokasi,
          _meta: weather._meta,
          sampleCuacaSlot: weather.data?.[0]?.cuaca?.[0]?.[0] ?? null,
        },
        null,
        2
      )
    : 'Belum ada data termuat.';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-inspector-title"
      onClick={onClose}
    >
      <div className="modal-card inspector-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="inspector-title-row">
            <Database size={18} className="text-accent" />
            <div>
              <h2 id="api-inspector-title" className="modal-title">
                Inspektor Data API BMKG Realtime
              </h2>
              <p className="modal-subtitle">
                Transparansi endpoint publik BMKG, status cache server, dan struktur JSON.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Tutup inspektor API"
          >
            <X size={18} />
          </button>
        </div>

        <div className="inspector-stats">
          <div className="inspector-stat">
            <span className="stat-k">Kode Wilayah (ADM4)</span>
            <span className="stat-v mono">{meta?.adm4 || weather?.lokasi?.adm4 || '—'}</span>
          </div>
          <div className="inspector-stat">
            <span className="stat-k">Status Cache Server</span>
            <span className="stat-v">
              {meta?.cached ? `HIT (${meta.cacheAgeSeconds}s lalu)` : 'LIVE FETCH'}
              {meta?.stale ? ' • STALE FALLBACK' : ''}
            </span>
          </div>
          <div className="inspector-stat">
            <span className="stat-k">Latensi Upstream</span>
            <span className="stat-v mono">{meta?.latencyMs ?? '—'} ms</span>
          </div>
          <div className="inspector-stat">
            <span className="stat-k">Terakhir Diambil</span>
            <span className="stat-v mono">
              {meta?.fetchedAt ? new Date(meta.fetchedAt).toLocaleTimeString('id-ID') : '—'}
            </span>
          </div>
        </div>

        {meta?.sourceUrl && (
          <a
            href={meta.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="source-link-box mono"
          >
            <span>{meta.sourceUrl}</span>
            <ExternalLink size={14} />
          </a>
        )}

        <div className="json-preview-wrap">
          <div className="json-preview-label">Cuplikan Respon JSON BMKG</div>
          <pre className="json-preview mono">{preview}</pre>
        </div>
      </div>
    </div>
  );
}
