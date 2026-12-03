"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { CalcFund } from "../DcaCalc";
import LineChart from "../LineChart";
import TxnDetails from "../calc/TxnDetails";
import { entryNote, heatRet, Stat, yr } from "./parts";
import type { EntryOption, MarketEvent } from "@/config/events";
import type { Market } from "@/lib/engine/market";
import { chgColor, fmt, fmtPct, ymd } from "@/lib/format";
import { addMonths, coverageByKind, type EventResult, type FundLite } from "@/lib/scenarios/events";
import { fmtMonths, recoverText } from "@/lib/scenarios/format";
import { KIND_LABEL, type Kind } from "@/lib/types";

const money = (v: number) => fmt(v, 0);
const sgn = (v: number) => `${v >= 0 ? "+" : ""}${money(v)}`;

type Props = {
  ev: MarketEvent; sel: EventResult; all: EventResult[]; entry: EntryOption; onEntry: (id: string) => void;
  funds: Record<string, FundLite>; meta: Record<string, CalcFund>; names: Record<string, string>; market: Market;
  overviewHref: string; prev: MarketEvent | null; next: MarketEvent | null; hrefFor: (id?: string) => string;
};

export default function EventDetail({ ev, sel, all, entry, onEntry, funds, meta, names, market, overviewHref, prev, next, hrefFor }: Props) {
  const m = sel.metrics;
  const ongoing = sel.win.ongoing;
  const chart = useMemo(() => {
    const res = sel.sim?.res;
    if (!res) return null;
    const k0 = res.x.findIndex((d, i) => d >= sel.win.start && res.invested[i] > 0);
    if (k0 < 0) return null;
    // 圖只畫到「回本／回到事件前高點／期末」之後半年，避免事件被後面十幾年的走勢壓扁；進行中事件畫到最新
    const stop = sel.win.ongoing ? res.x[res.x.length - 1] : addMonths([sel.win.end, m?.recoverDate ?? "", m?.peakRecoverDate ?? ""].reduce((p, q) => (p > q ? p : q)), 6);
    let kLast = res.x.length - 1;
    while (kLast > k0 && res.x[kLast] > stop) kLast--;
    const step = Math.max(1, Math.ceil((kLast - k0 + 1) / 450));
    const ks: number[] = [];
    for (let i = k0; i <= kLast; i += step) ks.push(i);
    if (ks[ks.length - 1] !== kLast) ks.push(kLast);
    return { x: ks.map((i) => res.x[i]), line: ks.map((i) => res.total[i] + res.received[i]), inv: ks.map((i) => res.invested[i]) };
  }, [sel, m]);

  const markers = [
    { at: sel.win.start, label: "進場", color: "var(--t1)" },
    ...(ev.peak > sel.win.start ? [{ at: ev.peak, label: "事件高點", color: "var(--accent)" }] : []),
    { at: ev.trough, label: ongoing ? "低點（暫定）" : "事件低點", color: "var(--down)" },
    ...(m?.recoverDate && m.recoverMonths ? [{ at: m.recoverDate, label: "回本", color: "var(--up)" }] : []),
  ];
  const bands = [{ from: ev.peak > sel.win.start ? ev.peak : sel.win.start, to: ev.trough }];

  return (
    <div className="flex flex-col gap-8">
      <nav className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <Link href={overviewHref} className="font-medium text-accent">← 歷史事件總覽</Link>
        <span className="flex gap-4 text-[13px]">
          {prev ? <Link href={hrefFor(prev.id)} className="text-t2 hover:text-t1">← {prev.short}</Link> : <span />}
          {next ? <Link href={hrefFor(next.id)} className="text-t2 hover:text-t1">{next.short} →</Link> : <span />}
        </span>
      </nav>

      <header className="flex flex-col gap-3 border-t-2 border-t1 pt-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
          <span className="font-bold tracking-[.2em] text-accent">{ev.kind === "major" ? "主要事件" : "次要事件"}</span>
          {ongoing && <span className="border border-accent px-1.5 py-px font-bold text-accent">進行中</span>}
        </div>
        <h2 className="serif text-[28px] font-black leading-tight">{ev.label}</h2>
        <p className="max-w-3xl text-[13.5px] leading-[1.8] text-t2">{ev.note}</p>
        <div className="grid grid-cols-2 border-t border-line sm:grid-cols-4">
          <Stat k="進場日" v={ymd(sel.win.start)} sub={`${entry.label}${entry.hindsight ? "" : ""}`} />
          <Stat k="事件高點（近似）" v={ymd(ev.peak)} />
          <Stat k={ongoing ? "事件低點（暫定）" : "事件低點（近似）"} v={ymd(ev.trough)} sub={`高點到低點約 ${fmtMonths(m?.peakToTroughMonths ?? 0)}`} />
          <Stat k="回本日" v={m ? (m.recovered ? (m.recoverMonths ? ymd(m.recoverDate!) : "未虧損") : "尚未回本") : "—"}
            c={m && !m.recovered ? "var(--accent)" : undefined} sub={m?.recoverMonths ? `自進場 ${fmtMonths(m.recoverMonths)}` : undefined} />
        </div>
        {entry.hindsight && <p className="text-[11.5px] leading-relaxed text-accent">{entryNote(entry)}</p>}
      </header>

      {sel.status === "ok" && m && chart && (
        <>
          <div className="grid grid-cols-2 border-t border-line sm:grid-cols-4">
            <Stat k="最深帳面虧損" v={fmtPct(m.worst, 1)} c={chgColor(m.worst)} sub={`${ymd(m.worstDate)} · 損益 ${sgn(m.worstGain)} 元（當時累積投入 ${money(m.investedAtWorst)} 元）`} />
            <Stat k="回本" v={m.recovered ? (m.recoverMonths ? fmtMonths(m.recoverMonths) : "未出現虧損") : "尚未回本"}
              c={m.recovered ? undefined : "var(--accent)"}
              sub={m.recoverFromTroughMonths ? `自最深點起 ${fmtMonths(m.recoverFromTroughMonths)}` : recoverText({ ongoing, recovered: m.recovered, recoverMonths: m.recoverMonths, recoverDate: m.recoverDate })} />
            {m.peakRecoverDate || ev.peak > sel.win.start ? (
              <Stat k="回到事件前高點" v={m.peakRecoverDate ? ymd(m.peakRecoverDate) : "尚未"} c={m.peakRecoverDate ? undefined : "var(--accent)"}
                sub="帳面報酬回到高點當天的水準" />
            ) : (
              <Stat k="事件低點日帳面" v={m.atTrough == null ? "—" : fmtPct(m.atTrough, 1)} c={chgColor(m.atTrough)} sub={ymd(ev.trough)} />
            )}
            <Stat k={ongoing ? "目前帳面（至最新）" : "期末帳面（低點後 24 個月）"} v={fmtPct(ongoing ? m.nowRet : m.endRet, 1)} c={chgColor(ongoing ? m.nowRet : m.endRet)}
              sub={ongoing ? "事件尚未結束" : ymd(sel.win.end)} />
          </div>

          <section className="flex flex-col gap-3">
            <div>
              <h3 className="serif text-[20px] font-bold">帳面價值與累積投入</h3>
              <p className="mt-1 text-xs text-t3">實線＝市值＋已領回，虛線＝累積投入；灰底為事件高點到低點。{ymd(chart.x[0])} → {ymd(chart.x.at(-1))}</p>
            </div>
            <LineChart x={chart.x} height={320} fmtY={(v) => `${fmt(v / 10000, 0)}萬`}
              series={[{ key: "line", name: "帳面價值（含已領回）", color: "var(--t1)", y: chart.line, width: 1.8 }, { key: "inv", name: "累積投入", color: "var(--t3)", y: chart.inv, dash: "4 3", width: 1.2 }]}
              markers={markers} bands={bands} />
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="serif text-[20px] font-bold">進場後的狀況</h3>
            <div className="overflow-x-auto">
              <table className="num w-full whitespace-nowrap text-[12.5px]">
                <thead><tr className="border-b border-t1 text-[11px] text-t3">
                  <th className="py-2 text-left font-sans font-normal">進場後</th><th className="py-2 text-right font-normal">日期</th>
                  <th className="py-2 text-right font-normal">累積投入（元）</th>
                  <th className="py-2 text-right font-normal">帳面報酬</th><th className="py-2 text-right font-normal">帳面損益（元）</th>
                </tr></thead>
                <tbody>
                  {m.horizons.map((h) => (
                    <tr key={h.months} className="border-b border-line">
                      <td className="py-2.5 font-sans text-[13px] text-t1">{h.label}</td>
                      <td className="py-2.5 text-right text-t2">{h.date ? ymd(h.date) : "—"}</td>
                      <td className="py-2.5 text-right text-t2">{h.invested == null ? "—" : money(h.invested)}</td>
                      <td className="py-2.5 text-right" style={{ color: chgColor(h.ret), background: heatRet(h.ret) }}>{h.ret == null ? <span className="text-t3">資料未達</span> : fmtPct(h.ret, 1)}</td>
                      <td className="py-2.5 text-right" style={{ color: chgColor(h.gain) }}>{h.gain == null ? "—" : sgn(h.gain)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-t3">累積投入 NT${money(m.invested)}（至觀察期末；定期定額與複合投資法會隨扣款增加）。事件期間最大回檔 {fmt(m.mdd, 1)}%。各期間的起算日都是進場日；超過資料最後一日者不顯示。</p>
          </section>
        </>
      )}

      {sel.status !== "ok" && <NoData r={sel} funds={funds} />}

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="serif text-[20px] font-bold">進場時點比較</h3>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-t3">同一個組合，只改變進場日（相對事件高點日提早 N 個月）會怎樣。進場時點固定為這幾個，不依結果挑選。點選任一列可切換上方內容。</p>
        </div>
        <div className="overflow-x-auto">
          <table className="num w-full whitespace-nowrap text-[12.5px]">
            <thead><tr className="border-b border-t1 text-[11px] text-t3">
              <th className="py-2 text-left font-sans font-normal">進場時點</th><th className="px-2 py-2 text-right font-normal">進場日</th>
              <th className="px-2 py-2 text-right font-normal">最深虧損</th><th className="px-2 py-2 text-left font-normal">回本</th>
              <th className="px-2 py-2 text-right font-normal">1 年</th><th className="px-2 py-2 text-right font-normal">3 年</th><th className="px-2 py-2 text-right font-normal">5 年</th>
            </tr></thead>
            <tbody>
              {all.map((r) => {
                const on = r.entry.id === entry.id;
                const mm = r.metrics;
                const hz = (mo: number) => mm?.horizons.find((h) => h.months === mo)?.ret ?? null;
                return (
                  <tr key={r.entry.id} className={`cursor-pointer border-b border-line hover:bg-wash ${on ? "bg-wash" : ""}`} onClick={() => onEntry(r.entry.id)}>
                    <td className="py-2.5 pr-3 text-left font-sans text-[13px] text-t1">
                      <button type="button" className="text-left" aria-pressed={on} onClick={() => onEntry(r.entry.id)}>
                        {on ? "● " : ""}{r.entry.short}{r.entry.hindsight && <span className="ml-1 text-[10px] text-accent">（事後對照）</span>}
                      </button>
                    </td>
                    <td className="px-2 py-2.5 text-right text-t2">{ymd(r.win.start)}</td>
                    {r.status === "ok" && mm ? (
                      <>
                        <td className="px-2 py-2.5 text-right" style={{ color: chgColor(mm.worst) }}>{fmtPct(mm.worst, 1)}</td>
                        <td className="px-2 py-2.5 text-left font-sans text-[12px]">{recoverText({ ongoing, recovered: mm.recovered, recoverMonths: mm.recoverMonths, recoverDate: mm.recoverDate })}</td>
                        {[12, 36, 60].map((mo) => <td key={mo} className="px-2 py-2.5 text-right" style={{ color: chgColor(hz(mo)), background: heatRet(hz(mo)) }}>{hz(mo) == null ? <span className="text-t3">—</span> : fmtPct(hz(mo), 0)}</td>)}
                      </>
                    ) : (
                      <td colSpan={5} className="px-2 py-2.5 text-left font-sans text-[12px] text-t3">
                        {r.missing.length ? `無資料：${r.missing.map((x) => `${x.short} ${yr(x.navStart)} 年才有淨值`).join("、")}` : (r.reasons[0] ?? "無資料")}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Coverage start={sel.win.start} funds={funds} />

      {sel.sim && <TxnDetails title={`逐筆交易明細（進場日起，${sel.sim.res.txns.length} 筆）`} txns={sel.sim.res.txns} funds={meta}
        contracts={Object.fromEntries(sel.sim.specs.map((c) => [c.id, names[c.id] ?? c.id]))} cal={market.cal} />}

      <section className="flex flex-col gap-1.5 border-t border-line pt-4 text-[12px] leading-relaxed text-t2">
        <b className="text-t1">名詞說明</b>
        <p>・<b>帳面報酬</b>：（市值 ＋ 累計已領回）÷ 累積投入 − 1。尚未賣出前只是帳面數字，不是實際賺賠。</p>
        <p>・<b>回本</b>：最深虧損之後，帳面報酬第一次回到 0 以上（賺回投入本金）；一路往後找到最新淨值日，找不到就是「尚未回本」。</p>
        <p>・<b>回到事件前高點</b>：提早進場者在事件高點時帳面可能已有獲利；這裡是指帳面報酬回到「事件高點那一天」的水準，和回本不同。</p>
        <p>・<b>最深虧損 / 最大回檔</b>：只計事件自己的期間（進場日到低點後 6 個月），避免把之後另一次下跌算進來。</p>
        <p className="text-t3">事件的高低點日期取自「高成長基金」的歷史淨值，是近似值，其他基金可能略有不同。僅使用基金實際存在的歷史淨值，基金成立前的事件不做推算。歷史回測不代表未來績效，也不構成投資建議。</p>
      </section>
    </div>
  );
}

function NoData({ r, funds }: { r: EventResult; funds: Record<string, FundLite> }) {
  void funds;
  return (
    <div className="flex flex-col gap-2 border-l-2 border-line pl-3 text-[13px] leading-relaxed text-t2">
      {r.status === "invalid" ? <span className="text-accent">此情境無法試算：{r.reasons.join("；")}</span> : r.missing.length ? (
        <>
          <span>這個進場日（{ymd(r.win.start)}），組合內有基金尚未成立，<b className="text-t1">無此事件數據</b>：</span>
          {r.missing.map((mf) => (
            <div key={mf.id}>
              <span className="text-t1">{mf.short}</span>（{yr(mf.navStart)} 年起有淨值）
              {(r.suggest[mf.id] ?? []).length > 0 && (
                <div className="mt-0.5 text-[12px] text-t3">同期已有資料的同類型基金（僅供比較，非推薦）：{r.suggest[mf.id].map((f) => `${f.short}（${yr(f.navStart!)} 年起）`).join("、")}</div>
              )}
            </div>
          ))}
          <span className="text-[12px] text-t3">可改選較晚的進場時點（例如「高點日」），或看下方「進場時點比較」。</span>
        </>
      ) : <span>{r.reasons[0] ?? "無資料"}</span>}
    </div>
  );
}

/** 此事件進場時已有淨值的基金（依類型） */
function Coverage({ start, funds }: { start: string; funds: Record<string, FundLite> }) {
  const g = useMemo(() => coverageByKind(start, funds), [start, funds]);
  const kinds = (Object.keys(g) as Kind[]).sort();
  const total = kinds.reduce((s, k) => s + g[k].length, 0);
  return (
    <details className="border-y border-line py-3 text-[12px] text-t2">
      <summary className="cursor-pointer select-none text-[13px] font-medium text-t1">進場日（{ymd(start)}）已有淨值的基金（{total} 檔）＋</summary>
      <div className="mt-2 flex flex-col gap-1.5 text-[11.5px] leading-relaxed">
        {kinds.map((k) => <div key={k}><b className="text-t1">{KIND_LABEL[k]} {g[k].length} 檔：</b>{g[k].map((f) => f.short).join("、")}</div>)}
        {!total && <span className="text-t3">進場日時，這些可試算的基金都還沒成立。</span>}
      </div>
    </details>
  );
}
