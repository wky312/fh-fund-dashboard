/** 未來情境模擬的數字格式（萬元、機率） */
import { fmt } from "@/lib/format";

/** 金額：≥1 億以「億」、≥1 萬以「萬」顯示 */
export function wan(v: number): string {
  if (!Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a >= 1e8) return `${fmt(v / 1e8, 2)} 億`;
  if (a >= 1e4) return `${fmt(v / 1e4, a >= 1e6 ? 0 : 1)} 萬`;
  return fmt(v, 0);
}
/** 機率：<1% 顯示「不到 1%」，>99% 顯示「超過 99%」 */
export function prob(p: number): string {
  if (!Number.isFinite(p)) return "—";
  if (p > 0 && p < 0.01) return "不到 1%";
  if (p < 1 && p > 0.99) return "超過 99%";
  return `${Math.round(p * 100)}%`;
}
