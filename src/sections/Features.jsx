import data from "../data/results.json";
import { Section, Callout } from "../components/Section.jsx";
import { BarList, HourLines, Legend, Columns } from "../components/Charts.jsx";
import { num, pct } from "../format.js";

const dictionary = [
  ["country, city", "Reverse geocode of the coordinate", "Geo targeting at market and metro level", "All verticals"],
  ["location precision", "Decimal places plus how often the same point repeats", "Tells a buyer if a point is a GPS fix or a city centre", "Quality, pricing"],
  ["os, os_version", "User agent", "Recency of device, upgrade cycles", "Telecom, finance"],
  ["brand, model", "User agent model string", "Handset mix per market", "CPG, automotive"],
  ["price tier", "Model-name rules (premium, mid, budget)", "Stand-in for affluence", "Automotive, finance, travel"],
  ["in-app vs browser", "WebView and Safari tokens", "Where the signal was captured", "Ad-tech activation"],
  ["local hour, weekday", "UTC timestamp converted with the coordinate's time zone", "Daypart targeting", "Food delivery, travel, gaming"],
];

export default function Features() {
  const { devices, hours, meta } = data;
  const tierRows = ["premium", "mid", "budget", "apple", "non_phone", "unknown"]
    .filter((k) => devices.tier[k])
    .map((k) => ({ label: k.replace("_", "-"), value: devices.tier[k] }));
  const androidRows = Object.entries(devices.android_major).map(([k, v]) => ({
    label: `Android ${k}`,
    value: v,
    color: Number(k) <= 9 ? "var(--warn)" : "var(--accent)",
  }));
  const iosRows = Object.entries(devices.ios_major).map(([k, v]) => ({ label: `iOS ${k}`, value: v }));
  const peakUtc = hours.utc.indexOf(Math.max(...hours.utc));
  const peakLocal = hours.local.indexOf(Math.max(...hours.local));
  const lowLocal = hours.local.indexOf(Math.min(...hours.local));

  return (
    <Section
      id="features"
      kicker="Task 1 · Features they'd sell"
      title="Seven raw fields become audience attributes"
      lede="AlikeAudience sells segments, so each derived column is something a media buyer can target on. Nothing here needs a second data source: it is all derived from the five columns in the file."
    >
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Feature</th>
              <th>How it is derived</th>
              <th>Why a buyer cares</th>
              <th>Verticals</th>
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
          <h3>Time: converting to local time makes the pattern visible</h3>
          <HourLines
            label="Rows by hour of day, UTC versus local time"
            series={[
              { name: "UTC (as stored)", values: hours.utc, color: "var(--muted-line)", dashed: true },
              { name: "Local time", values: hours.local, color: "var(--accent)" },
            ]}
          />
          <Legend items={[{ name: "UTC (as stored)", color: "var(--muted-line)" }, { name: "Local time", color: "var(--accent)" }]} />
          <p className="muted">
            In UTC the file peaks at {String(peakUtc).padStart(2, "0")}:00, which means nothing across {meta.time_zones} time zones. In local
            time it is one smooth curve peaking at {String(peakLocal).padStart(2, "0")}:00 and bottoming out at{" "}
            {String(lowLocal).padStart(2, "0")}:00. That smoothness is also a quiet check that the time-zone step is right.
          </p>
        </div>
        <div className="card">
          <h3>Device: price tier</h3>
          <BarList rows={tierRows} label="Rows by device price tier" />
          <p className="muted">
            Tiers come from transparent model-name rules, for example Galaxy S and Note flagships and Pixel 6 or 7 are
            premium, Galaxy A0x and A1x, Nokia and Redmi are budget. {devices.in_app_pct}% of traffic is
            captured inside apps (WebView), which is typical of SDK-sourced signals.
          </p>
        </div>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>Android versions: amber marks Android 9 and older</h3>
          <Columns
            label="Rows by Android major version"
            bins={Object.entries(devices.android_major).map(([k, v]) => ({ label: k, value: v, color: Number(k) <= 9 ? "var(--warn)" : "var(--accent)" }))}
          />
          <p className="muted">
            {num(Object.entries(devices.android_major).filter(([k]) => Number(k) <= 9).reduce((a, [, v]) => a + v, 0))} rows run
            Android 9 or older, a ready-made segment for upgrade offers and financial-inclusion campaigns.
          </p>
        </div>
        <div className="card">
          <h3>iPhone is a small slice</h3>
          <BarList rows={iosRows} label="Rows by iOS major version" />
          <p className="muted">
            {num(devices.os.iOS)} iOS rows against {num(devices.os.Android)} Android: the feed is {pct(devices.os.Android, meta.rows, 0)}{" "}
            Android, so any premium audience is mostly premium Android, not iPhone.
          </p>
        </div>
      </div>

      <Callout title="Honest limit">
        The price tier is a heuristic, not a measurement. With a device database such as DeviceAtlas or 51Degrees it would
        become a lookup against real launch prices (see Task 2).
      </Callout>
    </Section>
  );
}
