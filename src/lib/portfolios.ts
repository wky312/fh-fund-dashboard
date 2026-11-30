/** 推薦組合：設定型別與「帶參數開啟試算頁」的連結產生器（純函式，server / client 皆可用） */
import { DEFAULT_STOP_FEE, toQuery, type CompositeCfg } from "./composite";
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

export function calcHref(p: Portfolio): string {
  if (p.type === "dca") {
    const q = new URLSearchParams({ fund: p.fund, amount: String(p.amount), days: p.days.join(","), years: String(p.years) });
    return `/calc/dca?${q}`;
  }
  return `/calc/mother-child?${toQuery(mcCfg(p), p.years)}`;
}
