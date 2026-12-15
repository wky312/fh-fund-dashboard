import { describe, expect, it } from "vitest";
import { dcaPresets, mcPresets, type Portfolio } from "../portfolios";

const base = { tag: "", reason: "", days: [1], years: 5 };
const items: Portfolio[] = [
  { ...base, id: "m1", name: "a", type: "mother-child", origin: "07", initial: 1_000_000, mode: "std", targets: [{ fund: "15", amount: 33000, tp: 15 }] },
  { ...base, id: "d1", name: "b", type: "dca", fund: "15", amount: 10000 },
  { ...base, id: "d2", name: "c", type: "dca", fund: "99", amount: 10000 },
  { ...base, id: "d3", name: "d", type: "dca", fund: "03", amount: 10000 },
];

describe("calculator presets", () => {
  it("keeps admin order and drops funds the page does not offer", () => {
    expect(dcaPresets(items, new Set(["15", "03"])).map((p) => p.id)).toEqual(["d1", "d3"]);
    expect(mcPresets(items, new Set(["07"]), new Set(["15"])).map((p) => p.id)).toEqual(["m1"]);
    expect(mcPresets(items, new Set(["07"]), new Set(["03"]))).toEqual([]);
  });
});
