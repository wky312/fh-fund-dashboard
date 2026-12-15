import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { NavSeries } from "../../types";
import { aggregate } from "../aggregate";
import { assess } from "../history";
import { withProxy, type ProxySeries } from "../proxy";
import { buildReturns, commonYears } from "../returns";
import type { PathOut } from "../runPaths";

const rd = <T,>(p: string): T => JSON.parse(readFileSync(`public/data/${p}`, "utf8")) as T;
const CAL = ["2020-01-01", "2020-01-02", "2020-01-03", "2020-01-06"];
const nav: NavSeries = { d: ["2020-01-03", "2020-01-06"], n: [10, 11], i: [100, 110] };
const proxy: ProxySeries = { d: ["2020-01-01", "2020-01-02", "2020-01-03"], r: [Math.log(2), Math.log(0.5)] };

describe("withProxy", () => {
  it("joins backwards from the first actual value", () => {
    const { navs, actualStart } = withProxy({ A: nav }, { A: proxy });
    expect(navs.A.d).toEqual(CAL);
    expect(navs.A.i.map((v) => Math.round(v * 1e6) / 1e6)).toEqual([100, 200, 100, 110]);
    expect(actualStart).toEqual({ A: "2020-01-03" });
  });
  it("mean return and navStart use the actual period only", () => {
    const { navs, actualStart } = withProxy({ A: nav }, { A: proxy });
    const R = buildReturns(CAL, navs, ["A"], undefined, actualStart);
    expect(R.r[0].length).toBe(3);
    expect(R.muFull[0]).toBeCloseTo(Math.log(1.1), 12);
    expect(R.navStart).toEqual(["2020-01-03"]);
    expect(R.lastN).toEqual([11]);
    expect(assess(R, [], {}, "2020-01-06", actualStart).proxied.map((x) => x.id)).toEqual(["A"]);
  });
  it("leaves series alone without a matching proxy", () => {
    const stale = { d: ["2020-01-01", "2020-01-02"], r: [0] };
    expect(withProxy({ A: nav }, { A: stale }).navs.A).toBe(nav);
    expect(withProxy({ A: nav }, {}).actualStart).toEqual({});
  });
  it("shipped proxy files line up with the actual NAV series", () => {
    const index = rd<Record<string, unknown>>("proxy/index.json");
    const cal = rd<{ d: string[] }>("calendar.json").d;
    for (const id of Object.keys(index)) {
      const real = rd<NavSeries>(`nav/${id}.json`);
      const { navs, actualStart } = withProxy({ [id]: real }, { [id]: rd<ProxySeries>(`proxy/${id}.json`) });
      expect(actualStart[id], id).toBe(real.d[0]);
      expect(commonYears(buildReturns(cal, navs, [id], undefined, actualStart)), id).toBeGreaterThan(19);
    }
  });
});

describe("monthly payout summary", () => {
  const path = (depletedOn: string | null): PathOut => ({
    depletedOn, wealth: new Float64Array(1), invested: new Float64Array(1), value: new Float64Array(1),
    finalValue: 0, finalWealth: 0, finalInvested: 0, received: 0, irr: null, mdd: 0, mddAt: 0, worstGain: 0, worstPct: 0,
  });
  it("is null without a monthly contract", () => {
    expect(aggregate([path(null)], ["2027-01-31"]).pay).toBeNull();
  });
  it("counts paths that never ran out and sorts the dates", () => {
    const s = aggregate([path("2033-05-02"), path(null), path("2030-01-02"), path(null)], ["2027-01-31"], 24, true);
    expect(s.pay).toEqual({ pKeep: 0.5, dates: ["2030-01-02", "2033-05-02"] });
  });
});

describe("annualised return quantiles", () => {
  it("orders the three scenario IRRs", () => {
    const paths = Array.from({ length: 11 }, (_, k) => ({
      depletedOn: null, wealth: new Float64Array(1), invested: new Float64Array(1), value: new Float64Array(1),
      finalValue: 0, finalWealth: k, finalInvested: 0, received: 0, irr: k / 100, mdd: 0, mddAt: 0, worstGain: 0, worstPct: 0,
    }));
    const irr = aggregate(paths, ["2027-01-31"]).irr!;
    expect([irr.p10, irr.p50, irr.p90].map((v) => Math.round(v * 1000) / 1000)).toEqual([0.01, 0.05, 0.09]);
  });
});
