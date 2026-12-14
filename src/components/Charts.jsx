import { hourLabel, num } from "../format.js";

/** Horizontal bars. rows: [{label, value, note?}] */
export function BarList({ rows, max, color = "var(--accent)", format = num, label }) {
  const top = max ?? Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="bars" aria-label={label}>
      {rows.map((r) => (
        <li key={r.label}>
          <span className="bars-label">{r.label}</span>
          <span className="bars-track">
            <span className="bars-fill" style={{ width: `${(100 * r.value) / top}%`, background: r.color ?? color }} />
          </span>
          <span className="bars-value">
            {format(r.value)}
            {r.note ? <em>{r.note}</em> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Narrowing funnel. steps: [{step, rows}] */
export function Funnel({ steps }) {
  const top = steps[0].rows;
  return (
    <ol className="funnel">
      {steps.map((s, i) => (
        <li key={s.step}>
          <div className="funnel-bar" style={{ width: `${Math.max(6, (100 * s.rows) / top)}%` }}>
            <b>{num(s.rows)}</b>
          </div>
          <span>
            {s.step}
            {i > 0 && s.rows < steps[i - 1].rows ? <em> (−{num(steps[i - 1].rows - s.rows)})</em> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** 24-hour line chart. series: [{name, values, color, dashed?}] */
export function HourLines({ series, height = 190, label }) {
  const W = 640;
  const H = height;
  const pad = { l: 8, r: 8, t: 12, b: 26 };
  const max = Math.max(...series.flatMap((s) => s.values), 1);
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / 23;
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={label}>
      {[0, 0.5, 1].map((g) => (
        <line key={g} x1={pad.l} x2={W - pad.r} y1={y(max * g)} y2={y(max * g)} className="grid" />
      ))}
      {series.map((s) => (
        <g key={s.name}>
          <polyline
            fill="none"
            stroke={s.color}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeDasharray={s.dashed ? "5 5" : undefined}
            points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
          />
          {s.values.map((v, i) => (
            <circle key={i} cx={x(i)} cy={y(v)} r="3.2" fill={s.color} opacity="0">
              <title>{`${s.name} · ${hourLabel(i)} · ${num(v)} rows`}</title>
            </circle>
          ))}
        </g>
      ))}
      {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => (
        <text key={h} x={x(h)} y={H - 8} textAnchor="middle" className="tick">
          {hourLabel(h)}
        </text>
      ))}
    </svg>
  );
}

export function Legend({ items }) {
  return (
    <div className="legend">
      {items.map((i) => (
        <span key={i.name}>
          <i style={{ background: i.color }} /> {i.name}
        </span>
      ))}
    </div>
  );
}

/** Column histogram. bins: [{label, value, color?}] */
export function Columns({ bins, height = 150, label }) {
  const max = Math.max(...bins.map((b) => b.value), 1);
  return (
    <div className="columns" role="img" aria-label={label} style={{ height }}>
      {bins.map((b) => (
        <div key={b.label} className="col">
          <span className="col-val">{num(b.value)}</span>
          <span className="col-bar" style={{ height: `${Math.max(2, (100 * b.value) / max)}%`, background: b.color ?? "var(--accent)" }} />
          <span className="col-label">{b.label}</span>
        </div>
      ))}
    </div>
  );
}
