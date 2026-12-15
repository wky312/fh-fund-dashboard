/** 彙總 Bootstrap 路徑：逐月分位、期末分布、下檔機率（純函式）。 */
import type { PathOut } from "./runPaths";

/** 已排序陣列的分位數（線性內插，p∈[0,1]） */
export function quantile(sorted: ArrayLike<number>, p: number): number {
  const n = sorted.length;
  if (!n) return NaN;
  const x = Math.min(Math.max(p, 0), 1) * (n - 1);
  const i = Math.floor(x);
  const f = x - i;
  return i + 1 < n ? sorted[i] * (1 - f) + sorted[i + 1] * f : sorted[i];
}
const sortNum = (a: number[]) => Float64Array.from(a).sort();
const share = (n: number, of: number) => (of ? n / of : 0);

export const PCTS = [0.05, 0.25, 0.5, 0.75, 0.95] as const;
export type Bands = { p5: number[]; p25: number[]; p50: number[]; p75: number[]; p95: number[] };

export type HistBin = { lo: number; hi: number; n: number };

export type SimSummary = {
  n: number;
  months: string[];
  bands: Bands;
  /** 逐月累積投入（中位數；加倍扣款等規則會讓各路徑略有不同） */
  invested: number[];
  /** 逐月「帳面低於累積投入」的機率 */
  lossByMonth: number[];
  final: { invested: number; p5: number; p25: number; p50: number; p75: number; p95: number; mean: number };
  /** 期末（資產＋已領回）低於累積投入的機率 */
  pLoss: number;
  /** 期末虧損超過本金 20% 的機率 */
  pLoss20: number;
  /** 過程中曾經帳面低於投入本金的機率（月底取樣） */
  pEverLoss: number;
  pMdd20: number;
  pMdd30: number;
  pMdd50: number;
  /** 時間加權淨值的最大回檔（%，正數）：中位數與較差 1/10 */
  mdd: { p50: number; p90: number };
  /** 過程中最深帳面虧損：金額（元，負數）與相對當時累積投入（%）——中位數與較差 1/10 */
  worst: { amtP50: number; amtP10: number; pctP50: number; pctP10: number };
  irr: { p5: number; p10: number; p25: number; p50: number; p75: number; p90: number; p95: number } | null;
  hist: HistBin[];
  /** 期末資產較差 1/10 的門檻（P10） */
  finalP10: number;
  /** 期末資產較好 1/10 的門檻（P90） */
  finalP90: number;
  /** 期末結果分組（期末資產＋已領回 ÷ 累積投入）：虧損／賺 0–50%／賺 50–100%／翻倍以上，四者合計 1 */
  buckets: { loss: number; g0: number; g50: number; g100: number };
  /** 期末值分別最接近 P10／P50／P90 的路徑索引（代表性情境） */
  reps: { p10: number; p50: number; p90: number };
  /** 月月領能否一路領下去：pKeep＝期間內沒用完的比例、dates＝用完的日期（升冪）；沒有月月領為 null */
  pay: { pKeep: number; dates: string[] } | null;
};

