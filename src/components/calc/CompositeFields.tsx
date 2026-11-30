"use client";

import { useState, type ReactNode } from "react";
import DayGrid from "../DayGrid";
import FundSelect from "../FundSelect";
import NumInput from "../NumInput";
import type { CalcFund } from "../DcaCalc";
import TargetRows from "./TargetRows";
import { MODES, type CompositeCfg } from "@/lib/composite";
import type { Target } from "@/lib/engine/specs";
import { fmt } from "@/lib/format";
import { PLAN_MONTHS, planFeasible, planTotal, redistributeEdit, scaleTo } from "@/lib/planning";
import { KIND_LABEL, type Kind } from "@/lib/types";

const INITIALS = [500_000, 1_000_000, 2_000_000, 3_000_000];
const label = "flex flex-col gap-2 text-xs text-t3";
const money = (v: number) => `NT$${fmt(v, 0)}`;

/** 複合投資法欄位（/calc/mother-child、/calc/monthly 與組合試算卡片共用）。
 *  cfg.r 一律是數字（非自訂型時不使用）；afterMode：插在扣款型態之後、轉申購手續費之前。
 *  periodPlan：開啟「依期數快速設定」（24／30／36 期）— 此時約定轉申購日移到標的之前，先選日再選期數。 */
export default function CompositeFields({ cfg, onChange, origins, stocks, afterMode, showMonths = true, periodPlan = false }: {
  cfg: CompositeCfg; onChange: (patch: Partial<CompositeCfg>) => void; origins: CalcFund[]; stocks: CalcFund[]; afterMode?: ReactNode; showMonths?: boolean; periodPlan?: boolean;
}) {
  const originKinds = (["balanced", "combo", "bond"] as Kind[]).filter((k) => origins.some((f) => f.kind === k));
  const perMonth = cfg.targets.reduce((s, t) => s + t.amount, 0) * cfg.days.length;
  const modeInfo = MODES.find((m) => m.id === cfg.mode)!;
  const r = cfg.r ?? -10;

  // ── 依期數快速設定 ──
  const [months, setMonths] = useState<number | null>(null); // 24 / 30 / 36；null＝自訂金額
  const [weights, setWeights] = useState<Record<string, number>>({}); // 多檔標的的分配比例（使用者手動調整後保留，母基金金額／日數變動時按比例重算）
  const nT = cfg.targets.length, nD = cfg.days.length;
  const active = periodPlan && months !== null;
  const total = active ? planTotal(cfg.initial, months, nD) : 0;
  const feasibleNow = active && planFeasible(cfg.initial, months, nD, nT);
  const left = active ? cfg.initial - total * months * nD : 0;

  /** 依目前權重把 total 分給各標的；不可行（金額不足）時維持原金額，由表單驗證訊息提示 */
  const allocate = (targets: Target[], t: number, w: Record<string, number>): Target[] => {
    const amts = scaleTo(targets.map((x) => w[x.fund] ?? 1), t);
    return amts ? targets.map((x, i) => ({ ...x, amount: amts[i] })) : targets;
  };
  const pickMonths = (m: number | null) => {
    setMonths(m);
    if (m === null) return;
    setWeights({}); // 切換期數＝重新平均分配
    onChange({ targets: allocate(cfg.targets, planTotal(cfg.initial, m, nD), {}) });
  };
  const setInitial = (v: number) => onChange(active ? { initial: v, targets: allocate(cfg.targets, planTotal(v, months, nD), weights) } : { initial: v });
  const setDays = (d: number[]) => onChange(active ? { days: d, targets: allocate(cfg.targets, planTotal(cfg.initial, months, d.length), weights) } : { days: d });
  const setTargets = (t: Target[]) => {
    if (!active) return onChange({ targets: t });
    const same = t.length === cfg.targets.length && t.every((x, i) => x.fund === cfg.targets[i].fund);
    if (same) return onChange({ targets: t });
    // 新增 / 移除標的：重新平均分配（換基金時沿用原權重）
    const w = t.length === cfg.targets.length ? weights : {};
    if (t.length !== cfg.targets.length) setWeights({});
    onChange({ targets: allocate(t, total, w) });
  };
  const editAmount = (i: number, v: number) => {
    const next = redistributeEdit(cfg.targets.map((t) => t.amount), i, v, total);
    if (!next) return;
    setWeights(Object.fromEntries(cfg.targets.map((t, k) => [t.fund, next[k]])));
    onChange({ targets: cfg.targets.map((t, k) => ({ ...t, amount: next[k] })) });
  };

  const daysField = (
    <DayGrid max={31} label={periodPlan ? "① 先選約定轉申購日（可複選，遇非營業日順延至下一個營業日）" : "約定轉申購日（可複選，遇非營業日順延至下一個營業日）"} days={cfg.days} onChange={setDays}
      footer={<>每月 {nD} 次，標準型每月約自原始基金轉出 {money(perMonth)}{showMonths ? `，約 ${fmt(cfg.initial / Math.max(perMonth, 1), 1)} 個月轉完` : ""}。29–31 日在沒有該日的月份會略過。</>} />
  );
  const planField = periodPlan && (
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
          {feasibleNow
            ? <span className="text-t3">全部轉完後原始基金約剩 {money(left)}（千元以下的零頭與不足一個單位的餘額）。加強／積極型逢低加碼，母基金可能提早轉完；停利回流的資金不計入。</span>
            : <span className="text-accent">目前金額不足：每次合計 {money(total)}，不夠每檔 3,000（{nT} 檔需 {money(3000 * nT)}）。請提高原始基金金額、減少標的或每月次數、或改選較少期數。</span>}
        </div>
      ) : (
        <span className="text-[11px] text-t3">期＝轉申購的月數，會把原始基金金額 ÷（期數 × 每月次數）當作每次合計（千元整數、每檔 ≥ 3,000）。選「自訂金額」可自行輸入每檔金額。</span>
      )}
    </div>
  );

  return (
    <>
      <div className={label}>原始基金（母基金，先單筆投入；平衡型 / 組合型 / 債券型；可輸入文字搜尋）
        <FundSelect value={cfg.origin} ariaLabel="原始基金"
          onChange={(id) => {
            const kept = cfg.targets.filter((t) => t.fund !== id);
            // 換成原本的某檔標的時該標的被移除：計畫啟用中就把合計重新分給剩下的標的
            if (active && kept.length && kept.length !== cfg.targets.length) { setWeights({}); onChange({ origin: id, targets: allocate(kept, total, {}) }); }
            else onChange({ origin: id, targets: kept });
          }}
          options={originKinds.flatMap((k) => origins.filter((f) => f.kind === k).map((f) => ({ id: f.id, label: f.short, group: KIND_LABEL[k] })))} />
      </div>
      <div className={label}>原始基金首次申購金額（≥ 240,000）
        <div className="chip-row">
          {INITIALS.map((a) => <button key={a} type="button" aria-pressed={cfg.initial === a} onClick={() => setInitial(a)} className="chip num">{a / 10000} 萬</button>)}
        </div>
        <NumInput value={cfg.initial} onChange={setInitial} ariaLabel="自訂首次申購金額" />
      </div>
      <label className={label}>原始基金申購手續費率（%，選填）
        <input type="number" min={0} max={5} step={0.1} value={cfg.feePct} onChange={(e) => onChange({ feePct: Number(e.target.value) })} className="inp num" />
      </label>
      {periodPlan && <>{daysField}{planField}</>}
      <TargetRows targets={cfg.targets} onChange={setTargets} exclude={cfg.origin} options={stocks}
        plan={active ? { total, onEdit: editAmount } : undefined} />
      {!periodPlan && daysField}
      <div className={label}>扣款型態
        <div className="chip-row">
          {MODES.map((m) => <button key={m.id} type="button" aria-pressed={cfg.mode === m.id} onClick={() => onChange({ mode: m.id })} className="chip">{m.label}</button>)}
        </div>
        <span className="text-[11px] text-t3">{modeInfo.desc}</span>
        {cfg.mode === "custom" && (
          <label className={label}>標的淨值較平均成本跌幅達（%，須為不高於 -5 的整數）
            <input type="number" max={-5} step={1} value={r} onChange={(e) => onChange({ r: Number(e.target.value) })} className="inp num" />
          </label>
        )}
      </div>
      {afterMode}
      <label className={label}>約定轉申購手續費率（%，選填）
        <input type="number" min={0} max={5} step={0.1} value={cfg.switchFeePct} onChange={(e) => onChange({ switchFeePct: Number(e.target.value) })} className="inp num" />
      </label>
      <label className={label}>停利轉申購手續費率（%，選填）
        <input type="number" min={0} max={5} step={0.1} value={cfg.stopFeePct} onChange={(e) => onChange({ stopFeePct: Number(e.target.value) })} className="inp num" />
      </label>
    </>
  );
}
