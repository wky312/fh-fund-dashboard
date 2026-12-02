"use client";

import { useState, type ReactNode } from "react";
import type { Target } from "@/lib/engine/specs";
import { fmt } from "@/lib/format";
import { PLAN_MONTHS, planFeasible, planTotal, redistributeEdit, scaleTo } from "@/lib/planning";

const money = (v: number) => `NT$${fmt(v, 0)}`;
const label = "flex flex-col gap-2 text-xs text-t3";

type Base = { initial: number; days: number[]; targets: Target[] };
export type PlanPatch = Partial<Pick<Base, "initial" | "days" | "targets">>;

/**
 * 複合投資法「依期數快速設定」（24／30／36 期）：試算頁與後台共用。
 * 期＝轉申購的月數；每次合計＝母基金金額 ÷（期數 × 每月次數），捨去到千元，再依比例分給 1–5 檔標的（每檔 ≥ 3,000、千元整數）。
 * 各 xxxPatch 函式回傳「要合併進設定的欄位」，由呼叫端自己 onChange（同一個事件只需呼叫一次，避免互相覆蓋）。
 */
export function usePeriodPlan(enabled: boolean, cfg: Base, apply: (patch: PlanPatch) => void, monthly = false, initialMonths: number | null = null) {
  const [months, setMonths] = useState<number | null>(initialMonths); // 24 / 30 / 36；null＝自訂金額（initialMonths 只在元件第一次出現時生效）
  const [weights, setWeights] = useState<Record<string, number>>({}); // 多檔標的分配比例（手動調整後保留，金額／日數變動時按比例重算）
  const nT = cfg.targets.length, nD = cfg.days.length;
  const active = enabled && months !== null;
  const total = active ? planTotal(cfg.initial, months, nD) : 0;

  /** 依權重把 t 分給各標的；金額不足時維持原金額（由表單驗證訊息提示） */
  const allocate = (targets: Target[], t: number, w: Record<string, number>): Target[] => {
    const amts = scaleTo(targets.map((x) => w[x.fund] ?? 1), t);
    return amts ? targets.map((x, i) => ({ ...x, amount: amts[i] })) : targets;
  };

  const initialPatch = (v: number): PlanPatch => (active ? { initial: v, targets: allocate(cfg.targets, planTotal(v, months, nD), weights) } : { initial: v });
  const daysPatch = (d: number[]): PlanPatch => (active ? { days: d, targets: allocate(cfg.targets, planTotal(cfg.initial, months, d.length), weights) } : { days: d });
  /** 標的清單變動（新增／移除／換基金／改停利）：數量或組成變了就重新平均分配，否則原樣 */
  const targetsPatch = (t: Target[]): PlanPatch => {
    if (!active) return { targets: t };
    const same = t.length === cfg.targets.length && t.every((x, i) => x.fund === cfg.targets[i].fund);
    if (same) return { targets: t };
    const w = t.length === cfg.targets.length ? weights : {};
    if (t.length !== cfg.targets.length) setWeights({});
    return { targets: allocate(t, total, w) };
  };
  const editAmount = (i: number, v: number) => {
    const next = redistributeEdit(cfg.targets.map((t) => t.amount), i, v, total);
    if (!next) return;
    setWeights(Object.fromEntries(cfg.targets.map((t, k) => [t.fund, next[k]])));
    apply({ targets: cfg.targets.map((t, k) => ({ ...t, amount: next[k] })) });
  };
  const pickMonths = (m: number | null) => {
    setMonths(m);
    if (m === null) return;
    setWeights({}); // 切換期數＝重新平均分配
    apply({ targets: allocate(cfg.targets, planTotal(cfg.initial, m, nD), {}) });
  };

  const left = active ? cfg.initial - total * months * nD : 0;
  const feasibleNow = active && planFeasible(cfg.initial, months, nD, nT);
  const node: ReactNode = enabled && (
    <div className={label}>② 子基金扣款期數（快速設定）
      <div className="chip-row">
        {PLAN_MONTHS.map((m) => {
          const ok = planFeasible(cfg.initial, m, nD, nT);
          return (
            <button key={m} type="button" aria-pressed={months === m} disabled={!ok} onClick={() => pickMonths(m)}
              title={ok ? undefined : `原始基金金額不足：每檔每次至少 3,000，${m} 個月 × 每月 ${nD} 次 × ${nT} 檔需要更多本金`}
              className="chip num disabled:cursor-not-allowed disabled:opacity-40">{m} 期</button>
          );
        })}
        <button type="button" aria-pressed={months === null} onClick={() => pickMonths(null)} className="chip">自訂金額</button>
      </div>
      {active ? (
        <div className="flex flex-col gap-1 border-l-2 border-accent bg-wash px-3 py-2.5 text-[12px] leading-relaxed text-t2">
          <span>
            {months} 個月 × 每月 {nD} 次 ＝ <b className="text-t1">共 {months * nD} 次</b>轉入。
            {money(cfg.initial)} ÷ {months * nD} ≈ {money(Math.round(cfg.initial / (months * nD)))}，取千元整數 → <b className="text-t1">每次合計 {money(total)}</b>
            {nT > 1 ? `（${nT} 檔標的合計，各檔 ≥ 3,000）` : ""}。
          </span>
          {feasibleNow && monthly
            ? <span className="text-t3">月月領每月還要從原始基金提撥領回金額到專戶，所以原始基金實際會比這個期數更早用完，之後改由各標的依比例提撥；這裡只是幫你快速填入每次轉入金額。</span>
            : feasibleNow
            ? <span className="text-t3">全部轉完後原始基金約剩 {money(left)}（千元以下的零頭與不足一個單位的餘額）。加強／積極型逢低加碼，母基金可能提早轉完；停利回流的資金不計入。</span>
            : <span className="text-accent">目前金額不足：每次合計 {money(total)}，不夠每檔 3,000（{nT} 檔需 {money(3000 * nT)}）。請提高原始基金金額、減少標的或每月次數、或改選較少期數。</span>}
        </div>
      ) : (
        <span className="text-[11px] text-t3">期＝轉申購的月數，會把原始基金金額 ÷（期數 × 每月次數）當作每次合計（千元整數、每檔 ≥ 3,000）。選「自訂金額」可自行輸入每檔金額。</span>
      )}
    </div>
  );

  return { active, node, plan: active ? { total, onEdit: editAmount } : undefined, initialPatch, daysPatch, targetsPatch };
}
