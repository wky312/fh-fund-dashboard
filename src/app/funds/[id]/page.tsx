import Link from "next/link";
import { notFound } from "next/navigation";
import Bars from "@/components/Bars";
import Card, { Section } from "@/components/Card";
import ContactCta from "@/components/ContactCta";
import FundCharts from "@/components/FundCharts";
import { loadAll, loadNav } from "@/lib/data";
import { chgColor, fmt, fmtPct, md, mn, yi, ymd } from "@/lib/format";

export function generateStaticParams() {
  return loadAll().rows.map((r) => ({ id: r.id }));
}

export async function generateMetadata({ params }: PageProps<"/funds/[id]">) {
  const { id } = await params;
  const r = loadAll().rows.find((x) => x.id === id);
  return { title: r ? r.name : "基金" };
}

/** 近 800 筆逐日保留，更早的每 5 筆取 1，控制傳給瀏覽器的資料量 */
function sample<T>(arr: T[]): T[] {
  const keep = 800;
  if (arr.length <= keep * 1.5) return arr;
  const head = arr.slice(0, arr.length - keep).filter((_, k) => k % 5 === 0);
  return [...head, ...arr.slice(arr.length - keep)];
}

export default async function FundPage({ params }: PageProps<"/funds/[id]">) {
  const { id } = await params;
  const all = loadAll();
  const r = all.rows.find((x) => x.id === id);
  if (!r) notFound();
  const meta = all.funds[id];
  const g = all.groups[r.groupIdx];
  const nav = loadNav(id);
  const m = r.m;
  const peer = g.peer?.avg;
  const mgr = meta.manager?.map((x) => x.name).filter(Boolean).join("、");
  const ytdPeriods = [
    { label: "一週", v: m.w1, peer: peer?.w1 }, { label: "一個月", v: m.m1, peer: peer?.m1 }, { label: "三個月", v: m.m3, peer: peer?.m3 },
    { label: "YTD", v: m.ytd, peer: peer?.ytd }, { label: "一年", v: m.y1, peer: peer?.y1 }, { label: "兩年", v: m.y2, peer: peer?.y2 },
  ];
  const years = Object.entries(m.years).sort((a, b) => Number(b[0]) - Number(a[0]));
  const stats: [string, string][] = [
    ["風險等級", meta.rr ?? "—"], ["計價幣別", meta.ccy ?? "—"], ["成立日", meta.inception],
    ["經理費", meta.mgmt_fee ?? "—"], ["保管費", meta.custody_fee ?? "—"], ["基金經理人", mgr || "—"],
    ["成立以來年化", fmtPct(m.cagr ?? null)], ["近一年年化波動", m.vol == null ? "—" : `${fmt(m.vol, 1)}%`],
    ["最高淨值", `${fmt(m.high_nav)}（${ymd(m.high_date)}）`], ["高點至今", fmtPct(m.dd_from_high)],
    ...(r.scale ? ([[`規模（公會 ${r.scale.ym.slice(0, 4)}/${r.scale.ym.slice(4)}）`, `${yi(r.scale.scale_twd)} 億`], ["單位數", `${mn(r.scale.units)} 百萬`]] as [string, string][]) : []),
  ];

  return (
    <>
      <div className="mb-1 text-xs text-t3"><Link href="/funds" className="hover:text-t1">基金總覽</Link> / {r.section}{g.label !== r.section ? ` / ${g.label}` : ""}</div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-t1 sm:text-2xl">{r.name}</h1>
          <div className="mt-2 flex items-baseline gap-3 font-mono">
            <span className="text-3xl text-t1">{fmt(m.nav)}</span>
            <span className="text-sm" style={{ color: chgColor(m.chg_pct) }}>{fmtPct(m.chg_pct)}</span>
            <span className="text-xs text-t3">淨值日 {ymd(m.asof)}</span>
          </div>
        </div>
        <div className="flex gap-2 text-sm">
          <ContactCta label="我想了解這檔基金" className="rounded-md bg-[#06C755] px-4 py-2 font-semibold text-white hover:brightness-110" />
          <Link href={`/calc/dca?fund=${id}`} className="rounded-md border border-line2 px-4 py-2 text-t1 hover:bg-row">定期定額試算</Link>
          {meta.code && <a href={`https://fhactiveetf.vercel.app/?tab=summary&etf=${meta.code}`} target="_blank" rel="noopener noreferrer" className="rounded-md border border-line2 px-4 py-2 text-t1 hover:bg-row">看持股分析 ↗</a>}
        </div>
      </div>

      <Section title="淨值與風險">
        <FundCharts d={sample(nav.d)} n={sample(nav.n)} i={sample(nav.i)} />
      </Section>

      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        <Card title="區間報酬" sub={peer ? `虛線 = 同類型平均（${g.label}，${g.peer!.n} 檔，內部快照 ${md(g.peer!.asof)}）` : "還原（含息）報酬"}>
          <Bars items={ytdPeriods} labelW={56} />
        </Card>
        <Card title="年度報酬" sub="當年度還原報酬">
          {years.length ? <Bars items={years.map(([y, v]) => ({ label: `${y}`, v }))} labelW={56} /> : <span className="text-xs text-t3">成立未滿一個完整年度</span>}
        </Card>
      </div>

      <Section title="基本資料">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-line sm:grid-cols-3 lg:grid-cols-4">
          {stats.map(([k, v]) => (
            <div key={k} className="bg-card-bg px-4 py-3">
              <div className="text-[11px] text-t3">{k}</div>
              <div className="mt-0.5 font-mono text-[13px] text-t1">{v}</div>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
