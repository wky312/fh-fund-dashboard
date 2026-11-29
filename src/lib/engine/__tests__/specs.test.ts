import { describe, expect, it } from "vitest";
import { decodePortfolio, encodePortfolio, type ContractSpec } from "../specs";

const contracts: ContractSpec[] = [
  { type: "lump", id: "c1", start: "2020-03-02", fund: "03", amount: 100000, feePct: 1 },
  { type: "dca", id: "c2", start: "2022-01-03", fund: "03", amount: 10000, days: [6, 16], feePct: 0, double: { r: -10 }, stop: { tp: 20, to: "12", feePct: 0.5 } },
  { type: "dca", id: "c3", label: "無停利", start: "2022-01-03", fund: "03", amount: 5000, days: [6], feePct: 0, double: null, stop: null },
  { type: "composite", id: "c4", start: "2023-01-03", origin: "12", initial: 1000000, feePct: 0, days: [6], mode: "custom", r: -8,
    switchFeePct: 0, stopFeePct: 0, targets: [{ fund: "03", amount: 10000, tp: 15 }, { fund: "05", amount: 5000, tp: null }] },
  { type: "monthly", id: "c5", start: "2023-01-03", origin: "12", initial: 1000000, feePct: 0, days: [6], mode: "std",
    switchFeePct: 0, stopFeePct: 0, targets: [{ fund: "03", amount: 10000, tp: 15 }], payDay: 15, firstPay: "2023-04", payAmount: 10000, multiple: 6 },
];

describe("encodePortfolio / decodePortfolio", () => {
  it("四種合約 encode→decode 相等", () => {
    const p = { end: "2026-11-27", contracts };
    expect(decodePortfolio(encodePortfolio(p))).toEqual(p);
  });
  it("end 可省略；網址安全字元", () => {
    const s = encodePortfolio({ contracts });
    expect(s).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodePortfolio(s)).toEqual({ contracts });
  });
  it("壞字串回 null", () => {
    expect(decodePortfolio("%%%")).toBeNull();
    expect(decodePortfolio("")).toBeNull();
    expect(decodePortfolio("e30")).toBeNull(); // {}
  });
  it("未知類型或缺欄位回 null", () => {
    expect(decodePortfolio(encodePortfolio({ contracts: [{ type: "unknown" } as unknown as ContractSpec] }))).toBeNull();
    expect(decodePortfolio(encodePortfolio({ contracts: [{ type: "lump", id: "c1" } as unknown as ContractSpec] }))).toBeNull();
  });
  it("id 重複回 null", () => {
    expect(decodePortfolio(encodePortfolio({ contracts: [contracts[0], contracts[0]] }))).toBeNull();
  });
});
