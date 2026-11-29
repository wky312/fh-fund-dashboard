import { expect, test } from "vitest";
import type { MonthlySpec } from "../specs";
import { simulate } from "../simulate";
import { validate } from "../validate";
import { mk } from "./fixtures";

function calDays(n: number): string[] {
  const t0 = Date.UTC(2025, 0, 1);
  return Array.from({ length: n }, (_, i) => new Date(t0 + i * 86400000).toISOString().slice(0, 10));
}
const days = calDays(212); // 2025-01-01 ~ 2025-07-31
const flat = (kind: "balanced" | "stock" | "money", settleDays: number) => ({
  n: Array(days.length).fill(10), kind, settleDays, twEqBal: false,
});
const funds = (oSettle = 1) => ({
  O: flat("balanced", oSettle), S: flat("stock", 1), T: flat("stock", 1), "02": flat("money", 1),
});
const base = (o: Partial<MonthlySpec> = {}): MonthlySpec => ({
  type: "monthly", id: "c", start: "2025-01-01", origin: "O", initial: 300000, feePct: 0, days: [],
  mode: "std", switchFeePct: 0, stopFeePct: 0, targets: [{ fund: "S", amount: 3000, tp: null }],
  payDay: 1, firstPay: "2025-03", payAmount: 3000, multiple: 2, ...o,
});
const idx = (d: string) => days.indexOf(d);

test("首次提撥在 firstPayDate-30 後第一個營業日，金額 = payAmount × multiple，入帳 k+settleDays", () => {
  const m = mk({ days, funds: funds(1) });
  const r = simulate([base()], "2025-02-10", m);
  const prov = r.txns.filter((t) => t.tag === "provision");
  expect(prov).toHaveLength(1);
  expect(prov[0].date).toBe("2025-01-30");
  expect(prov[0].fund).toBe("O");
  expect(prov[0].amount).toBe(6000);
  const settle = r.txns.find((t) => t.tag === "settle" && t.fund === "02");
  expect(settle?.date).toBe(days[idx("2025-01-30") + 1]);
  expect(settle?.units).toBe(600);
  expect(r.events.c.firstPayDate).toBe("2025-03-01");
});

test("提撥進行中（Pending 未入帳）專戶不足也不重複提撥", () => {
  const m = mk({ days, funds: funds(3) });
  const r = simulate([base()], "2025-02-10", m);
  expect(r.txns.filter((t) => t.tag === "provision")).toHaveLength(1);
  const settle = r.txns.find((t) => t.tag === "settle" && t.fund === "02");
  expect(settle?.date).toBe("2025-02-02");
});

test("原始基金不足 → 全數提撥並由兩檔標的 3:1 分攤差額", () => {
  const m = mk({ days, funds: funds(1) });
  const spec = base({
    initial: 8000, days: [3],
    targets: [{ fund: "S", amount: 3000, tp: null }, { fund: "T", amount: 1000, tp: null }],
  });
  const r = simulate([spec], "2025-02-02", m);
  const prov = r.txns.filter((t) => t.tag === "provision");
  expect(prov.map((t) => [t.fund, t.amount])).toEqual([["O", 4000], ["S", 1500], ["T", 500]]);
});

test("領回成功：received 累加、stats 計入領回", () => {
  const m = mk({ days, funds: funds(1) });
  const r = simulate([base()], "2025-04-30", m);
  const pay = r.txns.filter((t) => t.tag === "payout");
  expect(pay.map((t) => t.date)).toEqual(["2025-03-01", "2025-04-01"]);
  expect(pay.every((t) => t.amount === 3000 && t.fund === "02")).toBe(true);
  expect(r.stats.c.received).toBe(6000);
  expect(r.stats.c.profit).toBeCloseTo(0, 6);
  expect(r.stats.c.ret).toBeCloseTo(0, 6);
  expect(r.events.c.stoppedOn).toBeUndefined();
});

