"""解析內部《每日總表》PDF 第一頁 → 驗證用參考值 + 同類型平均。
用法: python -I scripts/parse_pdf_ref.py <pdf> <out.json>
PDF 內容的數字會被空白拆開（例 "1 04.23"），所以只解析「日期之後」的報酬欄（不含空白拆分問題）。
"""
import json, re, sys
import pdfplumber

# PDF 出現順序 → fundID（不含「同類型平均」列）
ORDER = ["01","06","08","15","03","117","122","04","07","11","13","79","12","16","53","24","29","57",
         "18","34","82","23","46","77","47","28","26","14","22","49","10","25","119","120","32","17",
         "27","20","101","104","107","110","115","112","126","131","128","02","05",
         "ETF23","ETF24","ETF25","ETF26","ETF27"]
DATE = re.compile(r"\d{4}/\d{1,2}/\d{1,2}")


def num(t):
    if t in ("-", ""):
        return None
    m = re.fullmatch(r"\((\d+(?:\.\d+)?)\)", t)
    if m:
        return None  # PDF 原樣 "(3)" 無法確定小數位 → 不採用
    try:
        return float(t.replace(",", ""))
    except ValueError:
        return None


def main(pdf, out):
    with pdfplumber.open(pdf) as p:
        lines = p.pages[0].extract_text().split("\n")
    funds, avgs, i = [], [], 0
    for ln in lines:
        if "同類型平均" in ln:
            toks = ln.split("同類型平均/檔數")[1].replace("(不含ETF)", "").split()
            avgs.append({"after_fund_index": len(funds) - 1,
                         "vals": [num(toks[k]) for k in range(0, 12, 2)],
                         "counts": [int(toks[k]) if toks[k].isdigit() else None for k in range(1, 12, 2)]})
            continue
        m = DATE.search(ln)
        if not m:
            continue
        t = ln[m.end():].split()
        if len(t) < 8 or num(t[0]) is None:  # 標題列（日期後接中文）
            continue
        row = {"dd_from_high": num(t[0]), "ytd": num(t[1])}
        if t[2] == "-":  # 主動式 ETF：排名欄為 "-"
            row.update(w1=num(t[3]), m1=num(t[5]), m3=num(t[7]))
        else:
            row.update(ytd_rank=int(t[2]), w1=num(t[3]), m1=num(t[5]), m3=num(t[7]), y1=num(t[9]), y2=num(t[11]))
            rest = t[13:]
            vol, cagr = num(rest[-1]), num(rest[-2]) if len(rest) >= 2 else None
            years = rest[:-2]
            row.update(cagr=cagr, vol=vol, years={str(2025 - k): num(v) for k, v in enumerate(years) if num(v) is not None or v == "-"})
        funds.append(row)
    assert len(funds) == len(ORDER), (len(funds), len(ORDER))
    json.dump({"asof": "2026-11-25", "funds": dict(zip(ORDER, funds)), "peer_avgs": avgs},
              open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("funds", len(funds), "peer_avg rows", len(avgs))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
