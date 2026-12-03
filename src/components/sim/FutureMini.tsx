"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { CalcFund } from "../DcaCalc";
import { toLite } from "./parts";
import { prob, wan } from "./simFormat";
import { toFundInfo, type FundInfo } from "@/lib/engine/market";
import type { ContractSpec } from "@/lib/engine/specs";
import { DOWN, fmt } from "@/lib/format";
import { fundsOf } from "@/lib/portfolioPools";
import type { SimSummary } from "@/lib/sim/aggregate";
import { DEFAULT_SIM } from "@/lib/sim/job";
import { useBootstrap } from "@/lib/sim/useBootstrap";

const N_MINI = 1000;

/** 推薦組合卡片內的「未來情境」小摘要：按下才跑（500 個情境、10 年、保守假設），完整版在組合試算頁 */
export default function FutureMini({ contracts, funds, latestAsof, href }: { contracts: ContractSpec[]; funds: CalcFund[]; latestAsof: string; href: string }) {
  const { state, run } = useBootstrap();
  const lite = useMemo(() => Object.fromEntries(funds.map((f) => [f.id, toLite(f)])), [funds]);
  const infos = useMemo(() => {
    const o: Record<string, FundInfo> = {};
    for (const f of funds) { const i = toFundInfo(f); if (i) o[f.id] = i; }
    return o;
  }, [funds]);
  const ids = useMemo(() => [...new Set(contracts.flatMap(fundsOf))], [contracts]);
  const missing = ids.some((id) => !infos[id]);
  const go = () => run({ contracts, ids, infos, funds: lite, latest: latestAsof, settings: DEFAULT_SIM, paths: N_MINI });
  const Y = DEFAULT_SIM.y;
  return (
    <div className="flex flex-col gap-1.5 border-t border-line pt-3">
      <h4 className="text-xs font-bold text-t1">未來情境模擬（非預測）</h4>
      {state.status === "idle" && (
        <>
          <p className="text-[11px] leading-relaxed text-t3">用這組基金的真實歷史漲跌隨機重組 {N_MINI} 種未來 {Y} 年走勢，先看低於本金的機率與可能的跌幅。</p>
          {missing ? <p className="text-[11px] text-t3">組合內有基金不提供試算，無法模擬。</p>
            : <button type="button" className="btn btn-ghost !min-h-[36px] self-start !px-4 !text-[13px]" onClick={go}>模擬未來 {Y} 年</button>}
        </>
      )}
      {(state.status === "loading" || state.status === "running") && (
        <p className="num text-[11px] text-t3">模擬中… {state.status === "running" ? `${state.done} / ${state.total}` : ""}</p>
      )}
      {state.status === "error" && <p className="text-[11px] text-t3">{state.message}</p>}
      {state.status === "blocked" && <p className="text-[11px] leading-relaxed text-t3">組合內基金共同歷史約 {state.adequacy.years.toFixed(1)} 年，不足 3 年，暫不提供未來情境模擬。</p>}
      {state.status === "done" && (
        <>
          <MiniFan s={state.summary} />
          <p className="text-[12.5px] leading-relaxed text-t2">
            {fmt(state.summary.n, 0)} 個情境中約 <b style={{ color: DOWN }}>{prob(state.summary.pLoss)}</b> 在 {Y} 年後低於投入本金；
            <b style={{ color: DOWN }}>{prob(state.summary.pMdd30)}</b> 的情境淨值曾從高點下跌 30% 以上；中位數情境帳面最多曾虧 <b style={{ color: DOWN }}>{wan(-state.summary.worst.amtP50)}</b>。
            {Y} 年後資產：較差的 1/10 低於 <b className="text-t1">{wan(state.summary.finalP10)}</b>，中間一半 <b className="text-t1">{wan(state.summary.final.p25)}～{wan(state.summary.final.p75)}</b>（投入 {wan(state.summary.final.invested)}）。
          </p>
          <p className="text-[11px] leading-relaxed text-t2">以歷史報酬隨機重組之模擬，非預測，不代表未來績效，亦不保證最低收益；報酬假設為歷史平均之一半，未計費用及稅負。投資有風險，可能損失本金。</p>
          <p className="text-[11px] text-t3">扇形＝5%–95% 與 25%–75% 情境，虛線＝累積投入。{state.adequacy.level === "warn" && "共同歷史不足 5 年，極端風險可能被低估。"}</p>
        </>
      )}
      <Link href={href} className="text-sm text-accent">看完整未來情境模擬 →</Link>
    </div>
  );
}

function MiniFan({ s }: { s: SimSummary }) {
  const w = 300, h = 64;
  const all = [...s.bands.p5, ...s.bands.p95, ...s.invested];
  const lo = Math.min(...all), hi = Math.max(...all), r = hi - lo || 1;
  const n = s.months.length;
  const X = (i: number) => ((i / (n - 1)) * w).toFixed(1);
  const Yv = (v: number) => (h - 3 - ((v - lo) / r) * (h - 6)).toFixed(1);
  const line = (y: number[]) => y.map((v, i) => `${i ? "L" : "M"}${X(i)},${Yv(v)}`).join("");
  const area = (a: number[], b: number[]) => `${line(a)}${[...b].reverse().map((v, k) => `L${X(n - 1 - k)},${Yv(v)}`).join("")}Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="block w-full" style={{ height: h }} aria-hidden>
      <path d={area(s.bands.p95, s.bands.p5)} style={{ fill: "var(--accent)" }} opacity="0.13" />
      <path d={area(s.bands.p75, s.bands.p25)} style={{ fill: "var(--accent)" }} opacity="0.22" />
      <path d={line(s.invested)} fill="none" style={{ stroke: "var(--t3)" }} strokeWidth="1.2" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
      <path d={line(s.bands.p50)} fill="none" style={{ stroke: "var(--accent)" }} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
