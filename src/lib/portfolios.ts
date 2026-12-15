/** 推薦組合：設定型別與「帶參數開啟試算頁」的連結產生器（純函式，server / client 皆可用） */
import { DEFAULT_STOP_FEE, specFromCfg, toQuery, type CompositeCfg } from "./composite";
import { encodePortfolio, type ContractSpec } from "./engine/specs";
import type { Target } from "./engine/specs";

export type McPortfolio = {
  id: string; type: "mother-child"; tag: string; name: string; reason: string;
  origin: string; initial: number; days: number[]; mode: CompositeCfg["mode"]; r?: number; targets: Target[]; years: number;
};
export type DcaPortfolio = {
  id: string; type: "dca"; tag: string; name: string; reason: string;
  fund: string; amount: number; days: number[]; years: number;
};
export type Portfolio = McPortfolio | DcaPortfolio;

/** 推薦組合的試算設定（手續費預設 0） */
export const mcCfg = (p: McPortfolio): CompositeCfg => ({
  origin: p.origin, initial: p.initial, days: p.days, mode: p.mode, r: p.r, feePct: 0, switchFeePct: 0, stopFeePct: DEFAULT_STOP_FEE, targets: p.targets,
});

/** 推薦組合轉成組合試算的合約（id c1；start 為投入起日） */
export function portfolioToSpecs(p: Portfolio, start: string): ContractSpec[] {
  if (p.type === "dca") return [{ type: "dca", id: "c1", start, fund: p.fund, amount: p.amount, days: p.days, feePct: 0, double: null, stop: null }];
  return [specFromCfg(mcCfg(p), start, "c1")];
}
export const portfolioFunds = (p: Portfolio): string[] => (p.type === "dca" ? [p.fund] : [p.origin, ...p.targets.map((t) => t.fund)]);

/** 歷史事件分析頁（總覽或單一事件）；帶著組合（合約）與進場時點，`o` 預設（高點日）不寫進網址 */
export function eventsHref(contracts: ContractSpec[], o?: string, eventId?: string): string {
  const q = [`p=${encodePortfolio({ contracts })}`];
  if (o && o !== "peak") q.push(`o=${o}`);
  return `/calc/events${eventId ? `/${eventId}` : ""}?${q.join("&")}`;
}
/** 推薦組合 → 歷史事件分析頁 */
export const scenariosHref = (p: Portfolio, start: string): string => eventsHref(portfolioToSpecs(p, start));

export function calcHref(p: Portfolio): string {
  if (p.type === "dca") {
    const q = new URLSearchParams({ fund: p.fund, amount: String(p.amount), days: p.days.join(","), years: String(p.years) });
    return `/calc/dca?${q}`;
  }
  return `/calc/mother-child?${toQuery(mcCfg(p), p.years)}`;
}

/** 試算頁可用的推薦組合（依後台順序）：只留基金都在該頁選單內的 */
export const dcaPresets = (items: Portfolio[], fundIds: Set<string>): DcaPortfolio[] =>
  items.filter((p): p is DcaPortfolio => p.type === "dca" && fundIds.has(p.fund));
export const mcPresets = (items: Portfolio[], originIds: Set<string>, stockIds: Set<string>): McPortfolio[] =>
  items.filter((p): p is McPortfolio => p.type === "mother-child" && originIds.has(p.origin) && p.targets.every((t) => stockIds.has(t.fund)));
