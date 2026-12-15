/** 跑一批 Bootstrap 路徑（主執行緒與 Web Worker 共用；純函式、可測）。 */
import type { FundInfo } from "../engine/market";
import { simulate } from "../engine/simulate";
import type { ContractSpec } from "../engine/specs";
import { assemble, blockStarts, BLOCK } from "./bootstrap";
import { mulberry32, pathSeed } from "./rng";
import { monthEnds, synthCal, synthMarket } from "./synth";

/** 一次模擬需要的全部輸入（可序列化，傳進 Worker） */
export type SimJob = {
  specs: ContractSpec[]; // 已平移到第 0 天開始
  ids: string[];
  infos: Record<string, FundInfo>;
  lastN: number[];
  r: Float64Array[]; // 共同區間日報酬
  shift: number[]; // 報酬假設平移量
  dates: string[]; // 合成日曆
  seed: number;
  block?: number;
};

/** 每條路徑留下的精簡結果 */
export type PathOut = {
  /** 月底「資產＋累計已領回」 */
  wealth: Float64Array;
  /** 月底累積投入 */
  invested: Float64Array;
  /** 月底資產市值（不含已領回） */
  value: Float64Array;
  finalValue: number;
  finalWealth: number;
  finalInvested: number;
  received: number;
  irr: number | null;
  /** 最大回檔（%，正數）：時間加權淨值指數自高點的最大跌幅——不受新投入或提領影響，等同「持有部位」的跌幅 */
  mdd: number;
  /** 最深回檔發生的月份索引（月底取樣） */
  mddAt: number;
  /** 過程中最深帳面虧損：min(資產＋已領回 − 累積投入)（元，≤0） */
  worstGain: number;
  /** 同一時點相對當時累積投入的比率（%，≤0） */
  worstPct: number;
  /** 月月領：最早用罄（或停止）日；沒用完或沒有月月領為 null */
  depletedOn: string | null;
};

/** 時間加權報酬指數的最大回檔。流量記在日終（當日淨值申購／買回）：r_t = (V_t + ΔW_t − ΔC_t) / V_{t−1} − 1；
 *  V_{t−1} 過小（尚未投入或月月領已用罄）時該日報酬記 0。回傳 [mdd%, 發生日索引] */
export function twrDrawdown(V: number[], C: number[], W: number[]): [number, number] {
  let idx = 1, peak = 1, mdd = 0, at = 0;
  const cMax = C.length ? C[C.length - 1] : 0;
  const eps = Math.max(1, cMax * 1e-4);
  for (let t = 1; t < V.length; t++) {
    const prev = V[t - 1];
    if (prev >= eps) {
      const r = (V[t] + (W[t] - W[t - 1]) - (C[t] - C[t - 1])) / prev - 1;
      if (Number.isFinite(r)) idx *= 1 + r;
    }
    if (idx > peak) peak = idx;
    else {
      const dd = (1 - idx / peak) * 100;
      if (dd > mdd) { mdd = dd; at = t; }
    }
  }
  return [mdd, at];
}

export function runPath(job: SimJob, i: number, me: number[] = monthEnds(job.dates)): PathOut {
  const rng = mulberry32(pathSeed(job.seed, i));
  const T = job.r[0].length;
  const N = job.dates.length;
  const starts = blockStarts(T, N - 1, rng, job.block ?? BLOCK);
  const rets = assemble(job.r, starts, N - 1, job.shift, job.block ?? BLOCK);
  const cal = synthCal(job.dates);
  const m = synthMarket(cal, job.ids, job.infos, job.lastN, rets);
  const res = simulate(job.specs, job.dates[N - 1], m, { lean: true });
  const st = res.stats.all;
  const off = N - res.x.length; // 第一筆合約開始前的天數（通常為 0）
  const at = (arr: number[], k: number) => (k - off >= 0 ? arr[k - off] : 0);
  const wealth = new Float64Array(me.length);
  const invested = new Float64Array(me.length);
  const value = new Float64Array(me.length);
  me.forEach((k, j) => {
    value[j] = at(res.total, k);
    wealth[j] = value[j] + at(res.received, k);
    invested[j] = at(res.invested, k);
  });
  const [mdd, ddK] = twrDrawdown(res.total, res.invested, res.received);
  const worstK = ddK + off;
  let worstGain = 0, worstPct = 0;
  for (let k = 0; k < res.total.length; k++) {
    const g = res.total[k] + res.received[k] - res.invested[k];
    if (g < worstGain) { worstGain = g; worstPct = res.invested[k] > 0 ? (g / res.invested[k]) * 100 : 0; }
  }
  let mddAt = 0;
  while (mddAt < me.length - 1 && me[mddAt] < worstK) mddAt++;
  const depletedOn = job.specs
    .filter((c) => c.type === "monthly")
    .map((c) => res.events[c.id]?.depletedOn ?? res.events[c.id]?.stoppedOn)
    .filter((d): d is string => !!d)
    .sort()[0] ?? null;
  return {
    depletedOn,
    wealth, invested, value,
    finalValue: st.value, finalWealth: st.value + st.received, finalInvested: st.invested, received: st.received,
    irr: st.irr, mdd, mddAt, worstGain, worstPct,
  };
}

export function runPaths(job: SimJob, from: number, to: number): PathOut[] {
  const me = monthEnds(job.dates);
  const out: PathOut[] = [];
  for (let i = from; i < to; i++) out.push(runPath(job, i, me));
  return out;
}
