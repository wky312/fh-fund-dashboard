/** 推薦組合：設定型別與「帶參數開啟試算頁」的連結產生器（純函式，server / client 皆可用） */
export type McPortfolio = {
  id: string; type: "mother-child"; tag: string; name: string; reason: string;
  mother: string; child: string; initial: number; per: number; days: number[]; tp: number | null; years: number;
};
export type DcaPortfolio = {
  id: string; type: "dca"; tag: string; name: string; reason: string;
  fund: string; amount: number; days: number[]; years: number;
};
export type Portfolio = McPortfolio | DcaPortfolio;

export function calcHref(p: Portfolio): string {
  if (p.type === "dca") {
    const q = new URLSearchParams({ fund: p.fund, amount: String(p.amount), days: p.days.join(","), years: String(p.years) });
    return `/calc/dca?${q}`;
  }
  const q = new URLSearchParams({
    mother: p.mother, child: p.child, initial: String(p.initial), per: String(p.per),
    days: p.days.join(","), tp: p.tp == null ? "none" : String(p.tp), years: String(p.years),
  });
  return `/calc/mother-child?${q}`;
}
