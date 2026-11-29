import { expect, test } from "vitest";
import type { CompositeSpec } from "../specs";
import { simulate } from "../simulate";
import { validate } from "../validate";
import { mk } from "./fixtures";

const days = Array.from({ length: 12 }, (_, i) => `2025-01-${String(i + 1).padStart(2, "0")}`);
const base = (o: Partial<CompositeSpec>): CompositeSpec => ({
  type: "composite", id: "c", start: "2025-01-01", origin: "O", initial: 300000, feePct: 0, days: [3],
  mode: "std", switchFeePct: 0, stopFeePct: 0, targets: [{ fund: "S", amount: 3000, tp: null }], ...o,
});
const O = { n: Array(12).fill(10), kind: "balanced" as const, twEqBal: false };
const stock = (n: number[]) => ({ n, kind: "stock" as const });

// 先以 avg=15 建立持倉（1/3 以 15 轉申購），之後 1/6 再依 L 決定倍數
function multFor(mode: CompositeSpec["mode"], L: number, r?: number) {
  const n = [15, 15, 15, 15, 15, 15, 15, L, L, L, L, L];
  const m = mk({ days, funds: { O, S: stock(n) } });
  const res = simulate([base({ mode, r, days: [3, 9] })], "2025-01-12", m);
  const sw = res.txns.filter((t) => t.tag.startsWith("switch"));
  return sw.map((t) => t.tag);
}

test("四種型態倍數對照 F5 範例（avg 15）", () => {
  expect(multFor("std", 16)[1]).toBe("switch");
  expect(multFor("std", 11)[1]).toBe("switch");
  expect(multFor("enh", 16)[1]).toBe("switch");
  expect(multFor("enh", 14)[1]).toBe("switch2x");
  expect(multFor("enh", 11)[1]).toBe("switch2x");
  expect(multFor("agg", 16)[1]).toBe("switch");
  expect(multFor("agg", 14)[1]).toBe("switch2x");
  expect(multFor("agg", 11)[1]).toBe("switch3x");
  expect(multFor("custom", 16, -5)[1]).toBe("switch");
  expect(multFor("custom", 14, -5)[1]).toBe("switch2x");
});

test("兩檔標的、原始基金只剩一半需求 → 按比例縮減且歸零", () => {
  const m = mk({ days, funds: { O, S: stock(Array(12).fill(10)), T: stock(Array(12).fill(10)) } });
  const spec = base({
    initial: 6000, days: [3],
    targets: [{ fund: "S", amount: 6000, tp: null }, { fund: "T", amount: 6000, tp: null }],
  });
  const r = simulate([spec], "2025-01-12", m);
  const sw = r.txns.filter((t) => t.tag === "switch");
  expect(sw.length).toBe(2);
  expect(sw[0].amount).toBe(sw[1].amount);
  expect(r.events.c.exhaustedOn).toBe("2025-01-03");
  const settles = r.txns.filter((t) => t.tag === "settle");
  expect(settles.reduce((s, t) => s + t.amount, 0)).toBeGreaterThan(5990);
  expect(settles.reduce((s, t) => s + t.amount, 0)).toBeLessThanOrEqual(6000);
  expect(r.byFund.O[3]).toBe(0);
});

test("原始基金用罄後停利 → 入帳原始基金 → 下個轉申購日恢復", () => {
  // S: 10 起，1/3 轉入；1/5 漲到 12 觸發停利；O 用罄
  const n = [10, 10, 10, 10, 12, 12, 12, 12, 12, 12, 12, 12];
  const m = mk({ days, funds: { O: { ...O, settleDays: 1 }, S: { ...stock(n), settleDays: 1 } } });
  const spec = base({
    initial: 3000, days: [3, 9],
    targets: [{ fund: "S", amount: 3000, tp: 10 }],
  });
  const r = simulate([spec], "2025-01-12", m);
  const sw = r.txns.filter((t) => t.tag === "switch").map((t) => t.date);
  expect(r.events.c.exhaustedOn).toBeUndefined(); // 1/3 剛好用完不算跳過
  const stop = r.txns.find((t) => t.tag === "stop")!;
  expect(stop.date).toBe("2025-01-05");
  const back = r.txns.find((t) => t.tag === "settle" && t.fund === "O")!;
  expect(back.date).toBe("2025-01-06"); // k+1
  expect(sw).toContain("2025-01-09");
});

test("停利後平均成本重新起算", () => {
  const n = [10, 10, 10, 10, 12, 12, 12, 12, 12, 12, 12, 12];
  const m = mk({ days, funds: { O: { ...O, settleDays: 1 }, S: { ...stock(n), settleDays: 1 } } });
  const spec = base({ initial: 30000, days: [3, 9], targets: [{ fund: "S", amount: 3000, tp: 10 }] });
  const r = simulate([spec], "2025-01-12", m);
  const into = r.txns.filter((t) => t.tag === "settle" && t.fund === "S");
  expect(into.map((t) => t.price)).toEqual([10, 12]);
  expect(r.stats.c.stops).toBe(1);
});

test("validate composite", () => {
  const m = mk({ days, funds: { O, S: stock(Array(12).fill(10)), T: stock(Array(12).fill(10)) } });
  const j = (s: string[]) => s.join("|");
  expect(j(validate(base({ initial: 200000 }), m, "2025-01-12"))).toContain("240,000");
  const six = Array.from({ length: 6 }, (_, i) => ({ fund: `S${i}`, amount: 3000, tp: null }));
  expect(j(validate(base({ targets: six }), m, "2025-01-12"))).toContain("一至五檔");
  expect(j(validate(base({ targets: [{ fund: "O", amount: 3000, tp: null }] }), m, "2025-01-12"))).toContain("不得與原始基金重複");
  expect(j(validate(base({ targets: [{ fund: "S", amount: 3000, tp: 0.5 }] }), m, "2025-01-12"))).toContain("停利點需至少為 1%");
  expect(validate(base({}), m, "2025-01-12")).toEqual([]);
});

test("尾數不足 1 元視為用罄：不產生碎屑轉換、originIdle 為真", () => {
  // 價格 3：initial 1000 → 333.3 單位；每次轉 333 元 → 3 次後剩 0.3 單位（0.9 元）
  const m = mk({ days, funds: { O: { ...O, n: Array(12).fill(3) }, S: stock(Array(12).fill(10)) } });
  const spec = base({ initial: 1000, days: [3, 4, 5, 6], targets: [{ fund: "S", amount: 333, tp: null }] });
  const r = simulate([spec], "2025-01-12", m);
  expect(r.txns.filter((t) => t.tag === "switch")).toHaveLength(3);
  expect(r.events.c.exhaustedOn).toBe("2025-01-06");
});
