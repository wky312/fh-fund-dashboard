import type { Market } from "../market";
import { redeemAll, switchOut } from "../orders";
import { scheduleIdx } from "../calendar";
import type { MonthlySpec } from "../specs";
import { units } from "../round";
import type { Contract } from "./types";
import { makeComposite } from "./composite";

const MM = "02";
const DAY = 86400000;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** F7 金複合月月領：複合投資法 + 提撥貨幣市場基金專戶 + 每月領回。 */
export function makeMonthly(spec: MonthlySpec, m: Market, endIdx: number): Contract {
  const inner = makeComposite(spec, m, endIdx);
  const firstPayDate = `${spec.firstPay}-${String(spec.payDay).padStart(2, "0")}`;
  const windowStart = addDays(firstPayDate, -30);
  const firstPayIdx = m.cal.onOrAfter(firstPayDate);
  // 排程由合約起日起算再濾掉首次領回日之前者，避免首次領回日順延時被 scheduleIdx 丟棄
  const payDays = new Set(
    inner.startIdx >= 0 && firstPayIdx >= 0
      ? scheduleIdx(m.cal, inner.startIdx, endIdx, [spec.payDay]).filter((i) => i >= firstPayIdx)
      : [],
  );
  const events = inner.events;
  events.firstPayDate = firstPayDate;
  const amt = spec.payAmount * spec.multiple;
  let fails = 0;

  const c: Contract = {
    id: spec.id,
    startIdx: inner.startIdx,
    events,
    step(L, mm, k) {
      if (events.stoppedOn) return;
      inner.step(L, mm, k);
      const date = mm.cal.d[k];
      const acctValue = () => L.pos(spec.id, MM).units * mm.P(MM, k);

      // 提撥
      if (date >= windowStart && acctValue() < spec.payAmount && !L.pending.some((p) => p.contract === spec.id && p.to === MM)) {
        const val = (f: string) => L.pos(spec.id, f).units * mm.L(f, k);
        const vo = val(spec.origin);
        if (vo >= amt) {
          switchOut(L, mm, spec.id, spec.origin, MM, k, amt, 0, "provision");
        } else if (!L.pending.some((p) => p.contract === spec.id && p.to === spec.origin)) {
          const tvals = spec.targets.map((t) => ({ f: t.fund, v: val(t.fund) }));
          const total = vo + tvals.reduce((s, t) => s + t.v, 0);
          if (vo >= 1) redeemAll(L, mm, spec.id, spec.origin, MM, k, 0, "provision");
          const short = amt - vo;
          const tsum = total - vo;
          if (tsum >= 1) {
            for (const t of tvals) {
              if (t.v < 1) continue;
              if (total < amt) redeemAll(L, mm, spec.id, t.f, MM, k, 0, "provision");
              else switchOut(L, mm, spec.id, t.f, MM, k, (short * t.v) / tsum, 0, "provision");
            }
          }
        }
      }

      // 領回
      if (payDays.has(k)) {
        const P = mm.P(MM, k);
        const pos = L.pos(spec.id, MM);
        if (pos.units * P >= spec.payAmount) {
          const u = Math.min(units(spec.payAmount / P), pos.units);
          const all = u >= pos.units;
          const cost = (pos.cost * u) / pos.units;
          pos.units = all ? 0 : units(pos.units - u);
          pos.cost = all ? 0 : pos.cost - cost;
          (L.cashflows[spec.id] ??= []).push({ date, v: spec.payAmount });
          L.received[spec.id] = (L.received[spec.id] ?? 0) + spec.payAmount;
          L.txns.push({
            date, contract: spec.id, tag: "payout", fund: MM, amount: spec.payAmount, fee: 0, units: u, price: P, priceDate: date,
          });
          fails = 0;
        } else {
          fails++;
          L.txns.push({
            date, contract: spec.id, tag: "payout", fund: MM, amount: 0, fee: 0, units: 0, price: P, priceDate: date,
            note: "領回失敗",
          });
          const holdings = L.positionsOf(spec.id).some(([f, p]) => p.units * mm.P(f, k) >= 1);
          const inFlight = L.pending.some((p) => p.contract === spec.id);
          const fundsLeft = L.positionsOf(spec.id).some(([f, p]) => f !== MM && p.units * mm.P(f, k) >= 1);
          if (!fundsLeft && !inFlight) events.depletedOn ??= date; // 僅剩不足一次領回的專戶餘額
          if (!holdings && !inFlight && fails >= 3) events.stoppedOn = date;
        }
      }
    },
  };
  return c;
}
