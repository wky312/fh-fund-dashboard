"""年輕基金的「指數推估」歷史：只給未來情境模擬抽樣用（歷史回測不讀）。

本機離線執行（需 numpy/pandas/scipy），成立前的歷史不會變，不需每日更新：
    python scripts/build_proxy.py            # 用快取的指數
    python scripts/build_proxy.py --refresh  # 重抓指數
做法與驗證見 docs/superpowers/specs/2026-12-15-future-sim-design.md。
"""
import datetime as dt
import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd
import requests
from scipy.optimize import nnls

ROOT = Path(__file__).resolve().parents[1]
PUB = ROOT / "public/data"
OUT = PUB / "proxy"
RAW = ROOT / "data/proxy_raw"
H = {"User-Agent": "Mozilla/5.0"}

START = "2007-01-01"      # 推估最早補到這天（含金融海嘯）
SPLIT = "2011-02-01"      # 之後才有櫃買、創業板、東協
MIN_YEARS = 2             # 實際淨值不足此年數不推估
ACTIVE_TOTAL = 0.8        # 主動型基金：指數＋殘差整體倍數
INDEX_FUNDS = {"101", "110"}
RESID_BLOCK = 5
SEED = 20261215

YAHOO = {"TWII": "^TWII", "SPX": "^GSPC", "SOX": "^SOX", "KOSPI": "^KS11", "CHINEXT": "159915.SZ", "ASEAN": "ASEA",
         "AXJ": "AAXJ", "EM": "EEM", "WORLD": "URTH", "ACWI": "ACWI", "CONS": "RXI", "TECH": "IXN", "MATL": "MXI",
         "SPLV": "SPLV", "AGG": "AGG", "HY": "HYG", "EMB": "EMB", "USDTWD": "TWD=X"}
USD = "SPX SOX WORLD ACWI CONS TECH MATL SPLV ASEAN AXJ EM AGG HY EMB".split()  # 換算成台幣

TW = ["TWII", "TWOII"]
GLOBAL = "WORLD ACWI SPX SOX CONS TECH MATL TWII TWOII KOSPI".split()
CANDIDATES = {
    "國內股票": TW, "國內平衡": TW,
    "美國股票": "SPX SOX TECH CONS TWOII".split(),
    "全球股票": GLOBAL, "全球資源": GLOBAL,
    "全球平衡": GLOBAL + ["AGG", "HY", "EMB"],
    "大中華": "CSI300 CHINEXT TWII TWOII SOX".split(),
    "中國A股": "CSI300 CHINEXT TWII TWOII SOX".split(),
    "中國平衡": "CSI300 CHINEXT TWII TWOII SOX".split(),
    "亞太股票": "AXJ EM TWII TWOII KOSPI CSI300 ASEAN SOX".split(),
    "亞太平衡": "AXJ EM TWII TWOII KOSPI CSI300 ASEAN SOX AGG HY EMB".split(),
}
INDEX_FUND_CANDIDATES = "SPX WORLD ACWI SPLV".split()


def yahoo(symbol):
    r = requests.get(f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}",
                     params={"period1": 0, "period2": int(time.time()), "interval": "1d", "events": "div,split"},
                     headers=H, timeout=40)
    r.raise_for_status()
    res = r.json()["chart"]["result"][0]
    off = res["meta"].get("gmtoffset", 0)
    px = res["indicators"].get("adjclose", [{}])[0].get("adjclose") or res["indicators"]["quote"][0]["close"]
    epoch = dt.datetime(1970, 1, 1)
    return [((epoch + dt.timedelta(seconds=t + off)).date().isoformat(), v) for t, v in zip(res["timestamp"], px) if v]


