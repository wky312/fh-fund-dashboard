import { Suspense } from "react";
import Link from "next/link";
import Thumb from "@/components/Thumb";
import Sparkline, { AreaSpark } from "@/components/Sparkline";
import ContactCta from "@/components/ContactCta";
import RankingBoard, { type RankRow } from "@/components/RankingBoard";
import { getSettings } from "@/lib/settings";
import { SITE } from "@/config/site";
import { loadAll, loadBenchmarks, loadBenchSeries, loadNav } from "@/lib/data";
import { dcaSummary } from "@/lib/portfolioSummary";
import { calcHref } from "@/lib/portfolios";
import { chgColor, fmt, fmtPct, md, ymd } from "@/lib/format";
import { KIND_LABEL } from "@/lib/types";

const pad2 = (n: number) => String(n).padStart(2, "0");
const money = (v: number) => `NT$${fmt(v, 0)}`;

/** 首頁區塊：頂端粗線＋襯線標題（與報酬排行同款） */
function Block({ title, note, more, children }: { title: string; note?: string; more?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 border-t-2 border-t1 pt-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="serif text-[22px] font-black">{title}</h2>
        {more && <Link href={more.href} className="text-sm text-accent">{more.label}</Link>}
      </div>
      {children}
      {note && <p className="text-[11px] leading-relaxed text-t3">{note}</p>}
    </div>
  );
}

export default function Home() {
  return <Suspense fallback={<div className="py-24 text-center text-xs text-t3">載入中…</div>}><HomeBody /></Suspense>;
}

