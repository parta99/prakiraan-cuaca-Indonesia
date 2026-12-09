import { useMemo, useState } from 'react';
import type { BmkgWeatherSlot, ChartMetric } from '../types/bmkg';
import { extractLocalTimeHM } from '../utils/weather';

interface ForecastChartProps {
  slots: BmkgWeatherSlot[];
  tzShort: string;
  selectedDatetime?: string;
  onSelectSlot?: (slot: BmkgWeatherSlot) => void;
}

const METRIC_CONFIG: Record<
  ChartMetric,
  { label: string; unit: string; color: string; fill: string; minFloor?: number }
> = {
  t: {
    label: 'Suhu',
    unit: '°C',
    color: '#38bdf8',
    fill: 'rgba(56, 189, 248, 0.22)',
  },
  hu: {
    label: 'Kelembapan',
    unit: '%',
    color: '#34d399',
    fill: 'rgba(52, 211, 153, 0.20)',
    minFloor: 0,
  },
  tp: {
    label: 'Curah Hujan',
    unit: 'mm',
    color: '#60a5fa',
    fill: 'rgba(96, 165, 250, 0.26)',
    minFloor: 0,
  },
  ws: {
    label: 'Angin',
    unit: 'km/j',
    color: '#fbbf24',
    fill: 'rgba(251, 191, 36, 0.20)',
    minFloor: 0,
  },
};

