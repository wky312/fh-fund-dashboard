"""引擎資料檢查：執行即斷言，失敗非 0 結束。"""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUB = ROOT / "public/data"
uni = json.load(open(ROOT / "data/fund_universe.json", encoding="utf-8"))
F = uni["funds"]


def nav(fid):
    return json.load(open(PUB / f"nav/{fid}.json"))


for fid, m in F.items():
    if m["url_kind"] == "fund":
        s = m["settle_days"]
        assert isinstance(s, int) and 1 <= s <= 10, f"{fid} settle_days={s}"
    else:
        assert m["settle_days"] is None, f"{fid} settle_days should be null"
    assert m["distributing"] == (m["ec312"] != 2), f"{fid} distributing"
for fid in ("02", "05"):
    assert F[fid]["settle_days"] == 1, fid
for fid in ("119", "120"):
    assert F[fid]["settle_days"] == 7, fid
assert F["01"]["domestic"] is True and F["01"]["tw_eq_bal"] is True

cal = json.load(open(PUB / "calendar.json"))["d"]
assert cal == sorted(set(cal)), "calendar not ascending/unique"
assert set(nav("01")["d"]) <= set(cal), "calendar misses 01 dates"
latest = max(nav(fid)["d"][-1] for fid, m in F.items()
             if m["domestic"] and m["ccy"] == "新臺幣" and m["url_kind"] == "fund" and (PUB / f"nav/{fid}.json").exists())
assert cal[-1] == latest, f"calendar last {cal[-1]} != {latest}"

found = 0
for fid, m in F.items():
    if m["ec312"] != 2 and (PUB / f"nav/{fid}.json").exists():
        n = nav(fid)
        dv = n.get("dv")
        if dv:
            found += 1
            assert set(dv) <= set(n["d"]), f"{fid} dv key not in d"
assert found >= 1, "no fund with dv"
print("OK: engine data checks passed; funds with dv:", found)
