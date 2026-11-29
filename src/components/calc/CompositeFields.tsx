"use client";

import type { ReactNode } from "react";
import DayGrid from "../DayGrid";
import type { CalcFund } from "../DcaCalc";
import TargetRows from "./TargetRows";
import { MODES, type CompositeCfg } from "@/lib/composite";
import { fmt } from "@/lib/format";
import { KIND_LABEL, type Kind } from "@/lib/types";

const INITIALS = [500_000, 1_000_000, 2_000_000, 3_000_000];
const label = "flex flex-col gap-2 text-xs text-t3";
const money = (v: number) => `NT$${fmt(v, 0)}`;

/** 複合投資法欄位（/calc/mother-child、/calc/monthly 與組合試算卡片共用）。
 *  cfg.r 一律是數字（非自訂型時不使用）；afterMode：插在扣款型態之後、轉申購手續費之前。 */
export default function CompositeFields({ cfg, onChange, origins, stocks, afterMode, showMonths = true }: {
  cfg: CompositeCfg; onChange: (patch: Partial<CompositeCfg>) => void; origins: CalcFund[]; stocks: CalcFund[]; afterMode?: ReactNode; showMonths?: boolean;
}) {
  const originKinds = (["balanced", "combo", "bond"] as Kind[]).filter((k) => origins.some((f) => f.kind === k));
  const perMonth = cfg.targets.reduce((s, t) => s + t.amount, 0) * cfg.days.length;
  const modeInfo = MODES.find((m) => m.id === cfg.mode)!;
  const r = cfg.r ?? -10;
  return (
    <>
      <label className={label}>原始基金（母基金，先單筆投入；平衡型 / 組合型 / 債券型）
        <select value={cfg.origin}
          onChange={(e) => onChange({ origin: e.target.value, targets: cfg.targets.filter((t) => t.fund !== e.target.value) })} className="inp">
          {originKinds.map((k) => (
            <optgroup key={k} label={KIND_LABEL[k]}>{origins.filter((f) => f.kind === k).map((f) => <option key={f.id} value={f.id}>{f.short}</option>)}</optgroup>
          ))}
        </select>
      </label>
      <div className={label}>原始基金首次申購金額（≥ 240,000）
        <div className="chip-row">
          {INITIALS.map((a) => <button key={a} type="button" aria-pressed={cfg.initial === a} onClick={() => onChange({ initial: a })} className="chip num">{a / 10000} 萬</button>)}
        </div>
        <input type="number" min={240000} step={10000} value={cfg.initial} onChange={(e) => onChange({ initial: Number(e.target.value) })} className="inp num" aria-label="自訂首次申購金額" />
      </div>
      <label className={label}>原始基金申購手續費率（%，選填）
        <input type="number" min={0} max={5} step={0.1} value={cfg.feePct} onChange={(e) => onChange({ feePct: Number(e.target.value) })} className="inp num" />
      </label>
      <TargetRows targets={cfg.targets} onChange={(t) => onChange({ targets: t })} exclude={cfg.origin} options={stocks} />
      <DayGrid max={31} label="約定轉申購日（可複選，遇非營業日順延至下一個營業日）" days={cfg.days} onChange={(d) => onChange({ days: d })}
        footer={<>每月 {cfg.days.length} 次，標準型每月約自原始基金轉出 {money(perMonth)}{showMonths ? `，約 ${fmt(cfg.initial / Math.max(perMonth, 1), 1)} 個月轉完` : ""}。29–31 日在沒有該日的月份會略過。</>} />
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
