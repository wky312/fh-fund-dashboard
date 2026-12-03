import { Suspense } from "react";
import { PageHead } from "@/components/Card";
import EventsWorkbench from "@/components/sim/EventsWorkbench";
import { loadCalcFunds } from "@/lib/calcFunds";
import { encodePortfolio } from "@/lib/engine/specs";
import { ymd } from "@/lib/format";
import { portfolioToSpecs } from "@/lib/portfolios";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "歷史事件分析" };

const addYears = (iso: string, n: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + n); return d.toISOString().slice(0, 10); };

export default function EventsPage() {
  return <Suspense fallback={<div className="py-24 text-center text-xs text-t3">載入中…</div>}><Body /></Suspense>;
}

async function Body() {
  const { portfolios } = await getSettings();
  const { rows, latestAsof, toFund, funds: metas } = loadCalcFunds();
  const funds = rows.filter((r) => !r.isEtf && r.m && metas[r.id].settle_days != null).map(toFund);
  const ok = new Set(funds.map((f) => f.id));
  const presets = portfolios.items
    .filter((p) => (p.type === "dca" ? ok.has(p.fund) : ok.has(p.origin) && p.targets.every((t) => ok.has(t.fund))))
    .map((p) => ({ id: p.id, name: p.name, tag: p.tag, p: encodePortfolio({ contracts: portfolioToSpecs(p, addYears(latestAsof, -p.years)) }) }));
  return (
    <>
      <PageHead eyebrow="EVENTS · 歷史事件分析" title="歷史事件分析"
        desc={`把組合放回網路泡沫、金融海嘯、疫情等大事件：最深虧損多少、哪一天回本、進場後 1 個月到 10 年的狀況，也能比較提早進場的差異。 · 淨值資料至 ${ymd(latestAsof)}`} />
      <Suspense fallback={<div className="py-16 text-center text-xs text-t3">載入中…</div>}>
        <EventsWorkbench funds={funds} latestAsof={latestAsof} presets={presets} />
      </Suspense>
    </>
  );
}
