import Link from "next/link";
import Card, { Section } from "@/components/Card";
import Sparkline from "@/components/Sparkline";
import ContactCta from "@/components/ContactCta";
import featured from "@/config/featured.json";
import { SITE } from "@/config/site";
import { loadAll, loadNav } from "@/lib/data";
import { chgColor, fmt, fmtPct, heat, md, ytdDays } from "@/lib/format";

export default function Home() {
  const { rows, groups, latestAsof, generatedAt } = loadAll();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const cards = featured.items.map((it) => ({ it, r: byId.get(it.id) })).filter((x) => x.r);

  // 各類型：我們基金的 YTD 等權平均 vs 同類型平均（PDF 快照）
  const tiles = groups.map((g, gi) => {
    const rs = rows.filter((r) => r.groupIdx === gi && r.m.ytd != null);
    const avg = rs.length ? rs.reduce((s, r) => s + (r.m.ytd as number), 0) / rs.length : null;
    return { g, n: rs.length, avg, peer: g.peer?.avg.ytd ?? null };
  }).filter((t) => t.avg != null);

  return (
    <>
      <section className="mb-8 flex flex-col gap-2">
        <p className="font-mono text-xs text-t3">最新淨值日 {latestAsof} · 更新 {generatedAt.slice(0, 16).replace("T", " ")}</p>
        <h1 className="text-2xl font-semibold text-t1 sm:text-3xl">{featured.theme}</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-t2">{SITE.tagline}。以下為精選基金，點進去可看完整淨值走勢、區間報酬與風險指標。</p>
      </section>

      <Section no="01" title="推薦基金">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map(({ it, r }) => {
            const nav = loadNav(r!.id);
            const spark = nav.i.slice(-130);
            const up = spark.at(-1)! >= spark[0];
            return (
              <Card key={r!.id} className="!gap-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded border border-line2 px-1.5 py-0.5 text-[11px] text-t2">{it.tag}</span>
                  <span className="font-mono text-[11px] text-t3">{r!.rr}</span>
                </div>
                <Link href={`/funds/${r!.id}`} className="text-[15px] font-semibold leading-snug text-t1 hover:underline">{r!.short}</Link>
                <div className="flex items-end justify-between">
                  <div>
                    <div className="font-mono text-xl text-t1">{fmt(r!.m.nav)}</div>
                    <div className="font-mono text-[11px]" style={{ color: chgColor(r!.m.chg_pct) }}>{fmtPct(r!.m.chg_pct)} <span className="text-t3">· {md(r!.m.asof)}</span></div>
                  </div>
                  <Sparkline y={spark} color={up ? "#EF5350" : "#26B37F"} />
                </div>
                <div className="grid grid-cols-3 gap-1 font-mono text-[11.5px]">
                  {([["YTD", r!.m.ytd, ytdDays(r!.m.asof)], ["一年", r!.m.y1, 252], ["三個月", r!.m.m3, 63]] as const).map(([l, v, d]) => (
                    <div key={l} className="rounded px-1.5 py-1" style={{ background: heat(v, r!.m.vol, d) }}>
                      <div className="text-[10px] text-t3">{l}</div>
                      <div className="text-t1">{fmtPct(v, 1)}</div>
                    </div>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-t2">{it.reason}</p>
                <div className="mt-auto flex gap-2 pt-1 text-xs">
                  <Link href={`/funds/${r!.id}`} className="rounded-md border border-line2 px-3 py-1.5 text-t1 hover:bg-row">看詳情</Link>
                  <ContactCta label="我想了解" className="rounded-md bg-[#06C755] px-3 py-1.5 font-semibold text-white hover:brightness-110" />
                </div>
              </Card>
            );
          })}
        </div>
      </Section>

      <Section no="02" title="各類型今年表現" sub="復華基金等權平均 vs 同類型平均">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {tiles.map((t) => (
            <Link key={t.g.label} href="/funds" className="rounded-[8px] border border-line px-3 py-2.5 hover:bg-row"
              style={{ background: heat(t.avg, 15, 120) }}>
              <div className="truncate text-[12px] text-t1">{t.g.label}</div>
              <div className="mt-1 font-mono text-[15px] text-t1">{fmtPct(t.avg, 1)}</div>
              <div className="font-mono text-[10.5px] text-t3">{t.peer != null ? `同類型 ${fmtPct(t.peer, 1)}` : `${t.n} 檔`}</div>
            </Link>
          ))}
        </div>
        <p className="text-[11px] text-t3">YTD；復華基金為本站收錄基金之等權平均；同類型平均為內部資料快照（非每日更新）。</p>
      </Section>
    </>
  );
}
