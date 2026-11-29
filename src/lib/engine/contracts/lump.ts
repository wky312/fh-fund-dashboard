import type { Market } from "../market";
import { buy } from "../orders";
import type { LumpSpec } from "../specs";
import type { Contract } from "./types";

export function makeLump(spec: LumpSpec, m: Market): Contract {
  const startIdx = m.cal.onOrAfter(spec.start);
  return {
    id: spec.id,
    startIdx,
    events: {},
    step(L, mm, k) {
      if (k === startIdx) buy(L, mm, spec.id, spec.fund, k, spec.amount, spec.feePct / 100, "buy");
    },
  };
}
