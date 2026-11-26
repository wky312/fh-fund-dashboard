import type { NavSeries } from "./types";

/** 定期定額回測：以「還原指數」當價格（配息等於以除息日淨值自動再投入）。純函式、可離線測試。 */
/** amount＝每次扣款金額；days＝每月扣款日（1–28，可多日，同月多日各扣一次） */
export type DcaParams = { amount: number; days: number[]; start: string; end: string; feePct: number };
export type DcaRow = { date: string; price: number; amount: number; units: number; cumInvested: number; value: number };
export type DcaResult = {
  n: number; first: string; last: string;
  invested: number; value: number; profit: number; ret: number; irr: number | null;
  lump: { value: number; profit: number; ret: number; irr: number | null };
  x: string[]; investedLine: number[]; dcaLine: number[]; lumpLine: number[];
  rows: DcaRow[];
};

/** 第一個 >= t 的索引；沒有則 -1 */
export function firstOnOrAfter(d: string[], t: string): number {
  let lo = 0, hi = d.length - 1, ans = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (d[m] >= t) { ans = m; hi = m - 1; } else lo = m + 1; }
  return ans;
}
/** 最後一個 <= t 的索引；沒有則 -1 */
export function lastOnOrBefore(d: string[], t: string): number {
  let lo = 0, hi = d.length - 1, ans = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (d[m] <= t) { ans = m; lo = m + 1; } else hi = m - 1; }
  return ans;
}

const DAY = 86400000;
const days = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY;

/** 年化內部報酬率（XIRR）：二分法；現金流需正負皆有 */
export function xirr(cfs: { date: string; v: number }[]): number | null {
  if (cfs.length < 2 || !cfs.some((c) => c.v < 0) || !cfs.some((c) => c.v > 0)) return null;
  const t0 = days(cfs[0].date);
  const f = (r: number) => cfs.reduce((s, c) => s + c.v / Math.pow(1 + r, (days(c.date) - t0) / 365), 0);
  let lo = -0.99, hi = 50;
  let flo = f(lo), fhi = f(hi);
  if (flo * fhi > 0) return null;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2, fm = f(mid);
    if (Math.abs(fm) < 1e-7) return mid;
    if (flo * fm < 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
  }
  return (lo + hi) / 2;
}

/** 扣款日清單：自 start 起每月於 days 各扣一次，遇非交易日順延至下一個淨值日；超過 end 即停。
 *  回傳每次扣款對應的淨值索引（不去重：同月兩個扣款日順延到同一天時各扣一次）。 */
export function debitIndexes(d: string[], p: DcaParams): number[] {
  const days = [...new Set(p.days.map((x) => Math.min(Math.max(1, Math.round(x)), 28)))].sort((a, b) => a - b);
  const out: number[] = [];
  if (!days.length) return out;
  let [y, m] = [Number(p.start.slice(0, 4)), Number(p.start.slice(5, 7))];
  for (let guard = 0; guard < 1200; guard++) {
    for (const day of days) {
      const date = `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (date > p.end) return out;
      if (date < p.start) continue;
      const idx = firstOnOrAfter(d, date);
      if (idx < 0 || d[idx] > p.end) return out;
      out.push(idx);
    }
    m++; if (m > 12) { m = 1; y++; }
  }
  return out;
}

export function simulate(nav: Pick<NavSeries, "d" | "i">, p: DcaParams): DcaResult | null {
  const { d, i } = nav;
  const dIdx = debitIndexes(d, p);
  if (!dIdx.length) return null;
  const endIdx = lastOnOrBefore(d, p.end);
  if (endIdx < dIdx[0]) return null;
  const keep = 1 - Math.max(0, p.feePct) / 100;

  let units = 0, invested = 0, next = 0;
  const x: string[] = [], investedLine: number[] = [], dcaLine: number[] = [], rows: DcaRow[] = [];
  const cfs: { date: string; v: number }[] = [];
  for (let k = dIdx[0]; k <= endIdx; k++) {
    let cnt = 0;
    while (next < dIdx.length && dIdx[next] === k) { cnt++; next++; }
    if (cnt) {
      const amt = cnt * p.amount;
      units += (amt * keep) / i[k]; invested += amt;
      cfs.push({ date: d[k], v: -amt });
      rows.push({ date: d[k], price: i[k], amount: amt, units, cumInvested: invested, value: units * i[k] });
    }
    x.push(d[k]); investedLine.push(invested); dcaLine.push(units * i[k]);
  }
  const value = units * i[endIdx];
  cfs.push({ date: d[endIdx], v: value });

  // 單筆：期初（首次扣款日）一次投入「相同總額」
  const lumpUnits = (invested * keep) / i[dIdx[0]];
  const lumpLine = x.map((_, j) => lumpUnits * i[dIdx[0] + j]);
  const lumpValue = lumpUnits * i[endIdx];
  const lumpIrr = xirr([{ date: d[dIdx[0]], v: -invested }, { date: d[endIdx], v: lumpValue }]);

  return {
    n: dIdx.length, first: d[dIdx[0]], last: d[endIdx],
    invested, value, profit: value - invested, ret: (value / invested - 1) * 100, irr: xirr(cfs),
    lump: { value: lumpValue, profit: lumpValue - invested, ret: (lumpValue / invested - 1) * 100, irr: lumpIrr },
    x, investedLine, dcaLine, lumpLine, rows,
  };
}
