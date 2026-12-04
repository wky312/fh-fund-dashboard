import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeCalendar } from "../../engine/calendar";
import { makeMarket, toFundInfo, type FundInfo, type FundMetaLite } from "../../engine/market";
import { simulate } from "../../engine/simulate";
import type { ContractSpec } from "../../engine/specs";
import type { NavSeries } from "../../types";
import { aggregate, quantile } from "../aggregate";
import { assemble, blockStarts, shiftsFor } from "../bootstrap";
import { assess } from "../history";
import { buildJob } from "../job";
import { buildReturns, commonYears } from "../returns";
import { mulberry32, pathSeed } from "../rng";
import { runPath, runPaths } from "../runPaths";
import { monthEnds, synthCal, synthCalendar, synthMarket } from "../synth";
import type { FundLite } from "../../scenarios/events";

const rd = <T,>(p: string): T => JSON.parse(readFileSync(`public/data/${p}`, "utf8")) as T;
const CAL = rd<{ d: string[] }>("calendar.json").d;
const META = rd<{ universe: { funds: Record<string, FundMetaLite> } }>("funds.json").universe.funds;
const INFOS: Record<string, FundInfo> = {};
for (const m of Object.values(META)) { const i = toFundInfo(m); if (i) INFOS[m.id] = i; }
const nav = (id: string) => rd<NavSeries>(`nav/${id}.json`);

describe("rng", () => {
  it("is deterministic and in [0,1)", () => {
    const a = mulberry32(42), b = mulberry32(42);
    for (let i = 0; i < 1000; i++) { const x = a(); expect(x).toBe(b()); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1); }
  });
  it("path seeds differ and are stable", () => {
    expect(pathSeed(1, 0)).toBe(pathSeed(1, 0));
    const s = new Set(Array.from({ length: 1000 }, (_, i) => pathSeed(7, i)));
    expect(s.size).toBe(1000);
  });
});

describe("bootstrap", () => {
  const T = 500;
  const A = Float64Array.from({ length: T }, (_, t) => Math.sin(t) / 100);
  const B = A.map((v) => 2 * v);
  it("blocks are contiguous and shared across funds", () => {
    const starts = blockStarts(T, 100, mulberry32(3));
    expect(starts.length).toBe(Math.ceil(100 / 21));
    for (const s of starts) { expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThan(T); }
    const [a, b] = assemble([A, B], starts, 100, [0, 0]);
    expect(a.length).toBe(100);
    for (let h = 0; h < 100; h++) expect(b[h]).toBeCloseTo(2 * a[h], 12); // 聯動：B＝2×A
    // 區塊內連續
    for (let j = 0; j < 21; j++) expect(a[j]).toBe(A[(starts[0] + j) % T]);
  });
  it("zero-return mode has ~0 mean", () => {
    const x = Float64Array.from({ length: 2000 }, (_, t) => 0.001 + Math.sin(t * 1.7) / 50);
    const mu = x.reduce((s, v) => s + v, 0) / x.length;
    const sh = shiftsFor([mu], [0.0004], "zero");
    let sum = 0, n = 0;
    for (let p = 0; p < 200; p++) {
      const [a] = assemble([x], blockStarts(x.length, 2500, mulberry32(p)), 2500, sh);
      for (const v of a) { sum += v; n++; }
    }
    expect(Math.abs(sum / n)).toBeLessThan(0.0002);
    expect(shiftsFor([mu], [0.0004], "hist")[0]).toBeCloseTo(-mu + 0.0004, 12);
    expect(shiftsFor([mu], [0.0004], "cons")[0]).toBeCloseTo(-mu + 0.0002, 12);
  });
});

