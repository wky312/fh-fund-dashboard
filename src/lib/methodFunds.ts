/** 投資方法頁：從後台設定（推薦組合、推薦基金）挑出「買什麼」。只在 server 使用。
 *  規則：定時定額 1 檔（股票型／平衡型、新臺幣）；複合投資法 1 母基金＋最多 2 檔子基金（母＝平衡／組合／債券，子＝股票）。 */
import { loadAll } from "./data";
import { KIND_LABEL } from "./types";
import type { SettingsMap } from "./siteSettings";

export type FundOpt = { id: string; short: string; kind: string; rr: string };
export type CompositeOpt = { id: string; name: string; origin: FundOpt; targets: FundOpt[] };

export function methodFunds(settings: Pick<SettingsMap, "featured" | "portfolios">) {
  const { rows, funds } = loadAll();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const twd = (id: string) => { const c = funds[id]?.ccy; return !c || c === "新臺幣"; };
  const usable = (id: string) => byId.has(id) && !byId.get(id)!.isEtf && funds[id]?.settle_days != null && twd(id);
  const kindOf = (id: string) => byId.get(id)!.kind;
  const opt = (id: string): FundOpt => { const r = byId.get(id)!; return { id, short: r.short, kind: KIND_LABEL[r.kind], rr: r.rr ?? "—" }; };

  const dcaIds: string[] = [];
  const push = (id: string) => { if (usable(id) && ["stock", "balanced"].includes(kindOf(id)) && !dcaIds.includes(id)) dcaIds.push(id); };
  for (const p of settings.portfolios.items) if (p.type === "dca") push(p.fund);
  for (const it of settings.featured.items) push(it.id);
  if (dcaIds.length === 0) push("03");

  const composites: CompositeOpt[] = [];
  for (const p of settings.portfolios.items) {
    if (p.type !== "mother-child") continue;
    const targets = p.targets.map((t) => t.fund).filter((id) => usable(id) && kindOf(id) === "stock").slice(0, 2);
    if (!usable(p.origin) || !["balanced", "combo", "bond"].includes(kindOf(p.origin)) || targets.length === 0) continue;
    composites.push({ id: p.id, name: p.name, origin: opt(p.origin), targets: targets.map(opt) });
  }
  return { dca: dcaIds.slice(0, 3).map(opt), composites };
}
