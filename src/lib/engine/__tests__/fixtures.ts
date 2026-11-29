import type { Kind } from "../../types";
import { makeCalendar } from "../calendar";
import { makeMarket, type FundInfo, type Market } from "../market";

type FundSpec = {
  n: number[];
  settleDays?: number;
  domestic?: boolean;
  twEqBal?: boolean;
  kind?: Kind;
  distributing?: boolean;
  inception?: string;
  dv?: Record<string, number>;
};

export function mk(o: { days: string[]; funds: Record<string, FundSpec> }): Market {
  const cal = makeCalendar(o.days);
  const funds: Record<string, FundInfo> = {};
  const navs: Record<string, { d: string[]; n: number[]; i: number[]; dv?: Record<string, number> }> = {};
  for (const [id, s] of Object.entries(o.funds)) {
    funds[id] = {
      id,
      name: id,
      kind: s.kind ?? "bond",
      ccy: "新臺幣",
      settleDays: s.settleDays ?? 3,
      domestic: s.domestic ?? true,
      twEqBal: s.twEqBal ?? false,
      distributing: s.distributing ?? false,
      inception: s.inception ?? o.days[0],
    };
    navs[id] = { d: o.days.slice(0, s.n.length), n: s.n, i: s.n, dv: s.dv };
  }
  return makeMarket(cal, funds, navs);
}
