"use client";

import Link from "next/link";
import { useState } from "react";
import ContactCta from "../ContactCta";
import NumInput from "../NumInput";
import PlanList from "./PlanList";
import { money } from "./MethodShell";
import { DCA_MIN, DCA_PRESETS, dcaHref, dcaPlan } from "@/lib/methods";
import type { FundOpt } from "@/lib/methodFunds";

/** 定時定額設定產生器：輸入每月金額 → 買哪一檔、扣多少、哪一天；一鍵帶入試算 */
export default function DcaPlanner({ funds }: { funds: FundOpt[] }) {
  const [fundId, setFundId] = useState(funds[0]?.id ?? "");
  const [raw, setRaw] = useState(5000);
  const fund = funds.find((f) => f.id === fundId) ?? funds[0];
  const plan = dcaPlan(raw);
  if (!fund) return null;
  return (
    <div className="flex flex-col gap-5 border-2 border-t1 p-5 md:p-7">
      <div className="flex flex-col gap-3">
        <span className="text-sm font-medium">每月想投入多少？</span>
        <div className="chip-row">
          {DCA_PRESETS.map((a) => (
            <button key={a} type="button" className="chip" aria-pressed={raw === a} onClick={() => setRaw(a)}>{a.toLocaleString("en-US")}</button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-t2">
          或自己輸入 <NumInput value={raw} onChange={setRaw} ariaLabel="每月投入金額" className="inp num !w-36" /> 元
        </label>
        {!plan && <p className="text-xs text-up" role="alert">每月最少 {DCA_MIN.toLocaleString("en-US")} 元，以 1,000 元為單位。</p>}
      </div>
      {funds.length > 1 && (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">選一檔基金</span>
          <div className="chip-row">
            {funds.map((f) => <button key={f.id} type="button" className="chip" aria-pressed={fundId === f.id} onClick={() => setFundId(f.id)}>{f.short}</button>)}
          </div>
        </div>
      )}
      <PlanList rows={[
        { k: "買什麼", v: <>1 檔：<Link href={`/funds/${fund.id}`} className="underline underline-offset-4">{fund.short}</Link></>, note: `${fund.kind}・風險等級 ${fund.rr}` },
        { k: "每月買多少", v: plan ? money(plan.amount) : "—", note: plan ? `一年共投入 ${money(plan.perYear)}` : undefined },
        { k: "哪一天扣款", v: "每月 1 號", note: "遇假日順延到下一個營業日" },
        { k: "進階設定", v: "先都不設", note: "加倍扣款、停利都先不用，熟悉後再到試算頁調整" },
      ]} />
      <div className="flex flex-wrap gap-2.5">
        {plan
          ? <Link href={dcaHref(fund.id, plan.amount)} className="btn btn-primary">用這組設定看歷史試算 →</Link>
          : <span className="btn btn-primary opacity-40" aria-disabled>用這組設定看歷史試算 →</span>}
        <ContactCta label="我想開始扣款" className="btn btn-ghost" />
      </div>
    </div>
  );
}
