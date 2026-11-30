"use client";

import FundSelect from "../FundSelect";
import NumInput from "../NumInput";
import type { Target } from "@/lib/engine/specs";
import { fmt } from "@/lib/format";

export type TargetOption = { id: string; short: string };
const MAX = 5;

/** 複合投資法的標的列（1–5 檔）：基金、每次約當轉入金額、停利點（可選不停利） */
/** plan：依期數快速設定啟用時，每次合計金額固定為 total；改任一檔金額由 onEdit 連動調整其他檔（合計不變） */
export type TargetPlan = { total: number; onEdit: (i: number, v: number) => void };

export default function TargetRows({ targets, onChange, options, exclude, plan }: {
  targets: Target[]; onChange: (t: Target[]) => void; options: TargetOption[]; exclude?: string; plan?: TargetPlan;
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
            <div className="min-w-0 flex-1">
              <FundSelect value={t.fund} onChange={(id) => set(i, { fund: id })} ariaLabel={`標的 ${i + 1} 基金（可輸入文字搜尋）`}
                options={free(t.fund).map((o) => ({ id: o.id, label: o.short }))} />
            </div>
            {targets.length > 1 && (
              <button type="button" className="chip" onClick={() => onChange(targets.filter((_, j) => j !== i))} aria-label={`移除標的 ${i + 1}`}>移除</button>
            )}
          </div>
          {plan ? (
            <label className="flex flex-col gap-1">每次轉入金額（NT$，千元整數、≥ 3,000）{targets.length > 1 ? "；改這檔，其他檔會自動調整，合計不變" : "；＝每次合計"}
              <NumInput value={t.amount} onCommit={(v) => plan.onEdit(i, v)} readOnly={targets.length === 1} ariaLabel={`標的 ${i + 1} 每次金額`}
                className={`inp num ${targets.length === 1 ? "!border-line bg-wash" : ""}`} />
            </label>
          ) : (
            <label className="flex flex-col gap-1">每次約當轉入金額（NT$，≥ 3,000）
              <NumInput value={t.amount} onChange={(v) => set(i, { amount: v })} ariaLabel={`標的 ${i + 1} 每次金額`} />
            </label>
          )}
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
      {plan && targets.length > 1 && (
        <div aria-hidden className="flex h-2 w-full overflow-hidden border border-t1">
          {targets.map((t, i) => <i key={i} style={{ width: `${(t.amount / Math.max(1, targets.reduce((s, x) => s + x.amount, 0))) * 100}%`, background: "var(--t1)", opacity: 1 - i * 0.18 }} />)}
        </div>
      )}
      <div className="flex items-center gap-3">
        {targets.length < MAX && free("").length > 0 && <button type="button" className="chip" onClick={add}>＋ 新增標的</button>}
        <span>每次合計約 NT${fmt(targets.reduce((s, t) => s + t.amount, 0), 0)}</span>
      </div>
    </div>
  );
}