export function ForecastChart({
  slots,
  tzShort,
  selectedDatetime,
  onSelectSlot,
}: ForecastChartProps) {
  const [metric, setMetric] = useState<ChartMetric>('t');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const visibleSlots = useMemo(() => slots.slice(0, 12), [slots]);
  const cfg = METRIC_CONFIG[metric];

  const chartData = useMemo(() => {
    if (visibleSlots.length === 0) return null;

    const width = 760;
    const height = 210;
    const padL = 38;
    const padR = 22;
    const padT = 26;
    const padB = 34;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;

    const values = visibleSlots.map((s) => Number(s[metric] ?? 0));
    let minVal = Math.min(...values);
    let maxVal = Math.max(...values);

    if (cfg.minFloor !== undefined) {
      minVal = Math.min(minVal, cfg.minFloor);
    }
    if (metric === 'tp') {
      maxVal = Math.max(maxVal, 2);
    }
    if (maxVal === minVal) {
      maxVal += 2;
      minVal = Math.max(0, minVal - 2);
    }

    const range = maxVal - minVal || 1;
    const padRange = range * 0.14;
    const domainMin = cfg.minFloor === 0 ? Math.max(0, minVal) : minVal - padRange;
    const domainMax = maxVal + padRange;
    const domainSpan = domainMax - domainMin || 1;

    const points = visibleSlots.map((slot, i) => {
      const val = Number(slot[metric] ?? 0);
      const x =
        visibleSlots.length === 1
          ? padL + innerW / 2
          : padL + (i / (visibleSlots.length - 1)) * innerW;
      const y = padT + innerH - ((val - domainMin) / domainSpan) * innerH;
      return { x, y, val, slot, i };
    });

    const linePath = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
        : '';

    const yTicks = [0, 0.5, 1].map((ratio) => {
      const val = domainMin + ratio * domainSpan;
      const y = padT + innerH - ratio * innerH;
      return { y, label: metric === 'tp' ? val.toFixed(1) : Math.round(val).toString() };
    });

    return { width, height, padL, padR, padT, padB, innerH, points, linePath, areaPath, yTicks };
  }, [visibleSlots, metric, cfg.minFloor]);

  const activePoint =
    chartData && hoverIdx !== null
      ? chartData.points[hoverIdx]
      : chartData?.points.find((p) => p.slot.datetime === selectedDatetime) ??
        chartData?.points[0] ??
        null;

  return (
    <section className="panel chart-panel" aria-label="Grafik Tren Cuaca">
      <div className="panel-header chart-header">
        <div>
          <h2 className="panel-title">Tren Prakiraan 36 Jam Berikutnya</h2>
          <p className="panel-subtitle">
            Interval 3 jam dari BMKG • Klik titik grafik untuk melihat detail waktu tersebut
          </p>
        </div>

        <div className="metric-tabs" role="tablist" aria-label="Pilih metrik grafik">
          {(Object.keys(METRIC_CONFIG) as ChartMetric[]).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={metric === key}
              className={`metric-tab ${metric === key ? 'is-active' : ''}`}
              onClick={() => setMetric(key)}
            >
              {METRIC_CONFIG[key].label}
            </button>
          ))}
        </div>
      </div>

      {!chartData ? (
        <div className="empty-inline">Data grafik belum tersedia.</div>
      ) : (
        <div className="chart-body">
          {activePoint && (
            <div className="chart-readout">
              <span className="chart-readout-time">
                {extractLocalTimeHM(activePoint.slot.local_datetime)} {tzShort}
              </span>
              <span className="chart-readout-val" style={{ color: cfg.color }}>
                {activePoint.val} {cfg.unit}
              </span>
              <span className="chart-readout-desc">{activePoint.slot.weather_desc}</span>
            </div>
          )}

          <div className="chart-svg-scroll">
            <svg
              viewBox={`0 0 ${chartData.width} ${chartData.height}`}
              className="forecast-svg"
              role="img"
              aria-label={`Grafik ${cfg.label}`}
            >
              <defs>
                <linearGradient id={`grad-${metric}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={cfg.color} stopOpacity="0.38" />
                  <stop offset="100%" stopColor={cfg.color} stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {chartData.yTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={chartData.padL}
                    x2={chartData.width - chartData.padR}
                    y1={tick.y}
                    y2={tick.y}
                    className="chart-grid-line"
                  />
                  <text
                    x={chartData.padL - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    className="chart-axis-text"
                  >
                    {tick.label}
                  </text>
                </g>
              ))}

              {metric === 'tp' ? (
                chartData.points.map((p) => {
                  const barH = Math.max(2, chartData.padT + chartData.innerH - p.y);
                  const isSel = p.slot.datetime === selectedDatetime || hoverIdx === p.i;
                  return (
                    <rect
                      key={p.slot.datetime}
                      x={p.x - 12}
                      y={p.y}
                      width={24}
                      height={barH}
                      rx={5}
                      fill={cfg.color}
                      fillOpacity={isSel ? 0.95 : 0.55}
                      className="chart-clickable"
                      onMouseEnter={() => setHoverIdx(p.i)}
                      onMouseLeave={() => setHoverIdx(null)}
                      onClick={() => onSelectSlot?.(p.slot)}
                    />
                  );
                })
              ) : (
                <>
                  <path d={chartData.areaPath} fill={`url(#grad-${metric})`} />
                  <path
                    d={chartData.linePath}
                    fill="none"
                    stroke={cfg.color}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}

              {chartData.points.map((p) => {
                const isSelected = p.slot.datetime === selectedDatetime;
                const isHovered = hoverIdx === p.i;
                const active = isSelected || isHovered;
                return (
                  <g
                    key={p.slot.datetime}
                    className="chart-clickable"
                    onMouseEnter={() => setHoverIdx(p.i)}
                    onMouseLeave={() => setHoverIdx(null)}
                    onClick={() => onSelectSlot?.(p.slot)}
                  >
                    <circle cx={p.x} cy={p.y} r={16} fill="transparent" />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={active ? 5.5 : 3.5}
                      fill={active ? '#ffffff' : cfg.color}
                      stroke={cfg.color}
                      strokeWidth={active ? 3 : 1.5}
                    />
                    <text
                      x={p.x}
                      y={p.y - 10}
                      textAnchor="middle"
                      className={`chart-point-val ${active ? 'is-active' : ''}`}
                    >
                      {p.val}
                      {metric === 't' ? '°' : ''}
                    </text>
                    <text
                      x={p.x}
                      y={chartData.height - 10}
                      textAnchor="middle"
                      className={`chart-x-label ${active ? 'is-active' : ''}`}
                    >
                      {extractLocalTimeHM(p.slot.local_datetime)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}
    </section>
  );
}
