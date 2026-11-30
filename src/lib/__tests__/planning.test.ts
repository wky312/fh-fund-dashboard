import { describe, expect, it } from "vitest";
import { planFeasible, planTotal, redistributeEdit, scaleTo, splitEven } from "../planning";

const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);

describe("planTotal", () => {
  it("每次合計 = 母基金 ÷ (月數×每月次數)，捨去到千元", () => {
    expect(planTotal(1_000_000, 24, 1)).toBe(41_000); // 41,666.67 → 41,000
    expect(planTotal(1_000_000, 36, 1)).toBe(27_000); // 27,777.78 → 27,000
    expect(planTotal(1_000_000, 30, 2)).toBe(16_000); // 16,666.67 → 16,000（每月 2 次，共 60 次）
    expect(planTotal(720_000, 24, 1)).toBe(30_000); // 剛好整除
  });
  it("合計 × 次數不會超過母基金金額", () => {
    for (const init of [240_000, 500_000, 1_234_567, 3_000_000]) {
      for (const m of [24, 30, 36]) for (const d of [1, 2, 3]) expect(planTotal(init, m, d) * m * d).toBeLessThanOrEqual(init);
    }
  });
  it("無效輸入回 0", () => {
    expect(planTotal(0, 24, 1)).toBe(0);
    expect(planTotal(1_000_000, 24, 0)).toBe(0);
  });
});

describe("planFeasible", () => {
  it("每檔每次至少 3,000", () => {
    expect(planFeasible(240_000, 36, 1, 2)).toBe(true); // 6,000 → 2 檔各 3,000
    expect(planFeasible(240_000, 36, 2, 1)).toBe(true); // 3,000
    expect(planFeasible(240_000, 36, 2, 2)).toBe(false); // 3,000 < 6,000
  });
});

describe("scaleTo / splitEven", () => {
  it("平均分配：千元整數、每檔 ≥3000、合計等於 total", () => {
    expect(splitEven(41_000, 2)).toEqual([21_000, 20_000]);
    expect(splitEven(16_000, 3)).toEqual([6_000, 5_000, 5_000]);
    expect(splitEven(10_000, 1)).toEqual([10_000]);
  });
  it("依權重分配並保持合計", () => {
    const r = scaleTo([30_000, 10_000], 40_000)!;
    expect(r).toEqual([30_000, 10_000]);
    const r2 = scaleTo([30_000, 10_000], 20_000)!;
    expect(sum(r2)).toBe(20_000);
    expect(r2.every((x) => x >= 3000 && x % 1000 === 0)).toBe(true);
  });
  it("權重極不均時仍每檔 ≥3000", () => {
    const r = scaleTo([100, 1, 1], 15_000)!;
    expect(sum(r)).toBe(15_000);
    expect(Math.min(...r)).toBeGreaterThanOrEqual(3000);
  });
  it("不可行時回 null", () => {
    expect(scaleTo([1, 1], 5_000)).toBeNull(); // < 6,000
    expect(scaleTo([1], 3_500)).toBeNull(); // 非千元倍數
  });
  it("隨機性質：合計恆等於 total", () => {
    for (let n = 1; n <= 5; n++) {
      for (let t = 3000 * n; t <= 3000 * n + 40_000; t += 1000) {
        const w = Array.from({ length: n }, (_, i) => (i + 1) * 7 + (t % 13));
        const r = scaleTo(w, t)!;
        expect(sum(r)).toBe(t);
        expect(r.every((x) => x >= 3000 && x % 1000 === 0)).toBe(true);
      }
    }
  });
});

describe("redistributeEdit", () => {
  it("改一檔、其餘吸收差額，合計不變", () => {
    expect(redistributeEdit([20_000, 20_000], 0, 30_000, 40_000)).toEqual([30_000, 10_000]);
  });
  it("夾到上下限（其餘每檔至少 3,000）", () => {
    expect(redistributeEdit([20_000, 20_000], 0, 99_000, 40_000)).toEqual([37_000, 3_000]);
    expect(redistributeEdit([20_000, 20_000], 0, 1_000, 40_000)).toEqual([3_000, 37_000]);
  });
  it("三檔：其餘按比例分", () => {
    const r = redistributeEdit([10_000, 20_000, 10_000], 0, 20_000, 40_000)!;
    expect(sum(r)).toBe(40_000);
    expect(r[0]).toBe(20_000);
    expect(r[1]).toBeGreaterThan(r[2]);
  });
  it("單檔恆為 total", () => {
    expect(redistributeEdit([10_000], 0, 5_000, 41_000)).toEqual([41_000]);
  });
  it("輸入四捨五入到千元", () => {
    expect(redistributeEdit([20_000, 20_000], 0, 25_400, 40_000)).toEqual([25_000, 15_000]);
  });
});