test("全部用罄後連續 3 次領回失敗 → stoppedOn", () => {
  const m = mk({ days, funds: funds(1) });
  const r = simulate([base({ initial: 6000 })], "2025-07-31", m);
  const pay = r.txns.filter((t) => t.tag === "payout");
  expect(pay.map((t) => [t.date, t.amount])).toEqual([
    ["2025-03-01", 3000], ["2025-04-01", 3000], ["2025-05-01", 0], ["2025-06-01", 0], ["2025-07-01", 0],
  ]);
  expect(pay[2].note).toBe("領回失敗");
  expect(r.events.c.stoppedOn).toBe("2025-07-01");
});

test("simulate 以 monthly 跑通且不再拋 not implemented", () => {
  const m = mk({ days, funds: funds(1) });
  expect(() => simulate([base()], "2025-02-10", m)).not.toThrow();
});

// ---- validate ----
const vm = mk({ days, funds: { ...funds(1), "02": flat("money", 1) } });
const has = (msgs: string[], frag: string) => msgs.some((s) => s.includes(frag));
const v = (o: Partial<MonthlySpec>) => validate(base({ days: [1], ...o }), vm, "2025-07-31");

test("validate monthly：合法通過", () => {
  expect(v({})).toEqual([]);
});
test("validate monthly：領回金額 / 倍數 / 日期 / 領回日 / 貨幣基金", () => {
  expect(has(v({ payAmount: 1500 }), "千元")).toBe(true);
  expect(has(v({ payAmount: 7000 }), "2%")).toBe(true);
  expect(has(v({ multiple: 1 }), "2 倍")).toBe(true);
  expect(has(v({ multiple: 25 }), "2 倍")).toBe(true);
  expect(has(v({ start: "2025-01-17", payDay: 15, firstPay: "2025-02" }), "三十日")).toBe(true);
  expect(has(v({ start: "2025-01-01", payDay: 15, firstPay: "2025-02" }), "三十日")).toBe(false);
  expect(has(v({ payDay: 10 as never }), "領回日")).toBe(true);
  const noMoney = mk({ days, funds: { O: flat("balanced", 1), S: flat("stock", 1) } });
  expect(has(validate(base(), noMoney, "2025-07-31"), "貨幣市場基金")).toBe(true);
  expect(has(v({ initial: 100000 }), "240,000")).toBe(true);
});

test("validate monthly：轉申購日與手續費界線", () => {
  expect(has(v({ days: [] }), "請至少選擇")).toBe(true);
  expect(has(v({ days: [0] }), "1 至 31")).toBe(true);
  expect(has(v({ switchFeePct: 6 }), "手續費率需介於 0% 至 5%")).toBe(true);
});

test("月月領 mdd：持平淨值穩定領回時 mdd≈0（以市值＋累計領回計）", () => {
  const m = mk({ days, funds: funds(1) });
  const r = simulate([base()], "2025-07-31", m);
  expect(r.stats.c.received).toBeGreaterThan(0);
  expect(r.stats.c.mdd).toBeLessThan(0.5);
  expect(r.stats.all.mdd).toBeLessThan(0.5);
});

test("depletedOn：原始基金崩跌後僅剩不足一次領回的專戶餘額，領回失敗時標記", () => {
  const crash = Array.from({ length: days.length }, (_, i) => (i < 40 ? 10 : 0.1));
  const m = mk({ days, funds: { ...funds(1), O: { ...flat("balanced", 1), n: crash } } });
  const r = simulate([base({ initial: 240000, payAmount: 4000, multiple: 2 })], "2025-07-31", m);
  expect(r.txns.some((t) => t.tag === "payout" && t.amount === 0)).toBe(true);
  expect(r.events.c.depletedOn).toBeDefined();
  const ok = simulate([base()], "2025-07-31", mk({ days, funds: funds(1) }));
  expect(ok.events.c.depletedOn).toBeUndefined();
});
