"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { startTransition, useMemo, useState } from "react";
import type { CalcFund } from "../DcaCalc";
import EventDetail from "./EventDetail";
import { contractNames, EntryChips, heatRet, toLite, yr } from "./parts";
import { DEFAULT_ENTRY, ENTRY_OPTIONS, entryById, EVENTS, HORIZONS, type MarketEvent } from "@/config/events";
import { useMarket } from "@/lib/engine/load";
import { decodePortfolio, type ContractSpec } from "@/lib/engine/specs";
import { chgColor, fmt, fmtPct, ymd } from "@/lib/format";
import { buildPools, filterEligible, fundsOf } from "@/lib/portfolioPools";
import { eventsHref } from "@/lib/portfolios";
import { runEvent, runEvents, type EventResult, type Horizon } from "@/lib/scenarios/events";
import { recoverText } from "@/lib/scenarios/format";

export type Preset = { id: string; name: string; tag: string; p: string };

/** 合約的投資方法簡述：扣款方式與金額 */
function methodText(c: ContractSpec): string {
  const days = (d: number[]) => `每月 ${d.join("、")} 日`;
  if (c.type === "lump") return `單筆投入 ${fmt(c.amount, 0)} 元`;
  if (c.type === "dca") return `${days(c.days)}扣 ${fmt(c.amount, 0)} 元`;
  if (c.type === "composite") return `母基金投入 ${fmt(c.initial, 0)} 元，${days(c.days)}轉申購子基金`;
  return `母基金投入 ${fmt(c.initial, 0)} 元，每月領 ${fmt(c.payAmount, 0)} 元`;
}

const SHOWN = EVENTS.filter((e) => e.show);

