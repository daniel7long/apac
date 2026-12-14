import data from "../data/results.json";
import { Section } from "../components/Section.jsx";
import { num, pct } from "../format.js";

export default function Privacy() {
  const { privacy: p, meta, samples } = data;
  return (
    <Section
      id="privacy"
      kicker="Task 1 · Privacy"
      title="Published rows carry no raw IP, coordinate or user id"
      lede="Three steps run before any output is written."
      tone="alt"
    >
      <div className="grid three">
        <div className="card">
          <h3>1 · Pseudonymise the id</h3>
          <p>Salted SHA-256 of the user id, shortened to 16 hex characters.</p>
        </div>
        <div className="card">
          <h3>2 · Truncate the IP</h3>
          <p>
            IPv4 keeps its /24 and IPv6 its /48. Here it barely helps ({num(p.unique_ips)} addresses become {num(p.unique_ip_networks)}{" "}
            networks) because the addresses are effectively random.
          </p>
        </div>
        <div className="card">
          <h3>3 · k-anonymous location</h3>
          <p>
            Points snap to a 5 km geohash cell. A cell under {p.k} users merges into a larger parent, or is suppressed if it still has
            under {p.k}.
          </p>
        </div>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>Effect of k = {p.k}</h3>
          <dl className="kv">
            <div>
              <dt>Distinct raw coordinates</dt>
              <dd>{num(p.raw_coordinates)}</dd>
            </div>
            <div>
              <dt>Distinct 5 km cells</dt>
              <dd>{num(p.geohash5_cells)}</dd>
            </div>
            <div>
              <dt>Cells published</dt>
              <dd>{num(p.final_cells)}</dd>
            </div>
            <div>
              <dt>Rows at full 5 km detail</dt>
              <dd>
                {num(p.rows_full_precision)} ({pct(p.rows_full_precision, meta.rows, 0)})
              </dd>
            </div>
            <div>
              <dt>Rows coarsened</dt>
              <dd>
                {num(p.rows_coarsened)} ({pct(p.rows_coarsened, meta.rows, 0)})
              </dd>
            </div>
            <div>
              <dt>Rows suppressed</dt>
              <dd>
                {num(p.rows_suppressed)} ({pct(p.rows_suppressed, meta.rows, 2)})
              </dd>
            </div>
            <div>
              <dt>Smallest published cell</dt>
              <dd>{p.min_users_in_cell} users</dd>
            </div>
          </dl>
          <p className="result">
            <b>Result:</b> with {num(p.geohash5_cells)} small cells, few reach {p.k} users, so most rows lose location precision. That is
            the cost of k-anonymity.
          </p>
        </div>
        <div className="card warn-card">
          <h3>Limits</h3>
          <ul className="plain">
            <li>Location k-anonymity alone is not full anonymisation: device model, cell and time can still single someone out.</li>
            <li>Next step: l-diversity checks on device and daypart, or analysis inside a clean room.</li>
            <li>The salt here is a demo constant. Production needs a secret store.</li>
          </ul>
        </div>
      </div>

      <div className="card">
        <h3>Published rows</h3>
        <div className="table-wrap">
          <table className="table compact">
            <thead>
              <tr>
                <th>user</th>
                <th>local time</th>
                <th>place</th>
                <th>cell</th>
                <th>IP network</th>
                <th>device</th>
                <th>score</th>
                <th>row-level flags</th>
              </tr>
            </thead>
            <tbody>
              {samples.map((s) => (
                <tr key={s.user_hash}>
                  <td>
                    <code>{s.user_hash.slice(0, 8)}…</code>
                  </td>
                  <td>{s.local_time}</td>
                  <td>
                    {s.city}, {s.country}
                  </td>
                  <td>
                    <code>{s.geo_cell}</code>
                  </td>
                  <td>
                    <code>{s.ip_network}</code>
                  </td>
                  <td>{s.device}</td>
                  <td>{s.score}</td>
                  <td>{s.flags.length ? s.flags.join(", ").replaceAll("_", " ") : "none"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">Three clean and two flagged rows, picked at random within each group.</p>
      </div>
    </Section>
  );
}
