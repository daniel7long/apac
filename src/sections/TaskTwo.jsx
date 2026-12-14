import { Section, Callout } from "../components/Section.jsx";

const decisions = [
  {
    t: "Pipeline first, analysis second",
    why: "AlikeAudience sells data into Amazon DSP, Index Exchange and Snowflake. A bad row there costs a client's trust, so repeatable, tested transformations come before clever analysis. The job post asks for tests and deployments for backend systems, and a pipeline with 34 unit tests shows that directly.",
    not: "A one-off notebook that answers questions once and cannot be re-run on next month's file.",
  },
  {
    t: "Swap the coordinates, and test it",
    why: "The column is called lat_long but holds longitude first. It is the cheapest way to ruin every geographic result without any error message, so it is parsed in one place and pinned by a test.",
    not: "Trusting the column name.",
  },
  {
    t: "Offline geocoding and time zones",
    why: "No API keys, no rate limits, no cost, and the whole 100,000-row run takes about six seconds, so anyone can reproduce it. Local time is what makes the hourly pattern readable.",
    not: "A geocoding API: slower, billable, and not reproducible by a reviewer without credentials.",
  },
  {
    t: "Readable rules for device tier",
    why: "A person can review and correct a model-name rule. A classifier would need labelled price data that this file does not have, and I could not explain its mistakes to a media buyer.",
    not: "A trained model with nothing to train it on.",
  },
  {
    t: "Two kinds of flags",
    why: "My first score charged points for the unroutable IPs and the US device models. Those fire on about half the file, so they punished everything equally and told me nothing about any single row. Splitting row-level from feed-level flags turned a useless number into a useful one and surfaced the real finding.",
    not: "Tuning weights until the numbers looked nice.",
  },
  {
    t: "Privacy built into the output",
    why: "AlikeAudience positions itself as privacy-safe, so the published file never holds a raw IP, raw coordinate or original id. Aggregation to k = 50 is enforced in code and covered by tests.",
    not: "Adding anonymisation at the end, as an afterthought.",
  },
  {
    t: "Ship aggregates to the web, keep rows in Parquet",
    why: "This site contains only counts. The user-level output stays in a partitioned Parquet store that the repo does not publish, and the raw CSV is excluded from Git.",
    not: "Embedding the dataset in the page.",
  },
];

const more = [
  {
    t: "More observations per user",
    d: "Today every user appears once. Repeated sightings would unlock dwell time, home and work inference, commute patterns and a real ID graph, which is the core of AlikeAudience's product.",
    tag: "Data",
  },
  {
    t: "An IP intelligence database",
    d: "A commercial or open IP-to-location database would let the pipeline compare GPS against IP geography, a strong spoofing signal, and replace guesswork on the unroutable addresses.",
    tag: "Data",
  },
  {
    t: "Point-of-interest data",
    d: "Joining coordinates to places (shops, stations, malls) yields visit-based segments such as frequent mall visitors, with open sources like Overture Maps as a starting point.",
    tag: "Data",
  },
  {
    t: "A real device database",
    d: "DeviceAtlas, 51Degrees or similar would replace my model-name rules with launch price, release year and screen class, and would settle whether a US model in Asia is a grey import or a fake.",
    tag: "Data",
  },
  {
    t: "Consent and source fields",
    d: "Knowing the SDK or publisher behind each signal, and its consent string, makes the privacy story auditable instead of asserted.",
    tag: "Data",
  },
  {
    t: "Schedule and test the pipeline",
    d: "Run it in Airflow or Dagster, add schema and freshness tests with dbt or Great Expectations, and alert when a feed-level flag moves, for example when the unroutable-IP rate jumps from 47%.",
    tag: "Tools",
  },
  {
    t: "Move to the warehouse",
    d: "Load the Parquet into Snowflake and run the same logic as SQL, so that segments sit next to a client's first-party data, the way AURAR runs inside the customer's own account.",
    tag: "Tools",
  },
  {
    t: "Lookalike modelling",
    d: "With a seed audience from a client, train a propensity model on these features, validate it on held-out conversions and report lift, not just audience size.",
    tag: "Tools",
  },
  {
    t: "Streaming at volume",
    d: "At millions of events per hour the same steps become a Kafka or Kinesis consumer with the quality score computed on arrival, so bad signals never reach a segment.",
    tag: "Tools",
  },
];

const limits = [
  "One row per user, one month (December 2022), Asia-Pacific only. Nothing here is a trend.",
  "The file looks synthetic or scrambled: 47% of IPs are unroutable and about 91% of premium devices are US variants. Segments built on it demonstrate the method, not a real audience.",
  "Country and city come from the nearest populated place, so border and coastal points can be wrong.",
  "Device price tier is a rule of thumb. Segment sizes have no ground truth to validate against.",
  "Time zones come from the coordinate. If a coordinate is a fallback centroid, local time inherits that error.",
];

export default function TaskTwo() {
  return (
    <Section
      id="task2"
      kicker="Task 2 · Thought process"
      title="Why I did it this way, and what I would do next"
      lede="A short summary of the reasoning behind Task 1, what I would change with more data or tools, and where the results should not be trusted."
      tone="alt"
    >
      <h3 className="sub">Why I did what I did</h3>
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

      <h3 className="sub">What else could be done with more data or tools</h3>
      <div className="grid three">
        {more.map((m) => (
          <article key={m.t} className="card">
            <span className={`chip ${m.tag === "Data" ? "chip-data" : "chip-tool"}`}>{m.tag}</span>
            <h4>{m.t}</h4>
            <p>{m.d}</p>
          </article>
        ))}
      </div>

      <h3 className="sub">Questions I would ask the team</h3>
      <ul className="plain asks">
        <li>Is the file real, sampled from production, or synthetic? The unroutable IPs and US device models change how I would use it.</li>
        <li>Which identifiers does production carry besides the user id: MAID, hashed email, or both?</li>
        <li>Which quality bar do clients such as Amazon DSP or Index Exchange enforce on segments, so that I can score against it?</li>
      </ul>

      <h3 className="sub">Limits of this analysis</h3>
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
