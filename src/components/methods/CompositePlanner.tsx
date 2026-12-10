"use client";

import Link from "next/link";
import { useState } from "react";
import ContactCta from "../ContactCta";
import NumInput from "../NumInput";
import PlanList from "./PlanList";
import { money } from "./MethodShell";
import { COMPOSITE_MONTHS, COMPOSITE_PRESETS, COMPOSITE_TP, compositeHref, compositePlan } from "@/lib/methods";
import type { CompositeOpt } from "@/lib/methodFunds";

/** 複合投資法設定產生器：輸入總資金 → 1 母基金＋1～2 檔子基金、每月轉入多少；一鍵帶入試算 */
export default function CompositePlanner({ options }: { options: CompositeOpt[] }) {
  const [pick, setPick] = useState(options[0]?.id ?? "");
  const [raw, setRaw] = useState(1000000);
  const [n, setN] = useState<1 | 2>(1);
  const opt = options.find((o) => o.id === pick) ?? options[0];
  if (!opt) return <p className="border-2 border-t1 p-5 text-sm text-t2">推薦組合準備中，請先聯絡我了解。</p>;
  const nT = (Math.min(n, opt.targets.length) as 1 | 2);
  const plan = compositePlan(raw, nT);
  const targets = opt.targets.slice(0, nT);
  return (
    <div className="flex flex-col gap-5 border-2 border-t1 p-5 md:p-7">
      <div className="flex flex-col gap-3">
        <span className="text-sm font-medium">手上這筆資金有多少？</span>
        <div className="chip-row">
          {COMPOSITE_PRESETS.map((a) => (
            <button key={a} type="button" className="chip" aria-pressed={raw === a} onClick={() => setRaw(a)}>{(a / 10000).toLocaleString("en-US")} 萬</button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-t2">
          或自己輸入 <NumInput value={raw} onChange={setRaw} ariaLabel="總資金" className="inp num !w-40" /> 元
        </label>
        {!plan.ok && <p className="text-xs text-up" role="alert">{plan.reason}</p>}
      </div>
      {options.length > 1 && (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">選一組搭配</span>
          <div className="chip-row">
            {options.map((o) => <button key={o.id} type="button" className="chip" aria-pressed={pick === o.id} onClick={() => setPick(o.id)}>{o.name}</button>)}
          </div>
        </div>
      )}
      {opt.targets.length > 1 && (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">子基金幾檔？</span>
          <div className="chip-row">
            <button type="button" className="chip" aria-pressed={nT === 1} onClick={() => setN(1)}>1 檔（最簡單）</button>
            <button type="button" className="chip" aria-pressed={nT === 2} onClick={() => setN(2)}>2 檔</button>
          </div>
        </div>
      )}
      <PlanList rows={[
        { k: "買什麼", v: <>母基金 1 檔：<Link href={`/funds/${opt.origin.id}`} className="underline underline-offset-4">{opt.origin.short}</Link><br />
          子基金 {nT} 檔：{targets.map((t, i) => <span key={t.id}>{i > 0 && "、"}<Link href={`/funds/${t.id}`} className="underline underline-offset-4">{t.short}</Link></span>)}</>,
          note: `母基金：${opt.origin.kind}；子基金：${targets[0].kind}` },
        { k: "第一步投入", v: plan.ok ? `${money(plan.initial)}，一次全部放進母基金` : "—" },
        { k: "每月轉到子基金", v: plan.ok ? `共 ${money(plan.monthly)}${nT > 1 ? `（${targets.map((t, i) => `${t.short} ${plan.amounts[i].toLocaleString("en-US")}`).join("、")}）` : ""}` : "—",
          note: plan.ok ? `每月 1 號轉，約 ${COMPOSITE_MONTHS} 個月轉完` : undefined },
        { k: "賺了怎麼辦", v: `子基金賺到 ${COMPOSITE_TP}%，自動賣出、錢回母基金`, note: "回到母基金後，每月轉入照常，再開始下一輪" },
        { k: "進階設定", v: "先都不設", note: "加強型（跌深多轉一倍）、停利點等，熟悉後再到試算頁調整" },
      ]} />
      <div className="flex flex-wrap gap-2.5">
        {plan.ok
          ? <Link href={compositeHref(opt.origin.id, targets.map((t) => t.id), plan)} className="btn btn-primary">用這組設定看歷史試算 →</Link>
          : <span className="btn btn-primary opacity-40" aria-disabled>用這組設定看歷史試算 →</span>}
        <ContactCta label="我想開始投資" className="btn btn-ghost" />
      </div>
    </div>
  );
}
