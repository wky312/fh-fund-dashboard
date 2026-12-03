"use client";

import type { ReactNode } from "react";
import type { CalcFund } from "../DcaCalc";
import { typeName } from "../calc/ContractCard";
import { ENTRY_OPTIONS, type EntryOption } from "@/config/events";
import type { ContractSpec } from "@/lib/engine/specs";
import { DOWN, UP } from "@/lib/format";
import type { FundLite } from "@/lib/scenarios/events";

export const toLite = (f: CalcFund): FundLite => ({
  id: f.id, short: f.short, kind: f.kind, ccy: f.ccy, distributing: f.distributing, settle_days: f.settle_days,
  group: f.group, navStart: f.navStart, last: f.asof,
});

export const yr = (s: string) => s.slice(0, 4);

/** 熱力底色：漲紅跌綠；色深只是輔助，數字一律要顯示 */
export const heatRet = (v: number | null): string | undefined =>
  v == null || v === 0 ? undefined : `color-mix(in srgb, ${v > 0 ? UP : DOWN} ${(4 + Math.min(Math.abs(v) / 60, 1) * 34).toFixed(1)}%, transparent)`;

/** 「單筆 1・基金簡稱」這樣的合約名稱（每個類型各自編號） */
export function contractNames(contracts: ContractSpec[], meta: Record<string, CalcFund>): Record<string, string> {
  const count: Record<string, number> = {};
  return Object.fromEntries(contracts.map((c) => {
    const n = (count[c.type] = (count[c.type] ?? 0) + 1);
    const f = meta[c.type === "lump" || c.type === "dca" ? c.fund : c.origin];
    return [c.id, `${typeName(c.type)} ${n}`.concat(f ? `・${f.short}` : "")];
  }));
}

/** 進場時點選擇（高點日、前 1／3／6 個月、前 1 年，另有「低點日」事後對照） */
export function EntryChips({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs text-t3">進場時點（相對事件高點日）</span>
      <div className="chip-row">
        {ENTRY_OPTIONS.filter((o) => !o.hindsight).map((o) => (
          <button key={o.id} type="button" className="chip" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.short}</button>
        ))}
        {ENTRY_OPTIONS.filter((o) => o.hindsight).map((o) => (
          <button key={o.id} type="button" className="chip" aria-pressed={value === o.id} onClick={() => onChange(o.id)} title="事後才知道最低點在哪，實務上無法事先掌握，僅作對照">{o.short}（事後對照）</button>
        ))}
      </div>
    </div>
  );
}

export function Stat({ k, v, c, sub }: { k: string; v: ReactNode; c?: string; sub?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 border-b border-line py-2.5 pr-2">
      <span className="text-[11px] text-t3">{k}</span>
      <span className="num text-[14px] sm:text-[15px]" style={c ? { color: c } : undefined}>{v}</span>
      {sub && <span className="num text-[10px] leading-tight text-t3">{sub}</span>}
    </div>
  );
}

export const entryNote = (o: EntryOption) => (o.hindsight ? "事後才知道最低點的日期，實務上無法事先掌握，僅作對照" : "");
