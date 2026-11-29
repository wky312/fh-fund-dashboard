"use client";

import { useState } from "react";
import { isDate } from "../PeriodPicker";
import type { CalcFund } from "../DcaCalc";
import CompositeFields from "./CompositeFields";
import DcaFields from "./DcaFields";
import MonthlyFields from "./MonthlyFields";
import type { CompositeCfg } from "@/lib/composite";
import type { ContractSpec, LumpSpec } from "@/lib/engine/specs";
import { fmt } from "@/lib/format";
import { defaultFirstPay, defaultPayAmount } from "@/lib/monthly";
import { KIND_LABEL, type Kind } from "@/lib/types";

/** 組合試算可選的基金池（由 PortfolioCalc 依各類型資格預先分好） */
export type FundPools = { all: CalcFund[]; dca: CalcFund[]; stop: CalcFund[]; origins: CalcFund[]; stocks: CalcFund[] };

const label = "flex flex-col gap-2 text-xs text-t3";
const TYPE_NAME: Record<ContractSpec["type"], string> = { lump: "單筆", dca: "定時定額", composite: "複合投資法", monthly: "月月領" };
export const typeName = (t: ContractSpec["type"]) => TYPE_NAME[t];
const KIND_ORDER: Kind[] = ["stock", "balanced", "combo", "bond", "money"];

/** 月月領首次領回年月／領回金額若仍等於「依舊開始日／舊本金算出的預設」，改開始日／領回日／本金時一併跟著更新（同單頁的自動預設） */
function followMonthlyDefaults(prev: ContractSpec, next: ContractSpec): ContractSpec {
  if (prev.type !== "monthly" || next.type !== "monthly") return next;
  const out = { ...next };
  if (isDate(prev.start) && isDate(next.start) && prev.firstPay === next.firstPay && prev.firstPay === defaultFirstPay(prev.start, prev.payDay)) {
    out.firstPay = defaultFirstPay(next.start, next.payDay);
  }
  if (prev.payAmount === next.payAmount && prev.payAmount === defaultPayAmount(prev.initial)) out.payAmount = defaultPayAmount(next.initial);
  return out;
}

/** 單一合約的欄位卡：依 type 渲染，含開始日、刪除、驗證訊息 */
export default function ContractCard({ spec, name, errors, pools, onChange, onRemove }: {
  spec: ContractSpec; name: string; errors: string[]; pools: FundPools; onChange: (s: ContractSpec) => void; onRemove: () => void;
}) {
  const [open, setOpen] = useState(true);
  const set = (next: ContractSpec) => {
    const n = followMonthlyDefaults(spec, next);
    // 切到自訂型時，表單顯示的預設門檻 -10 要真的寫進合約
    onChange((n.type === "composite" || n.type === "monthly") && n.mode === "custom" && n.r === undefined ? { ...n, r: -10 } : n);
  };
  const meta = (id: string) => pools.all.find((f) => f.id === id);
  const summary = (() => {
    switch (spec.type) {
      case "lump": return `${meta(spec.fund)?.short ?? spec.fund}・${fmt(spec.amount, 0)}`;
      case "dca": return `${meta(spec.fund)?.short ?? spec.fund}・每次 ${fmt(spec.amount, 0)}`;
      default: return `${meta(spec.origin)?.short ?? spec.origin}・${fmt(spec.initial / 10000, 0)} 萬`;
    }
  })();

  const startField = (
    <label className={label}>開始日
      <input type="date" value={spec.start} onChange={(e) => set({ ...spec, start: e.target.value })} className="inp inp-line !px-2 !text-[13px]" />
    </label>
  );

  let body;
  if (spec.type === "lump") {
    const kinds = KIND_ORDER.filter((k) => pools.all.some((f) => f.kind === k));
    const s: LumpSpec = spec;
    body = (
      <>
        <label className={label}>基金
          <select value={s.fund} onChange={(e) => set({ ...s, fund: e.target.value })} className="inp">
            {kinds.map((k) => (
              <optgroup key={k} label={KIND_LABEL[k]}>
                {pools.all.filter((f) => f.kind === k).map((f) => <option key={f.id} value={f.id}>{f.short}{f.ccy && f.ccy !== "新臺幣" ? `（${f.ccy}）` : ""}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        {startField}
        <label className={label}>單筆投入金額
          <input type="number" min={1000} step={10000} value={s.amount} onChange={(e) => set({ ...s, amount: Number(e.target.value) })} className="inp num" />
        </label>
        <label className={label}>申購手續費率（%，選填）
          <input type="number" min={0} max={5} step={0.1} value={s.feePct} onChange={(e) => set({ ...s, feePct: Number(e.target.value) })} className="inp num" />
        </label>
      </>
    );
  } else if (spec.type === "dca") {
    const s = spec;
    const fund = meta(s.fund) ?? pools.dca[0];
    body = (
      <DcaFields value={{ fund: s.fund, amount: s.amount, days: s.days, feePct: s.feePct, double: s.double, stop: s.stop }}
        onChange={(p) => set({ ...s, ...p })} dcaFunds={pools.dca} stopFunds={pools.stop} fund={fund} afterDays={startField} />
    );
  } else {
    const s = spec;
    const cfg: CompositeCfg = { origin: s.origin, initial: s.initial, days: s.days, mode: s.mode, r: s.r ?? -10, feePct: s.feePct,
      switchFeePct: s.switchFeePct, stopFeePct: s.stopFeePct, targets: s.targets };
    const defFirst = isDate(s.start) && s.type === "monthly" ? defaultFirstPay(s.start, s.payDay) : "";
    body = (
      <CompositeFields cfg={cfg} onChange={(p) => set({ ...s, ...p })} origins={pools.origins} stocks={pools.stocks} showMonths={false}
        afterMode={<>
          {startField}
          {s.type === "monthly" && (
            <MonthlyFields value={{ payDay: s.payDay, firstPay: s.firstPay, payAmount: s.payAmount, multiple: s.multiple }}
              onChange={(p) => set({ ...s, ...p })} initial={s.initial} defaults={{ firstPay: defFirst, payAmount: defaultPayAmount(s.initial) }} />
          )}
        </>} />
    );
  }

  return (
    <section className="flex min-w-0 flex-col gap-5 border border-line p-4" aria-label={name}>
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-w-0 flex-col gap-0.5 text-left">
          <span className="serif text-[18px] font-bold leading-tight text-t1">{name}<span className="ml-2 text-xs font-normal text-t3">{open ? "收合 −" : "展開 ＋"}</span></span>
          <span className="truncate text-xs text-t3">{spec.start || "未設定開始日"}　{summary}</span>
        </button>
        <button type="button" className="chip" onClick={onRemove} aria-label={`刪除${name}`}>刪除</button>
      </div>
      {errors.length > 0 && (
        <div role="alert" className="flex flex-col gap-1 border border-accent p-3 text-xs text-t1">
          <b>此合約需調整，暫不納入試算：</b>
          {errors.map((e) => <span key={e} className="text-t2">・{e}</span>)}
        </div>
      )}
      <div className={open ? "flex flex-col gap-5" : "hidden"}>{body}</div>
    </section>
  );
}