/** 歷史事件分析：總覽（沒有 eventId）與單一事件詳細頁（有 eventId）共用的狀態——組合來自網址 ?p=（自試算帶入）或推薦組合，進場時點來自 ?o= */
export default function EventsWorkbench({ funds, latestAsof, presets, eventId }: { funds: CalcFund[]; latestAsof: string; presets: Preset[]; eventId?: string }) {
  const sp = useSearchParams();
  const meta = useMemo(() => Object.fromEntries(funds.map((f) => [f.id, f])), [funds]);
  const lite = useMemo(() => Object.fromEntries(funds.map((f) => [f.id, toLite(f)])), [funds]);
  const pools = useMemo(() => buildPools(funds), [funds]);
  const [p, setP] = useState(() => sp.get("p") ?? presets[0]?.p ?? "");
  const [o, setO] = useState(() => entryById(sp.get("o")).id);
  const entry = entryById(o);

  const sync = (np: string, no: string) => {
    window.history.replaceState(null, "", `${window.location.pathname}?p=${np}${no !== DEFAULT_ENTRY ? `&o=${no}` : ""}`);
  };
  const pickP = (np: string) => { setP(np); sync(np, o); };
  const pickO = (no: string) => { startTransition(() => setO(no)); sync(p, no); };

  // 網址是外部輸入：壞字串或使用不開放基金的合約都略過
  const parsed = useMemo(() => {
    const dec = p ? decodePortfolio(p) : null;
    if (!dec) return { contracts: [] as ContractSpec[], bad: !!p, dropped: 0 };
    const f = filterEligible(dec.contracts, pools);
    return { contracts: f.kept, bad: false, dropped: f.dropped };
  }, [p, pools]);
  const contracts = parsed.contracts;
  const ids = useMemo(() => [...new Set(contracts.flatMap(fundsOf))].filter((id) => meta[id]), [contracts, meta]);
  const { market, error } = useMarket(ids, meta);
  const names = useMemo(() => contractNames(contracts, meta), [contracts, meta]);
  const inPresets = presets.some((x) => x.p === p);

  const results = useMemo(
    () => (market && contracts.length && !eventId ? runEvents({ market, contracts, events: EVENTS, latest: latestAsof, funds: lite, entry }) : []),
    [market, contracts, eventId, latestAsof, lite, entry],
  );
  const ev = eventId ? SHOWN.find((e) => e.id === eventId) : undefined;
  const perEntry = useMemo(
    () => (market && contracts.length && ev ? ENTRY_OPTIONS.map((opt) => runEvent({ market, contracts, ev, latest: latestAsof, funds: lite, entry: opt })) : []),
    [market, contracts, ev, latestAsof, lite],
  );
  const kept = useMemo(
    () => (market && contracts.length && ev ? runEvent({ market, contracts, ev, latest: latestAsof, funds: lite, entry, keep: true }) : null),
    [market, contracts, ev, latestAsof, lite, entry],
  );

  const hrefFor = (id?: string, oo = o) => eventsHref(contracts, oo, id);
  const overviewHref = eventsHref(contracts, o);
  const idx = ev ? SHOWN.findIndex((e) => e.id === ev.id) : -1;

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4 border-t-2 border-t1 pt-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs text-t3">要分析的組合</span>
          <div className="chip-row">
            {!inPresets && p && <button type="button" className="chip" aria-pressed>目前的組合（自試算帶入）</button>}
            {presets.map((x) => (
              <button key={x.id} type="button" className="chip" aria-pressed={x.p === p} onClick={() => pickP(x.p)}>{x.name}</button>
            ))}
          </div>
          {contracts.length > 0 && (
            <div className="flex flex-col gap-1.5 border-l-2 border-accent pl-3">
              <span className="text-xs font-bold text-t2">投資方法</span>
              <ul className="flex flex-col gap-1">
                {contracts.map((c) => (
                  <li key={c.id} className="text-[13px] leading-snug text-t1">
                    {names[c.id]}<span className="num ml-2 text-[11.5px] text-t3">{methodText(c)}</span>
                  </li>
                ))}
              </ul>
              <Link href={`/calc/portfolio?p=${p}`} className="text-xs text-accent">到組合試算調整 →</Link>
            </div>
          )}
        </div>
        <EntryChips value={o} onChange={pickO} />
        {contracts.some((c) => c.type !== "lump") && <p className="text-xs leading-relaxed text-t3">定期定額與複合投資法從進場日起<b className="text-t2">依合約規則逐月扣款／轉申購</b>，所以投入金額是慢慢累積的；報酬率與損益都是「合約整體」相對於當時累積投入的帳面結果，不是單筆買進同一檔基金。</p>}
        {entry.hindsight && <p className="border-l-2 border-accent pl-3 text-xs leading-relaxed text-t2">「低點日進場」是事後諸葛的對照：實務上沒有人事先知道最低點在哪天，這條只用來說明「進場時點」對結果的影響有多大。</p>}
      </section>

      {parsed.bad && <div role="alert" className="border border-line p-3 text-xs text-t2">網址中的組合資料無法讀取，請改選上方的組合。</div>}
      {parsed.dropped > 0 && <div role="alert" className="border border-line p-3 text-xs text-t2">網址中有 {parsed.dropped} 筆合約使用了不開放試算的基金，已略過。</div>}
      {!contracts.length && !parsed.bad && <div className="py-16 text-center text-xs text-t3">請先選擇一個組合，或從任一試算頁底部進入。</div>}
      {error && <div className="py-16 text-center text-xs text-t3">{error}</div>}
      {contracts.length > 0 && !market && !error && <div className="py-16 text-center text-xs text-t3">載入淨值資料中…</div>}

      {market && contracts.length > 0 && !eventId && (
        <Overview results={results} entryLabel={entry.label} hrefFor={hrefFor} />
      )}

      {market && contracts.length > 0 && eventId && !ev && (
        <div className="flex flex-col gap-3 py-10 text-sm text-t2">找不到這個事件。<Link href={overviewHref} className="text-accent">回歷史事件總覽 →</Link></div>
      )}
      {market && contracts.length > 0 && ev && kept && (
        <EventDetail ev={ev} sel={kept} all={perEntry} entry={entry} onEntry={pickO} funds={lite} meta={meta} names={names} market={market}
          overviewHref={overviewHref} prev={idx > 0 ? SHOWN[idx - 1] : null} next={idx >= 0 && idx < SHOWN.length - 1 ? SHOWN[idx + 1] : null} hrefFor={hrefFor} />
      )}
    </div>
  );
}

// ---------------- 總覽 ----------------
const HZ = HORIZONS;
/** 游標指到報酬格時的說明：當時累積投入多少、報酬率、賺（賠）多少 */
const hzTip = (h: Horizon) => (h.ret == null || h.gain == null || h.invested == null ? `${h.label}：資料尚未到這個期間`
  : `進場後 ${h.label}（${ymd(h.date!)}）\n累積投入 ${fmt(h.invested, 0)} 元\n帳面報酬 ${fmtPct(h.ret, 1)}\n帳面${h.gain >= 0 ? "賺" : "賠"} ${fmt(Math.abs(h.gain), 0)} 元`);
