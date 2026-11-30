/** 複合投資法「依期數快速設定」：把原始基金金額分成 N 個月、每月 D 次轉申購，
 *  每次合計金額取千元整數，再依權重分給 1–5 檔標的（每檔 ≥ 3,000、千元整數、合計恆等於每次合計）。純函式。 */

export const MIN_TARGET = 3000;
export const PLAN_MONTHS = [24, 30, 36] as const;

/** 每次轉申購合計 = floor(原始基金金額 ÷ (月數 × 每月次數) ÷ 1000) × 1000（無條件捨去到千元，不會超過原始基金金額） */
export function planTotal(initial: number, months: number, daysPerMonth: number): number {
  const n = months * daysPerMonth;
  if (!(initial > 0) || n <= 0) return 0;
  return Math.floor(initial / n / 1000) * 1000;
}

/** 此條件下每檔每次是否都達得到 3,000 */
export const planFeasible = (initial: number, months: number, daysPerMonth: number, nTargets: number) =>
  planTotal(initial, months, daysPerMonth) >= MIN_TARGET * nTargets;

/**
 * 把 total（千元倍數）依權重分給 n 檔：每檔 ≥ 3,000、千元整數、總和恰為 total。
 * 做法：先各取「理想值捨去到千元」並補到 3,000，再用最大餘數法一次 1,000 地補 / 扣到剛好。
 * total < 3,000×n 或 total 非千元倍數時回傳 null。
 */
export function scaleTo(weights: number[], total: number): number[] | null {
  const n = weights.length;
  if (n === 0 || total % 1000 !== 0 || total < MIN_TARGET * n) return null;
  const sum = weights.reduce((s, w) => s + Math.max(w, 0), 0);
  const ideal = weights.map((w) => (sum > 0 ? (total * Math.max(w, 0)) / sum : total / n));
  const a = ideal.map((x) => Math.max(MIN_TARGET, Math.floor(x / 1000) * 1000));
  let diff = total - a.reduce((s, x) => s + x, 0);
  const order = (desc: (i: number) => number) => [...a.keys()].sort((i, j) => desc(j) - desc(i) || i - j);
  let guard = 0;
  while (diff !== 0 && guard++ < 10000) {
    if (diff > 0) {
      for (const i of order((k) => ideal[k] - a[k])) { if (diff <= 0) break; a[i] += 1000; diff -= 1000; }
    } else {
      for (const i of order((k) => a[k] - ideal[k])) { if (diff >= 0) break; if (a[i] > MIN_TARGET) { a[i] -= 1000; diff += 1000; } }
    }
  }
  return diff === 0 ? a : null;
}

/** 平均分配（權重相同） */
export const splitEven = (total: number, n: number) => scaleTo(Array(n).fill(1), total);

/**
 * 使用者把第 i 檔改成 v：夾到可行範圍並取千元整數，其餘各檔依原比例分掉剩下的金額，合計維持 total。
 * 只有一檔時恆為 [total]。
 */
export function redistributeEdit(amounts: number[], i: number, v: number, total: number): number[] | null {
  const n = amounts.length;
  if (n === 1) return total >= MIN_TARGET ? [total] : null;
  const hi = total - MIN_TARGET * (n - 1);
  if (hi < MIN_TARGET) return null;
  const mine = Math.min(hi, Math.max(MIN_TARGET, Math.round(v / 1000) * 1000));
  const rest = scaleTo(amounts.filter((_, k) => k !== i), total - mine);
  if (!rest) return null;
  const out: number[] = [];
  let r = 0;
  for (let k = 0; k < n; k++) out.push(k === i ? mine : rest[r++]);
  return out;
}
