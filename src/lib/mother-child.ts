import { debitIndexes, xirr } from "./dca";
import type { NavSeries } from "./types";

/**
 * 複合投資法（母子基金）回測。價格一律用「還原指數」（配息再投入）。
 * 規則：
 *  1. 期初把 initial 全數單筆投入「母基金」。
 *  2. 每月於 days（可多日；非交易日順延）自母基金贖回 perTransfer，轉申購「子基金」（扣子基金申購手續費 feePct）。
 *     母基金餘額不足時轉入剩餘全部；餘額為 0 即不再轉入。
 *  3. 停利：子基金「本輪累積報酬率」（市值 / 本輪投入成本 − 1）≥ stopProfitPct 時，當日全數贖回子基金、回流母基金，
 *     本輪成本歸零，下一個扣款日重新開始。stopProfitPct = null 表示不停利。
 *  4. 兩檔基金淨值日期不同時，以「聯集日曆」運算，缺值日沿用前一個淨值（向前補值）。不計贖回費用與稅負。
 */
export type McParams = {
  initial: number; perTransfer: number; days: number[]; start: string; end: string;
  stopProfitPct: number | null; feePct: number;
};
/** held＝本輪第一次轉入到停利的日曆天數 */
export type StopEvent = { date: string; cost: number; proceeds: number; gainPct: number; held: number };
export type StratKey = "mc" | "noStop" | "motherOnly" | "childOnly";
export type Stat = { key: StratKey; label: string; value: number; ret: number; irr: number | null; mdd: number };
export type McResult = {
  first: string; last: string; x: string[];
  total: number[]; mother: number[]; child: number[]; noStop: number[]; motherOnly: number[]; childOnly: number[];
  stats: Stat[]; stops: StopEvent[];
  transfers: number; transferred: number; exhaustedOn: string | null;
  motherEnd: number; childEnd: number;
};

type Pair = Pick<NavSeries, "d" | "i">;

function unionCalendar(m: Pair, c: Pair, start: string, end: string) {
  const s = start > m.d[0] ? start : m.d[0];
  const s2 = s > c.d[0] ? s : c.d[0];
  const set = new Set<string>();
  for (const d of m.d) if (d >= s2 && d <= end) set.add(d);
  for (const d of c.d) if (d >= s2 && d <= end) set.add(d);
  const U = [...set].sort();
  const fill = (p: Pair) => {
    const out: number[] = []; let j = -1;
    for (const d of U) { while (j + 1 < p.d.length && p.d[j + 1] <= d) j++; out.push(j >= 0 ? p.i[j] : NaN); }
    return out;
  };
  return { U, pm: fill(m), pc: fill(c) };
}

function maxDrawdown(v: number[]) {
  let peak = -Infinity, mdd = 0;
  for (const x of v) { peak = Math.max(peak, x); mdd = Math.min(mdd, x / peak - 1); }
  return mdd * 100;
}

function run(U: string[], pm: number[], pc: number[], p: McParams, tp: number | null) {
  const dIdx = debitIndexes(U, { amount: 0, days: p.days, start: U[0], end: p.end, feePct: 0 });
  const keep = 1 - Math.max(0, p.feePct) / 100;
  let mU = p.initial / pm[0], cU = 0, cost = 0, next = 0, transfers = 0, transferred = 0;
  let exhaustedOn: string | null = null, openedAt = U[0];
  const total: number[] = [], mother: number[] = [], child: number[] = [], stops: StopEvent[] = [];
  for (let k = 0; k < U.length; k++) {
    let cnt = 0;
    while (next < dIdx.length && dIdx[next] === k) { cnt++; next++; }
    for (let t = 0; t < cnt; t++) {
      const mv = mU * pm[k];
      if (mv <= 1e-6) { exhaustedOn ??= U[k]; break; }
      const amt = Math.min(p.perTransfer, mv);
      mU -= amt / pm[k]; cU += (amt * keep) / pc[k]; cost += amt; transfers++; transferred += amt;
      if (cost - amt < 1e-9) openedAt = U[k];
      if (mU * pm[k] <= 1e-6) exhaustedOn ??= U[k];
    }
    if (tp != null && cU > 0 && cost > 0) {
      const cv = cU * pc[k];
      if (cv / cost - 1 >= tp / 100) {
        stops.push({ date: U[k], cost, proceeds: cv, gainPct: (cv / cost - 1) * 100,
          held: Math.round((Date.parse(U[k]) - Date.parse(openedAt)) / 86400000) });
        mU += cv / pm[k]; cU = 0; cost = 0;
      }
    }
    const mv = mU * pm[k], cv = cU * pc[k];
    mother.push(mv); child.push(cv); total.push(mv + cv);
  }
  return { total, mother, child, stops, transfers, transferred, exhaustedOn };
}

export function simulateMotherChild(mother: Pair, child: Pair, p: McParams): McResult | null {
  if (!(p.initial > 0) || !(p.perTransfer > 0) || !p.days.length) return null;
  const { U, pm, pc } = unionCalendar(mother, child, p.start, p.end);
  if (U.length < 2 || pm.some(Number.isNaN) || pc.some(Number.isNaN)) return null;
  const main = run(U, pm, pc, p, p.stopProfitPct);
  const ns = run(U, pm, pc, p, null);
  const motherOnly = pm.map((v) => (p.initial / pm[0]) * v);
  const childOnly = pc.map((v) => (p.initial / pc[0]) * v);
  const last = U.length - 1;
  const mk = (key: StratKey, label: string, line: number[]): Stat => ({
    key, label, value: line[last], ret: (line[last] / p.initial - 1) * 100, mdd: maxDrawdown(line),
    irr: xirr([{ date: U[0], v: -p.initial }, { date: U[last], v: line[last] }]),
  });
  return {
    first: U[0], last: U[last], x: U,
    total: main.total, mother: main.mother, child: main.child, noStop: ns.total, motherOnly, childOnly,
    stats: [
      mk("mc", p.stopProfitPct == null ? "複合投資法（不停利）" : `複合投資法（停利 ${p.stopProfitPct}%）`, main.total),
      ...(p.stopProfitPct != null ? [mk("noStop", "同樣轉入、不停利", ns.total)] : []),
      mk("motherOnly", "母基金單筆持有", motherOnly),
      mk("childOnly", "子基金單筆持有", childOnly),
    ],
    stops: main.stops, transfers: main.transfers, transferred: main.transferred, exhaustedOn: main.exhaustedOn,
    motherEnd: main.mother[last], childEnd: main.child[last],
  };
}
