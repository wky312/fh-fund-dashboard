import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/Card";
import EventsWorkbench from "@/components/sim/EventsWorkbench";
import { EVENTS } from "@/config/events";
import { loadCalcFunds } from "@/lib/calcFunds";
import { encodePortfolio } from "@/lib/engine/specs";
import { ymd } from "@/lib/format";
import { portfolioToSpecs } from "@/lib/portfolios";
import { getSettings } from "@/lib/settings";

export function generateStaticParams() {
  return EVENTS.filter((e) => e.show).map((e) => ({ eventId: e.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const ev = EVENTS.find((e) => e.id === eventId);
  return { title: ev ? `${ev.label}｜歷史事件分析` : "歷史事件分析" };
}

const addYears = (iso: string, n: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + n); return d.toISOString().slice(0, 10); };

export default function EventPage(props: { params: Promise<{ eventId: string }> }) {
  return <Suspense fallback={<div className="py-24 text-center text-xs text-t3">載入中…</div>}><Body {...props} /></Suspense>;
}

async function Body({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const ev = EVENTS.find((e) => e.id === eventId && e.show);
  if (!ev) notFound();
  const { portfolios } = await getSettings();
  const { rows, latestAsof, toFund, funds: metas } = loadCalcFunds();
  const funds = rows.filter((r) => !r.isEtf && r.m && metas[r.id].settle_days != null).map(toFund);
  const ok = new Set(funds.map((f) => f.id));
  const presets = portfolios.items
    .filter((p) => (p.type === "dca" ? ok.has(p.fund) : ok.has(p.origin) && p.targets.every((t) => ok.has(t.fund))))
    .map((p) => ({ id: p.id, name: p.name, tag: p.tag, p: encodePortfolio({ contracts: portfolioToSpecs(p, addYears(latestAsof, -p.years)) }) }));
  return (
    <>
      <PageHead eyebrow="EVENTS · 歷史事件分析" title="歷史事件分析" desc={`單一事件的完整走勢與進場時點比較 · 淨值資料至 ${ymd(latestAsof)}`} />
      <Suspense fallback={<div className="py-16 text-center text-xs text-t3">載入中…</div>}>
        <EventsWorkbench funds={funds} latestAsof={latestAsof} presets={presets} eventId={eventId} />
      </Suspense>
    </>
  );
}