type Mode = "ret" | "gain" | "inv" | "irr";
const MODES: { k: Mode; t: string; note: string }[] = [
  { k: "ret", t: "報酬率", note: "進場後各期間的帳面報酬率（市值＋累計已領回）÷ 累積投入 − 1" },
  { k: "irr", t: "年化 IRR", note: "進場日到該期間的年化內部報酬率，已考慮每次投入的時間；不滿 1 年不顯示" },
  { k: "gain", t: "賺賠金額", note: "進場後各期間的帳面賺賠金額（元）" },
  { k: "inv", t: "累積投入", note: "到該期間為止累積投入的本金（元）；單筆就是一次投入，定期定額會隨時間增加" },
];
/** 依顯示模式取出格子的文字與數值（顏色看賺賠，累積投入不上色） */
function cell(h: Horizon, mode: Mode): { text: string; color?: string } {
  if (h.ret == null || h.gain == null || h.invested == null) return { text: "—" };
  if (mode === "ret") return { text: fmtPct(h.ret, 0), color: chgColor(h.ret) };
  if (mode === "gain") return { text: `${h.gain >= 0 ? "+" : "−"}${fmt(Math.abs(h.gain), 0)}`, color: chgColor(h.gain) };
  if (mode === "inv") return { text: fmt(h.invested, 0) };
  return h.irr == null ? { text: "—" } : { text: fmtPct(h.irr, 1), color: chgColor(h.irr) };
}
/** 「2004/01/08 回本（4年2個月）」→ 日期與括號分兩行，讓回本欄可以窄一點 */
function recoverLines(t: string) {
  const i = t.indexOf("（");
  if (i < 0) return t;
  return <>{t.slice(0, i)}<br /><span className="text-t3">{t.slice(i)}</span></>;
}
const lossText = (gain: number, inv: number) => `${gain >= 0 ? "+" : "−"}${fmt(Math.abs(gain), 0)} 元／投入 ${fmt(inv, 0)}`;

function missingText(r: EventResult): string {
  if (r.status === "invalid") return `無法試算：${r.reasons.join("；")}`;
  if (!r.missing.length) return r.reasons[0] ?? "無資料";
  return `無此事件數據：${r.missing.map((m) => `${m.short}（${yr(m.navStart)} 年起有淨值）`).join("、")}`;
}

