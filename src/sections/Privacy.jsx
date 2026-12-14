import data from "../data/results.json";
import { Section } from "../components/Section.jsx";
import { num, pct } from "../format.js";

export default function Privacy() {
  const { privacy: p, meta, samples } = data;
  return (
    <Section
      id="privacy"
      kicker="Task 1 · Privacy layer"
      title="Private by default, because the product is sold as privacy-safe"
      lede="AlikeAudience cites GDPR, CCPA and NAI membership. The published output therefore never contains a raw IP, a raw coordinate or the original user id."
      tone="alt"
    >
      <div className="grid three">
        <div className="card">
          <h3>1 · Pseudonymise the id</h3>
          <p>
            The user id becomes a salted SHA-256, shortened to 16 hex characters. The same user gets the same token inside one
            run, and the original cannot be read back without the salt, which belongs in a secret store.
          </p>
        </div>
        <div className="card">
          <h3>2 · Truncate the IP</h3>
          <p>
            IPv4 keeps its /24, IPv6 its /48. On this file that barely helps: {num(p.unique_ips)} addresses become{" "}
            {num(p.unique_ip_networks)} networks, because the addresses are effectively random. On real traffic, neighbours
            share a /24 and the step does its job.
          </p>
        </div>
        <div className="card">
          <h3>3 · k-anonymous location</h3>
          <p>
            Each point is snapped to a geohash cell (about 5 km). A cell with fewer than {p.k} users folds into its larger parent,
            and if it still has fewer than {p.k} it is suppressed, so no published location holds fewer than {p.k} people.
          </p>
        </div>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>What k = {p.k} did to the locations</h3>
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
              <dt>Cells actually published</dt>
              <dd>{num(p.final_cells)}</dd>
            </div>
            <div>
              <dt>Rows kept at full 5 km detail</dt>
              <dd>
                {num(p.rows_full_precision)} ({pct(p.rows_full_precision, meta.rows, 0)})
              </dd>
            </div>
            <div>
              <dt>Rows coarsened to a larger cell</dt>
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
          <p className="muted">
            Most rows had to be coarsened: with {num(meta.rows)} users spread over {num(p.geohash5_cells)} small cells, few cells reach 50. That is the
            real cost of k-anonymity, and it is why location precision belongs in the quality story.
          </p>
        </div>
        <div className="card warn-card">
          <h3>What I did not claim</h3>
          <p>
            k-anonymity on location alone is not full anonymisation: a device model plus a cell plus a time can still single someone
            out.
          </p>
          <p>
            For a production release I would add l-diversity checks on device and daypart, or move the activation into a clean room,
            as AURAR does inside the customer's own Snowflake account, so the raw rows never leave the client.
          </p>
          <p className="muted">
            The salt used here is a demo constant in the code. In production it would sit in a secret store and rotate, which also
            lets a user's token be retired.
          </p>
        </div>
      </div>

      <div className="card">
        <h3>What the published rows look like</h3>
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
                  <td><code>{s.user_hash.slice(0, 8)}…</code></td>
                  <td>{s.local_time}</td>
                  <td>{s.city}, {s.country}</td>
                  <td><code>{s.geo_cell}</code></td>
                  <td><code>{s.ip_network}</code></td>
                  <td>{s.device}</td>
                  <td>{s.score}</td>
                  <td>{s.flags.length ? s.flags.join(", ").replaceAll("_", " ") : "none"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted">
          Three clean rows and two flagged rows from the published Parquet, picked at random within each group. There is no raw IP, raw
          coordinate or original id anywhere in it.
        </p>
      </div>


    </Section>
  );
}
