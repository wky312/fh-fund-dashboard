import { avgCost } from "../ledger";
import type { Market } from "../market";
import { buy, redeemAll } from "../orders";
import { scheduleIdx } from "../calendar";
import type { DcaSpec } from "../specs";
import type { Contract } from "./types";

export function makeDca(spec: DcaSpec, m: Market, endIdx: number): Contract {
  const startIdx = m.cal.onOrAfter(spec.start);
  const debitDays = new Set(startIdx >= 0 ? scheduleIdx(m.cal, startIdx, endIdx, spec.days) : []);
  const baseFee = spec.feePct / 100;
  return {
    id: spec.id,
    startIdx,
    events: {},
    step(L, mm, k) {
      if (debitDays.has(k)) {
        const avg = avgCost(L.pos(spec.id, spec.fund));
        const dbl =
          spec.double !== null &&
          avg !== null &&
          k - 1 >= 0 &&
          mm.L(spec.fund, k - 1) <= avg * (1 + spec.double.r / 100);
        buy(L, mm, spec.id, spec.fund, k, dbl ? spec.amount * 2 : spec.amount, dbl ? baseFee * 0.8 : baseFee, dbl ? "debit2x" : "debit");
      }
      const stop = spec.stop;
      if (stop) {
        const p = L.pos(spec.id, spec.fund);
        const avg = avgCost(p);
        if (avg === null) return;
        const inFlight = L.pending.some((pd) => pd.contract === spec.id && pd.from === spec.fund && pd.to === stop.to);
        if (!inFlight && (mm.P(spec.fund, k) - avg) / avg >= stop.tp / 100) {
          redeemAll(L, mm, spec.id, spec.fund, stop.to, k, stop.feePct / 100, "stop");
        }
      }
    },
  };
}
