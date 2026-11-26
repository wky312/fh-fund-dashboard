import Link from "next/link";
import Card from "@/components/Card";
import ContactCta from "@/components/ContactCta";
import raw from "@/config/portfolios.json";
import { simulate } from "@/lib/dca";
import { loadAll, loadNav } from "@/lib/data";
import { chgColor, fmt, fmtPct, ymd } from "@/lib/format";
import { simulateMotherChild } from "@/lib/mother-child";
import { calcHref, type Portfolio } from "@/lib/portfolios";
import { KIND_LABEL } from "@/lib/types";

export const metadata = { title: "推薦組合" };

const money = (v: number) => `NT$${fmt(v, 0)}`;
const addYears = (iso: string, n: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + n); return d.toISOString().slice(0, 10); };

export default function PortfoliosPage() {
  const { rows, latestAsof } = loadAll();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const items = (raw.items as Portfolio[]).filter((p) =>
    p.type === "dca" ? byId.has(p.fund) : byId.has(p.mother) && byId.has(p.child));

  return (
    <>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-t1">推薦組合</h1>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-t2">
          我整理的基金搭配與投入方式。每個組合都附上歷史回測摘要，點「用這個組合試算」可直接帶入設定，再依自己的金額與期間調整。
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((p) => {
          const last = latestAsof;
          const start = addYears(last, -p.years);
          let summary: React.ReactNode = null;
          let funds: { id: string; role: string }[] = [];
          let params = "";
          if (p.type === "dca") {
            const r = simulate(loadNav(p.fund), { amount: p.amount, days: p.days, start, end: last, feePct: 0 });
            funds = [{ id: p.fund, role: KIND_LABEL[byId.get(p.fund)!.kind] }];
            params = `每月 ${p.days.join("、")} 日各 ${money(p.amount)}（每月 ${money(p.amount * p.days.length)}）`;
            summary = r && (
              <div className="grid grid-cols-4 gap-px overflow-hidden rounded-md border border-line bg-line font-mono text-[12px]">
                {([["累積投入", money(r.invested)], ["期末市值", money(r.value)], ["報酬率", fmtPct(r.ret), r.ret], ["年化 (IRR)", r.irr == null ? "—" : fmtPct(r.irr * 100), r.irr]] as [string, string, number | null | undefined][]).map(([k, v, c]) => (
                  <div key={k} className="bg-card-bg px-2.5 py-2"><div className="font-sans text-[10.5px] text-t3">{k}</div><div className="mt-0.5 text-t1" style={c != null ? { color: chgColor(c) } : undefined}>{v}</div></div>
                ))}
              </div>
            );
            summary = <>{summary}{r && <p className="text-[11px] text-t3">回測 {ymd(r.first)} → {ymd(r.last)}，共 {r.n} 次扣款</p>}</>;
          } else {
            const r = simulateMotherChild(loadNav(p.mother), loadNav(p.child), { initial: p.initial, perTransfer: p.per, days: p.days, start, end: last, stopProfitPct: p.tp, feePct: 0 });
            funds = [{ id: p.mother, role: `母基金・${KIND_LABEL[byId.get(p.mother)!.kind]}` }, { id: p.child, role: `子基金・${KIND_LABEL[byId.get(p.child)!.kind]}` }];
            params = `單筆 ${money(p.initial)} 入母基金；每月 ${p.days.join("、")} 日各轉 ${money(p.per)} 入子基金；${p.tp == null ? "不停利" : `停利 ${p.tp}%`}`;
            summary = r && (
              <>
                <table className="w-full font-mono text-[12px] tabular-nums">
                  <thead><tr className="text-[10.5px] text-t3"><th className="py-1 text-left font-sans font-normal">策略</th><th className="py-1 text-right font-normal">報酬率</th><th className="py-1 text-right font-normal">最大回檔</th></tr></thead>
                  <tbody>
                    {r.stats.filter((s) => s.key !== "noStop").map((s) => (
                      <tr key={s.key} className="border-t border-line">
                        <td className="py-1.5 font-sans text-t1">{s.label}</td>
                        <td className="py-1.5 text-right" style={{ color: chgColor(s.ret) }}>{fmtPct(s.ret)}</td>
                        <td className="py-1.5 text-right text-t2">{fmt(s.mdd, 1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[11px] text-t3">回測 {ymd(r.first)} → {ymd(r.last)}{p.tp != null ? `，停利 ${r.stops.length} 次` : ""}</p>
              </>
            );
          }
          return (
            <Card key={p.id} className="!gap-3.5">
              <div className="flex items-start justify-between gap-2">
                <span className="rounded border border-line2 px-1.5 py-0.5 text-[11px] text-t2">{p.tag}</span>
              </div>
              <h2 className="text-[16px] font-semibold leading-snug text-t1">{p.name}</h2>
              <div className="flex flex-col gap-1">
                {funds.map((f) => (
                  <div key={f.id} className="flex items-center gap-2 text-sm">
                    <span className="w-24 shrink-0 text-[11px] text-t3">{f.role}</span>
                    <Link href={`/funds/${f.id}`} className="text-t1 hover:underline">{byId.get(f.id)!.short}</Link>
                    <span className="font-mono text-[11px] text-t3">{byId.get(f.id)!.rr}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-t2">{params}</p>
              {summary}
              <p className="text-xs leading-relaxed text-t2">{p.reason}</p>
              <div className="mt-auto flex flex-wrap gap-2 pt-1 text-sm">
                <Link href={calcHref(p)} className="rounded-md bg-row px-4 py-2 text-t1 hover:bg-line2">用這個組合試算 →</Link>
                <ContactCta label="我想了解" className="rounded-md bg-[#06C755] px-4 py-2 font-semibold text-white hover:brightness-110" />
              </div>
            </Card>
          );
        })}
      </div>
      <p className="mt-6 text-[11px] leading-relaxed text-t3">以上為歷史淨值回測（還原淨值、未計手續費與稅負），僅供參考，不代表未來績效，也不構成投資建議。回測區間不同結果會有明顯差異，請於試算頁調整期間與條件後綜合判斷。</p>
    </>
  );
}
