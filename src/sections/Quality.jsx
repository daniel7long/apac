import data from "../data/results.json";
import { Section, Callout } from "../components/Section.jsx";
import { Columns } from "../components/Charts.jsx";
import { num } from "../format.js";

const why = {
  missing_user_agent: "The device cannot be profiled.",
  ip_private: "An internal address: the request came through a proxy or relay.",
  far_from_place: "In the sea or empty land: a spoofed or corrupted coordinate.",
  centroid_coordinate: "Two decimals and repeated 20+ times: a city-centre fallback, not a real fix.",
  non_phone_device: "TV box, tablet or desktop in a mobile feed.",
  ip_unroutable: "Multicast or IANA-reserved ranges cannot belong to a real client.",
  us_device_apac_geo: "US-carrier model suffixes (U, U1, V, W, A, T, P) and US-only handsets, seen in Asia.",
};

export default function Quality() {
  const { flags, meta, score_hist, rows_with_any_flag, rows_fully_clean, funnel } = data;
  const rowFlags = flags.filter((f) => f.scope === "row");
  const feedFlags = flags.filter((f) => f.scope === "feed");
  const hist = score_hist.bins.map((b, i) => ({
    label: b,
    value: score_hist.rows[i],
    color: i < 4 ? "var(--orange)" : "var(--accent)",
  }));
  const FlagList = ({ list }) => (
    <ul className="flags">
      {list.map((f) => (
        <li key={f.key}>
          <div>
            <b>{f.label}</b>
            <span className="flag-w">{f.weight ? `−${f.weight} pts` : "0 pts"}</span>
          </div>
          <p>{why[f.key]}</p>
          <span className="flag-n">
            {num(f.rows)} rows · {f.pct}%
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <Section
      id="quality"
      kicker="Task 1 · Quality flags"
      title="Seven checks; two flag the whole feed, not single rows"
      lede="Each row scores 100 minus its penalties, and every flag has a stated reason."
    >
      <div className="grid two">
        <div className="card">
          <h3>Row-level flags (cost points)</h3>
          <FlagList list={rowFlags} />
        </div>
        <div className="card warn-card">
          <h3>Feed-level flags (reported, not scored)</h3>
          <FlagList list={feedFlags} />
          <p className="result">
            <b>Why separate:</b> both fire on about half the rows, so they describe the data source, not any single row. Scoring them
            first pushed a third of the file to "low" and carried no per-row information.
          </p>
        </div>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>Quality score per row</h3>
          <Columns label="Rows by quality score band" bins={hist} />
          <p className="result">
            <b>Result:</b> {num(funnel[3].rows)} of {num(meta.rows)} rows score 70 or more (usable). {num(rows_with_any_flag)} carry a
            row-level flag, and {num(rows_fully_clean)} carry no flag of either kind.
          </p>
        </div>
        <div className="card">
          <h3>Checked and not found</h3>
          <ul className="plain">
            <li>
              <b>Timestamp bursts:</b> at most {meta.max_rows_same_second} rows share a second.
            </li>
            <li>
              <b>Unparseable rows:</b> none.
            </li>
            <li>
              <b>Repeat users:</b> none, so there is no per-user history.
            </li>
            <li>
              <b>Bot-like user agents:</b> none.
            </li>
          </ul>
          <p className="result">
            <b>Largest centroid:</b> <code>{meta.top_repeated_coordinate.value}</code> (central Jakarta) appears{" "}
            {num(meta.top_repeated_coordinate.rows)} times.
          </p>
        </div>
      </div>

      <Callout kind="warn" title="Conclusion">
        Nearly half of IPs are in impossible ranges, and over half of Android rows are US models seen in Asia. The file is probably
        synthetic or scrambled, so the segments demonstrate the method, not a real population.
      </Callout>
    </Section>
  );
}
