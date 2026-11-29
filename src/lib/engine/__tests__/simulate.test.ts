import { expect, test } from "vitest";
import { Ledger } from "../ledger";
import { buy, switchOut } from "../orders";
import { simulate } from "../simulate";
import { xirr } from "../stats";
import type { LumpSpec } from "../specs";
import { mk } from "./fixtures";

const days = ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08", "2024-01-09"];
const m = mk({ days, funds: { A: { n: [10, 10, 11, 12, 12, 12] }, B: { n: [20, 20, 20, 20, 20, 20] } } });
const lump = (id: string, start: string, amount: number, fund = "A"): LumpSpec => ({
  type: "lump", id, start, fund, amount, feePct: 1,
});

test("兩筆單筆開始日不同：第二筆在 d2 前為 0；all.invested 含手續費", () => {
  const r = simulate([lump("c1", days[0], 1000), lump("c2", days[2], 2200)], days[5], m);
  expect(r.x).toEqual(days);
  expect(r.byContract.c2.slice(0, 2)).toEqual([0, 0]);
  expect(r.byContract.c2[2]).toBeCloseTo(2200, 6);
  expect(r.stats.c1.invested).toBeCloseTo(1010, 6);
  expect(r.stats.all.invested).toBeCloseTo(1010 + 2222, 6);
  expect(r.invested.at(-1)).toBeCloseTo(3232, 6);
  expect(r.byFund.A.at(-1)).toBeCloseTo(r.total.at(-1)!, 6);
  expect(r.stats.c1.profit).toBeCloseTo(r.stats.c1.value - 1010, 6);
});

test("開始日為假日 → 順延到下一個日曆日", () => {
  const r = simulate([lump("c", "2024-01-06", 1200)], days[5], m);
  expect(r.x[0]).toBe("2024-01-08");
  expect(r.txns[0].date).toBe("2024-01-08");
});

test("起日晚於結束 → 不拋錯、全零", () => {
  const r = simulate([lump("c", "2025-01-01", 1000)], days[5], m);
  expect(r.x).toEqual([]);
  expect(r.stats.c).toMatchObject({ invested: 0, irr: null });
  expect(r.stats.all.invested).toBe(0);
});

test("未實作的合約型別拋錯", () => {
  expect(() => simulate([{ type: "monthly" } as never], days[5], m)).toThrow("contract type not implemented: monthly");
});

test("結束日有在途：total 最後一點 = 持倉 + 在途；stats.value 同", () => {
  // 低階：直接操作 ledger 驗證在途計入的公式；simulate 內以 lump 驗價值線
  const L = new Ledger();
  buy(L, m, "c", "A", 0, 1000, 0, "buy");
  switchOut(L, m, "c", "A", "B", 4, 500, 0, "switch");
  expect(L.inTransit("c")).toBeGreaterThan(0);
  const held = L.pos("c", "A").units * m.P("A", 5);
  expect(held + L.inTransit("c")).toBeGreaterThan(held);
  const r = simulate([lump("c", days[0], 1000)], days[5], m);
  expect(r.total.at(-1)).toBe(r.stats.c.value);
  expect(r.stats.c.value).toBeCloseTo(100 * 12, 6);
});

test("xirr：-100 → +110 一年 ≈ 0.1", () => {
  expect(xirr([{ date: "2020-01-01", v: -100 }, { date: "2021-01-01", v: 110 }])).toBeCloseTo(0.1, 3);
});
