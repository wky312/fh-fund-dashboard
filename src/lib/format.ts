// 台灣慣例：漲紅跌綠
export const UP = "#EF5350";
export const DOWN = "#26B37F";
export const chgColor = (v: number | null | undefined) => (v == null || v === 0 ? "#A3A9B3" : v > 0 ? UP : DOWN);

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

/** 色深 = 報酬相對該基金該區間「2 個標準差」的比例；漲紅跌綠 */
export function heat(v: number | null, annVol: number | undefined, days: number): string | undefined {
  if (v == null || v === 0) return undefined;
  const dailyPct = (annVol ?? 15) / Math.sqrt(252);
  const full = Math.max(0.3, 2 * dailyPct * Math.sqrt(days));
  const a = Math.min(Math.abs(v) / full, 1);
  const alpha = Math.round((0.06 + a * 0.5) * 255).toString(16).padStart(2, "0");
  return (v > 0 ? UP : DOWN) + alpha;
}

/** 億元 / 百萬 */
export const yi = (twd: number | null | undefined) => (twd == null ? "—" : fmt(twd / 1e8, 2));
export const mn = (u: number | null | undefined) => (u == null ? "—" : fmt(u / 1e6, 2));
