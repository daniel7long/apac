import data from "../data/results.json";
import { num, pct } from "../format.js";

export default function Hero() {
  const { meta, funnel, flags } = data;
  const sellable = funnel[3].rows;
  const unroutable = flags.find((f) => f.key === "ip_unroutable");
  const stats = [
    { v: num(meta.rows), l: "raw rows, one per user", s: `${meta.window[0]} to ${meta.window[1]}` },
    { v: String(meta.countries), l: "countries with 100+ rows", s: "all Asia-Pacific" },
    { v: pct(sellable, meta.rows), l: "pass the row-level quality gate", s: `${num(sellable)} rows` },
    { v: `${unroutable.pct.toFixed(0)}%`, l: "of IP addresses can't be real clients", s: "a feed-level warning" },
  ];
  return (
    <header className="hero">
      <div className="wrap">
        <p className="kicker">AlikeAudience · Data Engineer skill test</p>
        <h1>
          From {num(meta.rows)} raw mobile signals
          <br />
          to audiences you can sell, and trust.
        </h1>
        <p className="lede">
          Task 1 is a tested Python pipeline that cleans, enriches, scores and anonymises the file. Task 2 explains why I
          built it that way and what I would do with more data and tools. Everything below is computed from the supplied
          file, not estimated.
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
        <p className="byline">Prepared by Daniel Long · reproducible from the repo: one command, about six seconds.</p>
      </div>
    </header>
  );
}
