"""由淨值序列計算 PDF 對應指標。純函式、不依賴網路，可離線測試。
series: [(date: datetime.date, nav: float, div: float)]，依日期遞增；div = 該日除息每單位配息（無則 0）。
還原指數 idx：idx_t = idx_{t-1} * (nav_t + div_t) / nav_{t-1}（配息再投入）。"""
import datetime as dt
import math
from bisect import bisect_right


def r2(x):
    return round(x + 1e-9, 2)


def build_index(series):
    idx = [series[0][1]]
    for i in range(1, len(series)):
        _, nav, div = series[i]
        idx.append(idx[-1] * (nav + div) / series[i - 1][1])
    return idx


def _on_or_before(dates, d):
    i = bisect_right(dates, d) - 1
    return i if i >= 0 else None


def _shift_months(d, n):
    y, m = divmod(d.year * 12 + d.month - 1 - n, 12)
    m += 1
    last = [31, 29 if y % 4 == 0 and (y % 100 or y % 400 == 0) else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
    return dt.date(y, m, min(d.day, last))


def pct(a, b, rnd=True):
    """報酬率（%）。與券商/既有站台一致：兩端先四捨五入到小數 2 位再相除。"""
    if rnd:
        a, b = r2(a), r2(b)
    return (b / a - 1) * 100


def compute(series, inception: dt.date | None = None, use_adj=True, rnd=True):
    dates = [s[0] for s in series]
    idx = build_index(series) if use_adj else [s[1] for s in series]
    last_i = len(series) - 1
    last_d = dates[last_i]
    out = {"asof": last_d.isoformat(), "nav": series[last_i][1]}
    if last_i >= 1:
        out["chg_pct"] = pct(series[last_i - 1][1], series[last_i][1], rnd)

    def period(start_d, label, since_inception_ok=False):
        i = _on_or_before(dates, start_d)
        if i is None and since_inception_ok and dates[0] >= start_d:
            i = 0  # 今年才成立的基金：YTD = 成立以來（PDF 口徑，起點為首筆淨值）
        if i is None or i >= last_i:
            out[label] = None
            return
        out[label] = pct(idx[i], idx[last_i], rnd)

    period(dt.date(last_d.year - 1, 12, 31), "ytd", since_inception_ok=True)
    period(last_d - dt.timedelta(days=7), "w1")
    for lab, n in (("m1", 1), ("m3", 3), ("y1", 12), ("y2", 24)):
        period(_shift_months(last_d, n), lab)
    # 年度報酬：前一年最後一個淨值日 → 當年最後一個淨值日
    years = {}
    for y in range(last_d.year - 1, last_d.year - 7, -1):
        e = _on_or_before(dates, dt.date(y, 12, 31))
        s = _on_or_before(dates, dt.date(y - 1, 12, 31))
        if e is None or dates[e].year != y:
            continue
        if s is None:  # 該年度才成立 → 以首筆淨值為起點
            s = 0
        if s == e:
            continue
        years[str(y)] = pct(idx[s], idx[e], rnd)
    out["years"] = years
    # 成立以來最高淨值（原始淨值）與高點至今跌幅（還原指數）
    hi_i = max(range(len(series)), key=lambda i: series[i][1])
    out["high_nav"], out["high_date"] = series[hi_i][1], dates[hi_i].isoformat()
    ihi = max(range(len(idx)), key=lambda i: idx[i])
    out["dd_from_high"] = (idx[last_i] / idx[ihi] - 1) * 100
    out["dd_from_high_raw"] = (series[last_i][1] / series[hi_i][1] - 1) * 100
    # 成立以來年化報酬
    start = inception or dates[0]
    days = (last_d - start).days
    if days > 365:
        out["cagr"] = ((idx[last_i] / idx[0]) ** (365.25 / (last_d - dates[0]).days) - 1) * 100
    # 近一年年化波動（日報酬標準差 × √252）。內部 PDF 口徑未知，實測約為本算法的 0.96 倍，見 docs/DATA_NOTES.md
    def ann_vol(i0):
        if i0 is None or last_i - i0 <= 20:
            return None
        rets = [idx[i] / idx[i - 1] - 1 for i in range(i0 + 1, last_i + 1)]  # 簡單日報酬（較接近內部 PDF）
        mu = sum(rets) / len(rets)
        return math.sqrt(sum((r - mu) ** 2 for r in rets) / (len(rets) - 1)) * math.sqrt(252) * 100

    v = ann_vol(_on_or_before(dates, _shift_months(last_d, 12)))
    if v is not None:
        out["vol"] = v  # 近一年（熱力格配色與 PDF 比對沿用）
    # 近五年年化波動（基金總覽顯示用）；成立未滿五年則取成立以來，vol5_from 記錄實際起點
    i5 = _on_or_before(dates, _shift_months(last_d, 60))
    long_enough = (last_d - dates[0]).days >= 365  # 未滿一年的樣本太短，不給長天期波動
    i5 = 0 if i5 is None else i5
    v5 = ann_vol(i5) if long_enough else None
    if v5 is not None:
        out["vol5"], out["vol5_from"] = v5, dates[i5].isoformat()
    va = ann_vol(0) if long_enough else None
    if va is not None:
        out["vol_all"] = va  # 成立以來（有淨值以來）
    return out
