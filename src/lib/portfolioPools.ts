/** 組合試算的基金池與網址還原資格檢查（純函式）。依 R20：只提供、只加總新臺幣基金，不做匯率換算。 */
import type { ContractSpec } from "./engine/specs";
import { MM_FUND } from "./monthly";

/** 合約用到的所有基金（月月領另含貨幣市場基金專戶） */
export function fundsOf(c: ContractSpec): string[] {
  switch (c.type) {
    case "lump": return [c.fund];
    case "dca": return c.stop ? [c.fund, c.stop.to] : [c.fund];
    case "composite": return [c.origin, ...c.targets.map((t) => t.fund)];
    default: return [c.origin, ...c.targets.map((t) => t.fund), MM_FUND];
  }
}

export type PoolFund = { id: string; kind: string; ccy: string | null; distributing: boolean; settle_days: number | null };
export type Pools<F extends PoolFund = PoolFund> = { all: F[]; dca: F[]; stop: F[]; origins: F[]; stocks: F[] };

const isTwd = (f: PoolFund) => !f.ccy || f.ccy === "新臺幣";

export function buildPools<F extends PoolFund>(funds: F[]): Pools<F> {
  const twd = funds.filter(isTwd);
  return {
    all: twd,
    dca: twd.filter((f) => f.kind === "stock" || f.kind === "balanced"),
    stop: twd.filter((f) => f.kind !== "stock" && !f.distributing && f.settle_days != null),
    origins: twd.filter((f) => f.kind === "balanced" || f.kind === "combo" || f.kind === "bond"),
    stocks: twd.filter((f) => f.kind === "stock"),
  };
}

/** 合約用到的基金是否都在該類型的資格池內 */
export function isEligible(c: ContractSpec, p: Pools): boolean {
  const has = (list: PoolFund[], id: string) => list.some((f) => f.id === id);
  switch (c.type) {
    case "lump": return has(p.all, c.fund);
    case "dca": return has(p.dca, c.fund) && (!c.stop || has(p.stop, c.stop.to));
    default:
      return has(p.origins, c.origin) && c.targets.every((t) => has(p.stocks, t.fund)) && (c.type !== "monthly" || has(p.all, MM_FUND));
  }
}

export function filterEligible(contracts: ContractSpec[], p: Pools): { kept: ContractSpec[]; dropped: number } {
  const kept = contracts.filter((c) => isEligible(c, p));
  return { kept, dropped: contracts.length - kept.length };
}
