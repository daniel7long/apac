"""AlikeAudience data-test pipeline.

Raw rows (user_id, timestamp, lat_long, ip_address, user_agent) go in.
Clean, enriched, quality-scored, privacy-safe rows come out.

Every step is a small pure function so it can be unit-tested.
"""
from __future__ import annotations

import hashlib
import ipaddress
import math
import re
from dataclasses import dataclass

import pandas as pd

# ----------------------------------------------------------------- parsing

def parse_lat_long(value: str) -> tuple[float, float] | None:
    """The file stores 'longitude latitude' (x y), NOT lat/long. Return (lat, lon)."""
    try:
        a, b = str(value).split()
        lon, lat = float(a), float(b)
    except (ValueError, AttributeError):
        return None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180) or (lat == 0 and lon == 0):
        return None
    return lat, lon


def decimals(value: str) -> int:
    """Max number of decimals across the two coordinate strings (precision proxy)."""
    try:
        return max(len(p.split(".")[1]) if "." in p else 0 for p in str(value).split())
    except Exception:
        return 0


def classify_ip(value: str) -> tuple[str, str]:
    """Return (family, class). class: public | private | multicast | reserved | invalid."""
    try:
        ip = ipaddress.ip_address(str(value))
    except ValueError:
        return "invalid", "invalid"
    fam = f"v{ip.version}"
    if ip.is_multicast:
        return fam, "multicast"
    # IANA-reserved / unallocated space (e.g. 240.0.0.0/4, e000::/4) is still "global" to
    # Python's is_global, but no real client can have it, so check it first.
    if ip.is_reserved and not ip.is_private:
        return fam, "reserved"
    if ip.is_private and not ip.is_global:
        # Python lumps loopback/link-local/documentation in here too
        if ip.is_loopback or ip.is_link_local or ip.is_unspecified:
            return fam, "reserved"
        return fam, "private"
    if ip.is_global:
        return fam, "public"
    return fam, "reserved"


def truncate_ip(value: str) -> str:
    """Privacy: keep only the network part (IPv4 /24, IPv6 /48)."""
    try:
        ip = ipaddress.ip_address(str(value))
    except ValueError:
        return ""
    prefix = 24 if ip.version == 4 else 48
    return str(ipaddress.ip_network(f"{ip}/{prefix}", strict=False))


def hash_id(value: str, salt: str) -> str:
    return hashlib.sha256((salt + str(value)).encode()).hexdigest()[:16]


# ------------------------------------------------------------ user agents

TV_WORDS = re.compile(
    r"TV|TiVo|Stream|SHIELD|AFT[A-Z]|MIBOX|BRAVIA|BOX|Roku|Chromecast|stick",
    re.I,
)
# Samsung / carrier model suffixes that exist only on US-market variants
US_SAMSUNG = re.compile(r"^SM-[A-Z]\d{3,4}(U1?|V|W|A|T|P)$")
US_ONLY_NAMES = re.compile(r"^(moto g (pure|stylus|power \(202\d)|Revvl|TMAF|TMRVL|Schok)", re.I)

PREMIUM = re.compile(
    r"^(SM-S9\d\d|SM-G99\d|SM-G98\d|SM-G97\d|SM-G96\d|SM-N9[6-9]\d|SM-F\d+|Pixel [67]( Pro)?$|OnePlus|ONEPLUS)",
)
BUDGET = re.compile(
    r"^(SM-A0\d\d|SM-A1\d\d|moto g (pure|play|power|\(7)|moto e|Nokia|Redmi|Infinix|Tecno|TECNO|Revvl|Schok|Lenovo)",
    re.I,
)
BRAND_BY_PREFIX = [
    (r"^SM-|^Samsung", "Samsung"), (r"^moto|^motorola", "Motorola"), (r"^Pixel|^Nexus", "Google"),
    (r"^LM-|^LG|^LML|^LGL", "LG"), (r"^Nokia", "Nokia"), (r"^Redmi|^M\d{4}|^MI ", "Xiaomi"),
    (r"^CPH", "OPPO"), (r"^RMX", "realme"), (r"^V\d{4}|^vivo", "vivo"), (r"^DE\d{4}|^OnePlus|^BE\d{4}|^EC\d{4}", "OnePlus"),
    (r"^Infinix", "Infinix"), (r"^TECNO|^Tecno", "Tecno"), (r"^Revvl|^TMRVL|^TMAF", "T-Mobile"),
    (r"^Lenovo", "Lenovo"), (r"^SHIELD", "NVIDIA"),
]


@dataclass
class Device:
    os: str            # Android | iOS | macOS | other | unknown
    os_major: int | None
    model: str
    brand: str
    kind: str          # phone | tablet | tv_box | desktop | unknown
    in_app: bool       # Android WebView / iOS in-app
    tier: str          # premium | mid | budget | apple | non_phone | unknown
    us_variant: bool


