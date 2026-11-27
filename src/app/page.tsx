import Link from "next/link";
import Bars, { PeerLegend } from "@/components/Bars";
import Sparkline, { AreaSpark } from "@/components/Sparkline";
import ContactCta from "@/components/ContactCta";
import featured from "@/config/featured.json";
import { SITE } from "@/config/site";
import { loadAll, loadNav } from "@/lib/data";
import { chgColor, fmt, fmtPct, md } from "@/lib/format";
import { KIND_LABEL } from "@/lib/types";

const pad2 = (n: number) => String(n).padStart(2, "0");

export default function Home() {
  const { rows, groups } = loadAll();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const cards = featured.items.map((it) => ({ it, r: byId.get(it.id)! })).filter((x) => x.r);
  const [lead, ...rest] = cards;

  // 各類型：我們基金的 YTD 等權平均 vs 同類型平均（內部快照）
  const tiles = groups.map((g, gi) => {
    const rs = rows.filter((r) => r.groupIdx === gi && r.m.ytd != null);
    const avg = rs.length ? rs.reduce((s, r) => s + (r.m.ytd as number), 0) / rs.length : null;
    return { g, n: rs.length, avg, peer: g.peer?.avg.ytd ?? null };
  }).filter((t) => t.avg != null);
  const beat = tiles.filter((t) => t.peer != null && (t.avg as number) > (t.peer as number)).length;
  const comparable = tiles.filter((t) => t.peer != null).length;
  const top = [...rows].filter((r) => r.m.ytd != null).sort((a, b) => (b.m.ytd as number) - (a.m.ytd as number)).slice(0, 8);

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
              <span className="num text-lg" style={{ color: chgColor(lead.r.m.chg_pct) }}>{fmtPct(lead.r.m.chg_pct)}</span>
            </div>
            <AreaSpark y={leadSpark} height={150} />
            <div className="grid grid-cols-4 border-t border-line">
              {([
                ["今年以來", fmtPct(lead.r.m.ytd), chgColor(lead.r.m.ytd)],
                ["一年", fmtPct(lead.r.m.y1), chgColor(lead.r.m.y1)],
                ["年化波動", lead.r.m.vol == null ? "—" : `${fmt(lead.r.m.vol, 1)}%`, undefined],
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
            const spark = loadNav(r.id).i.slice(-130);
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

      <section className="grid gap-x-14 gap-y-10 [grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr))]">
        <div className="flex min-w-0 flex-col gap-3 border-t-2 border-t1 pt-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="serif text-[22px] font-black">各類型今年表現</h2>
            {comparable > 0 && <span className="num text-xs text-t3">{beat}/{comparable} 類勝同類</span>}
          </div>
          <PeerLegend />
          <Bars labelW={116} dp={1}
            items={tiles.slice(0, 10).map((t) => ({ label: t.g.label, sub: `${t.n} 檔`, v: t.avg, peer: t.peer }))} />
          <p className="text-[11px] leading-relaxed text-t3">YTD；復華基金為本站收錄基金之等權平均；同類型平均為內部資料快照（非每日更新）。</p>
        </div>

        <div className="flex min-w-0 flex-col gap-3 border-t-2 border-t1 pt-3.5">
          <h2 className="serif text-[22px] font-black">今年以來報酬排行</h2>
          <ol className="flex flex-col">
            {top.map((r, k) => (
              <li key={r.id}>
                <Link href={`/funds/${r.id}`} className="row-hover flex min-h-[48px] items-center gap-3.5 border-b border-line py-2">
                  <span className="serif w-6 shrink-0 text-xl font-bold text-t3">{k + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.short}</span>
                    <span className="block text-[11px] text-t3">{KIND_LABEL[r.kind]} · {r.rr}</span>
                  </span>
                  <span className="num hidden text-xs text-t3 sm:inline">一年 {fmtPct(r.m.y1)}</span>
                  <span className="num w-[76px] shrink-0 text-right text-[15px]" style={{ color: chgColor(r.m.ytd) }}>{fmtPct(r.m.ytd)}</span>
                </Link>
              </li>
            ))}
          </ol>
          <Link href="/funds" className="text-sm text-accent">全部 {rows.length} 檔 →</Link>
        </div>
      </section>

      <p className="-mt-4 max-w-3xl text-xs leading-relaxed text-t3">{SITE.tagline}。點進基金可看完整淨值走勢、區間報酬與風險指標。</p>
    </div>
  );
}
