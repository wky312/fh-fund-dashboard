const DAY = 86400000;
const days = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY;

/** 年化內部報酬率（XIRR）：二分法；現金流需正負皆有 */
export function xirr(cfs: { date: string; v: number }[]): number | null {
  if (cfs.length < 2 || !cfs.some((c) => c.v < 0) || !cfs.some((c) => c.v > 0)) return null;
  const t0 = days(cfs[0].date);
  // 年數與金額預先算好（避免每次迭代重複解析日期）
  const ts = cfs.map((c) => (days(c.date) - t0) / 365);
  const vs = cfs.map((c) => c.v);
  const f = (r: number) => {
    const b = 1 + r;
    let s = 0;
    for (let i = 0; i < ts.length; i++) s += vs[i] / Math.pow(b, ts[i]);
    return s;
  };
  let lo = -0.99, hi = 50;
  let flo = f(lo);
  const fhi = f(hi);
  if (flo * fhi > 0) return null;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2, fm = f(mid);
    if (Math.abs(fm) < 1e-7 || hi - lo < 1e-12) return mid;
    if (flo * fm < 0) { hi = mid; } else { lo = mid; flo = fm; }
  }
  return (lo + hi) / 2;
}

/** 最大回撤（百分比，正數；20 代表自高點回落 20%）。傳入序列應為「市值＋累計已領回」，避免月月領的正常領回被當成虧損。 */
export function maxDrawdown(v: number[]): number {
  let peak = 0;
  let mdd = 0;
  for (const x of v) {
    if (x > peak) peak = x;
    else if (peak > 0) mdd = Math.max(mdd, ((peak - x) / peak) * 100);
  }
  return mdd;
}

export type Stats = {
  invested: number;
  value: number;
  received: number;
  profit: number;
  ret: number;
  irr: number | null;
  mdd: number;
  stops: number;
};

export function makeStats(o: {
  invested: number;
  value: number;
  received: number;
  cashflows: { date: string; v: number }[];
  endDate: string;
  line: number[];
  stops: number;
}): Stats {
  const profit = o.value + o.received - o.invested;
  const cfs = [...o.cashflows].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  cfs.push({ date: o.endDate, v: o.value });
  return {
    invested: o.invested,
    value: o.value,
    received: o.received,
    profit,
    ret: o.invested > 0 ? (profit / o.invested) * 100 : 0,
    irr: o.invested > 0 ? xirr(cfs) : null,
    mdd: maxDrawdown(o.line),
    stops: o.stops,
  };
}