function Overview({ results, entryLabel, hrefFor }: { results: EventResult[]; entryLabel: string; hrefFor: (id?: string) => string }) {
  const nOk = results.filter((r) => r.status === "ok").length;
  const [mode, setMode] = useState<Mode>("ret");
  const modeNote = MODES.find((x) => x.k === mode)!.note;
  const groups: { title: string; kind: MarketEvent["kind"] }[] = [{ title: "主要事件", kind: "major" }, { title: "次要事件", kind: "minor" }];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 className="serif text-[22px] font-black">歷史事件總覽</h2>
        <p className="max-w-3xl text-[13px] leading-relaxed text-t2">
          以「<b className="text-t1">{entryLabel}</b>」的規則，把組合內所有合約同時投入，用基金真實的歷史淨值逐日試算。{results.length} 個事件中有 {nOk} 個的歷史資料足夠；
          事件一律全部列出，包含尚未回本與仍在進行中的。點選事件可看完整走勢、各進場時點的比較與逐筆明細。
        </p>
      </div>
      <div className="flex flex-col gap-1.5 sm:items-end">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 sm:justify-end">
          <span className="text-xs text-t3">報酬欄位顯示</span>
          <div className="chip-row">
            {MODES.map((x) => <button key={x.k} type="button" className="chip" aria-pressed={mode === x.k} onClick={() => setMode(x.k)}>{x.t}</button>)}
          </div>
        </div>
        <p className="text-[11px] leading-relaxed text-t3 sm:text-right">{modeNote}</p>
      </div>
      {groups.map((g) => {
        const rows = results.filter((r) => r.ev.kind === g.kind);
        if (!rows.length) return null;
        return (
          <section key={g.kind} className="flex flex-col gap-3">
            <h3 className="text-xs font-bold tracking-[.2em] text-accent">{g.title}</h3>
            {/* 桌機：表格 */}
            <div className="hidden overflow-x-auto md:block">
              <table className="num w-full table-fixed text-[11.5px]">
                <colgroup>
                  <col className="w-[13%]" /><col className="w-[7%]" /><col className="w-[9.5%]" /><col className="w-[9.5%]" />
                  {HZ.map((h) => <col key={h.months} />)}
                </colgroup>
                <thead>
                  <tr className="border-b border-t1 text-[11px] text-t3">
                    <th className="py-2 pr-2 text-left font-sans font-normal">事件</th>
                    <th className="px-1 py-2 text-right font-normal">進場日</th>
                    <th className="px-1 py-2 text-right font-normal">最深虧損</th>
                    <th className="px-1 py-2 text-left font-normal">回本</th>
                    {HZ.map((h) => <th key={h.months} className="px-1 py-2 text-right font-normal">{h.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const m = r.metrics;
                    return (
                      <tr key={r.ev.id} className="border-b border-line">
                        <td className="py-2.5 pr-2 font-sans text-[12.5px]">
                          <Link href={hrefFor(r.ev.id)} className="font-medium text-t1 hover:underline">{r.ev.label}</Link>
                          {r.win.ongoing && <span className="ml-1.5 border border-accent px-1 text-[10px] font-bold text-accent">進行中</span>}
                        </td>
                        <td className="whitespace-nowrap px-1 py-2.5 text-right text-t2">{ymd(r.win.start)}</td>
                        {r.status === "ok" && m ? (
                          <>
                            <td className="whitespace-nowrap px-1 py-2.5 text-right" style={{ color: chgColor(m.worst) }}>
                              {fmtPct(m.worst, 1)}
                              <span className="block text-[10px] leading-tight text-t3">{m.worstGain >= 0 ? "+" : "−"}{fmt(Math.abs(m.worstGain), 0)} 元<br />投入 {fmt(m.investedAtWorst, 0)}</span>
                            </td>
                            <td className="px-1 py-2.5 text-left font-sans text-[11.5px] text-t1">{recoverLines(recoverText({ ongoing: r.win.ongoing, recovered: m.recovered, recoverMonths: m.recoverMonths, recoverDate: m.recoverDate }))}</td>
                            {m.horizons.map((h) => {
                              const c = cell(h, mode);
                              return <td key={h.months} title={hzTip(h)} className={`cursor-help whitespace-nowrap px-0.5 py-3.5 text-right ${mode === "ret" || mode === "irr" ? "text-[12.5px]" : "text-[11.5px]"}`} style={{ color: c.color, background: heatRet(h.ret) }}>{c.text === "—" ? <span className="text-t3">—</span> : c.text}</td>;
                            })}
                          </>
                        ) : (
                          <td colSpan={2 + HZ.length} className="px-1 py-2.5 text-left font-sans text-[12px] text-t3">{missingText(r)}</td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {/* 手機：卡片 */}
            <div className="flex flex-col md:hidden">
              {rows.map((r) => {
                const m = r.metrics;
                return (
                  <Link key={r.ev.id} href={hrefFor(r.ev.id)} className="flex flex-col gap-2 border-b border-line py-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="serif text-[17px] font-bold text-t1">{r.ev.label}</span>
                      {r.win.ongoing && <span className="border border-accent px-1 text-[10px] font-bold text-accent">進行中</span>}
                    </div>
                    <span className="num text-[11px] text-t3">進場 {ymd(r.win.start)}</span>
                    {r.status === "ok" && m ? (
                      <>
                        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[13px]">
                          <span>最深虧損 <b className="num" style={{ color: chgColor(m.worst) }}>{fmtPct(m.worst, 1)}</b><span className="num ml-1 text-[11px] text-t3">（{lossText(m.worstGain, m.investedAtWorst)}）</span></span>
                          <span className="text-t2">{recoverText({ ongoing: r.win.ongoing, recovered: m.recovered, recoverMonths: m.recoverMonths, recoverDate: m.recoverDate })}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-px bg-line">
                          {m.horizons.map((h) => {
                            const c = cell(h, mode);
                            return (
                              <div key={h.months} title={hzTip(h)} className="flex flex-col items-center gap-0.5 bg-background py-1.5" style={{ background: heatRet(h.ret) }}>
                                <span className="text-[10px] text-t3">{h.label}</span>
                                <span className={`num ${mode === "ret" || mode === "irr" ? "text-[12.5px]" : "text-[11.5px]"}`} style={{ color: c.color }}>{c.text}</span>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    ) : <span className="text-[12px] leading-relaxed text-t3">{missingText(r)}</span>}
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
      <p className="max-w-3xl text-[11px] leading-relaxed text-t3">
        欄位「1 個月～10 年」預設為進場後該期間的帳面報酬率（市值＋累計已領回）÷ 累積投入 − 1，也可切換成賺賠金額、累積投入或年化 IRR（底色深淺一律依報酬率），超過資料最後一日者顯示「—」；回本＝帳面報酬回到 0 以上的第一天，一路往後找到最新淨值日；最深虧損只計事件自己的期間（進場日到低點後 6 個月）。
        事件的高低點日期取自「高成長基金」的歷史淨值，是近似值。僅使用基金實際存在的歷史淨值，基金成立前的事件不做推算。歷史回測不代表未來績效，也不構成投資建議。
      </p>
    </div>
  );
}
