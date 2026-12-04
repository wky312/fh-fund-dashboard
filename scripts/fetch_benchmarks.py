"""抓基準指數日線 → public/data/benchmarks.json。
指標算法與基金相同（scripts/metrics.py::compute；指數為價格指數，無配息）。
資料源：多數用 Yahoo Finance；Yahoo 沒有的 — 櫃買指數用櫃買中心官方月資料（增量快取在 data/bench_raw/），
滬深 300 用東方財富日 K。某指數抓失敗時保留舊資料（不覆蓋），避免 API 故障讓網站少一列。
用法：python scripts/fetch_benchmarks.py"""
import datetime as dt
import json
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).parent))
import metrics  # noqa: E402

ROOT = Path(__file__).parent.parent
OUT = ROOT / "public" / "data" / "benchmarks.json"
RAW = ROOT / "data" / "bench_raw"
SERIES = ROOT / "public" / "data" / "bench"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; fh-fund-dashboard)"}

# id → (來源, 代號, 名稱)；各指數對應哪些基金群組在前端 src/config/benchmarks.ts
BENCH = {
    "TWII": ("yahoo", "^TWII", "台灣加權指數"),
    "TWOII": ("tpex", "", "櫃買指數"),
    "SPX": ("yahoo", "^GSPC", "S&P 500"),
    "NDX": ("yahoo", "^IXIC", "那斯達克綜合"),
    "SOX": ("yahoo", "^SOX", "費城半導體"),
    "CSI300": ("eastmoney", "1.000300", "滬深 300"),
    "SSEC": ("yahoo", "000001.SS", "上證綜合"),
    "HSI": ("yahoo", "^HSI", "恆生指數"),
}


def fetch_yahoo(symbol):
    r = requests.get(f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}",
                     params={"range": "10y", "interval": "1d"}, headers=HEADERS, timeout=30)
    r.raise_for_status()
    res = r.json()["chart"]["result"][0]
    off = res["meta"].get("gmtoffset", 0)
    rows = {}
    for ts, c in zip(res["timestamp"], res["indicators"]["quote"][0]["close"]):
        if c is not None:
            rows[dt.datetime.fromtimestamp(ts + off, dt.timezone.utc).date()] = float(c)
    # 盤中的當日資料不是收盤價：交易時段尚未結束就丟掉最後一根（不用 meta 即時價補，避免混入盤中或前一日重複值）
    end = (res["meta"].get("currentTradingPeriod", {}).get("regular", {}) or {}).get("end")
    if end and rows and dt.datetime.now(dt.timezone.utc).timestamp() < end:
        last_day = dt.datetime.fromtimestamp(end + off, dt.timezone.utc).date()
        rows.pop(last_day, None)
    return sorted(rows.items())


def fetch_eastmoney(secid):
    r = requests.get("https://push2his.eastmoney.com/api/qt/stock/kline/get",
                     params={"secid": secid, "fields1": "f1", "fields2": "f51,f53", "klt": 101, "fqt": 1,
                             "beg": "20190101", "end": "20500101"}, headers=HEADERS, timeout=30)
    r.raise_for_status()
    out = []
    for k in r.json()["data"]["klines"]:
        d, c = k.split(",")
        out.append((dt.date.fromisoformat(d), float(c)))
    # 東方財富盤中也會給當日 K：中國時間 15:30 前的當日不是收盤價
    cn = dt.datetime.now(dt.timezone(dt.timedelta(hours=8)))
    if out and out[-1][0] == cn.date() and cn.hour * 60 + cn.minute < 15 * 60 + 30:
        out.pop()
    return out


def fetch_tpex(_):
    """櫃買指數：官方月資料（ROC 年/月），2019 起；已快取的月份只重抓最近兩個月。"""
    RAW.mkdir(parents=True, exist_ok=True)
    cache_f = RAW / "TWOII.json"
    cache = json.loads(cache_f.read_text(encoding="utf-8")) if cache_f.exists() else {}
    today = dt.date.today()
    y, m = 2019, 1
    while (y, m) <= (today.year, today.month):
        recent = (today.year * 12 + today.month) - (y * 12 + m) <= 1
        key = f"{y}-{m:02d}"
        if recent or not any(k.startswith(key) for k in cache):
            r = requests.get("https://www.tpex.org.tw/web/stock/aftertrading/daily_trading_index/st41_result.php",
                             params={"l": "zh-tw", "d": f"{y - 1911}/{m:02d}", "o": "json"}, headers=HEADERS, timeout=30)
            r.raise_for_status()
            for t in r.json().get("tables", []):
                for row in t.get("data", []):
                    ry, rm, rd = (int(x) for x in row[0].split("/"))
                    cache[dt.date(ry + 1911, rm, rd).isoformat()] = float(str(row[4]).replace(",", ""))
        y, m = (y, m + 1) if m < 12 else (y + 1, 1)
    cache_f.write_text(json.dumps(dict(sorted(cache.items())), separators=(",", ":")), encoding="utf-8")
    return [(dt.date.fromisoformat(d), c) for d, c in sorted(cache.items())]


FETCH = {"yahoo": fetch_yahoo, "eastmoney": fetch_eastmoney, "tpex": fetch_tpex}


def main():
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"items": {}}
    items = dict(old.get("items", {}))
    for bid, (src, sym, name) in BENCH.items():
        try:
            s = FETCH[src](sym)
            if len(s) < 30:
                raise ValueError(f"資料太少 ({len(s)})")
            m = metrics.compute([(d, c, 0.0) for d, c in s], use_adj=False, rnd=False)
            items[bid] = {"id": bid, "name": name, "m": m}
            # 日線（與 public/data/nav/*.json 同格式；價格指數 i = n），給 /returns 疊圖與自訂區間用
            SERIES.mkdir(parents=True, exist_ok=True)
            vals = [round(c, 4) for _, c in s]
            (SERIES / f"{bid}.json").write_text(json.dumps({"d": [d.isoformat() for d, _ in s], "n": vals, "i": vals},
                                                           separators=(",", ":")), encoding="utf-8")
            print(f"OK  {bid:7s} {name} asof={m['asof']} nav={m['nav']:.2f} ytd={m.get('ytd')}")
        except Exception as e:  # noqa: BLE001
            print(f"ERR {bid} {src}:{sym}: {e}", file=sys.stderr)
    OUT.write_text(json.dumps({"generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), "items": items},
                              ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
