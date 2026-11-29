import { money, units } from "./round";
import type { Ledger, TxnTag } from "./ledger";
import type { Market } from "./market";

function push(rec: Record<string, number>, c: string, v: number) {
  rec[c] = (rec[c] ?? 0) + v;
}

/** (a) 申購：現金流出 amount + 手續費；cost 不含手續費。 */
export function buy(
  L: Ledger,
  m: Market,
  c: string,
  f: string,
  k: number,
  amount: number,
  feeRate: number,
  tag: TxnTag,
): void {
  const fee = money(amount * feeRate);
  const price = m.P(f, k);
  const u = units(amount / price);
  const p = L.pos(c, f);
  p.units = units(p.units + u);
  p.cost += amount;
  (L.cashflows[c] ??= []).push({ date: m.cal.d[k], v: -(amount + fee) });
  push(L.invested, c, amount + fee);
  L.txns.push({ date: m.cal.d[k], contract: c, tag, fund: f, amount, fee, units: u, price, priceDate: m.cal.d[k] });
}

function redeem(
  L: Ledger,
  m: Market,
  c: string,
  from: string,
  to: string,
  k: number,
  want: number,
  feeRate: number,
  tag: TxnTag,
): number {
  const p = L.pos(c, from);
  const u = Math.min(want, p.units);
  if (u <= 0) return 0;
  const cost = p.units > 0 ? (p.cost * u) / p.units : 0;
  const all = u >= p.units;
  p.units = all ? 0 : units(p.units - u);
  p.cost = all ? 0 : p.cost - cost;
  const last = m.cal.d.length - 1;
  const kp = Math.min(k + 1, last);
  const price = m.P(from, kp);
  const R = money(u * price);
  const fi = m.fund(from);
  const dueIdx = fi.twEqBal && m.fund(to).twEqBal ? k + 1 : k + fi.settleDays;
  L.pending.push({ contract: c, from, to, amount: R, feeRate, dueIdx, tag });
  L.txns.push({
    date: m.cal.d[k], contract: c, tag, fund: from, amount: R, fee: 0, units: u, price,
    priceDate: m.cal.d[kp], note: `買回 → ${to}，入帳 ${m.cal.d[Math.min(dueIdx, last)]}`,
  });
  return u;
}

/** (b) 轉換：買回單位 u = (目標額 + 目標額×費率) / L(from,k)，上限為持有單位。 */
export function switchOut(
  L: Ledger,
  m: Market,
  c: string,
  from: string,
  to: string,
  k: number,
  targetAmount: number,
  feeRate: number,
  tag: TxnTag,
): number {
  const want = units((targetAmount + targetAmount * feeRate) / m.L(from, k));
  return redeem(L, m, c, from, to, k, want, feeRate, tag);
}

/** (c) 停利：全數買回。 */
export function redeemAll(
  L: Ledger,
  m: Market,
  c: string,
  from: string,
  to: string,
  k: number,
  feeRate: number,
  tag: TxnTag,
): number {
  return redeem(L, m, c, from, to, k, L.pos(c, from).units, feeRate, tag);
}

/** 處理 dueIdx === k 的在途資金，申購目的基金；超出日曆者保留在途。 */
export function settleDue(L: Ledger, m: Market, k: number): void {
  const keep: typeof L.pending = [];
  for (const pd of L.pending) {
    if (pd.dueIdx !== k) {
      keep.push(pd);
      continue;
    }
    const a = money(pd.amount / (1 + pd.feeRate));
    const fee = money(a * pd.feeRate);
    const price = m.P(pd.to, k);
    const u = units(a / price);
    const p = L.pos(pd.contract, pd.to);
    p.units = units(p.units + u);
    p.cost += a;
    L.txns.push({
      date: m.cal.d[k], contract: pd.contract, tag: "settle", fund: pd.to, amount: a, fee, units: u,
      price, priceDate: m.cal.d[k], note: `來源 ${pd.from}（${pd.tag}）`,
    });
  }
  L.pending = keep;
}

/** (e) 配息：現金發放，單位與成本不變。 */
export function payDividends(L: Ledger, m: Market, k: number): void {
  for (const [c, f, p] of L.allPositions()) {
    const dv = m.div(f, k);
    if (dv <= 0 || p.units <= 0) continue;
    const amt = money(p.units * dv);
    if (amt <= 0) continue;
    (L.cashflows[c] ??= []).push({ date: m.cal.d[k], v: amt });
    push(L.received, c, amt);
    L.txns.push({
      date: m.cal.d[k], contract: c, tag: "dividend", fund: f, amount: amt, fee: 0, units: p.units,
      price: dv, priceDate: m.cal.d[k],
    });
  }
}
