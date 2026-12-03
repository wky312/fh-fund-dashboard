/** 區塊 Bootstrap：從共同區間抽 21 個交易日的連續區塊拼成未來路徑。
 *  所有基金共用同一組區塊起點 → 保留基金之間的連動（同時大跌）與短期波動群聚。 */
import type { Rng } from "./rng";

export type ReturnMode = "hist" | "cons" | "zero";
/** 報酬假設：r' = r − 共同區間平均 + α × 全歷史平均 */
export const ALPHA: Record<ReturnMode, number> = { hist: 1, cons: 0.5, zero: 0 };
export const BLOCK = 21;

/** 抽一組區塊起點，涵蓋 H 個交易日；T 為歷史報酬筆數。
 *  環狀區塊（circular block bootstrap）：起點均勻落在 [0, T)，超過尾端時接回開頭，每一天被抽中的機率相同（抽樣平均＝歷史平均）。 */
export function blockStarts(T: number, H: number, rng: Rng, block = BLOCK): Int32Array {
  const b = Math.min(block, T);
  const n = Math.ceil(H / b);
  const out = new Int32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.floor(rng() * T);
  return out;
}

/** 依區塊起點把每檔基金的報酬拼成 H 天（已套用報酬假設的平移量 shift[f]） */
export function assemble(r: Float64Array[], starts: Int32Array, H: number, shift: number[], block = BLOCK): Float64Array[] {
  const T = r[0]?.length ?? 0;
  const b = Math.min(block, T);
  return r.map((x, f) => {
    const out = new Float64Array(H);
    let h = 0;
    for (let i = 0; i < starts.length && h < H; i++) {
      for (let j = 0; j < b && h < H; j++, h++) out[h] = x[(starts[i] + j) % T] + shift[f];
    }
    return out;
  });
}

export const shiftsFor = (muCommon: number[], muFull: number[], mode: ReturnMode): number[] =>
  muCommon.map((mc, f) => -mc + ALPHA[mode] * muFull[f]);
