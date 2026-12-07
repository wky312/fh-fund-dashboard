"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { CalcFund } from "../DcaCalc";
import { EventHeadline, ViewTriple, type EventViewRow } from "./EventViews";
import { toLite, yr } from "./parts";
import { EVENTS } from "@/config/events";
import type { Market } from "@/lib/engine/market";
import type { ContractSpec } from "@/lib/engine/specs";
import { eventsHref } from "@/lib/portfolios";
import { runEvents } from "@/lib/scenarios/events";

const monthsBetween = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + (Number(b.slice(5, 7)) - Number(a.slice(5, 7)));

/** 各試算頁底部的「歷史事件」精簡摘要：主要事件一律全列（高點日進場），細節在完整分析頁 */
export default function ScenarioSummary({ contracts, market, funds, latestAsof }: { contracts: ContractSpec[]; market: Market; funds: CalcFund[]; latestAsof: string }) {
  const lite = useMemo(() => Object.fromEntries(funds.map((f) => [f.id, toLite(f)])), [funds]);
  const rows = useMemo(() => runEvents({ market, contracts, events: EVENTS.filter((e) => e.kind === "major"), latest: latestAsof, funds: lite }), [market, contracts, lite, latestAsof]);
  const href = eventsHref(contracts);

  const viewRows: EventViewRow[] = useMemo(() => rows.map((r) => {
    const m = r.metrics;
    const h = (mo: number) => m?.horizons.find((x) => x.months === mo)?.ret ?? null;
    return {
      id: r.ev.id, label: r.ev.short, status: r.status,
      note: r.status === "nodata" ? `${r.missing[0] ? yr(r.missing[0].navStart) : "—"} 年成立，無數據` : r.status === "invalid" ? "無法試算" : "",
      ongoing: r.win.ongoing,
      worst: m?.worst ?? null, worstGain: m?.worstGain ?? null, investedAtWorst: m?.investedAtWorst ?? null,
      worstMonths: m ? Math.max(0, monthsBetween(r.win.start, m.worstDate)) : null,
      recovered: m?.recovered ?? false, recoverMonths: m?.recoverMonths ?? null,
      observedMonths: Math.max(0, Math.min(60, monthsBetween(r.win.start, latestAsof))),
      r12: h(12), r36: h(36), r60: h(60),
      irr36: m?.horizons.find((x) => x.months === 36)?.irr ?? null, irr60: m?.horizons.find((x) => x.months === 60)?.irr ?? null,
      since: m?.sinceEntry ? { months: m.sinceEntry.months, ret: m.sinceEntry.ret, irr: m.sinceEntry.irr } : null,
    };
  }), [rows, latestAsof]);

  return (
    <section id="scenarios" className="flex scroll-mt-6 flex-col gap-3 border-t-2 border-t1 pt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className="serif text-[22px] font-black">歷史事件表現</h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-t3">
            把這組設定放回過去的大事件，各事件都從高點日同時投入（刻意不挑進場時點）。每個事件列出最深虧損、多久回本，以及進場後 3 年、5 年或至今的報酬與年化。完整分析頁可選擇提早或延後進場，也能點進單一事件看細節。
          </p>
        </div>
        <Link href={href} className="text-sm font-medium text-accent">看完整歷史事件分析 →</Link>
      </div>

      <div className="flex flex-col gap-3">
        <EventHeadline rows={viewRows} />
        <ViewTriple rows={viewRows} />
      </div>
      <p className="text-[11px] leading-relaxed text-t3">歷史回測不代表未來績效，也不構成投資建議。事件日期為近似值；基金成立前的事件不做推算。</p>
    </section>
  );
}
