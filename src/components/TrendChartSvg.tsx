import React from 'react';

interface TrendPoint {
  date: string;
  value: number;
}

interface TrendChartSvgProps {
  title: string;
  unit: string;
  points: TrendPoint[];
  stroke?: string;
}

export const TrendChartSvg: React.FC<TrendChartSvgProps> = ({
  title,
  unit,
  points,
  stroke = '#375534',
}) => {
  if (points.length < 2) {
    return (
      <div className="rounded-xl border border-soft-border bg-white p-4">
        <div className="text-xs font-bold text-deep-forest">{title}</div>
        <p className="mt-2 text-xs text-muted-text">
          Record at least two readings with {title.toLowerCase()} to display a trend line.
        </p>
      </div>
    );
  }

  const width = 360;
  const height = 136;
  const padL = 40;
  const padR = 18;
  const padT = 26;
  const padB = 24;
  const pw = width - padL - padR;
  const ph = height - padT - padB;

  const vals = points.map((p) => p.value);
  const vmin = Math.min(...vals);
  const vmax = Math.max(...vals);
  const span = Math.max(0.5, vmax - vmin);

  const coords = points.map((p, idx) => ({
    x: padL + (pw * idx) / Math.max(1, points.length - 1),
    y: padT + ph - ((p.value - vmin) / span) * ph,
    date: p.date.slice(0, 10),
    value: p.value,
  }));

  const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const area = `${padL},${padT + ph} ${poly} ${coords[coords.length - 1].x.toFixed(1)},${padT + ph}`;
  const delta = Math.round((vals[vals.length - 1] - vals[0]) * 100) / 100;
  const dirLabel = `${delta > 0 ? '↑' : delta < 0 ? '↓' : '→'} ${Math.abs(delta)} ${unit}`.trim();

  return (
    <div className="rounded-xl border border-soft-border bg-white p-3">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs font-bold text-deep-forest">
          {title} {unit ? `(${unit})` : ''}
        </span>
        <span className="font-mono text-xs font-semibold text-rich-moss tabular-nums">{dirLabel}</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="#C9D8C7" strokeWidth="1" />
        <line x1={padL} y1={padT + ph} x2={width - padR} y2={padT + ph} stroke="#C9D8C7" strokeWidth="1" />
        <polygon points={area} fill={stroke} fillOpacity="0.09" />
        <polyline
          fill="none"
          stroke={stroke}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={poly}
        />
        {coords.map((c, idx) => (
          <g key={`${c.date}-${idx}`}>
            <circle cx={c.x} cy={c.y} r="4" fill={stroke} stroke="#FFFFFF" strokeWidth="1.5" />
            <text
              x={c.x}
              y={c.y - 8}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="#0F2A1D"
            >
              {c.value}
            </text>
          </g>
        ))}
        <text x={padL} y={height - 6} fontSize="9.5" fill="#4A6650">
          {coords[0].date}
        </text>
        <text x={width - padR} y={height - 6} textAnchor="end" fontSize="9.5" fill="#4A6650">
          {coords[coords.length - 1].date}
        </text>
      </svg>
    </div>
  );
};
