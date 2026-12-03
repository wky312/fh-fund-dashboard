export type Position = { units: number; cost: number };

/** 平均成本 = 累計申購金額（不含手續費）/ 持有單位；無持倉回 null */
export function avgCost(p: Position): number | null {
  return p.units > 0 ? p.cost / p.units : null;
}

export type TxnTag =
  | "buy"
  | "debit"
  | "debit2x"
  | "switch"
  | "switch2x"
  | "switch3x"
  | "stop"
  | "provision"
  | "payout"
  | "dividend"
  | "settle";

export type Pending = {
  contract: string;
  /** 買回的來源基金 */
  from: string;
  to: string;
  /** 買回價金 R */
  amount: number;
  feeRate: number;
  dueIdx: number;
  tag: TxnTag;
};

export type Txn = {
  date: string;
  contract: string;
  tag: TxnTag;
  fund: string;
  amount: number;
  fee: number;
  units: number;
  price: number;
  priceDate: string;
  note?: string;
};

export class Ledger {
  private positions = new Map<string, Position>();
  /** [合約, 基金, 持倉] 依建立順序快取（與 positions 同步；逐日迴圈免重複切字串） */
  private tuples: [string, string, Position][] = [];
  pending: Pending[] = [];
  cashflows: Record<string, { date: string; v: number }[]> = {};
  received: Record<string, number> = {};
  invested: Record<string, number> = {};
  txns: Txn[] = [];

  /** 取得（必要時建立）合約 c 在基金 f 的持倉 */
  pos(c: string, f: string): Position {
    const key = `${c}\u0000${f}`;
    let p = this.positions.get(key);
    if (!p) {
      p = { units: 0, cost: 0 };
      this.positions.set(key, p);
      this.tuples.push([c, f, p]);
    }
    return p;
  }

  /** 所有持倉 [合約, 基金, 持倉]（唯讀：呼叫端只可迭代，不可修改陣列） */
  allPositions(): readonly [string, string, Position][] {
    return this.tuples;
  }

  /** 合約 c的所有持倉 [基金, 持倉] */
  positionsOf(c: string): [string, Position][] {
    const out: [string, Position][] = [];
    for (const [cc, f, p] of this.tuples) if (cc === c) out.push([f, p]);
    return out;
  }

  /** 在途資金（買回價金，尚未入帳） */
  inTransit(c?: string): number {
    let s = 0;
    for (const p of this.pending) if (c === undefined || p.contract === c) s += p.amount;
    return s;
  }
}