def tpex():
    out, today = {}, dt.date.today()
    for y in range(2011, today.year + 1):
        for m in range(1, 13):
            if (y, m) > (today.year, today.month):
                break
            r = requests.get("https://www.tpex.org.tw/web/stock/aftertrading/daily_trading_index/st41_result.php",
                             params={"l": "zh-tw", "d": f"{y - 1911}/{m:02d}", "o": "json"}, headers=H, timeout=30)
            r.raise_for_status()
            for t in r.json().get("tables", []):
                for row in t.get("data", []):
                    ry, rm, rd = (int(x) for x in row[0].split("/"))
                    out[dt.date(ry + 1911, rm, rd).isoformat()] = float(str(row[4]).replace(",", ""))
            time.sleep(0.4)
    return sorted(out.items())


def csi300():
    r = requests.get("https://push2his.eastmoney.com/api/qt/stock/kline/get",
                     params={"secid": "1.000300", "fields1": "f1", "fields2": "f51,f53", "klt": 101, "fqt": 1,
                             "beg": "20050101", "end": "20500101"}, headers=H, timeout=30)
    r.raise_for_status()
    return [(k.split(",")[0], float(k.split(",")[1])) for k in r.json()["data"]["klines"]]


def series(pairs):
    s = pd.Series(dict(pairs), dtype=float)
    s.index = pd.to_datetime(s.index)
    return s.sort_index()


def load_indices(refresh):
    RAW.mkdir(parents=True, exist_ok=True)
    fetchers = {**{k: (lambda s=s: yahoo(s)) for k, s in YAHOO.items()}, "TWOII": tpex, "CSI300": csi300}
    out = {}
    for k, fn in fetchers.items():
        f = RAW / f"{k}.json"
        if refresh or not f.exists():
            for attempt in range(3):  # 東方財富偶爾直接斷線
                try:
                    data = fn()
                    break
                except requests.RequestException:
                    if attempt == 2:
                        raise
                    time.sleep(10)
            if len(data) < 500:
                raise SystemExit(f"{k} 資料太少（{len(data)}）")
            f.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
        out[k] = series(json.loads(f.read_text(encoding="utf-8")))
    return out


def on_dates(s, dates):
    """指數一律取基金營業日當天（沒有就往前取），避免台灣休市週的錯位"""
    return s.reindex(s.index.union(dates)).ffill().reindex(dates)


def levels(idx, names, dates):
    fx = on_dates(idx["USDTWD"], dates)
    return pd.DataFrame({k: on_dates(idx[k], dates) * (fx if k in USD else 1) for k in names})


def log_ret(x):
    r = np.log(x).diff()
    return r.mask(r.abs() > 0.35)


def r2(y, p):
    e = y - p
    e = e - e.mean()
    return 1 - (e**2).sum() / ((y - y.mean()) ** 2).sum()


def select(wy, wx, k=3, gain=0.015):
    """週報酬非負迴歸，逐一加入指數（最多 k 個，R² 增加不到 gain 就停）"""
    y = wy.values
    chosen, best, weights = [], -9.0, None
    while len(chosen) < min(k, wx.shape[1]):
        trials = []
        for c in wx.columns:
            if c in chosen:
                continue
            X = wx[chosen + [c]].values
            w, _ = nnls(X - X.mean(0), y - y.mean())
            trials.append((r2(y, X @ w), c, w))
        score, c, w = max(trials, key=lambda t: t[0])
        if chosen and score - best < gain:
            break
        best, weights = score, w
        chosen.append(c)
    return [(c, float(v)) for c, v in zip(chosen, weights) if v > 0.03], best


def fit(fund, idx, names):
    dates = fund.index
    d = pd.concat([fund.rename("y"), levels(idx, names, dates)], axis=1)
    weekly = log_ret(d.resample("W-FRI").last())
    weekly = weekly[weekly.index > dates[-1] - pd.DateOffset(years=5)]
    weekly = weekly[weekly.y.notna()]  # 只看基金有淨值的週（長假整週休市不算缺值）
    cols = [c for c in names if weekly[c].notna().mean() > 0.95]
    weekly = weekly[["y"] + cols].dropna()
    if not cols or len(weekly) < 52:
        raise SystemExit(f"迴歸資料不足：候選 {names}，可用 {cols}，{len(weekly)} 週（{fund.index[0].date()}→{fund.index[-1].date()}）")
    return select(weekly.y, weekly[cols])


