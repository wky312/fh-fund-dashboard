"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { CalcFund } from "../DcaCalc";
import EventBars from "./EventBars";
import { toLite, yr } from "./parts";
import { EVENTS } from "@/config/events";
import type { Market } from "@/lib/engine/market";
import type { ContractSpec } from "@/lib/engine/specs";
import { eventsHref } from "@/lib/portfolios";
import { runEvents } from "@/lib/scenarios/events";
import { recoverShort } from "@/lib/scenarios/format";

/** 各試算頁底部的「歷史事件」精簡摘要：主要事件一律全列（高點日進場），細節在完整分析頁 */
export default function ScenarioSummary({ contracts, market, funds, latestAsof }: { contracts: ContractSpec[]; market: Market; funds: CalcFund[]; latestAsof: string }) {
  const lite = useMemo(() => Object.fromEntries(funds.map((f) => [f.id, toLite(f)])), [funds]);
  const rows = useMemo(() => runEvents({ market, contracts, events: EVENTS.filter((e) => e.kind === "major"), latest: latestAsof, funds: lite }), [market, contracts, lite, latestAsof]);
  const href = eventsHref(contracts);
  return (
    <section id="scenarios" className="flex scroll-mt-6 flex-col gap-3 border-t-2 border-t1 pt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className="serif text-[22px] font-black">歷史事件表現</h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-t3">
            把這組設定放回過去的大事件：各主要事件從高點日同時投入，長條是事件期間最深帳面虧損，下方有實際金額、多久回本，以及進場後 3、5 年的結果（哪一天回本請看完整分析）。可選擇提早或延後進場，也能點進單一事件看細節。
          </p>
        </div>
        <Link href={href} className="text-sm font-medium text-accent">看完整歷史事件分析 →</Link>
      </div>
      <EventBars rows={rows.map((r) => ({
        id: r.ev.id, label: r.ev.short,
        recover: r.status === "nodata" ? `${r.missing[0] ? yr(r.missing[0].navStart) : "—"} 年成立，無數據` : r.status === "invalid" ? "無法試算"
          : recoverShort({ ongoing: r.win.ongoing, recovered: r.metrics!.recovered, recoverMonths: r.metrics!.recoverMonths }),
        worst: r.metrics?.worst ?? null, worstGain: r.metrics?.worstGain ?? null, investedAtWorst: r.metrics?.investedAtWorst ?? null,
        r36: r.metrics?.horizons.find((h) => h.months === 36)?.ret ?? null, r60: r.metrics?.horizons.find((h) => h.months === 60)?.ret ?? null,
      }))} />
      <p className="text-[11px] leading-relaxed text-t3">歷史回測不代表未來績效，也不構成投資建議。事件日期為近似值；基金成立前的事件不做推算。</p>
    </section>
  );
}