describe("synthetic calendar & market", () => {
  it("keeps 235–255 trading days per year and starts at latest", () => {
    const latest = CAL[CAL.length - 1];
    for (const y of [5, 10, 20]) {
      const d = synthCalendar(CAL, latest, y);
      expect(d[0]).toBe(latest);
      for (let i = 1; i < d.length; i++) expect(d[i] > d[i - 1]).toBe(true);
      const perYear = (d.length - 1) / y;
      expect(perYear).toBeGreaterThan(235);
      expect(perYear).toBeLessThan(255);
    }
  });
  it("constant returns give the expected IRR (lump sum)", () => {
    const latest = CAL[CAL.length - 1];
    const d = synthCalendar(CAL, latest, 10);
    const cal = synthCal(d);
    const yrs = (Date.parse(d[d.length - 1]) - Date.parse(d[0])) / (365 * 86400000);
    const daily = Math.log(1.08) * yrs / (d.length - 1); // 期間總報酬＝1.08^yrs
    const m = synthMarket(cal, ["03"], INFOS, [20], [new Float64Array(d.length - 1).fill(daily)]);
    const spec: ContractSpec = { type: "lump", id: "a", start: d[0], fund: "03", amount: 100000, feePct: 0 };
    const r = simulate([spec], d[d.length - 1], m);
    expect(r.stats.all.irr! * 100).toBeGreaterThan(7.9);
    expect(r.stats.all.irr! * 100).toBeLessThan(8.1);
    // lean 與完整模式的合併統計一致
    const lean = simulate([spec], d[d.length - 1], m, { lean: true });
    expect(lean.stats.all).toEqual(r.stats.all);
    expect(lean.total).toEqual(r.total);
  });
  it("monthEnds marks the last trading day of each month", () => {
    const me = monthEnds(["2027-01-04", "2027-01-29", "2027-02-01", "2027-02-26", "2027-03-01"]);
    expect(me).toEqual([0, 1, 3, 4]);
  });
});

describe("lean simulate matches full on real composite", () => {
  it("same stats.all", () => {
    const ids = ["12", "03"];
    const navs = Object.fromEntries(ids.map((id) => [id, nav(id)]));
    const m = makeMarket(makeCalendar(CAL), INFOS, navs);
    const spec: ContractSpec = { type: "composite", id: "c1", start: "2018-01-02", origin: "12", initial: 1000000, feePct: 0, days: [1], mode: "std", switchFeePct: 0, stopFeePct: 0, targets: [{ fund: "03", amount: 33000, tp: 15 }] };
    const end = CAL[CAL.length - 1];
    expect(simulate([spec], end, m, { lean: true }).stats.all).toEqual(simulate([spec], end, m).stats.all);
  });
});

describe("aggregate", () => {
  it("quantile interpolates", () => {
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(quantile([0, 10], 0.25)).toBe(2.5);
  });
});

