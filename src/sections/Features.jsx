import data from "../data/results.json";
import { Section, Callout } from "../components/Section.jsx";
import { BarList, HourLines, Legend, Columns } from "../components/Charts.jsx";
import { num, pct } from "../format.js";

const dictionary = [
  ["country, city", "Reverse geocode of the coordinate", "Market and metro-level geography"],
  ["location precision", "Decimal places and how often the point repeats", "Separates GPS-grade points from city centroids"],
  ["os, os version", "User agent", "Device recency"],
  ["brand, model", "User-agent model string", "Handset mix"],
  ["price tier", "Model-name rules (premium, mid, budget)", "Proxy for device cost"],
  ["in-app vs browser", "WebView and Safari tokens", "Capture context"],
  ["local hour, weekday", "UTC time plus the coordinate's time zone", "Daily activity pattern"],
];

export default function Features() {
  const { devices, hours, meta } = data;
  const tierRows = ["premium", "mid", "budget", "apple", "non_phone", "unknown"]
    .filter((k) => devices.tier[k])
    .map((k) => ({ label: k.replace("_", "-"), value: devices.tier[k] }));
  const iosRows = Object.entries(devices.ios_major).map(([k, v]) => ({ label: `iOS ${k}`, value: v }));
  const old = Object.entries(devices.android_major)
    .filter(([k]) => Number(k) <= 9)
    .reduce((a, [, v]) => a + v, 0);
  const hh = (i) => String(i).padStart(2, "0");
  const peakUtc = hours.utc.indexOf(Math.max(...hours.utc));
  const peakLocal = hours.local.indexOf(Math.max(...hours.local));
  const lowLocal = hours.local.indexOf(Math.min(...hours.local));

  return (
    <Section
      id="features"
      kicker="Task 1 · Derived features"
      title="Seven features come from the five raw columns"
      lede="No external data is used."
    >
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Feature</th>
              <th>Derived from</th>
              <th>Analytic use</th>
            </tr>
          </thead>
          <tbody>
            {dictionary.map((r) => (
              <tr key={r[0]}>
                {r.map((c, i) => (
                  <td key={i}>{i === 0 ? <code>{c}</code> : c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>Local time reveals the daily pattern</h3>
          <HourLines
            label="Rows by hour of day, UTC versus local time"
            series={[
              { name: "UTC (as stored)", values: hours.utc, color: "var(--line-strong)", dashed: true },
              { name: "Local time", values: hours.local, color: "var(--accent)" },
            ]}
          />
          <Legend items={[{ name: "UTC (as stored)", color: "var(--line-strong)" }, { name: "Local time", color: "var(--accent)" }]} />
          <p className="result">
            <b>Result:</b> UTC peaks at {hh(peakUtc)}:00 but spans {meta.time_zones} time zones. In local time one smooth curve peaks
            at {hh(peakLocal)}:00 and bottoms out at {hh(lowLocal)}:00, which also supports the time-zone step.
          </p>
        </div>
        <div className="card">
          <h3>Device price tier</h3>
          <BarList rows={tierRows} label="Rows by device price tier" />
          <p className="result">
            <b>Result:</b> mid-range phones dominate. Tiers come from model-name rules, and {devices.in_app_pct}% of rows are captured in
            in-app WebViews.
          </p>
        </div>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>Android version (orange: 9 or older)</h3>
          <Columns
            label="Rows by Android major version"
            bins={Object.entries(devices.android_major).map(([k, v]) => ({
              label: k,
              value: v,
              color: Number(k) <= 9 ? "var(--orange)" : "var(--accent)",
            }))}
          />
          <p className="result">
            <b>Result:</b> {num(old)} rows run Android 9 or older.
          </p>
        </div>
        <div className="card">
          <h3>iOS version</h3>
          <BarList rows={iosRows} label="Rows by iOS major version" />
          <p className="result">
            <b>Result:</b> {num(devices.os.iOS)} iOS rows against {num(devices.os.Android)} Android: the feed is{" "}
            {pct(devices.os.Android, meta.rows, 0)} Android.
          </p>
        </div>
      </div>

      <Callout title="Limit">
        Price tier is a heuristic. A device database such as DeviceAtlas would replace it with a lookup of real launch prices.
      </Callout>
    </Section>
  );
}
