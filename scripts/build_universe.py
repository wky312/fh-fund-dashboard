"""產生 data/fund_universe.json：PDF 第一頁的基金清單 + 分類 + 同類型分組 + fundList 基本資料。
同類型平均目前取自 PDF 參考值（快照），之後換成公會資料源。"""
import json, re, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import fh_api

ROOT = pathlib.Path(__file__).resolve().parent.parent
# (section, label, [fundID...])；順序即 PDF 順序；每組對應 PDF 一列「同類型平均」（主動式 ETF 無）
GROUPS = [
    ("國內股票", "國內股票", ["01","06","08","15","03","117","122"]),
    ("國內平衡", "國內平衡", ["04","07","11","13"]),
    ("國內組合型", "國內組合型", ["79"]),
    ("海外平衡", "全球平衡", ["12"]),
    ("海外平衡", "亞太平衡", ["16"]),
    ("海外平衡", "中國平衡", ["53"]),
    ("大中華", "大中華", ["24","29"]),
    ("大中華", "中國A股", ["57"]),
    ("亞太股票", "亞太股票", ["18","34","82"]),
    ("全球股票", "全球股票", ["23","46","77"]),
    ("美國股票", "美國股票", ["47"]),
    ("平衡組合", "平衡組合", ["28","26","14","22","49"]),
    ("全球債券", "全球債券", ["10"]),
    ("投資等級債", "全球投資等級債", ["25"]),
    ("投資等級債", "A級到期債", ["119","120"]),
    ("新興高收益債", "新興高收益債", ["32"]),
    ("債券組合", "債券組合", ["17"]),
    ("全球資源", "全球資源", ["27"]),
    ("證券化", "證券化", ["20"]),
    ("指數基金", "指數基金", ["101","104","107","110","115","112","126","131","128"]),
    ("貨幣市場", "貨幣市場", ["02","05"]),
    ("主動式ETF", "主動式ETF", ["ETF23","ETF24","ETF25","ETF26","ETF27"]),
]
# 基金類型（試算頁依此限制可選基金）：stock 股票型 / balanced 平衡型 / bond 債券型 / combo 組合型 / money 貨幣型
# 判斷依據為基金性質（非復華分組）：指數基金依追蹤標的分股/債；證券化基金屬金融資產證券化（固定收益）→ bond
KIND = {
    **{k: "stock" for k in ["01","06","08","15","03","117","122","24","29","57","18","34","82","23","46","77","47","27",
                            "101","110","126","131","128","ETF23","ETF24","ETF26","ETF27"]},
    **{k: "balanced" for k in ["04","07","11","13","12","16","53"]},
    **{k: "combo" for k in ["79","28","26","14","22","49","17"]},
    **{k: "bond" for k in ["10","25","119","120","32","20","104","107","115","112","ETF25"]},
    **{k: "money" for k in ["02","05"]},
}
ETF_CODE = {"ETF23": "00991A", "ETF24": "00998A", "ETF25": "00986D", "ETF26": "00409A", "ETF27": "00418A"}


def settle_days(s):
    m = re.match(r"T\+(\d+)", s or "")
    return int(m.group(1)) if m else None


def main():
    fl = {x["fundID"]: x for x in fh_api.fund_list()}
    ref = json.load(open(ROOT / "data/reference/pdf_20261125.json", encoding="utf-8"))
    avgs = {a["after_fund_index"]: a for a in ref["peer_avgs"]}
    funds, groups, idx = {}, [], -1
    for section, label, ids in GROUPS:
        for fid in ids:
            x = fl[fid]
            idx += 1
            name = x["twNameFull"]
            funds[fid] = {
                "id": fid, "name": name, "short": name.replace("復華", "", 1).removesuffix("基金").removesuffix("ETF基金") or name,
                "code": ETF_CODE.get(fid), "kind": KIND[fid], "rr": x.get("ec009"), "ccy": x.get("ec006"),
                "inception": x.get("ec005"), "mgmt_fee": x.get("ec012"), "custody_fee": x.get("ec013"),
                "manager": x.get("manager"), "ec001": x.get("ec001"), "ec312": x.get("ec312"), "url_kind": "etf" if fid.startswith("ETF") else "fund",
                "settle_days": settle_days(x.get("ec030")), "domestic": x.get("ec024") == "台灣",
                "tw_eq_bal": x.get("ec020") in ("國內股票型", "國內平衡型"),
                "distributing": x.get("ec312") != 2,  # ec312==2：官方「無配息機制」旗標
            }
        g = {"section": section, "label": label, "funds": ids}
        a = avgs.get(idx)
        if a:
            k = ["ytd", "w1", "m1", "m3", "y1", "y2"]
            g["peer"] = {"asof": ref["asof"], "source": "pdf-snapshot",
                         "avg": dict(zip(k, a["vals"])), "n": a["counts"][0]}
        groups.append(g)
    missing = [f for f in funds if f not in KIND]
    assert not missing, f"未分類基金: {missing}"
    json.dump({"groups": groups, "funds": funds}, open(ROOT / "data/fund_universe.json", "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print("funds", len(funds), "groups", len(groups), "with peer", sum(1 for g in groups if "peer" in g))


if __name__ == "__main__":
    main()
