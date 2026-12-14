"""Run the pipeline end to end.

    python -I pipeline/run.py /path/to/alikeaudience_data_test.csv

Writes:
  pipeline/out/clean/            Parquet, partitioned by country and date (git-ignored)
  src/data/results.json          Aggregates only (no user-level rows) for the website
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy as np
import pandas as pd

import aa_pipeline as aa

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALT = "alikeaudience-skill-test"  # demo salt; in production this lives in a secret store
K = 50
CENTROID_MIN_REPEAT = 20

COUNTRY = {"ID": "Indonesia", "JP": "Japan", "KR": "South Korea", "VN": "Vietnam", "TH": "Thailand",
           "MY": "Malaysia", "PH": "Philippines", "TW": "Taiwan", "HK": "Hong Kong", "AU": "Australia",
           "SG": "Singapore", "KH": "Cambodia", "LA": "Laos", "MM": "Myanmar", "BN": "Brunei",
           "TL": "Timor-Leste", "CN": "China", "PG": "Papua New Guinea", "MO": "Macao", "KP": "North Korea",
           "IN": "India", "BD": "Bangladesh", "RU": "Russia"}


def log(msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def load(path: str) -> pd.DataFrame:
    df = pd.read_csv(path, dtype=str, keep_default_na=False)
    return df


def enrich(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    stats: dict = {"rows_in": len(df)}

    # 1. coordinates ('lon lat' -> lat, lon)
    parsed = df["lat_long"].map(aa.parse_lat_long)
    ok = parsed.notna()
    stats["bad_coordinates"] = int((~ok).sum())
    df = df[ok].copy()
    df["lat"] = parsed[ok].map(lambda t: t[0])
    df["lon"] = parsed[ok].map(lambda t: t[1])
    df["coord_decimals"] = df["lat_long"].map(aa.decimals)
    df["coord_repeats"] = df.groupby("lat_long")["lat_long"].transform("size")

    # 2. timestamps
    df["ts"] = pd.to_datetime(df["timestamp"], utc=True, errors="coerce")
    stats["bad_timestamps"] = int(df["ts"].isna().sum())
    df = df[df["ts"].notna()].copy()
    df["ts_collision"] = df.groupby("timestamp")["timestamp"].transform("size") > 1

    # 3. IPs
    ip = df["ip_address"].map(aa.classify_ip)
    df["ip_family"] = ip.map(lambda t: t[0])
    df["ip_class"] = ip.map(lambda t: t[1])
    df["ip_network"] = df["ip_address"].map(aa.truncate_ip)

    # 4. user agents (parse each distinct string once)
    uniq = df["user_agent"].drop_duplicates()
    parsed_ua = {u: aa.parse_user_agent(u) for u in uniq}
    for field in ("os", "os_major", "model", "brand", "kind", "in_app", "tier", "us_variant"):
        df[field] = df["user_agent"].map(lambda u, f=field: getattr(parsed_ua[u], f))
    df["missing_ua"] = df["user_agent"].str.strip().eq("")

    # 5. offline reverse geocoding + nearest-place distance (once per distinct coordinate)
    import reverse_geocoder as rg
    pts = df[["lat", "lon", "lat_long"]].drop_duplicates("lat_long")
    log(f"reverse-geocoding {len(pts):,} distinct coordinates")
    res = rg.search(list(zip(pts["lat"], pts["lon"])), mode=1)
    geo = pd.DataFrame({
        "lat_long": pts["lat_long"].values,
        "country": [r["cc"] for r in res],
        "city": [r["name"] for r in res],
        "admin1": [r["admin1"] for r in res],
        "place_km": [aa.haversine_km(a, b, float(r["lat"]), float(r["lon"]))
                     for a, b, r in zip(pts["lat"], pts["lon"], res)],
    })
    df = df.merge(geo, on="lat_long", how="left")

    # 6. local time via timezone of the coordinate
    from timezonefinder import TimezoneFinder
    tf = TimezoneFinder()
    log("resolving time zones")
    tzmap = {k: tf.timezone_at(lat=la, lng=lo) or "UTC"
             for k, la, lo in zip(pts["lat_long"], pts["lat"], pts["lon"])}
    df["tz"] = df["lat_long"].map(tzmap)
    local = pd.Series(pd.NaT, index=df.index, dtype="datetime64[ns]")
    for tz, idx in df.groupby("tz").groups.items():
        local.loc[idx] = df.loc[idx, "ts"].dt.tz_convert(tz).dt.tz_localize(None)
    df["local_ts"] = local
    df["local_hour"] = df["local_ts"].dt.hour
    df["local_dow"] = df["local_ts"].dt.dayofweek
    df["date"] = df["local_ts"].dt.strftime("%Y-%m-%d")

    # 7. quality flags + score
    df["f_missing_user_agent"] = df["missing_ua"]
    df["f_ip_unroutable"] = df["ip_class"].isin(["multicast", "reserved", "invalid"])
    df["f_ip_private"] = df["ip_class"].eq("private")
    df["f_us_device_apac_geo"] = df["us_variant"].astype(bool)
    df["f_far_from_place"] = df["place_km"] > 100
    df["f_centroid_coordinate"] = (df["coord_decimals"] <= 2) & (df["coord_repeats"] >= CENTROID_MIN_REPEAT)
    df["f_non_phone_device"] = df["tier"].eq("non_phone")
    flag_cols = [f"f_{k}" for k in aa.FLAG_WEIGHTS]
    df["score"] = [aa.quality_score({k: bool(r[i]) for i, k in enumerate(aa.FLAG_WEIGHTS)})
                   for r in df[flag_cols].itertuples(index=False, name=None)]
    df["any_row_flag"] = df[[f"f_{k}" for k in aa.ROW_FLAG_WEIGHTS]].any(axis=1)
    df["quality_tier"] = df["score"].map(aa.tier_of)
    df["sellable"] = df["score"] >= aa.SELLABLE_MIN

    # 8. privacy layer
    df["geohash5"] = [aa.geohash(a, b, 5) for a, b in zip(df["lat"], df["lon"])]
    df["geo_cell"] = aa.k_anonymise(df["geohash5"], K)
    df["user_hash"] = df["user_id"].map(lambda v: aa.hash_id(v, SALT))
    return df, stats


def segments(df: pd.DataFrame) -> list[dict]:
    def near(lat, lon, km):
        la, lo = np.radians(df["lat"].values), np.radians(df["lon"].values)
        p1, p2 = np.radians(lat), np.radians(lon)
        a = np.sin((la - p1) / 2) ** 2 + np.cos(p1) * np.cos(la) * np.sin((lo - p2) / 2) ** 2
        return pd.Series(2 * 6371.0088 * np.arcsin(np.sqrt(a)) <= km, index=df.index)

    phone = df["kind"].eq("phone")
    sea = df["country"].isin(["ID", "PH", "VN", "TH", "MY"])
    defs = [
        ("Premium Android, Greater Jakarta", "Automotive · Finance",
         "Android phone, premium model tier, within 60 km of Jakarta",
         phone & df["os"].eq("Android") & df["tier"].eq("premium") & near(-6.2088, 106.8456, 60)),
        ("Evening mobile users, Tokyo", "Travel · CPG",
         "Phone seen 18:00-23:59 local time, within 50 km of central Tokyo",
         phone & df["local_hour"].between(18, 23) & near(35.6762, 139.6503, 50)),
        ("iPhone users, East and Southeast Asia", "Finance · Travel · Automotive",
         "iOS phone, any country in the feed",
         phone & df["os"].eq("iOS")),
        ("Outdated Android (9 or older), SE Asia", "Telecom upgrades · Financial inclusion",
         "Android 9 or older in ID, PH, VN, TH, MY",
         phone & df["os"].eq("Android") & (df["os_major"] <= 9) & sea),
        ("Premium Android, Greater Seoul", "Automotive · Finance",
         "Android phone, premium tier, within 60 km of Seoul",
         phone & df["os"].eq("Android") & df["tier"].eq("premium") & near(37.5665, 126.9780, 60)),
        ("Late-night active (23:00-04:59 local)", "Food delivery · Gaming · CPG",
         "Phone active between 23:00 and 04:59 local time",
         phone & (df["local_hour"].ge(23) | df["local_hour"].le(4))),
    ]
    out = []
    for name, vertical, rule, mask in defs:
        m = mask.fillna(False)
        ok = m & df["sellable"] & df["geo_cell"].ne("suppressed")
        strict = ok & ~df["f_ip_unroutable"] & ~df["f_us_device_apac_geo"]
        out.append({"name": name, "vertical": vertical, "rule": rule,
                    "raw": int(m.sum()), "deliverable": int(ok.sum()), "strict": int(strict.sum()),
                    "dropped_pct": round(100 * (1 - ok.sum() / max(m.sum(), 1)), 1),
                    "strict_dropped_pct": round(100 * (1 - strict.sum() / max(m.sum(), 1)), 1)})
    return out


def aggregates(df: pd.DataFrame, stats: dict) -> dict:
    n = len(df)
    flags = []
    labels = {
        "missing_user_agent": "Missing user agent",
        "ip_unroutable": "IP address is not publicly routable (multicast / reserved)",
        "ip_private": "Private-range IP address",
        "us_device_apac_geo": "US-carrier device model seen in Asia-Pacific",
        "far_from_place": "Coordinate over 100 km from any populated place",
        "centroid_coordinate": "Low-precision, heavily repeated coordinate (city centroid)",
        "non_phone_device": "Non-phone device (TV box, tablet, desktop)",
    }
    for k, w in aa.FLAG_WEIGHTS.items():
        c = int(df[f"f_{k}"].sum())
        flags.append({"key": k, "label": labels[k], "weight": w, "rows": c, "pct": round(100 * c / n, 2),
                      "scope": "feed" if k in aa.FEED_FLAGS else "row"})
    any_flag = int(df["any_row_flag"].sum())

    tier_counts = df["quality_tier"].value_counts().to_dict()
    score_hist = np.histogram(df["score"], bins=[0, 20, 40, 60, 70, 80, 90, 101])[0].tolist()

    # market coverage
    market = []
    for cc, g in df.groupby("country"):
        if len(g) < 100:
            continue
        hours = g["local_hour"].value_counts().reindex(range(24), fill_value=0)
        market.append({
            "code": cc, "name": COUNTRY.get(cc, cc), "rows": int(len(g)), "share": round(100 * len(g) / n, 1),
            "ios_pct": round(100 * (g["os"] == "iOS").mean(), 1),
            "premium_pct": round(100 * (g["tier"] == "premium").mean(), 1),
            "budget_pct": round(100 * (g["tier"] == "budget").mean(), 1),
            "sellable_pct": round(100 * g["sellable"].mean(), 1),
            "top_cities": [{"city": c, "rows": int(v)} for c, v in g["city"].value_counts().head(3).items()],
            "peak_local_hour": int(hours.idxmax()),
            "hours": hours.astype(int).tolist(),
        })
    market.sort(key=lambda r: -r["rows"])

    grid = (df.assign(la=np.floor(df["lat"]).astype(int), lo=np.floor(df["lon"]).astype(int))
              .groupby(["la", "lo"]).agg(rows=("lat", "size"), sellable=("sellable", "mean")).reset_index())
    grid = grid[grid["rows"] >= 20]

    utc_hours = df["ts"].dt.hour.value_counts().reindex(range(24), fill_value=0).astype(int).tolist()
    local_hours = df["local_hour"].value_counts().reindex(range(24), fill_value=0).astype(int).tolist()

    os_mix = df["os"].value_counts().to_dict()
    android = df[df["os"] == "Android"]["os_major"].dropna().astype(int).value_counts().sort_index()
    ios = df[df["os"] == "iOS"]["os_major"].dropna().astype(int).value_counts().sort_index()
    tier_mix = df["tier"].value_counts().to_dict()
    brand_mix = df[df["kind"] == "phone"]["brand"].value_counts().head(8).to_dict()
    kind_mix = df["kind"].value_counts().to_dict()

    # privacy
    uniq_ips = int(df["ip_address"].nunique())
    uniq_nets = int(df["ip_network"].nunique())
    cells5 = df["geohash5"].nunique()
    final_cells = df["geo_cell"].nunique()
    kept_prec5 = int((df["geo_cell"].str.len() == 5).sum())
    coarsened = int(((df["geo_cell"].str.len() < 5) & (df["geo_cell"] != "suppressed")).sum())
    suppressed = int((df["geo_cell"] == "suppressed").sum())
    min_cell = int(df.loc[df["geo_cell"] != "suppressed", "geo_cell"].value_counts().min())

    # 3 clean rows and 2 flagged rows, so the published sample also shows what a lower score looks like
    sample = pd.concat([df[df["score"] == 100].sample(3, random_state=7), df[df["score"] < 100].sample(2, random_state=7)])
    samples = [{
        "user_hash": r.user_hash, "local_time": r.local_ts.strftime("%Y-%m-%d %H:%M"),
        "country": r.country, "city": r.city, "geo_cell": r.geo_cell, "ip_network": r.ip_network,
        "device": f"{r.brand} {r.model}".strip() or "unknown", "os": f"{r.os} {int(r.os_major) if pd.notna(r.os_major) else ''}".strip(),
        "tier": r.tier, "score": int(r.score),
        "flags": [k for k in aa.ROW_FLAG_WEIGHTS if getattr(r, f"f_{k}")],
    } for r in sample.itertuples()]

    funnel = [
        {"step": "Raw rows", "rows": stats["rows_in"]},
        {"step": "Valid coordinates and timestamps", "rows": n},
        {"step": "Has a user agent", "rows": int((~df["missing_ua"]).sum())},
        {"step": "Quality score at least 70 (sellable)", "rows": int(df["sellable"].sum())},
        {"step": "Geo cell holds at least 50 users (k-anonymous)", "rows": int((df["sellable"] & (df["geo_cell"] != "suppressed")).sum())},
    ]

    return {
        "meta": {
            "rows": n, "unique_users": int(df["user_id"].nunique()), "window": [df["ts"].min().strftime("%Y-%m-%d"), df["ts"].max().strftime("%Y-%m-%d")],
            "countries": len(market), "time_zones": int(df["tz"].nunique()), "k": K, "sellable_min": aa.SELLABLE_MIN,
            "ts_collision_rows": int(df["ts_collision"].sum()),
            "max_rows_same_second": int(df.groupby("timestamp").size().max()),
            "coordinate_decimals": {str(k): int(v) for k, v in df["coord_decimals"].value_counts().sort_index().items()},
            "distinct_coordinates": int(df["lat_long"].nunique()),
            "top_repeated_coordinate": {"value": df["lat_long"].value_counts().index[0], "rows": int(df["lat_long"].value_counts().iloc[0])},
        },
        "funnel": funnel,
        "flags": flags, "rows_with_any_flag": any_flag,
        "rows_fully_clean": int((~df[[f"f_{k}" for k in aa.FLAG_WEIGHTS]].any(axis=1)).sum()),
        "rows_strict_ok": int((df["sellable"] & ~df["f_ip_unroutable"] & ~df["f_us_device_apac_geo"]).sum()),
        "tiers": {k: int(v) for k, v in tier_counts.items()},
        "score_hist": {"bins": ["0-19", "20-39", "40-59", "60-69", "70-79", "80-89", "90-100"], "rows": score_hist},
        "market": market, "market_other_rows": int(n - sum(m["rows"] for m in market)),
        "grid": [{"la": int(r.la), "lo": int(r.lo), "rows": int(r.rows), "sellable": round(float(r.sellable), 2)} for r in grid.itertuples()],
        "hours": {"utc": utc_hours, "local": local_hours},
        "devices": {"os": os_mix, "tier": tier_mix, "brand": brand_mix, "kind": kind_mix,
                    "in_app_pct": round(100 * float(df["in_app"].astype(bool).mean()), 1),
                    "premium_us_variant_pct": round(100 * float(df.loc[df["tier"] == "premium", "us_variant"].astype(bool).mean()), 1),
                    "samsung_us_variant_pct": round(100 * float(df.loc[(df["brand"] == "Samsung") & (df["os"] == "Android"), "us_variant"].astype(bool).mean()), 1),
                    "android_major": {str(k): int(v) for k, v in android.items()},
                    "ios_major": {str(k): int(v) for k, v in ios.items()}},
        "segments": segments(df),
        "privacy": {
            "k": K, "unique_ips": uniq_ips, "unique_ip_networks": uniq_nets,
            "raw_coordinates": int(df["lat_long"].nunique()), "geohash5_cells": int(cells5), "final_cells": int(final_cells),
            "rows_full_precision": kept_prec5, "rows_coarsened": coarsened, "rows_suppressed": suppressed,
            "min_users_in_cell": min_cell,
        },
        "samples": samples,
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("csv")
    ap.add_argument("--json", default=os.path.join(ROOT, "src", "data", "results.json"))
    ap.add_argument("--parquet", default=os.path.join(ROOT, "pipeline", "out", "clean"))
    a = ap.parse_args()

    log("loading")
    raw = load(a.csv)
    df, stats = enrich(raw)
    log(f"enriched {len(df):,} rows")

    out = aggregates(df, stats)
    os.makedirs(os.path.dirname(a.json), exist_ok=True)
    with open(a.json, "w") as fh:
        json.dump(out, fh, indent=1)
    log(f"wrote {a.json}")

    # user-level output: hashed id, truncated IP, k-anonymous cell only. No raw IP, no raw coordinates.
    keep = ["user_hash", "local_ts", "date", "country", "city", "geo_cell", "ip_network", "os", "os_major",
            "brand", "model", "kind", "tier", "in_app", "local_hour", "score", "quality_tier", "sellable"]
    clean = df[keep].copy()
    clean["os_major"] = clean["os_major"].astype("Int64")
    clean["in_app"] = clean["in_app"].astype(bool)
    os.makedirs(a.parquet, exist_ok=True)
    clean.to_parquet(a.parquet, partition_cols=["country", "date"], index=False)
    log(f"wrote parquet to {a.parquet}")


if __name__ == "__main__":
    main()
