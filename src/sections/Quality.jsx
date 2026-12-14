import data from "../data/results.json";
import { Section, Callout } from "../components/Section.jsx";
import { Columns } from "../components/Charts.jsx";
import { num } from "../format.js";

const why = {
  missing_user_agent: "No device can be profiled, so the row cannot join a device segment.",
  ip_private: "An internal address means the request passed through a proxy or relay, not a consumer connection.",
  far_from_place: "The point is in the sea or empty land: a spoofed or corrupted coordinate.",
  centroid_coordinate: "Two decimals and repeated 20+ times: a city centre used as a fallback, not a real fix.",
  non_phone_device: "TV boxes, tablets and desktops do not belong in a mobile audience.",
  ip_unroutable: "Multicast and IANA-reserved ranges can never belong to a real client. Almost half the file has them.",
  us_device_apac_geo: "US-carrier model suffixes (U, U1, V, W, A, T, P) and US-only handsets, seen in Asia.",
};

export default function Quality() {
  const { flags, meta, score_hist, rows_with_any_flag, rows_fully_clean, funnel } = data;
  const rowFlags = flags.filter((f) => f.scope === "row");
  const feedFlags = flags.filter((f) => f.scope === "feed");
  const hist = score_hist.bins.map((b, i) => ({
    label: b,
    value: score_hist.rows[i],
    color: i < 4 ? "var(--warn)" : "var(--accent)",
  }));
  return (
    <Section
      id="quality"
      kicker="Task 1 · Fraud and quality flags"
      title="Seven checks, and one lesson about scoring"
      lede="Bad signals in a sold segment cost trust with buyers such as Amazon DSP and Index Exchange, so every row gets a score and every flag gets a reason."
    >
      <div className="grid two">
        <div className="card">
          <h3>Row-level flags (they cost points)</h3>
          <ul className="flags">
            {rowFlags.map((f) => (
              <li key={f.key}>
                <div>
                  <b>{f.label}</b>
                  <span className="flag-w">−{f.weight} pts</span>
                </div>
                <p>{why[f.key]}</p>
                <span className="flag-n">
                  {num(f.rows)} rows · {f.pct}%
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card warn-card">
          <h3>Feed-level warnings (reported, not scored)</h3>
          <ul className="flags">
            {feedFlags.map((f) => (
              <li key={f.key}>
                <div>
                  <b>{f.label}</b>
                  <span className="flag-w">0 pts</span>
                </div>
                <p>{why[f.key]}</p>
                <span className="flag-n">
                  {num(f.rows)} rows · {f.pct}%
                </span>
              </li>
            ))}
          </ul>
          <p className="muted">
            My first scoring run charged points for these two as well. It pushed a third of the file to "low" and made the score
            useless. A flag that fires on half of all rows describes the supplier, not the row, so the right action is a
            conversation with the data provider. The strict view on the Segments section shows what that would cost.
          </p>
        </div>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>Quality score per row</h3>
          <Columns label="Rows by quality score band" bins={hist} />
          <p className="muted">
            Score = 100 minus the row-level penalties. At 70 or above a row is sellable: {num(funnel[3].rows)} of {num(meta.rows)}.{" "}
            {num(rows_with_any_flag)} rows carry at least one row-level flag and {num(rows_fully_clean)} rows carry no flag at all,
            not even a feed-level one.
          </p>
        </div>
        <div className="card">
          <h3>What I looked for and did not find</h3>
          <ul className="plain">
            <li>
              <b>Timestamp bursts.</b> At most {meta.max_rows_same_second} rows share one second. The {num(meta.ts_collision_rows)} rows that
              share a second with another are what a traffic peak produces. Nothing resembles a burst.
            </li>
            <li>
              <b>Unparseable rows.</b> None: every coordinate and timestamp is valid.
            </li>
            <li>
              <b>Duplicate users.</b> None: {num(meta.unique_users)} unique user ids in {num(meta.rows)} rows, so there is no per-user history to analyse.
            </li>
            <li>
              <b>Bot-like user agents.</b> None contain bot, crawler or spider.
            </li>
          </ul>
          <p className="muted">
            One coordinate, <code>{meta.top_repeated_coordinate.value}</code> (central Jakarta, written longitude first), appears{" "}
            {num(meta.top_repeated_coordinate.rows)} times out of {num(meta.rows)}. That is the biggest single centroid.
          </p>
        </div>
      </div>

      <Callout kind="warn" title="What this tells us about the file">
        Nearly half the IPs are in ranges no real phone can have, and over half the Android models are US-market variants
        appearing in Asia. Together that suggests the file is synthetic, anonymised or deliberately scrambled. I treat it as a
        data-quality exercise, and I would say so rather than present those segments as real.
      </Callout>
    </Section>
  );
}
