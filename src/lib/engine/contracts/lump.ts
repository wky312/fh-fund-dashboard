import type { Ledger } from "../ledger";
import type { Market } from "../market";
import { buy } from "../orders";
import type { LumpSpec } from "../specs";

export type Contract = {
  id: string;
  startIdx: number;
  step(L: Ledger, m: Market, k: number): void;
  events: Record<string, string>;
};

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
