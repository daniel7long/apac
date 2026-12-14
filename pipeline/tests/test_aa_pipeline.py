import os
import sys

import pandas as pd
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import aa_pipeline as aa  # noqa: E402


# ---- coordinates -------------------------------------------------------

def test_lat_long_is_lon_then_lat():
    # file value is "longitude latitude"; Tokyo is lon 139.7, lat 35.7
    assert aa.parse_lat_long("139.96747 35.88585") == (35.88585, 139.96747)


@pytest.mark.parametrize("bad", ["", "abc def", "1 2 3", "200 10", "10 95", "0 0", None])
def test_lat_long_rejects_bad_values(bad):
    assert aa.parse_lat_long(bad) is None


def test_decimals_counts_max_precision():
    assert aa.decimals("106.81 -6.26") == 2
    assert aa.decimals("139.45677185 35.49718856") == 8
    assert aa.decimals("106 -6") == 0


# ---- IPs ---------------------------------------------------------------

@pytest.mark.parametrize("ip,expected", [
    ("8.8.8.8", ("v4", "public")),
    ("10.1.2.3", ("v4", "private")),
    ("192.168.0.9", ("v4", "private")),
    ("238.248.11.132", ("v4", "multicast")),
    ("127.0.0.1", ("v4", "reserved")),
    ("2001:4860:4860::8888", ("v6", "public")),
    ("ff02::1", ("v6", "multicast")),
    ("e8dd:f52e:11ee:eb07:de89:6a2a:fbc9:3454", ("v6", "reserved")),
    ("not-an-ip", ("invalid", "invalid")),
])
def test_classify_ip(ip, expected):
    assert aa.classify_ip(ip) == expected


def test_truncate_ip_keeps_network_only():
    assert aa.truncate_ip("193.202.180.160") == "193.202.180.0/24"
    assert aa.truncate_ip("2001:4860:4860:1:2:3:4:5") == "2001:4860:4860::/48"
    assert aa.truncate_ip("garbage") == ""


def test_hash_id_is_salted_and_stable():
    assert aa.hash_id("u1", "a") == aa.hash_id("u1", "a")
    assert aa.hash_id("u1", "a") != aa.hash_id("u1", "b")
    assert "u1" not in aa.hash_id("u1", "a")


# ---- user agents -------------------------------------------------------

UA_S22 = "Mozilla/5.0 (Linux; Android 13; SM-S908U Build/TP1A.220624.014; wv) AppleWebKit/537.36 Chrome/108 Mobile Safari/537.36"
UA_TIVO = "Mozilla/5.0 (Linux; Android 10; TiVo Stream 4K Build/QTT8; wv) AppleWebKit/537.36 Chrome/90 Mobile Safari/537.36"
UA_NOKIA = "Mozilla/5.0 (Linux; Android 10; Nokia C5 Endi Build/QP1A; wv) AppleWebKit/537.36 Chrome/108 Mobile Safari/537.36"
UA_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148"


def test_premium_android_in_app():
    d = aa.parse_user_agent(UA_S22)
    assert (d.os, d.os_major, d.brand, d.tier, d.kind, d.in_app) == ("Android", 13, "Samsung", "premium", "phone", True)
    assert d.us_variant is True  # SM-...U is the US model


def test_tv_box_is_non_phone():
    d = aa.parse_user_agent(UA_TIVO)
    assert d.kind == "tv_box" and d.tier == "non_phone"


def test_budget_phone():
    assert aa.parse_user_agent(UA_NOKIA).tier == "budget"


def test_iphone_in_app_when_no_safari_token():
    d = aa.parse_user_agent(UA_IPHONE)
    assert (d.os, d.os_major, d.tier, d.in_app) == ("iOS", 15, "apple", True)


@pytest.mark.parametrize("ua", ["", "   ", None, float("nan")])
def test_missing_user_agent(ua):
    d = aa.parse_user_agent(ua)
    assert d.os == "unknown" and d.tier == "unknown"


# ---- geo / privacy -----------------------------------------------------

def test_geohash_known_value():
    # classic reference: (57.64911, 10.40744) -> u4pruydqqvj
    assert aa.geohash(57.64911, 10.40744, 11) == "u4pruydqqvj"


def test_haversine_tokyo_osaka():
    assert 390 < aa.haversine_km(35.6762, 139.6503, 34.6937, 135.5023) < 410


def test_k_anonymise_merges_small_siblings_into_parent():
    cells = pd.Series(["abcde"] * 60 + ["abcdf"] * 30 + ["abcdg"] * 30)
    out = aa.k_anonymise(cells, k=50)
    assert set(out[:60]) == {"abcde"}            # big cell keeps full precision
    assert set(out[60:]) == {"abcd"}             # two 30-row siblings merge: 60 >= k


def test_k_anonymise_suppresses_cells_that_never_reach_k():
    cells = pd.Series(["abcde"] * 60 + ["abcdf"] * 3 + ["abcdg"] * 3 + ["zzzzz"] * 2)
    out = aa.k_anonymise(cells, k=50)
    # 6 rows share parent 'abcd' but never reach 50, and 'zzzzz' has 2: nothing below k is published
    assert set(out[60:]) == {"suppressed"}
    assert out.value_counts().drop("suppressed").min() >= 50


# ---- quality -----------------------------------------------------------

def test_quality_score_and_tiers():
    assert aa.quality_score({}) == 100
    assert aa.quality_score({"missing_user_agent": True}) == 60
    assert aa.quality_score({k: True for k in aa.FLAG_WEIGHTS}) == 100 - sum(aa.ROW_FLAG_WEIGHTS.values())
    assert aa.tier_of(100) == "high" and aa.tier_of(70) == "sellable" and aa.tier_of(69) == "low"


def test_feed_level_flags_do_not_change_a_rows_score():
    assert aa.quality_score({"ip_unroutable": True, "us_device_apac_geo": True}) == 100
    assert set(aa.FEED_FLAGS).isdisjoint(aa.ROW_FLAG_WEIGHTS)
