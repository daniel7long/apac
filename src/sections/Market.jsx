import { useState } from "react";
import data from "../data/results.json";
import { Section, Callout } from "../components/Section.jsx";
import { HourLines } from "../components/Charts.jsx";
import { num, hourLabel } from "../format.js";

const LON = [94, 148];
const LAT = [-12, 47];
const K = 9.5; // pixels per degree
const W = (LON[1] - LON[0]) * K;
const H = (LAT[1] - LAT[0]) * K;
const px = (lon) => (lon - LON[0]) * K;
const py = (lat) => (LAT[1] - lat) * K;

const LABELS = {
  JP: [137.5, 38.6],
  KR: [127.2, 37.6],
  TW: [121.2, 25.6],
  PH: [122, 15.8],
  VN: [105.4, 17.6],
  TH: [100.3, 16.4],
  MY: [100.2, 5.4],
  ID: [112, -5.2],
};

function CoverageMap({ grid }) {
  const max = Math.max(...grid.map((g) => g.rows));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="map" role="img" aria-label="Density of rows by one-degree cell across Asia-Pacific">
      {[100, 110, 120, 130, 140].map((lo) => (
        <g key={lo}>
          <line x1={px(lo)} x2={px(lo)} y1="0" y2={H} className="grid" />
          <text x={px(lo) + 3} y={H - 4} className="tick">{lo}°E</text>
        </g>
      ))}
      {[-10, 0, 10, 20, 30, 40].map((la) => (
        <g key={la}>
          <line x1="0" x2={W} y1={py(la)} y2={py(la)} className="grid" />
          <text x="3" y={py(la) - 3} className="tick">{la}°</text>
        </g>
      ))}
      {grid.map((g) => (
        <circle
          key={`${g.la}/${g.lo}`}
          cx={px(g.lo + 0.5)}
          cy={py(g.la + 0.5)}
          r={2.2 + 11 * Math.sqrt(g.rows / max)}
          fill="var(--orange)"
          fillOpacity="0.85"
          stroke="var(--orange-dark)"
          strokeWidth="0.9"
        >
          <title>{`${num(g.rows)} rows in the 1° cell at ${g.la}°, ${g.lo}°`}</title>
        </circle>
      ))}
      {Object.entries(LABELS).map(([cc, [lo, la]]) => (
        <text key={cc} x={px(lo)} y={py(la)} className="map-label">{cc}</text>
      ))}
    </svg>
  );
}

export default function Market() {
  const { market, grid, market_other_rows } = data;
  const [sel, setSel] = useState(market[0].code);
  const cur = market.find((m) => m.code === sel);
  const top = market[0].rows;
  const jpid = market.filter((m) => m.code === "JP" || m.code === "ID").reduce((a, m) => a + m.share, 0);
  const hk = market.find((m) => m.code === "HK");
  const premium = market.map((m) => m.premium_pct);
  const ios = market.map((m) => m.ios_pct);
  const range = (a) => `${Math.min(...a).toFixed(0)} to ${Math.max(...a).toFixed(0)}%`;

  return (
    <Section
      id="market"
      kicker="Task 1 · Market coverage"
      title={`Japan and Indonesia hold ${jpid.toFixed(0)}% of the rows`}
      lede="Each circle is a one-degree cell, sized by row count. Select a country for its local-hour profile."
    >
      <div className="grid map-grid">
        <div className="card map-card">
          <CoverageMap grid={grid} />
          <p className="muted small">No base map: the dots are the data. Grid lines every 10°.</p>
        </div>
        <div className="card">
          <h3>Countries by volume</h3>
          <div className="table-wrap">
            <table className="table compact select">
              <thead>
                <tr>
                  <th>Country</th>
                  <th>Rows</th>
                  <th>Share</th>
                  <th>Premium</th>
                  <th>iOS</th>
                  <th>Usable</th>
                </tr>
              </thead>
              <tbody>
                {market.map((m) => (
                  <tr key={m.code} className={m.code === sel ? "on" : ""}>
                    <td>
                      <button onClick={() => setSel(m.code)} aria-pressed={m.code === sel}>
                        {m.name}
                      </button>
                    </td>
                    <td>
                      <span className="mini-bar"><span style={{ width: `${(100 * m.rows) / top}%` }} /></span>
                      {num(m.rows)}
                    </td>
                    <td>{m.share}%</td>
                    <td>{m.premium_pct}%</td>
                    <td>{m.ios_pct}%</td>
                    <td>{m.usable_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">
            {num(market_other_rows)} further rows fall in countries with under 100 rows each (China, Cambodia, Laos, North Korea) and are
            left out.
          </p>
        </div>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>{cur.name}: activity by local hour</h3>
          <HourLines
            label={`${cur.name} rows by local hour`}
            series={[{ name: cur.name, values: cur.hours, color: "var(--accent)" }]}
            height={170}
          />
          <p className="result">
            <b>Result:</b> peak at {hourLabel(cur.peak_local_hour)} local time. Top places:{" "}
            {cur.top_cities.map((c) => `${c.city} (${num(c.rows)})`).join(", ")}.
          </p>
        </div>
        <div className="card">
          <h3>Coverage findings</h3>
          <ul className="plain">
            <li>
              <b>Two markets dominate.</b> {market[2].name} follows with {market[2].share}%; every other country has {market[3].share}% or less.
            </li>
            <li>
              <b>Hong Kong is almost absent</b> ({hk ? num(hk.rows) : "few"} rows), so this sample cannot describe it.
            </li>
            <li>
              <b>Device mix is similar everywhere:</b> premium share {range(premium)}, iOS {range(ios)}. Real markets differ
              more, another sign the file is synthetic.
            </li>
          </ul>
        </div>
      </div>

      <Callout title="Method">
        Country is that of the nearest populated place (offline <code>reverse_geocoder</code>), so border and sea points can be
        mislabelled. {data.flags.find((f) => f.key === "far_from_place").rows} rows lie over 100 km from any populated place and are
        flagged.
      </Callout>
    </Section>
  );
}
