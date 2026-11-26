"""復華投信公開 API 包裝（需瀏覽器 UA + 每檔 Referer；fundNav 超過 1 年會截斷 → 以 1 年分段）。"""
import json, random, time, datetime as dt
import requests

BASE = "https://www.fhtrust.com.tw"
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/130.0 Safari/537.36")
_s = requests.Session()
_s.headers["User-Agent"] = UA


def _referer(fund_id: str) -> str:
    return f"{BASE}/ETF/etf_detail/{fund_id}" if fund_id.startswith("ETF") else f"{BASE}/funds/funds_detail/{fund_id}"


def fund_list():
    r = _s.get(f"{BASE}/api/fundList", headers={"Referer": BASE + "/"}, timeout=30)
    r.raise_for_status()
    return r.json()["result"]


def fund_nav(fund_id: str, s: dt.date, e: dt.date, retries=3):
    url = f"{BASE}/api/fundNav"
    params = {"fundID": fund_id, "sDate": s.strftime("%Y/%m/%d"), "eDate": e.strftime("%Y/%m/%d")}
    last = None
    for i in range(retries):
        # gotcha(2026-11-26)：伺服器對「相同參數」的第二次請求會回 200 + 空 body；
        # 每次加一個隨機 `_` 參數繞過（已實測穩定）。
        params["_"] = random.randint(1, 10**9)
        try:
            r = _s.get(url, params=params, headers={"Referer": _referer(fund_id)}, timeout=30)
            r.raise_for_status()
            # gotcha：合法 JSON 後面可能被伺服器附加 "UncaughtException ..." 文字 → 只取第一個 JSON 物件
            obj, _end = json.JSONDecoder().raw_decode(r.text.lstrip())
            return obj["result"]
        except Exception as ex:  # 空 body / 截斷 / F5 擋
            last = ex
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"fundNav {fund_id} {params} failed: {last}")


def fund_nav_range(fund_id: str, start: dt.date, end: dt.date, delay=0.5):
    """1 年分段抓取並以 navDate 去重。"""
    rows, cur = {}, start
    while cur <= end:
        nxt = min(cur + dt.timedelta(days=364), end)
        for x in fund_nav(fund_id, cur, nxt):
            rows[x["navDate"]] = x
        cur = nxt + dt.timedelta(days=1)
        time.sleep(delay)
    return [rows[k] for k in sorted(rows)]


def fund_dividends(fund_id: str, ec001, start: dt.date, end: dt.date, delay=0.5, retries=3):
    """配息紀錄 → {除息日 'YYYY-MM-DD': 每單位配息}。≤1 年窗口才有資料，故 1 年分段。"""
    out, cur = {}, start
    kind = "fund"  # gotcha：ETF 也要用 m=fund，m=etf 會回空
    while cur <= end:
        nxt = min(cur + dt.timedelta(days=364), end)
        for i in range(retries):
            params = {"m": kind, "fundID": fund_id, "sDate": cur.strftime("%Y/%m/%d"), "eDate": nxt.strftime("%Y/%m/%d"),
                      "dateType": "evaDate", "ec001": ec001, "_": random.randint(1, 10**9)}
            try:
                r = _s.get(f"{BASE}/api/fundDividend", params=params, headers={"Referer": _referer(fund_id)}, timeout=30)
                r.raise_for_status()
                obj, _e = json.JSONDecoder().raw_decode(r.text.lstrip())
                break
            except Exception as ex:
                if i == retries - 1:
                    raise RuntimeError(f"fundDividend {fund_id} {params} failed: {ex}")
                time.sleep(1.5 * (i + 1))
        for res in obj.get("result") or []:
            for d in res.get("dividend") or []:
                try:
                    out[d["divDate"].replace("/", "-")] = float(d["mDiv"])
                except (KeyError, TypeError, ValueError):
                    pass
        cur = nxt + dt.timedelta(days=1)
        time.sleep(delay)
    return out
