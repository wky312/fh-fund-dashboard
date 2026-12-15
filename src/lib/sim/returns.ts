/** 由還原淨值 `i`（總報酬）建立「共同區間」的日對數報酬矩陣（純函式）。
 *  共同區間＝所有基金都已有淨值的期間；日曆＝傳入的營業日曆（各基金向前補值，休市日報酬為 0）。 */
import type { NavSeries } from "../types";

export type ReturnMatrix = {
  ids: string[];
  /** 共同區間的日期（含起點），長度 T+1 */
  dates: string[];
  /** 每檔基金 T 個日對數報酬（第 t 個＝dates[t] → dates[t+1]） */
  r: Float64Array[];
  /** 共同區間內的平均日對數報酬 */
  muCommon: number[];
  /** 該基金全部歷史的平均日對數報酬（同一日曆、自首筆淨值起） */
  muFull: number[];
  /** 各基金首筆淨值日 */
  navStart: string[];
  /** 最新實際淨值 `n`（期初價格） */
  lastN: number[];
};

/** 把淨值序列對齊到日曆並向前補值；首筆淨值前為 NaN */
export function alignIndex(cal: string[], s: NavSeries, field: "i" | "n" = "i"): Float64Array {
  const out = new Float64Array(cal.length).fill(NaN);
  const src = s[field];
  let j = 0;
  let last = NaN;
  for (let k = 0; k < cal.length; k++) {
    while (j < s.d.length && s.d[j] <= cal[k]) {
      if (Number.isFinite(src[j]) && src[j] > 0) last = src[j];
      j++;
    }
    out[k] = last;
  }
  return out;
}

/** actualStart：序列前段接了指數推估的基金 → 其首筆實際淨值日（平均報酬與 navStart 只算實際期間） */
export function buildReturns(cal: string[], navs: Record<string, NavSeries>, ids: string[], latest?: string, actualStart: Record<string, string> = {}): ReturnMatrix {
  const uniq = [...new Set(ids)];
  const endK = latest ? (() => { let k = cal.length - 1; while (k > 0 && cal[k] > latest) k--; return k; })() : cal.length - 1;
  const aligned = uniq.map((id) => alignIndex(cal, navs[id]));
  const firstK = aligned.map((a) => a.findIndex((v) => Number.isFinite(v)));
  if (!uniq.length || firstK.some((k) => k < 0 || k >= endK)) {
    return { ids: uniq, dates: [], r: uniq.map(() => new Float64Array(0)), muCommon: uniq.map(() => 0), muFull: uniq.map(() => 0),
      navStart: uniq.map((id) => navs[id]?.d[0] ?? ""), lastN: uniq.map(() => NaN) };
  }
  const k0 = Math.max(...firstK);
  const T = endK - k0;
  const r = aligned.map((a) => {
    const out = new Float64Array(T);
    for (let t = 0; t < T; t++) out[t] = Math.log(a[k0 + t + 1] / a[k0 + t]);
    return out;
  });
  const muCommon = r.map((x) => (T ? x.reduce((s, v) => s + v, 0) / T : 0));
  const muFull = aligned.map((a, f) => {
    const real = actualStart[uniq[f]];
    const from = real ? Math.max(firstK[f], cal.findIndex((d) => d >= real)) : firstK[f];
    const n = endK - from;
    return n > 0 ? Math.log(a[endK] / a[from]) / n : 0;
  });
  const lastN = uniq.map((id) => {
    const s = navs[id];
    let j = s.d.length - 1;
    while (j > 0 && s.d[j] > cal[endK]) j--;
    return s.n[j];
  });
  return { ids: uniq, dates: cal.slice(k0, endK + 1), r, muCommon, muFull, navStart: uniq.map((id) => actualStart[id] ?? navs[id].d[0]), lastN };
}

/** 共同區間的年數（以日期差計） */
export const commonYears = (m: ReturnMatrix): number =>
  m.dates.length < 2 ? 0 : (Date.parse(m.dates[m.dates.length - 1]) - Date.parse(m.dates[0])) / (365.25 * 86400000);
