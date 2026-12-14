import data from "../data/results.json";
import { num, pct } from "../format.js";

export default function Hero() {
  const { meta, funnel, flags, market, privacy, hours } = data;
  const peak = String(hours.local.indexOf(Math.max(...hours.local))).padStart(2, "0");
  const usable = funnel[3].rows;
  const unroutable = flags.find((f) => f.key === "ip_unroutable");
  const jpid = market.filter((m) => m.code === "JP" || m.code === "ID").reduce((a, m) => a + m.share, 0);
  const stats = [
    { v: num(meta.rows), l: "raw rows, one per user", s: `${meta.window[0]} to ${meta.window[1]}` },
    { v: String(meta.countries), l: "countries with 100+ rows", s: "all Asia-Pacific" },
    { v: pct(usable, meta.rows), l: "pass the row-level quality checks", s: `${num(usable)} rows` },
    { v: `${unroutable.pct.toFixed(0)}%`, l: "of IPs are not publicly routable", s: "a feed-level anomaly" },
  ];
  const findings = [
    `Every row parses, and ${pct(usable, meta.rows, 0)} pass the row-level checks.`,
    `Two feed-wide anomalies (unroutable IPs, US-carrier models seen in Asia) suggest the file is synthetic or scrambled.`,
    `In local time, activity forms one daily curve that peaks at ${peak}:00. Japan and Indonesia hold ${jpid.toFixed(0)}% of the rows.`,
    `A k = ${privacy.k} location rule forces ${pct(privacy.rows_coarsened, meta.rows, 0)} of rows to a coarser cell.`,
  ];
  return (
    <header className="hero">
      <div className="wrap">
        <p className="kicker">AlikeAudience · Data Analysis</p>
        <h1>
          From {num(meta.rows)} raw mobile signals
          <br />
          to validated audience features.
        </h1>
        <p className="lede">
          Task 1 is a tested pipeline that cleans, enriches, scores and anonymises the file. Task 2 gives the reasoning and next
          steps. Every figure below is computed from the supplied file.
        </p>
        <dl className="stats">
          {stats.map((s) => (
            <div key={s.l}>
              <dt>{s.v}</dt>
              <dd>
                {s.l}
                <small>{s.s}</small>
              </dd>
            </div>
          ))}
        </dl>
        <div className="findings">
          <h2>Key findings</h2>
          <ul>
            {findings.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
        <p className="byline">Daniel Long · reproducible with one command, about six seconds.</p>
      </div>
    </header>
  );
}
