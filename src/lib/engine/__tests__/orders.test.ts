import { describe, expect, test } from "vitest";
import { Ledger } from "../ledger";
import { buy, payDividends, settleDue, switchOut } from "../orders";
import { mk } from "./fixtures";

const m = mk({
  days: ["d0", "d1", "d2", "d3", "d4"],
  funds: {
    O: { n: [10, 10.05, 10.05, 10.05, 10.05], twEqBal: true },
    T: { n: [11, 11, 11, 11, 11], twEqBal: true, kind: "stock" },
  },
});

test.each([
  [5000, 0.015, 507.5, 5100, 5025, 75],
  [10000, 0.012, 1012, 10171, 10050, 121],
  [15000, 0.009, 1513.5, 15211, 15075, 136],
])("F5 範例 %i", (amt, fee, u, R, a, f) => {
  const L = new Ledger();
  L.pos("c", "O").units = 100000;
  L.pos("c", "O").cost = 1_000_000;
  expect(switchOut(L, m, "c", "O", "T", 0, amt, fee, "switch")).toBe(u);
  expect(L.pending[0]).toMatchObject({ amount: R, dueIdx: 1 });
  settleDue(L, m, 1);
  const t = L.txns.at(-1)!;
  expect([t.amount, t.fee]).toEqual([a, f]);
});

test("非股/平衡互轉 → D + settleDays(from) 才入帳，期間計入在途", () => {
  const m2 = mk({
    days: ["d0", "d1", "d2", "d3", "d4", "d5", "d6", "d7"],
    funds: { B: { n: Array(8).fill(10), settleDays: 6 }, S: { n: Array(8).fill(20), kind: "stock" } },
  });
  const L = new Ledger();
  L.pos("c", "B").units = 1000;
  L.pos("c", "B").cost = 10000;
  switchOut(L, m2, "c", "B", "S", 0, 3000, 0, "switch");
  expect(L.pending[0].dueIdx).toBe(6);
  expect(L.inTransit("c")).toBe(3000);
  settleDue(L, m2, 5);
  expect(L.pos("c", "S").units).toBe(0);
  settleDue(L, m2, 6);
  expect(L.pos("c", "S").units).toBe(150);
  expect(L.inTransit("c")).toBe(0);
});

test("海外基金 L(k) 用前一營業日；k=0 用 P(0)", () => {
  const m3 = mk({ days: ["d0", "d1"], funds: { X: { n: [10, 12], domestic: false } } });
  expect(m3.L("X", 0)).toBe(10);
  expect(m3.L("X", 1)).toBe(10);
});

test("買回單位上限為持有單位", () => {
  const m4 = mk({ days: ["d0", "d1", "d2", "d3", "d4"], funds: { A: { n: Array(5).fill(10) }, B: { n: Array(5).fill(10) } } });
  const L = new Ledger();
  L.pos("c", "A").units = 100;
  L.pos("c", "A").cost = 1000;
  expect(switchOut(L, m4, "c", "A", "B", 0, 5000, 0, "switch")).toBe(100);
  expect(L.pos("c", "A")).toEqual({ units: 0, cost: 0 });
});

test("配息現金發放、單位不變", () => {
  const m5 = mk({ days: ["d0", "d1"], funds: { D: { n: [10, 10], dv: { d1: 0.5 } } } });
  const L = new Ledger();
  L.pos("c", "D").units = 1000;
  payDividends(L, m5, 0);
  expect(L.received.c).toBeUndefined();
  payDividends(L, m5, 1);
  expect(L.received.c).toBe(500);
  expect(L.pos("c", "D").units).toBe(1000);
  expect(L.cashflows.c).toEqual([{ date: "d1", v: 500 }]);
  expect(L.txns.at(-1)).toMatchObject({ tag: "dividend", amount: 500 });
});

test("buy：現金流含手續費、cost 不含", () => {
  const m6 = mk({ days: ["d0"], funds: { A: { n: [10] } } });
  const L = new Ledger();
  buy(L, m6, "c", "A", 0, 10000, 0.015, "buy");
  expect(L.cashflows.c[0].v).toBe(-10150);
  expect(L.invested.c).toBe(10150);
  expect(L.pos("c", "A")).toEqual({ units: 1000, cost: 10000 });
});

describe("R8：k+1 超出日曆", () => {
  test("用最後一日價格；dueIdx 超出日曆者留在途", () => {
    const m7 = mk({ days: ["d0", "d1"], funds: { A: { n: [10, 11] }, B: { n: [5, 5] } } });
    const L = new Ledger();
    L.pos("c", "A").units = 100;
    L.pos("c", "A").cost = 1000;
    switchOut(L, m7, "c", "A", "B", 1, 500, 0, "switch");
    expect(L.pending[0]).toMatchObject({ amount: money5(), from: "A", dueIdx: 4 });
    expect(L.inTransit("c")).toBe(money5());
  });
});
function money5() {
  return Math.round(Math.round((500 / 11) * 10) / 10 * 11);
}