def segment(fund, idx, weights, dates, scale, rng):
    """dates[1:] 的推估日對數報酬＝scale ×（指數組合＋抽樣的歷史殘差）"""
    names = [n for n, _ in weights]
    w = np.array([v for _, v in weights])
    real = log_ret(levels(idx, names, fund.index)).values @ w
    resid = np.log(fund).diff().values - real
    resid = resid[np.isfinite(resid)]
    resid = resid - resid.mean()
    base = log_ret(levels(idx, names, dates)).fillna(0).values[1:] @ w
    n = len(base)
    starts = rng.integers(0, len(resid), n // RESID_BLOCK + 1)
    noise = np.concatenate([resid.take(range(s, s + RESID_BLOCK), mode="wrap") for s in starts])[:n]
    return scale * (base + noise)


def main():
    idx = load_indices("--refresh" in sys.argv)
    funds = json.loads((PUB / "funds.json").read_text(encoding="utf-8"))["universe"]
    group = {i: g["label"] for g in funds["groups"] for i in g["funds"]}
    cal = pd.to_datetime(json.loads((PUB / "calendar.json").read_text(encoding="utf-8"))["d"])
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.json"):
        old.unlink()
    manifest = {}
    for fid, meta in funds["funds"].items():
        if meta["kind"] not in ("stock", "balanced") or fid.startswith("ETF"):
            continue
        nav = json.loads((PUB / f"nav/{fid}.json").read_text(encoding="utf-8"))
        fund = series(zip(nav["d"], nav["i"]))
        first, last = fund.index[0], fund.index[-1]
        if first <= pd.Timestamp(START) + pd.Timedelta(days=45) or (last - first).days < MIN_YEARS * 365:
            continue
        is_index = fid in INDEX_FUNDS
        names = INDEX_FUND_CANDIDATES if is_index else CANDIDATES[group[fid]]
        weights, score = fit(fund, idx, names)
        early_names = [n for n in names if idx[n].index[0] <= pd.Timestamp(START)]
        early_weights, _ = fit(fund, idx, early_names) if early_names else (None, 0)
        if not early_weights:  # 指數型基金追蹤的指數 2007 年還沒有資料時（低波動），改用大盤
            early_weights, _ = fit(fund, idx, ["SPX"])
        dates = cal[(cal >= pd.Timestamp(START)) & (cal < first)].append(pd.DatetimeIndex([first]))
        rng = np.random.default_rng(SEED + int(fid))
        scale = lambda w: 1.0 if is_index else ACTIVE_TOTAL / sum(v for _, v in w)
        late = segment(fund, idx, weights, dates, scale(weights), rng)
        # 早期可用的指數較少：讓兩組權重在同一段期間的波動一致，避免換指數就換了波動度
        vol = lambda w: log_ret(levels(idx, [n for n, _ in w], fund.index)).values @ np.array([v for _, v in w])
        match = np.nanstd(vol(weights)) / np.nanstd(vol(early_weights))
        early = segment(fund, idx, early_weights, dates, scale(weights) * match, rng)
        r = np.where(dates[1:] < pd.Timestamp(SPLIT), early, late)
        d = [x.date().isoformat() for x in dates]
        (OUT / f"{fid}.json").write_text(json.dumps({"d": d, "r": [round(float(v), 6) for v in r]}, separators=(",", ":")), encoding="utf-8")
        manifest[fid] = {"from": d[0], "until": d[-1], "r2": round(float(score), 2),
                         "weights": [[n, round(v * scale(weights), 2)] for n, v in weights]}
        actual = np.log(fund).diff().dropna().std() * np.sqrt(245) * 100
        print(f"{fid:4s} {meta['short']}  {d[0]}→{d[-1]}  R2={score:.2f}  波動 推估{np.std(r) * np.sqrt(245) * 100:.0f}% 實際{actual:.0f}%  {manifest[fid]['weights']}")
    (OUT / "index.json").write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
