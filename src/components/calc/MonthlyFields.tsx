"use client";

import { fmt } from "@/lib/format";

export type MonthlyForm = { payDay: 1 | 15; firstPay: string; payAmount: number; multiple: number };
const label = "flex flex-col gap-2 text-xs text-t3";
const money = (v: number) => `NT$${fmt(v, 0)}`;

/** 月月領設定欄位（/calc/monthly 與組合試算卡片共用）。defaults 有給時，偏離預設才顯示「恢復預設」。 */
export default function MonthlyFields({ value, onChange, initial, defaults }: {
  value: MonthlyForm; onChange: (patch: Partial<MonthlyForm>) => void; initial: number; defaults?: { firstPay: string; payAmount: number };
}) {
  return (
    <div className="flex flex-col gap-5 border-t border-line pt-5">
      <b className="text-[13px] text-t1">月月領設定</b>
      <div className={label}>每月領回日
        <div className="chip-row">
          {([1, 15] as const).map((d) => <button key={d} type="button" aria-pressed={value.payDay === d} onClick={() => onChange({ payDay: d })} className="chip num">每月 {d} 日</button>)}
        </div>
        <span className="text-[11px] text-t3">遇非營業日順延至下一個營業日</span>
      </div>
      <label className={label}>首次領回年月（須滿開始日後三十日；預設開始日後 2 個月）
        <input type="month" value={value.firstPay} onChange={(e) => onChange({ firstPay: e.target.value })} className="inp num" />
        {defaults && value.firstPay !== defaults.firstPay && <button type="button" className="chip self-start" onClick={() => onChange({ firstPay: defaults.firstPay })}>恢復預設</button>}
      </label>
      <label className={label}>每月領回金額（千元整數倍，上限為首次申購金額的 2% ＝ {money(Math.floor(initial * 0.02))}）
        <input type="number" min={1000} step={1000} value={value.payAmount} onChange={(e) => onChange({ payAmount: Number(e.target.value) })} className="inp num" />
        {defaults && value.payAmount !== defaults.payAmount && <button type="button" className="chip self-start" onClick={() => onChange({ payAmount: defaults.payAmount })}>恢復預設</button>}
      </label>
      <label className={label}>提撥倍數（專戶餘額低於領回金額時，一次提撥「領回金額 × 倍數」，2–24 倍）
        <input type="number" min={2} max={24} step={1} value={value.multiple} onChange={(e) => onChange({ multiple: Number(e.target.value) })} className="inp num" />
      </label>
    </div>
  );
}
