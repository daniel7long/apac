import data from "../data/results.json";
import { Section, Callout } from "../components/Section.jsx";
import { Funnel } from "../components/Charts.jsx";
import { num } from "../format.js";

const steps = [
  { n: "1", t: "Validate", d: "Parse lat_long (stored as longitude, latitude), swap it and range-check." },
  { n: "2", t: "Parse devices", d: "User agent to OS, version, brand, model, device kind, in-app or browser, price tier." },
  { n: "3", t: "Enrich geo and time", d: "Offline reverse geocoding (country, city, distance to nearest place) and local time from the coordinate's time zone." },
  { n: "4", t: "Score quality", d: "Seven flags: five row-level (cost points) and two feed-level (reported only)." },
  { n: "5", t: "Protect privacy", d: "Salted id hash, truncated IP, locations published only in cells of at least 50 users." },
  { n: "6", t: "Publish", d: "Parquet by country and date, plus an aggregates file for this site." },
];

export default function Pipeline() {
  const { meta, funnel } = data;
  return (
    <Section
      id="pipeline"
      kicker="Task 1 · Pipeline"
      title="Six steps, each a tested function"
      lede="A repeatable pipeline rather than a one-off notebook, so the same checks run on any new file."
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
          <h3>Rows kept at each step</h3>
          <Funnel steps={funnel} />
          <p className="result">
            <b>Result:</b> none of the {num(meta.rows)} rows failed to parse. The problems are semantic, so scoring matters more than
            validation.
          </p>
        </div>
        <div className="card">
          <h3>Coordinate order</h3>
          <pre className="code">
            <code>{`def parse_lat_long(value):
    # the file stores "longitude latitude"
    a, b = value.split()
    lon, lat = float(a), float(b)
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return None
    return lat, lon`}</code>
          </pre>
          <p className="result">
            <b>Why it matters:</b> read as latitude first, every point fails the ±90 check, because longitudes here run from 95 to 146.
            A unit test pins the order.
          </p>
        </div>
      </div>

      <Callout title="Reproduce">
        <code>python -I pipeline/run.py &lt;csv&gt;</code> runs the pipeline and <code>npm run test:pipeline</code> runs the 34 unit
        tests. The raw CSV is not in the repo.
      </Callout>
    </Section>
  );
}
