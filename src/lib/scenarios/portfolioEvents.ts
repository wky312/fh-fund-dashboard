import { cacheLife } from "next/cache";
import { EVENTS } from "../../config/events";
import { loadAll, loadNavIndex, marketFromDisk } from "../data";
import { addYears } from "../composite";
import { portfolioFunds, portfolioToSpecs, type Portfolio } from "../portfolios";
import { runEvents, type FundLite } from "./events";

/** /portfolios 卡片用的精簡事件列（可序列化） */
export type EventRow = {
  id: string; label: string; short: string;
  status: "ok" | "nodata" | "invalid";
  ongoing: boolean;
  worst: number | null; // 最深帳面報酬（%）
  worstGain: number | null; investedAtWorst: number | null; // 最深點的損益金額與當時累積投入
  recovered: boolean; recoverMonths: number | null; recoverDate: string | null;
  nowRet: number | null;
  r36: number | null; r60: number | null; // 進場後 3 年、5 年的帳面報酬
  missingYear: string | null; // 無資料時：缺的基金何時成立
};

/** 推薦組合在各「主要事件」的表現摘要。伺服器端計算並快取（資料每日更新、部署時才變）；所有主要事件一律列出，不依結果挑選。 */
export async function portfolioEventRows(p: Portfolio, latest: string): Promise<EventRow[]> {
  "use cache";
  cacheLife("days");
  const all = loadAll();
  const idx = loadNavIndex();
  const funds: Record<string, FundLite> = Object.fromEntries(all.rows.map((r) => {
    const m = all.funds[r.id];
    return [r.id, { id: r.id, short: r.short, kind: m.kind, ccy: m.ccy, distributing: m.distributing, settle_days: m.settle_days, group: r.group, navStart: idx[r.id]?.first, last: idx[r.id]?.last }];
  }));
  const ids = portfolioFunds(p);
  const market = marketFromDisk([...ids, "02"]);
  const contracts = portfolioToSpecs(p, addYears(latest, -p.years));
  return runEvents({ market, contracts, events: EVENTS.filter((e) => e.kind === "major"), latest, funds }).map((r) => ({
    id: r.ev.id, label: r.ev.label, short: r.ev.short, status: r.status, ongoing: r.win.ongoing,
    worst: r.metrics?.worst ?? null, worstGain: r.metrics?.worstGain ?? null, investedAtWorst: r.metrics?.investedAtWorst ?? null, recovered: r.metrics?.recovered ?? false, recoverMonths: r.metrics?.recoverMonths ?? null, recoverDate: r.metrics?.recoverDate ?? null, nowRet: r.metrics?.nowRet ?? null,
    r36: r.metrics?.horizons.find((h) => h.months === 36)?.ret ?? null, r60: r.metrics?.horizons.find((h) => h.months === 60)?.ret ?? null,
    missingYear: r.missing[0] ? r.missing[0].navStart.slice(0, 4) : null,
  }));
}
