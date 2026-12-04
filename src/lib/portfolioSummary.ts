/** 推薦組合回測摘要（server 端，讀磁碟淨值）：/portfolios 卡片與首頁精選共用，確保兩邊數字一致。 */
import { marketFromDisk } from "./data";
import { simulate, type SimResult } from "./engine/simulate";
import { validate } from "./engine/validate";
import { alignLine, portfolioRun } from "./composite";
import { mcCfg, type DcaPortfolio, type McPortfolio } from "./portfolios";

const addYears = (iso: string, n: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + n); return d.toISOString().slice(0, 10); };
type Stat = SimResult["stats"][string];

export type DcaSummary = { res: SimResult; st: Stat; debits: number };
/** 定時定額：回看 years 年（不早於成立／首筆淨值），扣到該基金最新淨值日 */
export function dcaSummary(p: DcaPortfolio, last: string, asofOf: (id: string) => string): DcaSummary | null {
  const mk = marketFromDisk([p.fund]);
  const fl = mk.firstIdx(p.fund);
  const start = [addYears(last, -p.years), mk.fund(p.fund).inception, fl >= 0 ? mk.cal.d[fl] : ""].reduce((a, b) => (a > b ? a : b));
  const spec = { type: "dca" as const, id: "dca", start, fund: p.fund, amount: p.amount, days: p.days, feePct: 0, double: null, stop: null };
  const end = asofOf(p.fund);
  if (validate(spec, mk, end).length) return null;
  const res = simulate([spec], end, mk);
  const st = res.stats.dca;
  const debits = res.txns.filter((t) => t.tag === "debit" || t.tag === "debit2x").length;
  return st && debits > 0 ? { res, st, debits } : null;
}

export type McSummary = { res: SimResult; st: Stat; rows: { n: string; s: Stat }[]; originLine: (number | null)[] };
/** 複合投資法：與 /calc/mother-child 同一套 portfolioRun；rows＝複合投資法＋比較策略（不含「不停利」） */
export function mcSummary(p: McPortfolio, last: string, asofOf: (id: string) => string): McSummary | null {
  const cfg = mcCfg(p);
  const mk = marketFromDisk([cfg.origin, ...cfg.targets.map((t) => t.fund)]);
  const run = portfolioRun(mk, cfg, p.years, last, asofOf, validate);
  const res = run?.res;
  const st = run && res ? res.stats[run.spec.id] : null;
  if (!run || !res || !st || !res.txns.length) return null;
  const origin = run.comps.find((c) => c.key === "origin")!;
  return { res, st, originLine: alignLine(res.x, origin),
    rows: [{ n: "複合投資法", s: st }, ...run.comps.filter((c) => c.key !== "noStop").map((c) => ({ n: c.label, s: c.stat }))] };
}
