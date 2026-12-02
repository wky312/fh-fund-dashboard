"use client";

import { useState } from "react";
import DayGrid from "../DayGrid";
import FundSelect from "../FundSelect";
import NumInput from "../NumInput";
import { usePeriodPlan } from "../calc/PeriodPlan";
import TargetRows from "../calc/TargetRows";
import SaveBar from "./SaveBar";
import type { AdminFund } from "./AdminApp";
import { MODES } from "@/lib/composite";
import { planTotal } from "@/lib/planning";
import type { PortfolioList } from "@/lib/siteSettings";
import type { DcaPortfolio, McPortfolio, Portfolio } from "@/lib/portfolios";
import { KIND_LABEL } from "@/lib/types";

const YEARS = [1, 3, 5, 10];
const lbl = "flex flex-col gap-1.5 text-xs text-t3";
/** 標籤預設＝類型名稱（可自行改）；類型切換時，標籤若是空白或仍是舊類型的預設才跟著換 */
const TYPE_TAG = { "mother-child": "母子基金", dca: "定時定額" } as const;
const DEFAULT_MONTHS = 30; // 新建母子基金組合預設 30 期、每月 1 日
const DEFAULT_INITIAL = 1_000_000;
const defaultAmount = planTotal(DEFAULT_INITIAL, DEFAULT_MONTHS, 1); // 33,000
const newId = () => `p${Date.now().toString(36)}`; // 只在按鈕事件中呼叫

type Lists = { dca: AdminFund[]; origins: AdminFund[]; stocks: AdminFund[] };
const INITIALS = [500_000, 1_000_000, 2_000_000, 3_000_000];

/** 母子基金（複合投資法）欄位：與試算頁同樣的 24／30／36 期快速設定（先選扣款日，再選期數） */
function McBody({ p, onChange, lists, opt, startMonths }: { p: McPortfolio; onChange: (p: McPortfolio) => void; lists: Lists; startMonths: number | null; opt: (l: AdminFund[]) => { id: string; label: string; group: string }[] }) {
  const pp = usePeriodPlan(true, p, (patch) => onChange({ ...p, ...patch }), false, startMonths);
  return (
    <>
      <div className={lbl}>原始基金（母基金；平衡／組合／債券型，新臺幣；可輸入文字搜尋）
        <FundSelect value={p.origin} options={opt(lists.origins)} ariaLabel="原始基金"
          onChange={(origin) => onChange({ ...p, origin, ...pp.targetsPatch(p.targets.filter((t) => t.fund !== origin)) })} />
      </div>
      <div className={lbl}>原始基金首次申購金額（≥ 240,000）
        <div className="chip-row">
          {INITIALS.map((a) => <button key={a} type="button" aria-pressed={p.initial === a} onClick={() => onChange({ ...p, ...pp.initialPatch(a) })} className="chip num">{a / 10000} 萬</button>)}
        </div>
        <NumInput value={p.initial} onChange={(v) => onChange({ ...p, ...pp.initialPatch(v) })} />
      </div>
      <DayGrid compact max={31} label="① 先選約定轉申購日（可複選；預設每月 1 日）" days={p.days} onChange={(days) => onChange({ ...p, ...pp.daysPatch(days) })} />
      {pp.node}
      <TargetRows targets={p.targets} onChange={(targets) => onChange({ ...p, ...pp.targetsPatch(targets) })} exclude={p.origin}
        options={lists.stocks.map((f) => ({ id: f.id, short: f.short }))} plan={pp.plan} />
      <div className={lbl}>扣款型態
        <div className="chip-row">
          {MODES.map((m) => <button key={m.id} type="button" aria-pressed={p.mode === m.id} className="chip"
            onClick={() => onChange({ ...p, mode: m.id, r: m.id === "custom" ? (p.r ?? -10) : undefined })}>{m.label}</button>)}
        </div>
        <span className="text-[11px]">{MODES.find((m) => m.id === p.mode)?.desc}</span>
        {p.mode === "custom" && (
          <label className={lbl}>跌幅門檻（%，-5 以下的整數）
            <NumInput value={p.r ?? -10} allowNegative onChange={(r) => onChange({ ...p, r })} />
          </label>
        )}
      </div>
    </>
  );
}

