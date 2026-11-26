"""把 public/data/funds.json 的計算值與 PDF 參考值逐欄比對，列出誤差 > 閾值者。
用法: python -I scripts/compare_pdf.py [threshold=0.05]"""
import json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
thr = float(sys.argv[1]) if len(sys.argv) > 1 else 0.05
ref = json.load(open(ROOT / "data/reference/pdf_20261125.json", encoding="utf-8"))["funds"]
cur = json.load(open(ROOT / "public/data/funds.json", encoding="utf-8"))
M, U = cur["metrics"], cur["universe"]["funds"]
cols = ["ytd", "w1", "m1", "m3", "y1", "y2", "dd_from_high", "cagr", "vol"]
bad = tot = 0
for fid, r in ref.items():
    m = M.get(fid)
    if not m:
        print(f"{fid:6} {U[fid]['short']:<14} 無資料"); continue
    diffs = []
    for c in cols:
        if r.get(c) is None or m.get(c) is None: continue
        tot += 1
        d = m[c] - r[c]
        if abs(d) > thr:
            bad += 1; diffs.append(f"{c}: 算{m[c]:.2f} vs PDF{r[c]:.2f} (差{d:+.2f})")
    for y, v in (r.get("years") or {}).items():
        if v is None or m["years"].get(y) is None: continue
        tot += 1
        d = m["years"][y] - v
        if abs(d) > thr:
            bad += 1; diffs.append(f"{y}: 算{m['years'][y]:.2f} vs PDF{v:.2f} (差{d:+.2f})")
    print(f"{fid:6} {U[fid]['short']:<14} asof={m['asof']} " + ("OK" if not diffs else " | ".join(diffs)))
print(f"\n欄位比對 {tot} 項，超過 ±{thr} 者 {bad} 項")
