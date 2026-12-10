/** 投資方法頁的「設定產生器」：把客戶輸入的金額變成一組簡單配置，並產生帶入試算頁的連結。純函式。
 *  簡化規則（使用者指定）：扣款日固定每月 1 號；定時定額 1 檔；複合投資法 1 母 + 1～2 子；分 36 期；標準型；停利 15%。 */
import { DEFAULT_STOP_FEE, toQuery, type CompositeCfg } from "./composite";
import { planTotal, splitEven } from "./planning";

export const BILLING_DAY = 1;
export const DCA_MIN = 3000;
export const COMPOSITE_MIN = 240000;
export const COMPOSITE_MONTHS = 36;
export const COMPOSITE_TP = 15;
export const DEFAULT_YEARS = 5;
export const DCA_PRESETS = [3000, 5000, 10000, 30000];
export const COMPOSITE_PRESETS = [300000, 500000, 1000000, 3000000];

/** 取到千元整數（捨去）；低於下限或不是數字回 null */
export function normalizeAmount(v: number, min: number): number | null {
  if (!Number.isFinite(v)) return null;
  const n = Math.floor(v / 1000) * 1000;
  return n >= min ? n : null;
}

export type DcaPlan = { amount: number; perYear: number; day: number };
export function dcaPlan(v: number): DcaPlan | null {
  const amount = normalizeAmount(v, DCA_MIN);
  return amount == null ? null : { amount, perYear: amount * 12, day: BILLING_DAY };
}

export const dcaHref = (fund: string, amount: number, years = DEFAULT_YEARS) =>
  `/calc/dca?${new URLSearchParams({ fund, amount: String(amount), days: String(BILLING_DAY), years: String(years) })}`;

export type CompositePlan =
  | { ok: true; initial: number; months: number; monthly: number; amounts: number[] }
  | { ok: false; reason: string };

/** nTargets 檔子基金（1 或 2）：每月合計 = 總資金 ÷ 36 捨去到千元，平均分給各檔 */
export function compositePlan(v: number, nTargets: 1 | 2): CompositePlan {
  const initial = normalizeAmount(v, COMPOSITE_MIN);
  if (initial == null) return { ok: false, reason: `總資金至少 ${COMPOSITE_MIN.toLocaleString("en-US")} 元` };
  const monthly = planTotal(initial, COMPOSITE_MONTHS, 1);
  const amounts = splitEven(monthly, nTargets);
  if (!amounts) return { ok: false, reason: `分成 ${nTargets} 檔子基金，每檔每月要至少 3,000 元，資金需再多一些` };
  return { ok: true, initial, months: COMPOSITE_MONTHS, monthly, amounts };
}

export function compositeCfg(origin: string, targets: string[], plan: Extract<CompositePlan, { ok: true }>): CompositeCfg {
  return {
    origin, initial: plan.initial, days: [BILLING_DAY], mode: "std", feePct: 0, switchFeePct: 0, stopFeePct: DEFAULT_STOP_FEE,
    targets: targets.map((fund, i) => ({ fund, amount: plan.amounts[i], tp: COMPOSITE_TP })),
  };
}

export const compositeHref = (origin: string, targets: string[], plan: Extract<CompositePlan, { ok: true }>, years = DEFAULT_YEARS) =>
  `/calc/mother-child?${toQuery(compositeCfg(origin, targets, plan), years)}`;
