import type { CalcFund } from "@/components/DcaCalc";
import { loadAll, loadNavIndex } from "./data";

/** 試算頁共用：伺服器端把基金資料轉成客戶端需要的欄位（含首筆淨值日與群組，歷史事件分析用） */
export function loadCalcFunds() {
  const all = loadAll();
  const idx = loadNavIndex();
  const toFund = (r: (typeof all.rows)[number]): CalcFund => {
    const m = all.funds[r.id];
    return { id: m.id, name: m.name, short: m.short, kind: m.kind, ccy: m.ccy, inception: m.inception, settle_days: m.settle_days,
      domestic: m.domestic, tw_eq_bal: m.tw_eq_bal, distributing: m.distributing, asof: r.m.asof, navStart: idx[r.id]?.first, group: r.group };
  };
  return { ...all, toFund };
}