async function HomeBody() {
  const { featured, portfolios } = await getSettings();
  const { rows, latestAsof } = loadAll();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const cards = featured.items.map((it) => ({ it, r: byId.get(it.id)! })).filter((x) => x.r);
  const [lead, ...rest] = cards;

  const asofOf = (id: string) => byId.get(id)?.m.asof ?? latestAsof;
  const okFunds = (ids: string[]) => ids.every((id) => byId.has(id));

  // 市場概況：基準指數（價格指數）
  const indices = Object.values(loadBenchmarks()).map((b) => ({ b, spark: loadBenchSeries(b.id)?.n.slice(-130) ?? [] }));

  // 定期定額成果速覽：與 /portfolios 同一套回測
  const dcas = portfolios.items.flatMap((p) => (p.type === "dca" && okFunds([p.fund]) ? [p] : []))
    .slice(0, 4).flatMap((p) => { const sm = dcaSummary(p, latestAsof, asofOf); return sm ? [{ p, sm }] : []; });

  const rankRows: RankRow[] = rows.map((r) => ({ id: r.id, short: r.short, kind: KIND_LABEL[r.kind], rr: r.rr, m1: r.m.m1, m3: r.m.m3, ytd: r.m.ytd, y1: r.m.y1 }));

  const leadNav = lead ? loadNav(lead.r.id) : null;
  const leadSpark = leadNav?.i.slice(-130) ?? [];

  return (
    <div className="flex flex-col gap-12">
      {lead && (
        <section className="grid items-start gap-x-12 gap-y-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))]">
          <div className="flex flex-col gap-3.5">
            <span className="text-xs font-bold tracking-[.2em] text-accent">{featured.theme} · 01 {lead.it.tag}</span>
            <h1 className="serif text-[clamp(30px,4.4vw,52px)] font-black leading-[1.15] [text-wrap:balance]">{lead.r.short}</h1>
            <p className="max-w-[520px] text-base leading-[1.8] text-t2 [text-wrap:pretty]">{lead.it.reason}</p>
            <div className="flex flex-wrap gap-2.5 pt-1.5">
              <Link href={`/funds/${lead.r.id}`} className="btn btn-primary">看基金詳情</Link>
              <ContactCta label="我想了解" className="btn btn-ghost" />
            </div>
          </div>
          <div className="flex flex-col gap-3 border-t-2 border-t1 pt-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-t3">最新淨值 · {md(lead.r.m.asof)}</span>
                <span className="serif text-[36px] font-bold leading-none md:text-[44px]">{fmt(lead.r.m.nav)}</span>
              </div>
              <div className="flex flex-col items-end gap-0.5">
                <span className="num text-lg" style={{ color: chgColor(lead.r.m.chg_pct) }}>{fmtPct(lead.r.m.chg_pct)}</span>
                <span className="num text-[11px] text-t3">{md(lead.r.m.asof)}</span>
              </div>
            </div>
            <AreaSpark y={leadSpark} height={150} />
            <div className="grid grid-cols-4 border-t border-line">
              {([
                ["今年以來", fmtPct(lead.r.m.ytd), chgColor(lead.r.m.ytd)],
                ["一年", fmtPct(lead.r.m.y1), chgColor(lead.r.m.y1)],
                ["年化波動(5年)", lead.r.m.vol5 == null ? "—" : `${fmt(lead.r.m.vol5, 1)}%`, undefined],
                ["風險等級", lead.r.rr ?? "—", undefined],
              ] as const).map(([k, v, c]) => (
                <div key={k} className="flex flex-col gap-[3px] py-2.5">
                  <span className="text-[11px] text-t3">{k}</span>
                  <span className="num text-[13px] sm:text-[15px]" style={c ? { color: c } : undefined}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section className="grid gap-x-10 gap-y-10 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
          {rest.map(({ it, r }, k) => {
            const nav = loadNav(r.id);
            const spark = nav.i.slice(-130);
            return (
              <article key={r.id} className="flex flex-col gap-3 border-t border-t1 pt-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold tracking-[.2em] text-accent">{pad2(k + 2)} {it.tag}</span>
                  <span className="num text-[11px] text-t3">{r.rr} · {KIND_LABEL[r.kind]}</span>
                </div>
                <Link href={`/funds/${r.id}`} className="serif text-[22px] font-bold leading-snug hover:opacity-80">{r.short}</Link>
                <div className="flex items-end justify-between gap-3">
                  <div className="flex items-baseline gap-2.5">
                    <span className="num text-[22px]">{fmt(r.m.nav)}</span>
                    <span className="num text-xs" style={{ color: chgColor(r.m.chg_pct) }}>{fmtPct(r.m.chg_pct)}</span>
                  </div>
                  <Sparkline y={spark} w={110} h={36} />
                </div>
                <span className="num -mt-1.5 text-[11px] text-t3">{md(r.m.asof)}</span>
                <p className="text-[13px] leading-[1.75] text-t2">{it.reason}</p>
                <div className="mt-auto grid grid-cols-3 border-t border-dotted border-line pt-2.5">
                  {([["YTD", r.m.ytd], ["一年", r.m.y1], ["三月", r.m.m3]] as const).map(([l, v]) => (
                    <div key={l} className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-t3">{l}</span>
                      <span className="num text-[13px]" style={{ color: chgColor(v) }}>{fmtPct(v, 1)}</span>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </section>
      )}

      <section className="grid items-start gap-x-14 gap-y-10 [grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr))]">
        {indices.length > 0 && (
          <Block title="市場概況" more={{ href: "/returns", label: "和基金一起比較 →" }}
            note="價格指數（不含息）；各指數依當地最新收盤日，日期可能不同。">
            <div className="grid border-l border-t border-line [grid-template-columns:repeat(auto-fill,minmax(min(100%,200px),1fr))]">
              {indices.map(({ b, spark }) => (
                <div key={b.id} className="flex flex-col gap-1 border-b border-r border-line px-3 py-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[13px] font-bold">{b.name}</span>
                    <span className="num text-[11px] text-t3">{md(b.m.asof)}</span>
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="num text-[17px] leading-tight">{fmt(b.m.nav)}</span>
                      <span className="num text-xs" style={{ color: chgColor(b.m.chg_pct) }}>{fmtPct(b.m.chg_pct ?? null)}</span>
                    </div>
                    {spark.length > 1 && <Sparkline y={spark} w={80} h={30} />}
                  </div>
                  <div className="num flex gap-3 text-[11px] text-t3">
                    <span>今年 <span style={{ color: chgColor(b.m.ytd) }}>{fmtPct(b.m.ytd, 1)}</span></span>
                    <span>一個月 <span style={{ color: chgColor(b.m.m1) }}>{fmtPct(b.m.m1, 1)}</span></span>
                  </div>
                </div>
              ))}
            </div>
          </Block>
        )}

        <RankingBoard rows={rankRows} total={rows.length} latestAsof={latestAsof} />
      </section>

      {dcas.length > 0 && (
        <Block title="如果當初開始定期定額" more={{ href: "/portfolios#dca", label: "看定時定額組合 →" }}
          note="依扣款日以實際淨值逐日回測至最新淨值日（未計手續費與稅），僅供參考，不代表未來績效。實線＝資產、虛線＝累積投入。">
          <div className="grid gap-x-10 gap-y-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))]">
          {dcas.map(({ p, sm }) => (
            <div key={p.id} className="flex flex-col gap-1.5 border-b border-line pb-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <Link href={`/funds/${p.fund}`} className="serif text-[17px] font-bold leading-snug hover:underline">{byId.get(p.fund)!.short}</Link>
                <span className="text-xs text-t3">{ymd(sm.res.x[0])} 起每月 {p.days.join("、")} 日扣 {money(p.amount)}</span>
              </div>
              <div className="num grid grid-cols-3 gap-2 text-[11px] text-t3">
                <span className="flex flex-col">累積投入<span className="text-[14px] text-t1">{money(sm.st.invested)}</span></span>
                <span className="flex flex-col">現在價值<span className="text-[14px] text-t1">{money(sm.st.value)}</span></span>
                <span className="flex flex-col text-right">報酬率<span className="text-[14px]" style={{ color: chgColor(sm.st.ret) }}>{fmtPct(sm.st.ret)}</span></span>
              </div>
              <Thumb a={sm.res.total} b={sm.res.invested} bDash />
              <Link href={calcHref(p)} className="text-xs text-accent">換成自己的金額試算 →</Link>
            </div>
          ))}
          </div>
        </Block>
      )}

      <p className="-mt-4 max-w-3xl text-xs leading-relaxed text-t3">{SITE.tagline}。點進基金可看完整淨值走勢、區間報酬與風險指標。<br />淨值日與漲跌日：國內基金淨值通常於交易日下午公告、海外基金多為 T+1～T+2 日，各基金的最新淨值日可能不同；卡片上標示的日期是各基金自己的淨值日，漲跌也是該日相對前一個淨值日的變化。</p>
    </div>
  );
}
