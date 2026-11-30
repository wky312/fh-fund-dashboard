"use client";

import { useState, type ReactNode } from "react";
import DayGrid from "../DayGrid";
import FundSelect, { type FundOpt } from "../FundSelect";
import NumInput from "../NumInput";
import type { CalcFund } from "../DcaCalc";
import { DEFAULT_STOP_FEE } from "@/lib/composite";
import { fmt } from "@/lib/format";
import { reconcileStopTo } from "@/lib/dcaStop";
import { KIND_LABEL, type Kind } from "@/lib/types";

/** 定時定額表單值（不含開始日） */
export type DcaForm = {
  fund: string; amount: number; days: number[]; feePct: number;
  double: { r: number } | null; stop: { tp: number; to: string; feePct: number } | null;
};

const AMOUNTS = [3000, 5000, 10000, 20000];
const label = "flex flex-col gap-2 text-xs text-t3";
export const unit = (ccy: string | null) => (!ccy || ccy === "新臺幣" ? "NT$" : ccy === "美元" ? "US$" : ccy === "人民幣" ? "CN¥" : ccy === "南非幣" ? "ZAR " : "");

/** 定時定額欄位（/calc/dca 與組合試算卡片共用）。afterDays：插在扣款日與手續費之間（頁面放期間選擇器） */
export default function DcaFields({ value, onChange, dcaFunds, stopFunds, fund, afterDays }: {
  value: DcaForm; onChange: (patch: Partial<DcaForm>) => void; dcaFunds: CalcFund[]; stopFunds: CalcFund[]; fund: CalcFund; afterDays?: ReactNode;
}) {
  const u = unit(fund.ccy);
  const kinds = (["stock", "balanced"] as Kind[]).filter((k) => dcaFunds.some((f) => f.kind === k));
  const fundOpts: FundOpt[] = kinds.flatMap((k) => dcaFunds.filter((f) => f.kind === k)
    .map((f) => ({ id: f.id, group: KIND_LABEL[k], label: `${f.short}${f.ccy && f.ccy !== "新臺幣" ? `（${f.ccy}）` : ""}` })));
  const { amount, days, stop } = value;
  const [lastStop, setLastStop] = useState<DcaForm["stop"]>(null); // 取消勾選後再勾回，沿用上次的停利設定
  return (
    <>
      <div className={label}>基金（可輸入文字搜尋）
        <FundSelect value={value.fund} ariaLabel="基金" options={fundOpts} onChange={(f) => {
          onChange(stop ? { fund: f, stop: { ...stop, to: reconcileStopTo(stop.to, f, stopFunds.map((x) => x.id)) } } : { fund: f });
        }} />
      </div>
      <div className={label}>每次扣款金額（{u.trim() || fund.ccy}）
        <div className="chip-row">
          {AMOUNTS.map((a) => <button key={a} type="button" aria-pressed={amount === a} onClick={() => onChange({ amount: a })} className="chip num">{fmt(a, 0)}</button>)}
        </div>
        <NumInput value={amount} onChange={(v) => onChange({ amount: v })} ariaLabel="自訂扣款金額" />
      </div>
      <DayGrid max={31} label="每月扣款日（可複選，遇非營業日順延至下一個營業日）" days={days} onChange={(d) => onChange({ days: d })}
        footer={<>每月 {days.length} 次（{days.join("、")} 日），每月共投入 {u}{fmt(amount * days.length, 0)}。29–31 日在沒有該日的月份會略過該次扣款。</>} />
      {afterDays}
      <label className={label}>申購手續費率（%，選填）
        <input type="number" min={0} max={5} step={0.1} value={value.feePct} onChange={(e) => onChange({ feePct: Number(e.target.value) })} className="inp num" />
      </label>

      <div className={label}>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-t2">
          <input type="checkbox" className="sq" checked={value.double !== null} onChange={(e) => onChange({ double: e.target.checked ? { r: -10 } : null })} /> 加倍扣款（下跌時加碼）
        </label>
        {value.double && (
          <label className={label}>前一營業日淨值較平均成本跌幅達（%，須為不高於 -5 的整數）
            <input type="number" max={-5} step={1} value={value.double.r} onChange={(e) => onChange({ double: { r: Number(e.target.value) } })} className="inp num" />
          </label>
        )}
      </div>

      <div className={label}>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-t2">
          <input type="checkbox" className="sq" checked={stop !== null} disabled={!stopFunds.length}
            onChange={(e) => {
              if (!e.target.checked) { setLastStop(stop); onChange({ stop: null }); return; }
              const to = lastStop && lastStop.to !== value.fund ? lastStop.to : stopFunds.find((f) => f.id !== value.fund)?.id ?? "";
              onChange({ stop: { tp: lastStop?.tp ?? 20, to, feePct: lastStop?.feePct ?? DEFAULT_STOP_FEE } });
            }} /> 停利（達標全數贖回轉申購他基金）
        </label>
        {stop && (
          <>
            <label className={label}>停利點（%，不低於 5 的整數）
              <input type="number" min={5} step={1} value={stop.tp} onChange={(e) => onChange({ stop: { ...stop, tp: Number(e.target.value) } })} className="inp num" />
            </label>
            <div className={label}>停利轉申購基金（可輸入文字搜尋）
              <FundSelect value={stop.to} ariaLabel="停利轉申購基金" onChange={(to) => onChange({ stop: { ...stop, to } })}
                options={stopFunds.filter((f) => f.id !== value.fund).map((f) => ({ id: f.id, label: f.short, group: KIND_LABEL[f.kind] }))} />
            </div>
            <label className={label}>轉申購手續費率（%）
              <input type="number" min={0} max={5} step={0.1} value={stop.feePct} onChange={(e) => onChange({ stop: { ...stop, feePct: Number(e.target.value) } })} className="inp num" />
            </label>
          </>
        )}
      </div>
    </>
  );
}
