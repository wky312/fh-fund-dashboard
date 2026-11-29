import type { FundMeta, Kind, NavSeries } from "../types";
import type { Calendar } from "./calendar";

export type FundInfo = {
  id: string;
  name: string;
  kind: Kind;
  ccy: string;
  settleDays: number;
  domestic: boolean;
  twEqBal: boolean;
  distributing: boolean;
  /** ISO YYYY-MM-DD */
  inception: string;
};

/** 引擎需要的 FundMeta 欄位（傳給 client 時只送這些） */
export type FundMetaLite = Pick<
  FundMeta,
  "id" | "name" | "kind" | "ccy" | "inception" | "settle_days" | "domestic" | "tw_eq_bal" | "distributing"
>;

export function toFundInfo(m: FundMetaLite): FundInfo | null {
  if (m.settle_days == null) return null;
  return {
    id: m.id,
    name: m.name,
    kind: m.kind,
    ccy: m.ccy ?? "新臺幣",
    settleDays: m.settle_days,
    domestic: m.domestic,
    twEqBal: m.tw_eq_bal,
    distributing: m.distributing,
    inception: m.inception.replace(/\//g, "-"),
  };
}

export type Market = {
  cal: Calendar;
  fund(id: string): FundInfo;
  /** 向前補值；k 之前無淨值回 NaN */
  P(id: string, k: number): number;
  /** 最新淨值：國內 P(k)、海外 P(max(k-1,0)) */
  L(id: string, k: number): number;
  /** 當日每單位配息，無則 0 */
  div(id: string, k: number): number;
  /** 第一個有淨值的日曆索引；無則 -1 */
  firstIdx(id: string): number;
};

export function makeMarket(
  cal: Calendar,
  funds: Record<string, FundInfo>,
  navs: Record<string, NavSeries>,
): Market {
  const N = cal.d.length;
  const prices: Record<string, Float64Array> = {};
  const first: Record<string, number> = {};
  const divs: Record<string, Float64Array> = {};
  for (const id of Object.keys(navs)) {
    const s = navs[id];
    const arr = new Float64Array(N).fill(NaN);
    // 該基金的淨值日 → 價格（日期不在日曆者，向前補值時落在其後第一個日曆日之前的最近值）
    const byDate = new Map<string, number>();
    s.d.forEach((dt, j) => byDate.set(dt, s.n[j]));
    let j = 0;
    let last = NaN;
    for (let k = 0; k < N; k++) {
      while (j < s.d.length && s.d[j] <= cal.d[k]) {
        last = s.n[j];
        j++;
      }
      arr[k] = last;
    }
    prices[id] = arr;
    first[id] = arr.findIndex((v) => !Number.isNaN(v));
    const dv = new Float64Array(N);
    if (s.dv) {
      for (const [date, v] of Object.entries(s.dv)) {
        const k = cal.onOrAfter(date);
        if (k >= 0) dv[k] += v;
      }
    }
    divs[id] = dv;
  }
  return {
    cal,
    fund(id) {
      const f = funds[id];
      if (!f) throw new Error(`unknown fund ${id}`);
      return f;
    },
    P(id, k) {
      const a = prices[id];
      if (!a || k < 0) return NaN;
      return k < N ? a[k] : a[N - 1];
    },
    L(id, k) {
      const f = funds[id];
      if (!f) throw new Error(`unknown fund ${id}`);
      return this.P(id, f.domestic ? k : Math.max(k - 1, 0));
    },
    div(id, k) {
      const a = divs[id];
      return a && k >= 0 && k < N ? a[k] : 0;
    },
    firstIdx(id) {
      return first[id] ?? -1;
    },
  };
}
