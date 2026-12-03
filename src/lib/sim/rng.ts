/** 可重現的亂數：mulberry32。每條路徑用 (base seed, 路徑編號) 推出獨立 seed，結果與 worker 數量、執行順序無關。 */
export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 路徑 seed：整數雜湊（splitmix 風格），避免相鄰 seed 產生相關序列 */
export function pathSeed(base: number, path: number): number {
  let h = (Math.imul(base >>> 0, 0x9e3779b1) ^ Math.imul(path + 1, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** 預設 base seed：固定值，同樣的設定每次得到同樣的結果（客戶回來看不會變） */
export const DEFAULT_SEED = 20261203;
