import { expect, test } from "vitest";
import type { DcaSpec } from "../specs";
import { simulate } from "../simulate";
import { mk } from "./fixtures";

function weekdays(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86400000) {
    const dt = new Date(t);
    const w = dt.getUTCDay();
    if (w !== 0 && w !== 6) out.push(dt.toISOString().slice(0, 10));
  }
  return out;
}

const base = (o: Partial<DcaSpec>): DcaSpec => ({
  type: "dca", id: "c", start: "2025-01-01", fund: "A", amount: 3000, days: [1], feePct: 0,
  double: null, stop: null, ...o,
});

test("每月 31 日扣款跨 2 月 → 2 月不扣", () => {
  const days = weekdays("2025-01-25", "2025-03-05");
  const m = mk({ days, funds: { A: { n: Array(days.length).fill(10), kind: "stock" } } });
  const r = simulate([base({ start: "2025-01-25", days: [31] })], "2025-03-05", m);
  const buys = r.txns.filter((t) => t.tag === "debit");
  expect(buys.map((t) => t.date)).toEqual(["2025-01-31"]);
});

test("連續假日只扣一筆", () => {
  const days = weekdays("2025-03-01", "2025-03-20");
  const m = mk({ days, funds: { A: { n: Array(days.length).fill(10), kind: "stock" } } });
  const r = simulate([base({ start: "2025-03-01", days: [15, 16] })], "2025-03-20", m);
  expect(r.txns.filter((t) => t.tag === "debit").map((t) => t.date)).toEqual(["2025-03-17"]);
});

test("加倍：前一營業日淨值 ≤ 均價×(1+r%) → 2x 金額、費率×0.8", () => {
  const days = ["2025-01-01", "2025-01-02", "2025-01-03", "2025-01-04", "2025-01-05"];
  const m = mk({ days, funds: { A: { n: [10, 10, 8, 8, 8], kind: "stock" } } });
  const r = simulate([base({ days: [1, 2, 4], feePct: 1.5, double: { r: -5 } })], "2025-01-05", m);
  const t = r.txns.filter((x) => x.tag === "debit" || x.tag === "debit2x");
  expect(t.map((x) => x.tag)).toEqual(["debit", "debit", "debit2x"]);
  expect(t[2].amount).toBe(6000);
  expect(t[2].fee).toBe(Math.round(6000 * 0.015 * 0.8));
  expect(t[0].fee).toBe(Math.round(3000 * 0.015));
});

test("停利：全數轉申購到 stop.to，之後重新累積", () => {
  const days = ["2025-01-01", "2025-01-02", "2025-01-03", "2025-01-04", "2025-01-05", "2025-01-06"];
  const m = mk({
    days,
    funds: {
      A: { n: [10, 10, 10.6, 10.6, 10.6, 10.6], kind: "balanced", twEqBal: true },
      B: { n: Array(6).fill(20), kind: "balanced", twEqBal: true },
    },
  });
  const spec = base({ days: [1, 5], stop: { tp: 5, to: "B", feePct: 0 } });
  const r = simulate([spec], "2025-01-06", m);
  expect(r.stats.c.stops).toBe(1);
  const stop = r.txns.find((t) => t.tag === "stop")!;
  expect(stop.date).toBe("2025-01-03");
  const settle = r.txns.find((t) => t.tag === "settle")!;
  expect(settle.date).toBe("2025-01-04");
  expect(settle.fund).toBe("B");
  expect(settle.units).toBe(159);
  const second = r.txns.filter((t) => t.tag === "debit")[1];
  expect(second.date).toBe("2025-01-05");
  expect(second.price).toBe(10.6);
});