def parse_user_agent(ua: str | float | None) -> Device:
    ua = "" if ua is None or (isinstance(ua, float) and math.isnan(ua)) else str(ua)
    if not ua.strip():
        return Device("unknown", None, "", "", "unknown", False, "unknown", False)

    m = re.search(r"Android ([\d.]+); ([^;)]+?)(?: Build|;|\))", ua)
    if m:
        major = int(m.group(1).split(".")[0])
        model = m.group(2).strip()
        brand = next((b for p, b in BRAND_BY_PREFIX if re.search(p, model)), "Other")
        in_app = "; wv" in ua
        if TV_WORDS.search(model):
            kind, tier = "tv_box", "non_phone"
        elif model.startswith("SM-T") or re.search(r"Tab|Pad", model):
            kind, tier = "tablet", "non_phone"
        else:
            kind = "phone"
            tier = "premium" if PREMIUM.search(model) else "budget" if BUDGET.search(model) else "mid"
        us = bool(US_SAMSUNG.match(model) or US_ONLY_NAMES.search(model))
        return Device("Android", major, model, brand, kind, in_app, tier, us)

    m = re.search(r"(iPhone|iPad).*?OS ([\d_]+)", ua)
    if m:
        kind = "tablet" if m.group(1) == "iPad" else "phone"
        tier = "non_phone" if kind == "tablet" else "apple"
        return Device("iOS", int(m.group(2).split("_")[0]), m.group(1), "Apple", kind,
                      "Safari" not in ua, tier, False)
    if re.search(r"iphone", ua, re.I):  # SDK-style agent strings
        return Device("iOS", None, "iPhone", "Apple", "phone", True, "apple", False)
    if "Macintosh" in ua or "Windows" in ua:
        return Device("macOS" if "Macintosh" in ua else "Windows", None, "", "", "desktop", False, "non_phone", False)
    return Device("other", None, "", "", "unknown", False, "unknown", False)


# ------------------------------------------------------------------ geo

_B32 = "0123456789bcdefghjkmnpqrstuvwxyz"


def geohash(lat: float, lon: float, precision: int = 5) -> str:
    lat_i, lon_i = (-90.0, 90.0), (-180.0, 180.0)
    out, bits, bit, even = [], 0, 0, True
    while len(out) < precision:
        rng, val = (lon_i, lon) if even else (lat_i, lat)
        mid = (rng[0] + rng[1]) / 2
        if val >= mid:
            bits = (bits << 1) | 1
            rng = (mid, rng[1])
        else:
            bits <<= 1
            rng = (rng[0], mid)
        if even:
            lon_i = rng
        else:
            lat_i = rng
        even = not even
        bit += 1
        if bit == 5:
            out.append(_B32[bits])
            bits, bit = 0, 0
    return "".join(out)


def haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0088
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def k_anonymise(cells: pd.Series, k: int) -> pd.Series:
    """Replace a geohash with its shorter parent until its cell holds >= k rows.

    Cells that never reach k even at precision 2 become 'suppressed'."""
    out = cells.copy()
    for prec in range(int(cells.str.len().max()), 1, -1):
        cur = out.where(out.str.len() == prec)
        counts = cur.map(cur.value_counts())
        small = cur.notna() & (counts < k)
        out = out.mask(small, out.str[: prec - 1])
    final = out.map(out.value_counts())
    return out.mask(final < k, "suppressed")


# ------------------------------------------------------------- quality

# Row-level flags: each one says something about a single row, so each one costs points.
ROW_FLAG_WEIGHTS = {
    "missing_user_agent": 40,
    "ip_private": 15,           # RFC1918 etc: server saw an internal address
    "far_from_place": 20,       # coordinate > 100 km from any populated place
    "centroid_coordinate": 10,  # low precision AND heavily repeated
    "non_phone_device": 10,     # TV box / tablet / desktop in a mobile audience feed
}
# Feed-level flags: they fire on a large share of ALL rows, so they describe the supplier,
# not the row. We report them and raise them with the data provider; they cost no points
# (a score that drops half the file for one shared property has no information in it).
FEED_FLAGS = ("ip_unroutable", "us_device_apac_geo")
FLAG_WEIGHTS = {**ROW_FLAG_WEIGHTS, **{k: 0 for k in FEED_FLAGS}}
SELLABLE_MIN = 70


def quality_score(flags: dict[str, bool]) -> int:
    return max(0, 100 - sum(w for f, w in ROW_FLAG_WEIGHTS.items() if flags.get(f)))


def tier_of(score: int) -> str:
    return "high" if score >= 85 else "sellable" if score >= SELLABLE_MIN else "low"
