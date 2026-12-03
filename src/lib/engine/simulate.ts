import { makeComposite } from "./contracts/composite";
import { makeDca } from "./contracts/dca";
import { makeLump } from "./contracts/lump";
import { makeMonthly } from "./contracts/monthly";
import type { Contract } from "./contracts/types";
import { Ledger, type Txn } from "./ledger";
import type { Market } from "./market";
import { payDividends, settleDue } from "./orders";
import type { ContractSpec } from "./specs";
import { makeStats, type Stats } from "./stats";

export type SimResult = {
  x: string[];
  total: number[];
  inTransit: number[];
  invested: number[];
  received: number[];
  byContract: Record<string, number[]>;
  byFund: Record<string, number[]>;
  txns: Txn[];
  stats: Record<string, Stats>;
  events: Record<string, Record<string, string>>;
};

function makeContract(spec: ContractSpec, m: Market, endIdx: number): Contract {
  switch (spec.type) {
    case "lump":
      return makeLump(spec, m);
    case "dca":
      return makeDca(spec, m, endIdx);
    case "composite":
      return makeComposite(spec, m, endIdx);
    case "monthly":
      return makeMonthly(spec, m, endIdx);
    default:
      throw new Error(`contract type not implemented: ${(spec as { type: string }).type}`);
  }
}

const sum = (r: Record<string, number>) => Object.values(r).reduce((s, v) => s + v, 0);

/** lean：只要合併結果（未來情境模擬大量路徑用）——不記錄 byFund／byContract 序列，stats 只算 all */
export type SimOpts = { lean?: boolean };

export function simulate(specs: ContractSpec[], end: string, m: Market, opts: SimOpts = {}): SimResult {
  const lean = !!opts.lean;
  const cal = m.cal;
  const endIdx = cal.onOrBefore(end);
  const contracts = specs.map((s) => makeContract(s, m, endIdx));
  const live = contracts.filter((c) => c.startIdx >= 0 && c.startIdx <= endIdx);
  const L = new Ledger();
  const res: SimResult = {
    x: [], total: [], inTransit: [], invested: [], received: [],
    byContract: {}, byFund: {}, txns: L.txns, stats: {}, events: {},
  };
  const recBy: Record<string, number[]> = {};
  for (const c of contracts) {
    recBy[c.id] = [];
    res.byContract[c.id] = [];
    res.events[c.id] = c.events;
  }
  const empty = () =>
    makeStats({ invested: 0, value: 0, received: 0, cashflows: [], endDate: "", line: [], stops: 0 });

  if (!live.length) {
    for (const c of contracts) res.stats[c.id] = empty();
    res.stats.all = empty();
    return res;
  }

  const start = Math.min(...live.map((c) => c.startIdx));
  const fundIds = new Set<string>();
  for (let k = start; k <= endIdx; k++) {
    settleDue(L, m, k);
    payDividends(L, m, k);
    for (const c of live) if (k >= c.startIdx) c.step(L, m, k);

    if (lean) {
      let total = 0;
      for (const [, f, p] of L.allPositions()) if (p.units > 0) total += p.units * m.P(f, k);
      total += L.inTransit();
      res.total.push(total);
    } else {
      const perC: Record<string, number> = {};
      const perF: Record<string, number> = {};
      for (const [c, f, p] of L.allPositions()) {
        if (p.units <= 0) continue;
        const v = p.units * m.P(f, k);
        perC[c] = (perC[c] ?? 0) + v;
        perF[f] = (perF[f] ?? 0) + v;
        fundIds.add(f);
      }
      let transit = 0;
      let total = 0;
      for (const c of contracts) {
        const t = L.inTransit(c.id);
        transit += t;
        const v = (perC[c.id] ?? 0) + t;
        res.byContract[c.id].push(v);
        recBy[c.id].push(L.received[c.id] ?? 0);
        total += v;
      }
      for (const f of fundIds) (res.byFund[f] ??= Array(res.x.length).fill(0)).push(perF[f] ?? 0);
      res.total.push(total);
      res.inTransit.push(transit);
    }
    res.x.push(cal.d[k]);
    res.invested.push(sum(L.invested));
    res.received.push(sum(L.received));
  }
  // 補齊首次出現基金之前的零值已於 fill 處理；其後缺漏者補 0
  for (const f of Object.keys(res.byFund)) {
    while (res.byFund[f].length < res.x.length) res.byFund[f].push(0);
  }

  const endDate = cal.d[endIdx];
  const stopsOf = (ids: Set<string>) => L.txns.filter((t) => t.tag === "stop" && ids.has(t.contract)).length;
  const allCfs: { date: string; v: number }[] = [];
  let allInv = 0, allRec = 0;
  for (const c of lean ? [] : contracts) {
    const line = res.byContract[c.id];
    if (!live.includes(c)) {
      res.stats[c.id] = empty();
      // 補零值線
      res.byContract[c.id] = Array(res.x.length).fill(0);
      continue;
    }
    // 該合約開始前為 0（已因尚無持倉而為 0），mdd 自起日起算
    const cfs = L.cashflows[c.id] ?? [];
    const inv = L.invested[c.id] ?? 0;
    const rec = L.received[c.id] ?? 0;
    allCfs.push(...cfs);
    allInv += inv;
    allRec += rec;
    res.stats[c.id] = makeStats({
      invested: inv, value: line[line.length - 1], received: rec, cashflows: cfs, endDate,
      line: line.slice(c.startIdx - start).map((v, i) => v + recBy[c.id][c.startIdx - start + i]), stops: stopsOf(new Set([c.id])),
    });
  }
  if (lean) {
    for (const c of live) {
      allCfs.push(...(L.cashflows[c.id] ?? []));
      allInv += L.invested[c.id] ?? 0;
      allRec += L.received[c.id] ?? 0;
    }
  }
  res.stats.all = makeStats({
    invested: allInv, value: res.total[res.total.length - 1], received: allRec, cashflows: allCfs, endDate,
    line: res.total.map((v, i) => v + res.received[i]), stops: stopsOf(new Set(contracts.map((c) => c.id))),
  });
  return res;
}
