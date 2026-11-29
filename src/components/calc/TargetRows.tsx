"use client";

import type { Target } from "@/lib/engine/specs";
import { fmt } from "@/lib/format";

export type TargetOption = { id: string; short: string };
const MAX = 5;

/** 複合投資法的標的列（1–5 檔）：基金、每次約當轉入金額、停利點（可選不停利） */
export default function TargetRows({ targets, onChange, options, exclude }: {
  targets: Target[]; onChange: (t: Target[]) => void; options: TargetOption[]; exclude?: string;
}) {
  const set = (i: number, patch: Partial<Target>) => onChange(targets.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const free = (cur: string) => options.filter((o) => o.id !== exclude && (o.id === cur || !targets.some((t) => t.fund === o.id)));
  const add = () => {
    const f = free("")[0];
    if (f) onChange([...targets, { fund: f.id, amount: 10000, tp: 15 }]);
  };
  return (
    <div className="flex flex-col gap-3 text-xs text-t3">
      <span>轉申購標的（股票型，1–5 檔，每檔各自依扣款型態決定倍數）</span>
      {targets.map((t, i) => (
        <div key={i} className="flex flex-col gap-2 border border-line p-3">
          <div className="flex items-center gap-2">
            <select value={t.fund} onChange={(e) => set(i, { fund: e.target.value })} className="inp min-w-0 flex-1" aria-label={`標的 ${i + 1} 基金`}>
              {free(t.fund).map((o) => <option key={o.id} value={o.id}>{o.short}</option>)}
            </select>
            {targets.length > 1 && (
              <button type="button" className="chip" onClick={() => onChange(targets.filter((_, j) => j !== i))} aria-label={`移除標的 ${i + 1}`}>移除</button>
            )}
          </div>
          <label className="flex flex-col gap-1">每次約當轉入金額（NT$，≥ 3,000）
            <input type="number" min={3000} step={1000} value={t.amount} onChange={(e) => set(i, { amount: Number(e.target.value) })} className="inp num" aria-label={`標的 ${i + 1} 每次金額`} />
          </label>
          <div className="flex flex-col gap-1">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-t2">
              <input type="checkbox" className="sq" checked={t.tp !== null} onChange={(e) => set(i, { tp: e.target.checked ? 15 : null })} /> 停利（達標全數贖回回流原始基金）
            </label>
            {t.tp !== null && (
              <label className="flex flex-col gap-1">停利點（%，不低於 1 的整數）
                <input type="number" min={1} step={1} value={t.tp} onChange={(e) => set(i, { tp: Number(e.target.value) })} className="inp num" aria-label={`標的 ${i + 1} 停利點`} />
              </label>
            )}
          </div>
        </div>
      ))}
      <div className="flex items-center gap-3">
        {targets.length < MAX && free("").length > 0 && <button type="button" className="chip" onClick={add}>＋ 新增標的</button>}
        <span>每次合計約 NT${fmt(targets.reduce((s, t) => s + t.amount, 0), 0)}</span>
      </div>
    </div>
  );
}
