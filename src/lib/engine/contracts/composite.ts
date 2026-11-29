import { avgCost } from "../ledger";
import type { TxnTag } from "../ledger";
import type { Market } from "../market";
import { buy, redeemAll, switchOut } from "../orders";
import { scheduleIdx } from "../calendar";
import type { CompositeSpec, MonthlySpec } from "../specs";
import { units } from "../round";
import type { Contract } from "./types";

type Rule = { mult: 1 | 2 | 3; disc: number };

/** F5 四種扣款型態：由最新淨值 L 與該標的平均成本 avg 決定倍數與費率折數。 */
function rule(spec: CompositeSpec | MonthlySpec, L: number, avg: number | null): Rule {
  if (avg === null) return { mult: 1, disc: 1 };
  switch (spec.mode) {
    case "enh":
      return L < avg ? { mult: 2, disc: 0.8 } : { mult: 1, disc: 1 };
    case "agg":
      if (L < avg * 0.8) return { mult: 3, disc: 0.6 };
      return L < avg ? { mult: 2, disc: 0.8 } : { mult: 1, disc: 1 };
    case "custom":
      return L <= avg * (1 + (spec.r ?? 0) / 100) ? { mult: 2, disc: 0.8 } : { mult: 1, disc: 1 };
    default:
      return { mult: 1, disc: 1 };
  }
}

const TAG: Record<number, TxnTag> = { 1: "switch", 2: "switch2x", 3: "switch3x" };

export function makeComposite(
  spec: CompositeSpec | MonthlySpec,
  m: Market,
  endIdx: number,
): Contract & { originIdle: boolean } {
  const startIdx = m.cal.onOrAfter(spec.start);
  const days = new Set(startIdx >= 0 ? scheduleIdx(m.cal, startIdx + 1, endIdx, spec.days) : []);
  const baseFee = spec.switchFeePct / 100;
  const events: Record<string, string> = {};
  const c: Contract & { originIdle: boolean } = {
    id: spec.id,
    startIdx,
    events,
    originIdle: false,
    step(L, mm, k) {
      if (k === startIdx) buy(L, mm, spec.id, spec.origin, k, spec.initial, spec.feePct / 100, "buy");
      if (days.has(k)) {
        const avail = L.pos(spec.id, spec.origin).units * mm.L(spec.origin, k);
        if (avail <= 0) {
          events.exhaustedOn ??= mm.cal.d[k];
        } else {
          const plan = spec.targets.map((t) => {
            const r = rule(spec, mm.L(t.fund, k), avgCost(L.pos(spec.id, t.fund)));
            return { t, mult: r.mult, fee: baseFee * r.disc, need: t.amount * r.mult * (1 + baseFee * r.disc) };
          });
          const total = plan.reduce((s, p) => s + p.need, 0);
          const scale = total > avail ? avail / total : 1;
          if (scale < 1) events.exhaustedOn ??= mm.cal.d[k];
          for (const p of plan) {
            switchOut(L, mm, spec.id, spec.origin, p.t.fund, k, p.t.amount * p.mult * scale, p.fee, TAG[p.mult]);
          }
        }
      }
      for (const t of spec.targets) {
        if (t.tp === null) continue;
        const avg = avgCost(L.pos(spec.id, t.fund));
        if (avg === null) continue;
        const inFlight = L.pending.some((pd) => pd.contract === spec.id && pd.from === t.fund && pd.to === spec.origin);
        if (!inFlight && (mm.P(t.fund, k) - avg) / avg >= t.tp / 100) {
          redeemAll(L, mm, spec.id, t.fund, spec.origin, k, spec.stopFeePct / 100, "stop");
        }
      }
      c.originIdle = units(L.pos(spec.id, spec.origin).units) <= 0;
    },
  };
  return c;
}
