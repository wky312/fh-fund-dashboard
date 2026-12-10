import { expect, test } from "vitest";
import { parseDays } from "../../components/DayGrid";
import { parseCompositeParams } from "../composite";
import { compositeHref, compositePlan, dcaHref, dcaPlan, normalizeAmount } from "../methods";
import { validate } from "../engine/validate";
import { specFromCfg } from "../composite";
import { marketFromDisk } from "../data";

test("normalizeAmount：千元整數，不足下限回 null", () => {
  expect(normalizeAmount(5000, 3000)).toBe(5000);
  expect(normalizeAmount(5400, 3000)).toBe(5000);
  expect(normalizeAmount(2999, 3000)).toBeNull();
  expect(normalizeAmount(Number.NaN, 3000)).toBeNull();
});

test("dcaPlan：每月 1 號、一檔、不加倍不停利", () => {
  expect(dcaPlan(5000)).toEqual({ amount: 5000, perYear: 60000, day: 1 });
  expect(dcaPlan(2000)).toBeNull();
});

test("dcaHref 帶 fund / amount / days=1 / years", () => {
  const q = new URL(dcaHref("03", 5000), "http://x").searchParams;
  expect(q.get("fund")).toBe("03");
  expect(q.get("amount")).toBe("5000");
  expect(q.get("days")).toBe("1");
  expect(new URL(dcaHref("03", 5000), "http://x").pathname).toBe("/calc/dca");
});

test("compositePlan：24 萬 ×1 檔 → 36 期、每月 6,000", () => {
  const p = compositePlan(240000, 1);
  expect(p).toEqual({ ok: true, initial: 240000, months: 36, monthly: 6000, amounts: [6000] });
});

test("compositePlan：100 萬 ×2 檔 → 每月 27,000 分兩檔，合計等於每月金額", () => {
  const p = compositePlan(1000000, 2);
  expect(p.ok).toBe(true);
  if (p.ok) {
    expect(p.monthly).toBe(27000);
    expect(p.amounts.reduce((a, b) => a + b, 0)).toBe(27000);
    expect(p.amounts.every((a) => a >= 3000 && a % 1000 === 0)).toBe(true);
  }
});

test("compositePlan：不足 24 萬、或 2 檔但每月不夠 6,000 → 不可行並給原因", () => {
  expect(compositePlan(239000, 1)).toMatchObject({ ok: false });
  const r = compositePlan(100000, 1);
  expect(r.ok).toBe(false);
});

test("compositePlan：金額先捨去到千元", () => {
  const p = compositePlan(500500, 1);
  expect(p.ok && p.initial).toBe(500000);
});

test("compositeHref 產生的網址能被試算頁解析，且通過引擎驗證", () => {
  const plan = compositePlan(1000000, 2);
  if (!plan.ok) throw new Error("plan");
  const href = compositeHref("12", ["03", "122"], plan);
  const u = new URL(href, "http://x");
  expect(u.pathname).toBe("/calc/mother-child");
  const parsed = parseCompositeParams((k) => u.searchParams.get(k), (v) => parseDays(v, 31));
  expect(parsed.cfg).toMatchObject({ origin: "12", initial: 1000000, days: [1], mode: "std" });
  expect(parsed.cfg!.targets).toEqual([{ fund: "03", amount: plan.amounts[0], tp: 15 }, { fund: "122", amount: plan.amounts[1], tp: 15 }]);
  const mk = marketFromDisk(["12", "03", "122"]);
  expect(validate(specFromCfg(parsed.cfg as never, "2025-06-02"), mk, "2026-01-02")).toEqual([]);
});
