"""公會 IN2201：每月底的基金規模、受益權單位數、受益人數、當月申購/買回（月資料，約落後 1~1.5 個月）。
輸出 public/data/scale_sitca.json：{fundID: {ym, scale_twd, units, nav, investors, buy_twd, sell_twd}}。
用法: python scripts/fetch_scale.py [YYYYMM]  （預設自動往前找第一個有資料的月份）"""
import datetime as dt, json, pathlib, re, sys
import requests
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import sitca

ROOT = pathlib.Path(__file__).resolve().parent.parent


def num(x):
    x = (x or "").replace(",", "").replace("%", "").strip()
    try:
        return float(x)
    except ValueError:
        return None


def norm(n):
    n = re.sub(r"\(.*?\)|（.*?）", "", n)
    return re.sub(r"[\s\-－]", "", n)


def month_rows(ym, s):
    html = sitca.query("IN2201", {"ddlQ_YM": ym, "ddlQ_COLUMN": "1", "ddlQ_Comid": "A0022", "ddlQ_CLASS": "0", "ddlQ_CURRENCY": ""},
                       session=s, button="BtnQuery")
    for t in sitca.tables(html):
        if t and t[0] and t[0][0] == "類型代號":
            return [r for r in t[1:] if len(r) >= 18]
    return []


def main():
    uni = json.load(open(ROOT / "data/fund_universe.json", encoding="utf-8"))["funds"]
    s = requests.Session()
    if len(sys.argv) > 1:
        yms = [sys.argv[1]]
    else:
        t = dt.date.today()
        yms = []
        for k in range(0, 5):
            y, m = divmod(t.year * 12 + t.month - 1 - k, 12)
            yms.append(f"{y}{m + 1:02d}")
    for ym in yms:
        try:
            rows = month_rows(ym, s)
        except requests.HTTPError:  # 月份不在下拉選單（尚未公布）
            print(ym, "not listed"); continue
        fh = [r for r in rows if r[2].startswith("復華")]
        print(ym, "rows", len(rows), "復華", len(fh))
        if fh:
            break
    else:
        sys.exit("no data")
    by = {}
    for r in fh:
        by.setdefault(norm(r[2]), []).append(r)
    out, miss = {}, []
    for fid, m in uni.items():
        k = norm(m["name"])
        cand = by.get(k) or [v for kk, v in by.items() if kk.startswith(k) or k.startswith(kk)]
        cand = cand if cand and isinstance(cand[0], list) and isinstance(cand[0][0], str) and not isinstance(cand[0][0], list) else (cand[0] if cand else [])
        if not cand:
            miss.append(fid); continue
        r = cand[0]
        out[fid] = {"ym": ym, "sitca_name": r[2], "scale_twd": num(r[5]), "nav_twd": num(r[8]), "units": num(r[10]),
                    "investors": num(r[13]), "buy_twd": num(r[14]), "sell_twd": num(r[16])}
    json.dump({"ym": ym, "funds": out}, open(ROOT / "public/data/scale_sitca.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("matched", len(out), "missing", miss)


if __name__ == "__main__":
    main()
