import data from "../data/results.json";
import { Section, Callout } from "../components/Section.jsx";
import { Funnel } from "../components/Charts.jsx";
import { num } from "../format.js";

const steps = [
  {
    n: "1",
    t: "Ingest and validate",
    d: "Read every column as text, parse lat_long, range-check it and reject with a reason. The coordinate order is longitude then latitude, so the parser swaps it.",
  },
  {
    n: "2",
    t: "Parse devices",
    d: "Turn the user-agent string into OS, version, brand, model, device kind, in-app or browser, and a price tier.",
  },
  {
    n: "3",
    t: "Enrich geo and time",
    d: "Offline reverse geocoding gives country and city plus the distance to the nearest populated place. The coordinate's time zone gives local time.",
  },
  {
    n: "4",
    t: "Score quality",
    d: "Seven flags. Five describe a single row and cost points. Two describe the whole feed and are reported, not scored.",
  },
  {
    n: "5",
    t: "Protect privacy",
    d: "Salted hash for the user id, IP cut to its network, location published only inside cells that hold at least 50 users.",
  },
  {
    n: "6",
    t: "Publish",
    d: "Parquet partitioned by country and date, plus an aggregates file. This site only ever sees the aggregates.",
  },
];

export default function Pipeline() {
  const { meta, funnel } = data;
  return (
    <Section
      id="pipeline"
      kicker="Task 1 · The pipeline"
      title="Six small steps, each one a tested function"
      lede="The job post asks for backend services, tests and continuous improvement, so I started with a pipeline that other people can run, read and extend, not a one-off notebook."
    >
      <ol className="steps">
        {steps.map((s) => (
          <li key={s.n}>
            <span className="step-n">{s.n}</span>
            <h3>{s.t}</h3>
            <p>{s.d}</p>
          </li>
        ))}
      </ol>

      <div className="grid two">
        <div className="card">
          <h3>What survives each gate</h3>
          <Funnel steps={funnel} />
          <p className="muted">
            Nothing failed to parse: all {num(meta.rows)} coordinates and timestamps are valid. The problems in this file
            are semantic, not syntactic, which is why scoring matters more than validation.
          </p>
        </div>
        <div className="card">
          <h3>The one line that matters most</h3>
          <pre className="code">
            <code>{`def parse_lat_long(value):
    # the file stores "longitude latitude"
    a, b = value.split()
    lon, lat = float(a), float(b)
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return None
    return lat, lon`}</code>
          </pre>
          <p className="muted">
            Read as latitude first, every point in this file would fail the ±90 check, because every longitude here is
            between 95 and 146. A unit test pins the order so it cannot regress silently.
          </p>
        </div>
      </div>

      <Callout title="Reproduce it">
        <code>pip install -r pipeline/requirements.txt</code> then{" "}
        <code>python -I pipeline/run.py path/to/alikeaudience_data_test.csv</code>. 34 unit tests run with{" "}
        <code>npm run test:pipeline</code>. The raw CSV is deliberately not in the repo.
      </Callout>
    </Section>
  );
}
