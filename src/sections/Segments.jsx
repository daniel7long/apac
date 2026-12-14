import data from "../data/results.json";
import { Section, Callout } from "../components/Section.jsx";
import { num } from "../format.js";

export default function Segments() {
  const { segments, flags, devices } = data;
  const unroutable = flags.find((f) => f.key === "ip_unroutable");
  const top = Math.max(...segments.map((s) => s.raw));
  return (
    <Section
      id="segments"
      kicker="Task 1 · Example segments"
      title="Six segments built from the derived features"
      lede="Each is a rule over the features. Blue bars count rows after the row-level checks, orange bars after a stricter check on IPs and device models."
      tone="alt"
    >
      <div className="segments">
        {segments.map((s) => (
          <article key={s.name} className="card segment">
            <header>
              <h3>{s.name}</h3>
              <span className="chip">{s.vertical}</span>
            </header>
            <p className="rule">{s.rule}</p>
            <div className="dual">
              <div>
                <span className="dual-label">After row-level checks</span>
                <span className="dual-track">
                  <span style={{ width: `${(100 * s.usable) / top}%`, background: "var(--accent)" }} />
                </span>
                <b>{num(s.usable)}</b>
              </div>
              <div>
                <span className="dual-label">After strict IP and device checks</span>
                <span className="dual-track">
                  <span style={{ width: `${(100 * s.strict) / top}%`, background: "var(--orange)" }} />
                </span>
                <b>{num(s.strict)}</b>
              </div>
            </div>
            <p className="result">
              <b>Result:</b> {s.strict_dropped_pct}% of the segment fails the strict check.
            </p>
          </article>
        ))}
      </div>

      <Callout kind="warn" title="Conclusion">
        The two premium Android segments lose about 95% of their rows under the strict check. {devices.premium_us_variant_pct}% of
        premium-tier rows are US-carrier models (for example <code>SM-S908U</code>) seen in Asia, and {unroutable.pct}% of all IPs are
        not routable. These segments are not reliable until the data source is validated.
      </Callout>
      <p className="muted small">
        Counts are rows, and with one row per user, rows equal users. Segments overlap. All counts are after the k = 50 location rule.
      </p>
    </Section>
  );
}
