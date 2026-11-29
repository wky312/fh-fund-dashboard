export const UNIT_DP = 1;

/** 金額四捨五入到整數。 */
export function money(x: number): number {
  return Math.round(x);
}

/** 單位數四捨五入到 UNIT_DP 位。 */
export function units(x: number): number {
  const f = 10 ** UNIT_DP;
  return Math.round(x * f) / f;
}
