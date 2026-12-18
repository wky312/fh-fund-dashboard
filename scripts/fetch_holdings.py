"""復華官網 api/stockhold：每檔基金的投資區域、產業配置、資產配置、前十大持股（月底資料，約每月第 10 個營業日公布）。
輸出 public/data/holdings/<fundID>.json（只留最新一期）。
排程每天都會呼叫，但先用 15 號基金試探：日期沒變就只花 1 個請求直接結束，不多占 Actions 時間。
用法: python scripts/fetch_holdings.py [--force]"""
import json, pathlib, random, re, sys, time
import requests
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import fh_api

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public/data/holdings"
PROBE = "15"


def pct(s):
    try:
        return round(float(str(s).replace("%", "").replace(",", "")), 2)
    except ValueError:
        return None


def fetch(fid, retries=3):
    last = None
    for i in range(retries):
        try:
            r = fh_api._s.get(f"{fh_api.BASE}/api/stockhold", params={"fundID": fid, "_": random.randint(1, 10**9)},
                              headers={"Referer": fh_api._referer(fid)}, timeout=30)
            r.raise_for_status()
            obj, _ = json.JSONDecoder().raw_decode(r.text.lstrip())
            res = obj.get("result") or []
            return res[0] if res else None
        except Exception as ex:
            last = ex; time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"stockhold {fid} failed: {last}")


def rows(items, name_key):
    out = []
    for x in items or []:
        r = pct(x.get("ratio"))
        n = (x.get(name_key) or "").strip()
        if n and r is not None:
            out.append({"n": n, "r": r})
    return out


def top(sh):
    out = []
    for x in (sh or {}).get("stockhold") or []:
        r = pct(x.get("ratio"))
        lines = [t.strip() for t in re.split(r"[\r\n]+", x.get("itemName") or "") if t.strip()]
        if not lines or r is None:
            continue
        # 債券名稱常是「代碼\r\n中文名」：主顯示中文名，代碼放副標
        item = {"n": lines[-1], "r": r}
        sub = lines[0] if len(lines) > 1 else (x.get("sectorName") or "").strip()
        if sub:
            item["s"] = sub
        out.append(item)
    return out


def norm(x):
    return {
        "ddate": x["ddate"].replace("/", "-"),
        "country": rows(x.get("country"), "countryName"),
        "industry": rows(x.get("industry"), "sectorName"),
        "assets": rows(x.get("assets"), "itemName"),
        "top": top(x.get("stockHold")),
        "topSum": pct((x.get("stockHold") or {}).get("ratioSum")),
    }


def stored_date(fid):
    f = OUT / f"{fid}.json"
    try:
        return json.load(open(f, encoding="utf-8"))["ddate"]
    except (OSError, ValueError, KeyError):
        return None


def main():
    """逐檔比對「資料日期」：只抓還沒更新到最新一期的基金。
    各檔公告時間可能不同步（每月第 10 個營業日、盤中或下班前後都有可能），所以不能只看單一檔：
    先用 PROBE 取得目前官網最新的資料日期，再把本機資料日期落後的基金補抓；
    某幾檔還沒公告，下一次排程（18:30、隔日 11:00 各一次）會自動再補。全部到齊時只花 1 個請求。"""
    force = "--force" in sys.argv
    OUT.mkdir(parents=True, exist_ok=True)
    probe = fetch(PROBE)
    if not probe:
        sys.exit("probe failed")
    target = probe["ddate"].replace("/", "-")
    uni = json.load(open(ROOT / "data/fund_universe.json", encoding="utf-8"))["funds"]
    todo = [fid for fid, v in uni.items() if v.get("kind") != "money" and (force or stored_date(fid) != target)]
    if not todo:
        print("holdings up to date", target); return
    n, late = 0, []
    for fid in todo:
        x = probe if fid == PROBE else fetch(fid)
        time.sleep(0.4)
        if not x or not (x.get("stockHold") or {}).get("stockhold"):
            print("skip (no holdings)", fid); continue
        data = norm(x)
        if data["ddate"] != target:
            late.append(fid)  # 該檔官網仍是上一期，先存著，下次再補
        json.dump(data, open(OUT / f"{fid}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        n += 1
    print("holdings written", n, "target", target, "still old:", late or "none")


if __name__ == "__main__":
    main()
