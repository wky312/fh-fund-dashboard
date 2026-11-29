import { expect, test } from "vitest";
import { marketFromDisk } from "../data";
import { simulate } from "../engine/simulate";
import { decodePortfolio, encodePortfolio, type ContractSpec } from "../engine/specs";
import { validate } from "../engine/validate";

// 組合試算頁的三筆合約：2020 單筆 + 2022 定時定額 + 2023 複合投資法（真實淨值）
const specs: ContractSpec[] = [
  { type: "lump", id: "c1", start: "2020-03-02", fund: "03", amount: 100000, feePct: 0 },
  { type: "dca", id: "c2", start: "2022-01-03", fund: "03", amount: 10000, days: [6], feePct: 0, double: null, stop: null },
  { type: "composite", id: "c3", start: "2023-01-03", origin: "12", initial: 1000000, feePct: 0, days: [6], mode: "std",
    switchFeePct: 0, stopFeePct: 0, targets: [{ fund: "03", amount: 10000, tp: 15 }] },
];
const end = "2026-06-30";
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

test("三合約組合：各線在開始日前為 0，合併統計＝各合約加總", () => {
  const m = marketFromDisk(["03", "12"]);
  for (const s of specs) expect(validate(s, m, end), s.id).toEqual([]);
  const r = simulate(specs, end, m);

  for (const s of specs) {
    const line = r.byContract[s.id];
    expect(line.length).toBe(r.x.length);
    r.x.forEach((d, i) => { if (d < s.start) expect(line[i], `${s.id} ${d}`).toBe(0); });
    expect(line.at(-1)!).toBeGreaterThan(0);
  }
  const st = (id: string) => r.stats[id];
  expect(r.stats.all.invested).toBeCloseTo(sum(specs.map((s) => st(s.id).invested)), 6);
  expect(r.stats.all.received).toBeCloseTo(sum(specs.map((s) => st(s.id).received)), 6);
  expect(r.total.at(-1)!).toBeCloseTo(sum(specs.map((s) => r.byContract[s.id].at(-1)!)), 6);
  expect(r.stats.all.invested).toBeGreaterThan(0);

  // 網址往返後結果不變
  const back = decodePortfolio(encodePortfolio({ end, contracts: specs }))!;
  expect(simulate(back.contracts, back.end!, m).total.at(-1)).toBe(r.total.at(-1));
});

test("網址還原：外幣基金與不合資格的合約被略過", async () => {
  const { buildPools, filterEligible } = await import("../portfolioPools");
  const { loadAll } = await import("../data");
  const { rows, funds: metas } = loadAll();
  const fs = rows.filter((r) => !r.isEtf && r.m && metas[r.id].settle_days != null).map((r) => ({
    id: r.id, kind: metas[r.id].kind, ccy: metas[r.id].ccy, distributing: metas[r.id].distributing, settle_days: metas[r.id].settle_days }));
  expect(metas["119"].ccy).not.toBe("新臺幣");
  const pools = buildPools(fs);
  expect(pools.all.some((f) => f.id === "119")).toBe(false);
  const dec = decodePortfolio(encodePortfolio({ contracts: [
    { type: "lump", id: "c1", start: "2020-03-02", fund: "119", amount: 100000, feePct: 0 },
    { type: "dca", id: "c2", start: "2022-01-03", fund: "119", amount: 10000, days: [6], feePct: 0, double: null, stop: null },
    ...specs.map((s, i) => ({ ...s, id: `c${i + 3}` }) as ContractSpec),
  ] }))!;
  const { kept, dropped } = filterEligible(dec.contracts, pools);
  expect(dropped).toBe(2);
  expect(kept.map((c) => c.id)).toEqual(["c3", "c4", "c5"]);
});
