import { getWindDirectionLabel } from '../utils/weather';

interface WindCompassProps {
  deg: number;
  wd: string;
  wdTo: string;
  speedKmh: number;
}

export function WindCompass({ deg, wd, wdTo, speedKmh }: WindCompassProps) {
  const safeDeg = Number.isFinite(deg) ? deg : 0;

  return (
    <div className="wind-compass-wrap">
      <svg
        viewBox="0 0 100 100"
        className="wind-compass-svg"
        role="img"
        aria-label={`Arah angin ${wd} ${safeDeg} derajat, kecepatan ${speedKmh} km/jam`}
      >
        <circle cx="50" cy="50" r="44" className="compass-ring" />
        <circle cx="50" cy="50" r="34" className="compass-ring-inner" />

        <text x="50" y="14" textAnchor="middle" className="compass-cardinal">
          U
        </text>
        <text x="89" y="53" textAnchor="middle" className="compass-cardinal">
          T
        </text>
        <text x="50" y="93" textAnchor="middle" className="compass-cardinal">
          S
        </text>
        <text x="11" y="53" textAnchor="middle" className="compass-cardinal">
          B
        </text>

        <g transform={`rotate(${safeDeg} 50 50)`} className="compass-needle-group">
          <polygon points="50,18 55,50 50,45 45,50" className="compass-needle-north" />
          <polygon points="50,82 54,50 50,55 46,50" className="compass-needle-south" />
          <circle cx="50" cy="50" r="4" className="compass-center" />
        </g>
      </svg>

      <div className="wind-compass-meta">
        <div className="wind-speed-big">
          {speedKmh} <span>km/jam</span>
        </div>
        <div className="wind-dir-label">
          Dari {getWindDirectionLabel(wd)} ({wd || '—'})
        </div>
        <div className="wind-sub">
          {safeDeg}° • Menuju {wdTo || '—'}
        </div>
      </div>
    </div>
  );
}
