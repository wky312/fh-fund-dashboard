"use client";

import type { ReactNode } from "react";
import DayGrid from "../DayGrid";
import FundSelect from "../FundSelect";
import NumInput from "../NumInput";
import type { CalcFund } from "../DcaCalc";
import { usePeriodPlan } from "./PeriodPlan";
import TargetRows from "./TargetRows";
import { MODES, type CompositeCfg } from "@/lib/composite";
import type { Target } from "@/lib/engine/specs";
import { fmt } from "@/lib/format";
import { KIND_LABEL, type Kind } from "@/lib/types";

const INITIALS = [500_000, 1_000_000, 2_000_000, 3_000_000];
const label = "flex flex-col gap-2 text-xs text-t3";
const money = (v: number) => `NT$${fmt(v, 0)}`;

/** 複合投資法欄位（/calc/mother-child、/calc/monthly 與組合試算卡片共用）。
 *  cfg.r 一律是數字（非自訂型時不使用）；afterMode：插在扣款型態之後、轉申購手續費之前。
 *  periodPlan：開啟「依期數快速設定」（24／30／36 期）— 此時約定轉申購日移到標的之前，先選日再選期數。 */
export default function CompositeFields({ cfg, onChange, origins, stocks, afterMode, showMonths = true, periodPlan = false }: {
  cfg: CompositeCfg; onChange: (patch: Partial<CompositeCfg>) => void; origins: CalcFund[]; stocks: CalcFund[]; afterMode?: ReactNode; showMonths?: boolean; periodPlan?: boolean | "monthly";
}) {
  const originKinds = (["balanced", "combo", "bond"] as Kind[]).filter((k) => origins.some((f) => f.kind === k));
  const perMonth = cfg.targets.reduce((s, t) => s + t.amount, 0) * cfg.days.length;
  const modeInfo = MODES.find((m) => m.id === cfg.mode)!;
  const r = cfg.r ?? -10;
  const nD = cfg.days.length;

  // 依期數快速設定（24／30／36 期）：邏輯在 PeriodPlan，試算頁與後台共用
  const pp = usePeriodPlan(!!periodPlan, cfg, (p) => onChange(p), periodPlan === "monthly");
  const setInitial = (v: number) => onChange(pp.initialPatch(v));
  const setDays = (d: number[]) => onChange(pp.daysPatch(d));
  const setTargets = (t: Target[]) => onChange(pp.targetsPatch(t));

  const daysField = (
    <DayGrid max={31} label={periodPlan ? "① 先選約定轉申購日（可複選，遇非營業日順延至下一個營業日）" : "約定轉申購日（可複選，遇非營業日順延至下一個營業日）"} days={cfg.days} onChange={setDays}
      footer={<>每月 {nD} 次，標準型每月約自原始基金轉出 {money(perMonth)}{showMonths ? `，約 ${fmt(cfg.initial / Math.max(perMonth, 1), 1)} 個月轉完` : ""}。29–31 日在沒有該日的月份會略過。</>} />
  );

  return (
    <>
      <div className={label}>原始基金（母基金，先單筆投入；平衡型 / 組合型 / 債券型；可輸入文字搜尋）
        <FundSelect value={cfg.origin} ariaLabel="原始基金"
          onChange={(id) => onChange({ origin: id, ...pp.targetsPatch(cfg.targets.filter((t) => t.fund !== id)) })}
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
      {periodPlan && <>{daysField}{pp.node}</>}
      <TargetRows targets={cfg.targets} onChange={setTargets} exclude={cfg.origin} options={stocks} plan={pp.plan} />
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
