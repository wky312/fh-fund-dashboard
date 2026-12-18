export type Kind = "stock" | "balanced" | "bond" | "combo" | "money";
export const KIND_LABEL: Record<Kind, string> = { stock: "股票型", balanced: "平衡型", bond: "債券型", combo: "組合型", money: "貨幣型" };

export type Metrics = {
  asof: string; nav: number; chg_pct?: number;
  ytd: number | null; w1: number | null; m1: number | null; m3: number | null; y1: number | null; y2: number | null;
  years: Record<string, number>;
  high_nav: number; high_date: string; dd_from_high: number; dd_from_high_raw: number;
  cagr?: number; vol?: number;
  /** 近五年年化波動（未滿五年取成立以來，vol5_from＝實際起點）；vol_all＝成立以來 */
  vol5?: number; vol5_from?: string; vol_all?: number;
};
export type FundMeta = {
  id: string; name: string; short: string; code: string | null; rr: string | null; ccy: string | null;
  kind: Kind; inception: string; mgmt_fee: string | null; custody_fee: string | null;
  manager: { name: string }[] | null; url_kind: "fund" | "etf";
  settle_days: number | null; domestic: boolean; tw_eq_bal: boolean; distributing: boolean;
};
/** 持股與配置（scripts/fetch_holdings.py，月底資料）；r 為占淨資產 % */
export type HoldRow = { n: string; r: number; s?: string };
export type Holdings = { ddate: string; country: HoldRow[]; industry: HoldRow[]; assets: HoldRow[]; top: HoldRow[]; topSum: number | null };
export type Peer = { asof: string; source: string; n: number; avg: Record<"ytd" | "w1" | "m1" | "m3" | "y1" | "y2", number | null> };
export type Group = { section: string; label: string; funds: string[]; peer?: Peer };
export type Scale = { ym: string; scale_twd: number | null; nav_twd: number | null; units: number | null; investors: number | null; buy_twd: number | null; sell_twd: number | null };
export type FundsFile = { generated_at: string; universe: { groups: Group[]; funds: Record<string, FundMeta> }; metrics: Record<string, Metrics> };

/** 傳給 client 的一列 */
export type Row = {
  id: string; name: string; short: string; code: string | null; rr: string | null; ccy: string | null;
  kind: Kind; isEtf: boolean; section: string; group: string; groupIdx: number; m: Metrics; scale: Scale | null;
};
export type NavSeries = { d: string[]; n: number[]; i: number[]; dv?: Record<string, number> };