describe("end to end on real data", () => {
  const ids = ["12", "03", "02"];
  const navs = Object.fromEntries(ids.map((id) => [id, nav(id)]));
  const latest = CAL[CAL.length - 1];
  const contracts: ContractSpec[] = [
    { type: "composite", id: "c1", start: "2020-01-02", origin: "12", initial: 1000000, feePct: 0, days: [1], mode: "std", switchFeePct: 0, stopFeePct: 0, targets: [{ fund: "03", amount: 33000, tp: 15 }] },
    { type: "dca", id: "c2", start: "2020-01-02", fund: "03", amount: 10000, days: [1], feePct: 0, double: null, stop: null },
    { type: "monthly", id: "c3", start: "2020-01-02", origin: "12", initial: 1000000, feePct: 0, days: [1], mode: "std", switchFeePct: 0, stopFeePct: 0, targets: [{ fund: "03", amount: 33000, tp: 15 }], payDay: 1, firstPay: "2020-03", payAmount: 10000, multiple: 6 },
  ];
  const built = buildJob({ cal: CAL, navs, ids, infos: INFOS, contracts, latest, settings: { y: 10, a: "cons" }, seed: 1 });
  it("all contracts pass validation on the synthetic market", () => {
    expect(built.dropped).toEqual([]);
    expect(built.job.specs.every((c) => c.start === built.job.dates[0])).toBe(true);
    expect(commonYears(built.R)).toBeGreaterThan(5);
  });
  it("200 paths: no NaN, monotone quantiles, probabilities in [0,1], histogram sums to n", () => {
    const paths = runPaths(built.job, 0, 200);
    const months = monthEnds(built.job.dates).map((k) => built.job.dates[k]);
    const s = aggregate(paths, months);
    expect(s.n).toBe(200);
    for (let j = 0; j < months.length; j++) {
      const b = [s.bands.p5[j], s.bands.p25[j], s.bands.p50[j], s.bands.p75[j], s.bands.p95[j]];
      b.forEach((v) => expect(Number.isFinite(v)).toBe(true));
      for (let q = 1; q < b.length; q++) expect(b[q]).toBeGreaterThanOrEqual(b[q - 1]);
    }
    for (const p of [s.pLoss, s.pLoss20, s.pEverLoss, s.pMdd20, s.pMdd30, s.pMdd50, ...s.lossByMonth]) { expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(1); }
    expect(s.hist.reduce((a, b) => a + b.n, 0)).toBe(200);
    expect(s.final.invested).toBeGreaterThan(2000000);
    expect(s.irr).not.toBeNull();
  }, 30_000); // 跑 200 條真實資料路徑，整批並行時可能超過預設 5 秒
  it("results are independent of batching (worker count)", () => {
    const a = runPaths(built.job, 0, 6);
    const b = [...runPaths(built.job, 0, 3), ...runPaths(built.job, 3, 6)];
    expect(a.map((p) => p.finalWealth)).toEqual(b.map((p) => p.finalWealth));
    expect(runPath(built.job, 4).finalWealth).toBe(a[4].finalWealth);
  });
  it("return assumption changes results (hist ≥ cons ≥ zero in median)", () => {
    const med = (a: "hist" | "cons" | "zero") => {
      const j = buildJob({ cal: CAL, navs, ids, infos: INFOS, contracts, latest, settings: { y: 10, a }, seed: 1 }).job;
      const f = runPaths(j, 0, 60).map((p) => p.finalWealth).sort((x, y) => x - y);
      return f[30];
    };
    const h = med("hist"), c = med("cons"), z = med("zero");
    expect(h).toBeGreaterThan(c);
    expect(c).toBeGreaterThan(z);
  });
});

describe("history adequacy", () => {
  const lite = (id: string): FundLite => ({ id, short: META[id].name, kind: META[id].kind, ccy: META[id].ccy, distributing: META[id].distributing, settle_days: META[id].settle_days, navStart: nav(id).d[0] });
  it("long-history fund is ok and covers major events", () => {
    const R = buildReturns(CAL, { "03": nav("03") }, ["03"]);
    const a = assess(R, [], { "03": lite("03") }, CAL[CAL.length - 1]);
    expect(a.level).toBe("ok");
    expect(a.events.some((e) => e.id === "gfc")).toBe(true);
  });
  it("short window is flagged", () => {
    const short: NavSeries = { d: CAL.slice(-400), n: CAL.slice(-400).map(() => 10), i: CAL.slice(-400).map((_, k) => 10 + k / 100) };
    const R = buildReturns(CAL, { x: short }, ["x"]);
    const a = assess(R, [], {}, CAL[CAL.length - 1]);
    expect(a.level).toBe("block");
    expect(a.limiting[0].id).toBe("x");
  });
});

describe("time-weighted drawdown", () => {
  it("DCA into a fund that falls 40% shows ~40%, not diluted by new money", async () => {
    const { twrDrawdown } = await import("../runPaths");
    // 價格 10 → 6 → 10；每天投入 1,000（日終以當日價格買進）
    const price = [10, 9, 8, 7, 6, 7, 8, 9, 10];
    let units = 0;
    const V: number[] = [], C: number[] = [], W: number[] = [];
    price.forEach((p, t) => { units += 1000 / p; V.push(units * p); C.push(1000 * (t + 1)); W.push(0); });
    const [mdd, at] = twrDrawdown(V, C, W);
    expect(mdd).toBeCloseTo(40, 6);
    expect(at).toBe(4);
  });
  it("withdrawals are not losses and pre-funding days are ignored", async () => {
    const { twrDrawdown } = await import("../runPaths");
    const V = [0, 0, 100000, 95000, 90000, 85000];
    const W = [0, 0, 0, 5000, 10000, 15000];
    const C = [0, 0, 100000, 100000, 100000, 100000];
    expect(twrDrawdown(V, C, W)[0]).toBeCloseTo(0, 6);
  });
});
