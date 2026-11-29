import type { Ledger } from "../ledger";
import type { Market } from "../market";

export type Contract = {
  id: string;
  startIdx: number;
  step(L: Ledger, m: Market, k: number): void;
  events: Record<string, string>;
};