export default function PortfolioEditor({ initial, funds, dbReady }: { initial: PortfolioList; funds: AdminFund[]; dbReady: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [v, setV] = useState(initial);
  const [fresh, setFresh] = useState<Set<string>>(new Set()); // 這次編輯中新建（或剛換成母子基金）的組合：預設選 30 期
  const markFresh = (id: string) => setFresh((f) => new Set(f).add(id));

  // 與試算頁相同的基金資格：定期定額＝股票／平衡型；原始基金＝平衡／組合／債券；標的＝股票型；皆限新臺幣、非 ETF、可試算
  const ok = funds.filter((f) => !f.isEtf && f.hasSettle);
  const twd = ok.filter((f) => f.ccy === "新臺幣");
  const lists = {
    dca: ok.filter((f) => f.kind === "stock" || f.kind === "balanced"),
    origins: twd.filter((f) => f.kind === "balanced" || f.kind === "combo" || f.kind === "bond"),
    stocks: twd.filter((f) => f.kind === "stock"),
  };
  const opt = (l: AdminFund[]) => l.map((f) => ({ id: f.id, label: f.short, group: KIND_LABEL[f.kind] }));

  const set = (i: number, p: Portfolio) => setV({ items: v.items.map((x, j) => (j === i ? p : x)) });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= v.items.length) return;
    const items = [...v.items];
    [items[i], items[j]] = [items[j], items[i]];
    setV({ items });
  };

  const addMc = () => {
    const id = newId();
    markFresh(id);
    setV({ items: [...v.items, {
      id, type: "mother-child", tag: TYPE_TAG["mother-child"], name: "", reason: "", origin: lists.origins[0]?.id ?? "", initial: DEFAULT_INITIAL, days: [1], mode: "std", years: 5,
      targets: [{ fund: lists.stocks[0]?.id ?? "", amount: defaultAmount, tp: 15 }],
    } satisfies McPortfolio] });
  };
  const addDca = () => setV({ items: [...v.items, {
    id: newId(), type: "dca", tag: TYPE_TAG.dca, name: "", reason: "", fund: lists.dca[0]?.id ?? "", amount: 10000, days: [1], years: 5,
  } satisfies DcaPortfolio] });
  const common = { id: "", tag: "", name: "", reason: "", years: 5, days: [1] };
  const toType = (p: Portfolio, type: Portfolio["type"]): Portfolio => {
    if (p.type === type) return p;
    const tag = p.tag === "" || p.tag === TYPE_TAG[p.type] ? TYPE_TAG[type] : p.tag; // 沒自訂過的標籤跟著類型換
    const c = { ...common, id: p.id, tag, name: p.name, reason: p.reason, years: p.years };
    return type === "dca"
      ? { ...c, type: "dca", fund: lists.dca[0]?.id ?? "", amount: 10000 }
      : { ...c, type: "mother-child", origin: lists.origins[0]?.id ?? "", initial: DEFAULT_INITIAL, mode: "std", targets: [{ fund: lists.stocks[0]?.id ?? "", amount: defaultAmount, tp: 15 }] };
  };
  const changeType = (i: number, p: Portfolio, type: Portfolio["type"]) => { if (p.type === type) return; if (type === "mother-child") markFresh(p.id); set(i, toType(p, type)); };

  return (
    <div className="flex flex-col gap-6">
      <p className="text-xs leading-relaxed text-t3">每個組合會在「推薦組合」頁自動跑歷史回測並顯示摘要，客戶按「用這個組合試算」會把這些設定帶進試算頁。手續費預設 0（停利轉申購 0.6%）。</p>
      {v.items.map((p, i) => (
        <div key={p.id} className="flex flex-col gap-4 border border-line p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="serif text-[18px] font-bold">組合 {i + 1}</span>
            <div className="flex gap-1.5">
              <button type="button" className="chip !min-h-[34px] !px-3" onClick={() => move(i, -1)} disabled={i === 0} aria-label="上移">↑</button>
              <button type="button" className="chip !min-h-[34px] !px-3" onClick={() => move(i, 1)} disabled={i === v.items.length - 1} aria-label="下移">↓</button>
              <button type="button" className="chip !min-h-[34px]" onClick={() => { if (confirm(`確定移除「${p.name || `組合 ${i + 1}`}」？（儲存後才會生效）`)) setV({ items: v.items.filter((_, j) => j !== i) }); }}>移除</button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 text-xs text-t3">類型
            <div className="chip-row">
              <button type="button" aria-pressed={p.type === "mother-child"} className="chip" onClick={() => changeType(i, p, "mother-child")}>母子基金（複合投資法）</button>
              <button type="button" aria-pressed={p.type === "dca"} className="chip" onClick={() => changeType(i, p, "dca")}>定時定額</button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
            <label className={lbl}>標籤（依類型自動帶入，可改）<input value={p.tag} maxLength={20} onChange={(e) => set(i, { ...p, tag: e.target.value })} className="inp" /></label>
            <label className={lbl}>組合名稱<input value={p.name} maxLength={60} onChange={(e) => set(i, { ...p, name: e.target.value })} className="inp" /></label>
          </div>
          <label className={lbl}>推薦理由（{p.reason.length}/800）
            <textarea value={p.reason} rows={4} maxLength={800} onChange={(e) => set(i, { ...p, reason: e.target.value })} className="inp !py-2 leading-relaxed" style={{ minHeight: 100 }} />
          </label>
          <div className="flex flex-col gap-1.5 text-xs text-t3">回測回看年數
            <div className="chip-row">{YEARS.map((y) => <button key={y} type="button" aria-pressed={p.years === y} className="chip num" onClick={() => set(i, { ...p, years: y })}>{y} 年</button>)}</div>
          </div>

          {p.type === "dca" ? (
            <>
              <div className={lbl}>基金（股票型／平衡型；可輸入文字搜尋）
                <FundSelect value={p.fund} options={opt(lists.dca)} onChange={(fund) => set(i, { ...p, fund })} ariaLabel="定期定額基金" />
              </div>
              <div className={lbl}>每次扣款金額（≥ 3,000，千元整數）
                <NumInput value={p.amount} onChange={(amount) => set(i, { ...p, amount })} />
              </div>
              <DayGrid compact max={31} label="每月扣款日（可複選；預設每月 1 日）" days={p.days} onChange={(days) => set(i, { ...p, days })} />
            </>
          ) : (
            <McBody p={p} onChange={(np) => set(i, np)} lists={lists} opt={opt} startMonths={fresh.has(p.id) ? DEFAULT_MONTHS : null} />
          )}
        </div>
      ))}
      <div className="chip-row">
        <button type="button" className="chip" onClick={addMc} disabled={v.items.length >= 20 || !lists.origins.length}>＋ 新增母子基金組合</button>
        <button type="button" className="chip" onClick={addDca} disabled={v.items.length >= 20 || !lists.dca.length}>＋ 新增定時定額組合</button>
      </div>
      <SaveBar settingKey="portfolios" value={v} dirty={JSON.stringify(v) !== JSON.stringify(saved)} dbReady={dbReady}
        onSaved={(c) => { setSaved(c); setV(c); }} />
    </div>
  );
}
