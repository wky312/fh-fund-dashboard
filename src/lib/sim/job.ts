/** 由組合合約與歷史淨值組出一次未來情境模擬的工作（純函式；主執行緒使用）。 */
import type { FundInfo } from "../engine/market";
import type { ContractSpec } from "../engine/specs";
import { validate } from "../engine/validate";
import { shiftSpecs } from "../scenarios/events";
import type { NavSeries } from "../types";
import { shiftsFor, type ReturnMode } from "./bootstrap";
import { buildReturns, type ReturnMatrix } from "./returns";
import type { SimJob } from "./runPaths";
import { synthCal, synthCalendar, synthMarket } from "./synth";

export const HORIZONS = [5, 10, 20] as const;
export type SimHorizon = (typeof HORIZONS)[number];
export type SimSettings = { y: SimHorizon; a: ReturnMode };
// 報酬假設只開放「歷史平均」（2026-12-04 使用者決定）；cons/zero 保留型別以相容舊網址，讀到時一律改用 hist
export const DEFAULT_SIM: SimSettings = { y: 10, a: "hist" };
export const DEFAULT_PATHS = 1000;

export const MODE_INFO: Record<ReturnMode, { label: string; note: string }> = {
  cons: { label: "保守", note: "把各基金歷史平均報酬打五折，波動與大跌幅度維持歷史原樣。" },
  hist: { label: "歷史平均", note: "沿用各基金成立以來的平均報酬；過去表現較好的基金，結果也會偏樂觀。" },
  zero: { label: "零報酬", note: "把平均報酬設為 0，只看「波動」本身會帶來多大的起伏。" },
};

export type BuiltJob = { job: SimJob; R: ReturnMatrix; dropped: { id: string; reasons: string[] }[] };

export function buildJob(a: {
  cal: string[];
  navs: Record<string, NavSeries>;
  ids: string[];
  infos: Record<string, FundInfo>;
  contracts: ContractSpec[];
  latest: string;
  settings: SimSettings;
  seed: number;
  actualStart?: Record<string, string>;
}): BuiltJob {
  const R = buildReturns(a.cal, a.navs, a.ids, a.latest, a.actualStart);
  const dates = synthCalendar(a.cal, a.latest, a.settings.y);
  const shifted = shiftSpecs(a.contracts, dates[0]);
  // 用零報酬的合成市場跑一次表單驗證（成立日已改為第 0 天），不合規的合約略過
  const flat = synthMarket(synthCal(dates), R.ids, a.infos, R.lastN, R.ids.map(() => new Float64Array(dates.length)));
  const dropped: BuiltJob["dropped"] = [];
  const specs = shifted.filter((c) => {
    const e = validate(c, flat, dates[dates.length - 1]);
    if (e.length) dropped.push({ id: c.id, reasons: e });
    return !e.length;
  });
  return {
    R, dropped,
    job: { specs, ids: R.ids, infos: a.infos, lastN: R.lastN, r: R.r, shift: shiftsFor(R.muCommon, R.muFull, a.settings.a), dates, seed: a.seed },
  };
}
