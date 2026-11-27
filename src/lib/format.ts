// 台灣慣例：漲紅跌綠
// 顏色走 CSS 變數（--up / --down 隨淺色 / 深色主題切換）
export const UP = "var(--up)";
export const DOWN = "var(--down)";
export const chgColor = (v: number | null | undefined) => (v == null || v === 0 ? "var(--t2)" : v > 0 ? UP : DOWN);

export const fmt = (v: number | null | undefined, dp = 2) =>
  v == null || Number.isNaN(v) ? "—" : v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
export const fmtPct = (v: number | null | undefined, dp = 2) =>
  v == null || Number.isNaN(v) ? "—" : `${v > 0 ? "+" : ""}${fmt(v, dp)}%`;
export const md = (iso?: string) => (iso ? iso.slice(5).replace("-", "/") : "—");
export const ymd = (iso?: string) => (iso ? iso.replaceAll("-", "/") : "—");

/** 各區間約略對應的交易日數（熱力色深用） */
export const PERIOD_DAYS = { w1: 5, m1: 21, m3: 63, ytd: 0, y1: 252, y2: 504 } as const;
export const ytdDays = (asof: string) => {
  const d = new Date(`${asof}T00:00:00Z`);
  return Math.max(1, Math.round(((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000) * (252 / 365)));
};

/** 色深 = 報酬 ÷ 該基金該區間的正常波動（σ）；2.5σ 以上為最深。漲紅跌綠，color-mix 讓兩種主題都適用 */
export function heat(v: number | null, annVol: number | undefined, days: number): string | undefined {
  if (v == null || v === 0) return undefined;
  const dailyPct = (annVol ?? 15) / Math.sqrt(252);
  const sig = Math.abs(v) / Math.max(0.15, dailyPct * Math.sqrt(days));
  const z = Math.min(sig / 2.5, 1);
  return `color-mix(in srgb, ${v > 0 ? UP : DOWN} ${(4 + z * 34).toFixed(1)}%, transparent)`;
}

/** 億元 / 百萬 */
export const yi = (twd: number | null | undefined) => (twd == null ? "—" : fmt(twd / 1e8, 2));
export const mn = (u: number | null | undefined) => (u == null ? "—" : fmt(u / 1e6, 2));
