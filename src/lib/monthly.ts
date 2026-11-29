/** 金複合月月領（F7）共用：複合投資法設定 + 領回參數。複合欄位的網址解析/序列化全部重用 composite.ts。 */
import { parseCompositeParams, specFromCfg, toQuery, type CompositeCfg, type ParsedParams } from "./composite";
import type { Market } from "./engine/market";
import { simulate, type SimResult } from "./engine/simulate";
import type { MonthlySpec } from "./engine/specs";

export const MM_FUND = "02";

export type MonthlyCfg = CompositeCfg & { payDay: 1 | 15; firstPay: string; payAmount: number; multiple: number };

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** 預設首次領回年月＝開始日 +2 個月；若仍未滿三十日（月底起算）再順延一個月 */
export function defaultFirstPay(start: string, payDay: number): string {
  let y = Number(start.slice(0, 4));
  let m = Number(start.slice(5, 7)) + 2;
  const min = addDays(start, 30);
  for (;;) {
    while (m > 12) { m -= 12; y++; }
    const ym = `${y}-${String(m).padStart(2, "0")}`;
    if (`${ym}-${String(payDay).padStart(2, "0")}` >= min) return ym;
    m++;
  }
}

/** 預設領回金額：不超過首次申購 2% 的最大千元整數倍，且不高於 10,000 */
export function defaultPayAmount(initial: number): number {
  return Math.max(1000, Math.min(10000, Math.floor((initial * 0.02) / 1000) * 1000));
}

export function specFromMonthly(cfg: MonthlyCfg, start: string, id = "monthly"): MonthlySpec {
  return { ...specFromCfg(cfg, start, id), type: "monthly", payDay: cfg.payDay, firstPay: cfg.firstPay, payAmount: cfg.payAmount, multiple: cfg.multiple };
}

export type ParsedMonthly = ParsedParams & { payDay: 1 | 15; firstPay: string | null; payAmount: number | null; multiple: number };

export function parseMonthlyParams(get: (k: string) => string | null, parseDays: (v: string | null) => number[] | null): ParsedMonthly {
  const base = parseCompositeParams(get, parseDays);
  const pay = Number(get("pay"));
  const mult = Number(get("mult"));
  const first = get("first");
  return {
    ...base,
    payDay: get("pday") === "15" ? 15 : 1,
    firstPay: first && /^\d{4}-(0[1-9]|1[0-2])$/.test(first) ? first : null,
    payAmount: Number.isFinite(pay) && pay > 0 ? pay : null,
    multiple: Number.isInteger(mult) && mult >= 2 && mult <= 24 ? mult : 6,
  };
}

export function monthlyToQuery(cfg: MonthlyCfg, years: number): URLSearchParams {
  const q = toQuery(cfg, years);
  q.set("pday", String(cfg.payDay));
  q.set("first", cfg.firstPay);
  q.set("pay", String(cfg.payAmount));
  q.set("mult", String(cfg.multiple));
  return q;
}

export type MonthlyRun = { spec: MonthlySpec; res: SimResult };
export const runMonthly = (market: Market, cfg: MonthlyCfg, start: string, end: string): MonthlyRun => {
  const spec = specFromMonthly(cfg, start);
  return { spec, res: simulate([spec], end, market) };
};
