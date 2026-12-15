/** 歷史資料充足度：共同歷史 ≥5 年可用；3–5 年警告；<3 年停用並指出限制基金與替代建議（純函式）。 */
import { EVENTS, type MarketEvent } from "../../config/events";
import type { ContractSpec } from "../engine/specs";
import { coverage, replacements, type FundLite, type MissingFund } from "../scenarios/events";
import { commonYears, type ReturnMatrix } from "./returns";
import { addYearsIso } from "./synth";

export type Level = "ok" | "warn" | "block";
export const MIN_YEARS = 3;
export const GOOD_YEARS = 5;

export type Adequacy = {
  level: Level;
  years: number;
  from: string;
  to: string;
  /** 決定共同區間起點的基金（首筆淨值最晚者） */
  limiting: { id: string; short: string; navStart: string }[];
  /** 抽樣期間內有一段是指數推估的基金 */
  proxied: { id: string; short: string; until: string }[];
  /** 抽樣來源涵蓋的歷史事件（事件高點在共同區間內） */
  events: MarketEvent[];
  /** 歷史不足 5 年的基金 → 歷史較長的同角色替代基金（僅供比較） */
  suggest: { missing: MissingFund; alts: FundLite[] }[];
};

export function assess(R: ReturnMatrix, contracts: ContractSpec[], funds: Record<string, FundLite>, latest: string, actualStart: Record<string, string> = {}): Adequacy {
  const years = commonYears(R);
  const from = R.dates[0] ?? "";
  const to = R.dates[R.dates.length - 1] ?? "";
  const level: Level = years >= GOOD_YEARS ? "ok" : years >= MIN_YEARS ? "warn" : "block";
  const proxied = R.ids
    .map((id, f) => ({ id, short: funds[id]?.short ?? id, until: R.navStart[f] }))
    .filter((x) => from && x.until > from && actualStart[x.id]);
  const latestStart = R.navStart.reduce((a, b) => (a > b ? a : b), "");
  const limiting = R.ids
    .map((id, f) => ({ id, short: funds[id]?.short ?? id, navStart: R.navStart[f] }))
    .filter((x) => x.navStart === latestStart);
  const events = EVENTS.filter((e) => e.show && e.kind === "major" && from && e.peak >= from && e.peak <= to);
  let suggest: Adequacy["suggest"] = [];
  if (level !== "ok") {
    const need = addYearsIso(latest, -GOOD_YEARS);
    const used: string[] = [];
    suggest = coverage(need, contracts, funds).missing.map((m) => {
      const alts = replacements(m, need, funds, used);
      return { missing: m, alts };
    });
  }
  return { level, years, from, to, limiting, proxied, events, suggest };
}