export function aggregate(paths: PathOut[], months: string[], bins = 24, hasMonthly = false): SimSummary {
  const n = paths.length;
  const M = months.length;
  const bands: Bands = { p5: [], p25: [], p50: [], p75: [], p95: [] };
  const invested: number[] = [];
  const lossByMonth: number[] = [];
  const col = new Float64Array(n);
  const icol = new Float64Array(n);
  for (let j = 0; j < M; j++) {
    let loss = 0;
    for (let i = 0; i < n; i++) {
      col[i] = paths[i].wealth[j];
      icol[i] = paths[i].invested[j];
      if (icol[i] > 0 && col[i] < icol[i] - 0.5) loss++;
    }
    const s = Float64Array.from(col).sort();
    bands.p5.push(quantile(s, 0.05));
    bands.p25.push(quantile(s, 0.25));
    bands.p50.push(quantile(s, 0.5));
    bands.p75.push(quantile(s, 0.75));
    bands.p95.push(quantile(s, 0.95));
    invested.push(quantile(Float64Array.from(icol).sort(), 0.5));
    lossByMonth.push(share(loss, n));
  }
  const fw = paths.map((p) => p.finalWealth);
  const fs = sortNum(fw);
  const finv = quantile(sortNum(paths.map((p) => p.finalInvested)), 0.5);
  let pLoss = 0, pLoss20 = 0, ever = 0, m20 = 0, m30 = 0, m50 = 0, g0 = 0, g50 = 0, g100 = 0;
  for (const p of paths) {
    if (p.finalWealth < p.finalInvested - 0.5) pLoss++;
    else if (p.finalWealth < p.finalInvested * 1.5) g0++;
    else if (p.finalWealth < p.finalInvested * 2) g50++;
    else g100++;
    if (p.finalWealth < p.finalInvested * 0.8) pLoss20++;
    if (p.mdd >= 20) m20++;
    if (p.mdd >= 30) m30++;
    if (p.mdd >= 50) m50++;
    if (p.worstPct < -0.05) ever++;
  }
  const mdds = sortNum(paths.map((p) => p.mdd));
  const amts = sortNum(paths.map((p) => p.worstGain));
  const pcts = sortNum(paths.map((p) => p.worstPct));
  const irrs = paths.map((p) => p.irr).filter((v): v is number => v != null && Number.isFinite(v));
  const is = sortNum(irrs);
  // 直方圖：以 P1–P99 為範圍，兩端併入首尾格，避免極端值把圖壓扁
  const lo = quantile(fs, 0.01), hi = quantile(fs, 0.99);
  const w = (hi - lo) / bins || 1;
  const hist: HistBin[] = Array.from({ length: bins }, (_, b) => ({ lo: lo + b * w, hi: lo + (b + 1) * w, n: 0 }));
  for (const v of fw) hist[Math.min(bins - 1, Math.max(0, Math.floor((v - lo) / w)))].n++;
  const nearest = (target: number) => {
    let best = 0, d = Infinity;
    fw.forEach((v, i) => { const e = Math.abs(v - target); if (e < d) { d = e; best = i; } });
    return best;
  };
  const dates = paths.map((p) => p.depletedOn).filter((d): d is string => !!d).sort();
  return {
    pay: hasMonthly ? { pKeep: share(n - dates.length, n), dates } : null,
    n, months, bands, invested, lossByMonth,
    final: { invested: finv, p5: quantile(fs, 0.05), p25: quantile(fs, 0.25), p50: quantile(fs, 0.5), p75: quantile(fs, 0.75), p95: quantile(fs, 0.95),
      mean: fw.reduce((s, v) => s + v, 0) / (n || 1) },
    pLoss: share(pLoss, n), pLoss20: share(pLoss20, n), pEverLoss: share(ever, n),
    pMdd20: share(m20, n), pMdd30: share(m30, n), pMdd50: share(m50, n),
    mdd: { p50: quantile(mdds, 0.5), p90: quantile(mdds, 0.9) },
    worst: { amtP50: quantile(amts, 0.5), amtP10: quantile(amts, 0.1), pctP50: quantile(pcts, 0.5), pctP10: quantile(pcts, 0.1) },
    finalP10: quantile(fs, 0.1),
    finalP90: quantile(fs, 0.9),
    buckets: { loss: share(pLoss, n), g0: share(g0, n), g50: share(g50, n), g100: share(g100, n) },
    irr: is.length ? { p5: quantile(is, 0.05), p10: quantile(is, 0.1), p25: quantile(is, 0.25), p50: quantile(is, 0.5), p75: quantile(is, 0.75), p90: quantile(is, 0.9), p95: quantile(is, 0.95) } : null,
    hist,
    reps: { p10: nearest(quantile(fs, 0.1)), p50: nearest(quantile(fs, 0.5)), p90: nearest(quantile(fs, 0.9)) },
  };
}
