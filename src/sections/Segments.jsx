import data from "../data/results.json";
import { Section, Callout } from "../components/Section.jsx";
import { num, pct } from "../format.js";

export default function Segments() {
  const { segments } = data;
  const top = Math.max(...segments.map((s) => s.raw));
  return (
    <Section
      id="segments"
      kicker="Task 1 · Example audience segments"
      title="What the enriched data turns into"
      lede="Each segment is a rule over the derived features, tied to an industry vertical AlikeAudience already sells into. Two bars per segment: what the row-level gate lets through, and what would survive if a buyer also audited IPs and device models."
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
                <span className="dual-label">Deliverable now</span>
                <span className="dual-track">
                  <span style={{ width: `${(100 * s.deliverable) / top}%`, background: "var(--accent)" }} />
                </span>
                <b>{num(s.deliverable)}</b>
              </div>
              <div>
                <span className="dual-label">If IPs and models are audited</span>
                <span className="dual-track">
                  <span style={{ width: `${(100 * s.strict) / top}%`, background: "var(--warn)" }} />
                </span>
                <b>{num(s.strict)}</b>
              </div>
            </div>
            <p className="muted small">A strict buyer would lose {s.strict_dropped_pct}% of this segment.</p>
          </article>
        ))}
      </div>

      <Callout kind="warn" title="Read the amber bars carefully">
        The two premium Android segments lose about 95% of their audience under the strict view. {data.devices.premium_us_variant_pct}%
        of premium-tier rows are US-carrier model variants (for example <code>SM-S908U</code>) seen in Asia, and{" "}
        {data.flags.find((f) => f.key === "ip_unroutable").pct}% of all IPs are not routable. A premium segment built on these rows is exactly the
        kind a buyer would challenge, so I would raise it with the data provider before selling it. Counts are rows, and with one
        row per user, rows equal users.
      </Callout>
      <p className="muted">
        Sizes here are after the k-anonymity gate, so every location these segments could be broken down by holds at least 50
        users. Segment membership overlaps: a user can sit in several segments. Share of the whole file ranges from{" "}
        {pct(Math.min(...segments.map((s) => s.deliverable)), data.meta.rows)} to{" "}
        {pct(Math.max(...segments.map((s) => s.deliverable)), data.meta.rows)}.
      </p>
    </Section>
  );
}
