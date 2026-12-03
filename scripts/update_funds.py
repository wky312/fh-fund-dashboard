"""每日更新：增量抓淨值 → 快取 data/nav_raw → 計算指標 → public/data/{funds.json, nav/*.json}。
用法: python scripts/update_funds.py [--only 01,03] [--rebuild-only] [--delay 0.6]
連續失敗 ≥ 5 檔視為被擋，直接中止（保留舊資料），避免狂打。"""
import argparse, datetime as dt, json, pathlib, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import fh_api, metrics

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW, PUB = ROOT / "data/nav_raw", ROOT / "public/data"
TODAY = dt.date.today()


def load_raw(fid):
    p = RAW / f"{fid}.json"
    return json.load(open(p, encoding="utf-8")) if p.exists() else {"id": fid, "rows": [], "divs": {}}


def save_raw(raw):
    RAW.mkdir(parents=True, exist_ok=True)
    json.dump(raw, open(RAW / f"{raw['id']}.json", "w", encoding="utf-8"), separators=(",", ":"))


def merged_series(raw):
    """rows + divs → [(date, nav, div)]；除息日若非淨值日，落在其後第一個淨值日。"""
    dates = [r[0] for r in raw["rows"]]
    div_at = {}
    for dd, amt in raw["divs"].items():
        i = next((k for k, d in enumerate(dates) if d >= dd), None)
        if i is not None:
            div_at[i] = div_at.get(i, 0) + amt
    return [(dt.date.fromisoformat(r[0]), r[1], div_at.get(i, 0.0)) for i, r in enumerate(raw["rows"])]


def fnum(x):
    try:
        return float(str(x).replace(",", ""))
    except (TypeError, ValueError):
        return 0.0


def fetch_fund(fid, meta, delay):
    raw = load_raw(fid)
    rows = {r[0]: r for r in raw["rows"]}
    inception = dt.datetime.strptime(meta["inception"], "%Y/%m/%d").date()
    start = (max(dt.date.fromisoformat(k) for k in rows) - dt.timedelta(days=10)) if rows else inception
    for x in fh_api.fund_nav_range(fid, start, TODAY, delay=delay):
        d = dt.datetime.strptime(x["navDate"], "%Y/%m/%d").date().isoformat()
        rows[d] = [d, fnum(x["pnav"])]
    raw["rows"] = [rows[k] for k in sorted(rows)]
    if meta.get("ec312") != 2:  # ec312==2：無配息機制
        dstart = (TODAY - dt.timedelta(days=400)) if raw["divs"] else inception
        raw["divs"].update(fh_api.fund_dividends(fid, meta.get("ec001"), dstart, TODAY, delay=delay))
    save_raw(raw)
    return raw


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only"); ap.add_argument("--rebuild-only", action="store_true"); ap.add_argument("--delay", type=float, default=0.6)
    a = ap.parse_args()
    uni = json.load(open(ROOT / "data/fund_universe.json", encoding="utf-8"))
    ids = a.only.split(",") if a.only else list(uni["funds"])
    fails, consecutive = [], 0
    if not a.rebuild_only:
        for fid in ids:
            try:
                raw = fetch_fund(fid, uni["funds"][fid], a.delay); consecutive = 0
                print(f"[ok] {fid} rows={len(raw['rows'])} divs={len(raw['divs'])}", flush=True)
            except Exception as e:
                fails.append(fid); consecutive += 1
                print(f"[FAIL] {fid}: {str(e)[:100]}", flush=True)
                if consecutive >= 5:
                    print("連續 5 檔失敗，疑似被擋，中止（保留舊資料）"); break
    # 重建輸出（只用有快取的）
    (PUB / "nav").mkdir(parents=True, exist_ok=True)
    nav_index = {}
    funds_out, cal = {}, set()
    for fid, meta in uni["funds"].items():
        raw = load_raw(fid)
        if len(raw["rows"]) < 5:
            continue
        series = merged_series(raw)
        m = metrics.compute(series, inception=dt.datetime.strptime(meta["inception"], "%Y/%m/%d").date())
        funds_out[fid] = m
        idx = metrics.build_index(series)
        out = {"d": [r[0] for r in raw["rows"]], "n": [r[1] for r in raw["rows"]], "i": [round(v, 4) for v in idx]}
        dv = {s[0].isoformat(): s[2] for s in series if s[2]}  # 除息落點淨值日 → 每單位配息
        if dv:
            out["dv"] = dv
        json.dump(out, open(PUB / f"nav/{fid}.json", "w"), separators=(",", ":"))
        nav_index[fid] = {"first": out["d"][0], "last": out["d"][-1]}  # 歷史事件回測用：各基金首筆淨值日
        if meta.get("domestic") and meta.get("ccy") == "新臺幣" and meta.get("url_kind") == "fund":
            cal.update(out["d"])
    json.dump({"d": sorted(cal)}, open(PUB / "calendar.json", "w"), separators=(",", ":"))
    json.dump(nav_index, open(PUB / "nav_index.json", "w"), separators=(",", ":"))
    json.dump({"generated_at": dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(timespec="seconds"),
               "universe": uni, "metrics": funds_out},
              open(PUB / "funds.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"funds.json: {len(funds_out)}/{len(uni['funds'])} funds with metrics; failed: {fails}")
    sys.exit(1 if fails and not funds_out else 0)


if __name__ == "__main__":
    main()
