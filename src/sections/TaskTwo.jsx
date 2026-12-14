import { Section, Callout } from "../components/Section.jsx";

const summary = [
  "The file parses cleanly, but two feed-wide anomalies make it semantically suspect.",
  "Row-level checks keep 98% of rows, so the useful finding sits at feed level, not row level.",
  "A k = 50 location rule costs precision for 69% of rows.",
  "The most valuable additions would be repeat observations per user and an IP intelligence database.",
];

const decisions = [
  {
    t: "Pipeline before analysis",
    why: "Derived features feed downstream systems, so errors propagate. Repeatable, tested transformations (34 unit tests) come first.",
    not: "A one-off notebook.",
  },
  {
    t: "Test the coordinate order",
    why: "lat_long holds longitude first. A silent swap would corrupt every geographic result, so it is parsed in one place and pinned by a test.",
    not: "Trusting the column name.",
  },
  {
    t: "Offline geocoding and time zones",
    why: "No keys or cost, and the full run takes about six seconds, so anyone can reproduce it.",
    not: "A paid geocoding API.",
  },
  {
    t: "Rules for device tier",
    why: "Rules can be reviewed and corrected. The file has no labels to train a model on.",
    not: "A trained classifier.",
  },
  {
    t: "Row-level and feed-level flags",
    why: "Two flags fired on about half the rows, so penalising them said nothing about any one row. Separating them surfaced the main finding.",
    not: "Tuning weights until the scores looked good.",
  },
  {
    t: "Privacy in the output",
    why: "No raw IP, coordinate or id leaves the pipeline. The k = 50 rule is enforced in code and tested.",
    not: "Anonymising afterwards.",
  },
  {
    t: "Aggregates only on the web",
    why: "This site holds counts only. User-level Parquet and the raw CSV stay out of Git.",
    not: "Embedding the dataset in the page.",
  },
];

const more = [
  { t: "Repeat observations per user", d: "Would enable dwell time, home and work inference and an identity graph.", tag: "Data" },
  { t: "IP intelligence database", d: "Comparing GPS with IP location is a strong spoofing check.", tag: "Data" },
  { t: "Point-of-interest data", d: "Place-visit features, for example from Overture Maps.", tag: "Data" },
  { t: "Device database", d: "DeviceAtlas or 51Degrees give real model, release year and price, and would test the US-model anomaly.", tag: "Data" },
  { t: "Consent and source fields", d: "SDK or publisher plus consent string would make the privacy claims auditable.", tag: "Data" },
  { t: "Orchestration and tests", d: "Airflow or Dagster with dbt or Great Expectations; alert when a feed-level flag moves.", tag: "Tools" },
  { t: "Warehouse execution", d: "Run the same logic as SQL in a warehouse such as Snowflake or BigQuery, next to the source data.", tag: "Tools" },
  { t: "Lookalike modelling", d: "Train on a seed audience, validate on held-out outcomes and report lift, not only size.", tag: "Tools" },
  { t: "Streaming", d: "A Kafka or Kinesis consumer that scores quality as each event arrives.", tag: "Tools" },
];

const limits = [
  "One row per user, one month (December 2022), Asia-Pacific only: no trends can be read from it.",
  "The file looks synthetic or scrambled (47% unroutable IPs, about 91% of premium devices are US models), so segments show the method, not a real audience.",
  "Country and city come from the nearest populated place and can be wrong near borders and coasts.",
  "Price tier is a heuristic, and segment sizes have no ground truth to check against.",
  "Time zones come from the coordinate, so a fallback centroid passes its error to local time.",
];

export default function TaskTwo() {
  return (
    <Section
      id="task2"
      kicker="Task 2 · Reasoning"
      title="Why this approach, and what comes next"
      lede="The reasoning behind Task 1, additions that need more data or tools, and the limits of the results."
      tone="alt"
    >
      <Callout title="Summary">
        <ul className="plain">
          {summary.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </Callout>

      <h3 className="sub">Why I did it this way</h3>
      <div className="decisions">
        {decisions.map((d, i) => (
          <article key={d.t} className="card decision">
            <span className="step-n">{i + 1}</span>
            <div>
              <h4>{d.t}</h4>
              <p>{d.why}</p>
              <p className="not">
                <b>Instead of:</b> {d.not}
              </p>
            </div>
          </article>
        ))}
      </div>

      <h3 className="sub">What more data or tools would add</h3>
      <div className="grid three">
        {more.map((m) => (
          <article key={m.t} className="card">
            <span className={`chip ${m.tag === "Data" ? "chip-data" : "chip-tool"}`}>{m.tag}</span>
            <h4>{m.t}</h4>
            <p>{m.d}</p>
          </article>
        ))}
      </div>

      <h3 className="sub">Open questions</h3>
      <ul className="plain asks">
        <li>Is the file real, sampled from production, or synthetic?</li>
        <li>Which identifiers does production carry besides the user id (MAID, hashed email, both)?</li>
        <li>Which quality thresholds do downstream consumers of the data enforce?</li>
      </ul>

      <h3 className="sub">Limits</h3>
      <Callout kind="warn" title="Where not to over-read the results">
        <ul className="plain">
          {limits.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </Callout>
    </Section>
  );
}
