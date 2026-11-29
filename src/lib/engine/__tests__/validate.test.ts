import { expect, test } from "vitest";
import type { DcaSpec, LumpSpec } from "../specs";
import { validate } from "../validate";
import { mk } from "./fixtures";

const days = ["2025-01-01", "2025-01-02", "2025-01-03", "2025-01-04"];
const m = mk({
  days,
  funds: {
    A: { n: [10, 10, 10, 10], kind: "stock" },
    B: { n: [10, 10, 10, 10], kind: "balanced" },
    S: { n: [10, 10, 10, 10], kind: "stock" },
    D: { n: [10, 10, 10, 10], kind: "bond", distributing: true },
    E: { n: [10, 10, 10, 10], kind: "money" },
    L: { n: [10, 10, 10, 10], kind: "stock", inception: "2025-01-03" },
  },
});
const dca = (o: Partial<DcaSpec> = {}): DcaSpec => ({
  type: "dca", id: "c", start: "2025-01-01", fund: "A", amount: 3000, days: [1], feePct: 1,
  double: null, stop: null, ...o,
});
const has = (msgs: string[], frag: string) => msgs.some((s) => s.includes(frag));

test("合法 DCA 通過", () => {
  expect(validate(dca({ double: { r: -5 }, stop: { tp: 5, to: "B", feePct: 0.5 } }), m, "2025-01-04")).toEqual([]);
});
test("金額", () => {
  expect(has(validate(dca({ amount: 2500 }), m, "2025-01-04"), "每次扣款金額不得低於新臺幣 3,000 元")).toBe(true);
  expect(has(validate(dca({ amount: 3500 }), m, "2025-01-04"), "千元")).toBe(true);
});
test("停利轉申購基金限制", () => {
  const v = (to: string) => validate(dca({ stop: { tp: 5, to, feePct: 0 } }), m, "2025-01-04");
  expect(has(v("S"), "停利轉申購基金不得為股票型")).toBe(true);
  expect(has(v("D"), "可分配收益")).toBe(true);
  expect(has(v("A"), "不得與")).toBe(true);
});
test("days / double / tp", () => {
  expect(validate(dca({ days: [] }), m, "2025-01-04").length).toBeGreaterThan(0);
  expect(validate(dca({ days: [32] }), m, "2025-01-04").length).toBeGreaterThan(0);
  expect(validate(dca({ double: { r: -4 } }), m, "2025-01-04").length).toBeGreaterThan(0);
  expect(validate(dca({ stop: { tp: 4, to: "B", feePct: 0 } }), m, "2025-01-04").length).toBeGreaterThan(0);
});
test("基金資格", () => {
  expect(has(validate(dca({ fund: "E" }), m, "2025-01-04"), "此基金不提供定時定額試算")).toBe(true);
  expect(has(validate(dca({ fund: "Z" }), m, "2025-01-04"), "此基金不提供定時定額試算")).toBe(true);
});
test("開始日 vs 結束日／成立日（含單筆）", () => {
  expect(has(validate(dca({ start: "2025-01-04" }), m, "2025-01-02"), "開始日不可晚於結束日")).toBe(true);
  const lump: LumpSpec = { type: "lump", id: "l", start: "2025-01-01", fund: "L", amount: 1000, feePct: 0 };
  expect(validate(lump, m, "2025-01-04")).toContain("L 成立於 2025-01-03，開始日不可早於此日");
  expect(has(validate(lump, m, "2024-12-01"), "開始日不可晚於結束日")).toBe(true);
});

test("手續費率 0–5%", () => {
  expect(has(validate(dca({ feePct: 6 }), m, "2025-01-04"), "手續費率需介於 0% 至 5%")).toBe(true);
  expect(has(validate(dca({ feePct: -1 }), m, "2025-01-04"), "手續費率需介於 0% 至 5%")).toBe(true);
  expect(has(validate(dca({ stop: { tp: 5, to: "B", feePct: 5.5 } }), m, "2025-01-04"), "手續費率需介於 0% 至 5%")).toBe(true);
  expect(validate(dca({ feePct: 5 }), m, "2025-01-04")).toEqual([]);
});
test("複合：轉申購日必填且為 1–31 整數、費率 0–5", async () => {
  const { mk: mk2 } = await import("./fixtures");
  const mm = mk2({ days, funds: { O: { n: [10, 10, 10, 10], kind: "balanced" }, S: { n: [10, 10, 10, 10], kind: "stock" } } });
  const c = (o: object) => validate({ type: "composite", id: "c", start: "2025-01-01", origin: "O", initial: 300000, feePct: 0, days: [3], mode: "std", switchFeePct: 0, stopFeePct: 0, targets: [{ fund: "S", amount: 3000, tp: null }], ...o } as never, mm, "2025-01-04");
  expect(c({})).toEqual([]);
  expect(has(c({ days: [] }), "請至少選擇")).toBe(true);
  expect(has(c({ days: [32] }), "1 至 31")).toBe(true);
  expect(has(c({ days: [1.5] }), "1 至 31")).toBe(true);
  for (const k of ["feePct", "switchFeePct", "stopFeePct"]) expect(has(c({ [k]: 5.1 }), "手續費率需介於")).toBe(true);
});
