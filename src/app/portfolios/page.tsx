import { Suspense } from "react";
import Link from "next/link";
import { PageHead, Section } from "@/components/Card";
import ContactCta from "@/components/ContactCta";
import { getSettings } from "@/lib/settings";
import { loadAll, marketFromDisk } from "@/lib/data";
import { simulate } from "@/lib/engine/simulate";
import { validate } from "@/lib/engine/validate";
import { chgColor, fmt, fmtPct, ymd } from "@/lib/format";
import { alignLine, MODES, portfolioRun } from "@/lib/composite";
import { calcHref, mcCfg } from "@/lib/portfolios";
import { KIND_LABEL } from "@/lib/types";

export const metadata = { title: "推薦組合" };

const money = (v: number) => `NT$${fmt(v, 0)}`;
const addYears = (iso: string, n: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + n); return d.toISOString().slice(0, 10); };

/** 回測縮圖：實線＝市值、虛線＝累積投入（高度 56，無座標軸） */
function Thumb({ a, b, bDash }: { a: (number | null)[]; b: (number | null)[]; bDash?: boolean }) {
  const w = 300, h = 56;
  const all = [...a, ...b].filter((v): v is number => v != null);
  if (a.length < 2 || !all.length) return null;
  const lo = Math.min(...all), hi = Math.max(...all), r = hi - lo || 1;
  const d = (y: (number | null)[]) => y.map((v, i) => (v == null ? "" : `${i ? "L" : "M"}${((i / (y.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - lo) / r) * (h - 6)).toFixed(1)}`)).join("");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="block w-full" style={{ height: h }} aria-hidden>
      <path d={d(b)} fill="none" style={{ stroke: "var(--t3)" }} strokeWidth="1.2" strokeDasharray={bDash ? "4 3" : undefined} vectorEffect="non-scaling-stroke" />
      <path d={d(a)} fill="none" style={{ stroke: "var(--t1)" }} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function PortfoliosPage() {
  return <Suspense fallback={<div className="py-24 text-center text-xs text-t3">載入中…</div>}><PortfoliosBody /></Suspense>;
}

async function PortfoliosBody() {
  const { portfolios: raw } = await getSettings();
  const { rows, latestAsof } = loadAll();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const items = raw.items.filter((p) =>
    p.type === "dca" ? byId.has(p.fund) : byId.has(p.origin) && p.targets.every((t) => byId.has(t.fund)));

  const renderCard = (p: (typeof items)[number]) => {
          const last = latestAsof;
          let summary: React.ReactNode = null;
          let funds: { id: string; role: string }[] = [];
          let params = "";
          let thumb: React.ReactNode = null;
          if (p.type === "dca") {
            const mk = marketFromDisk([p.fund]);
            const fl = mk.firstIdx(p.fund);
            const start = addYears(last, -p.years);
            const spec = { type: "dca" as const, id: "dca", start: [start, mk.fund(p.fund).inception, fl >= 0 ? mk.cal.d[fl] : ""].reduce((a, b) => (a > b ? a : b)),
              fund: p.fund, amount: p.amount, days: p.days, feePct: 0, double: null, stop: null };
            const end = byId.get(p.fund)!.m.asof;
            const r = validate(spec, mk, end).length ? null : simulate([spec], end, mk);
            const st = r?.stats.dca;
            const n = r?.txns.filter((t) => t.tag === "debit" || t.tag === "debit2x").length ?? 0;
            funds = [{ id: p.fund, role: KIND_LABEL[byId.get(p.fund)!.kind] }];
            params = `每月 ${p.days.join("、")} 日各 ${money(p.amount)}（每月 ${money(p.amount * p.days.length)}）`;
            if (r && st && n > 0) {
              thumb = <Thumb a={r.total} b={r.invested} bDash />;
              summary = (
                <>
                  <div className="grid grid-cols-2 border-t border-line">
                    {([["累積投入", money(st.invested), undefined], ["期末資產", money(st.value), undefined], ["報酬率", fmtPct(st.ret), chgColor(st.ret)], ["年化 IRR", st.irr == null ? "—" : fmtPct(st.irr * 100), st.irr == null ? undefined : chgColor(st.irr)]] as [string, string, string | undefined][]).map(([k, v, c]) => (
                      <div key={k} className="border-b border-line py-2.5"><div className="text-[11px] text-t3">{k}</div><div className="num mt-0.5 text-[15px]" style={c ? { color: c } : undefined}>{v}</div></div>
                    ))}
                  </div>
                  <p className="text-[11px] text-t3">回測 {ymd(r.x[0])} → {ymd(r.x.at(-1))}，共 {n} 次扣款（實線＝資產、虛線＝累積投入）</p>
                </>
              );
            }
          } else {
            const cfg = mcCfg(p);
            const mk = marketFromDisk([cfg.origin, ...cfg.targets.map((t) => t.fund)]);
            const run = portfolioRun(mk, cfg, p.years, last, (id) => byId.get(id)!.m.asof, validate);
            const r = run?.res;
            const st = run && r ? r.stats[run.spec.id] : null;
            funds = [{ id: p.origin, role: `原始基金・${KIND_LABEL[byId.get(p.origin)!.kind]}` },
              ...p.targets.map((t, i) => ({ id: t.fund, role: `標的 ${i + 1}・${KIND_LABEL[byId.get(t.fund)!.kind]}` }))];
            const tpTxt = p.targets.map((t) => (t.tp == null ? "不停利" : `停利 ${t.tp}%`));
            params = `單筆 ${money(p.initial)} 入原始基金；每月 ${p.days.join("、")} 日依「${MODES.find((m) => m.id === p.mode)!.label}」轉申購${p.targets.map((t, i) => `${byId.get(t.fund)!.short} ${money(t.amount)}（${tpTxt[i]}）`).join("、")}`;
            if (run && r && st && r.txns.length) {
              const origin = run.comps.find((c) => c.key === "origin")!;
              thumb = <Thumb a={r.total} b={alignLine(r.x, origin)} bDash />;
              const rows = [{ n: "複合投資法", s: st }, ...run.comps.filter((c) => c.key !== "noStop").map((c) => ({ n: c.label, s: c.stat }))];
              summary = (
                <>
                  <table className="num w-full text-[12.5px]">
                    <thead><tr className="text-[11px] text-t3"><th className="py-1.5 text-left font-sans font-normal">策略</th><th className="py-1.5 text-right font-normal">報酬率</th><th className="py-1.5 text-right font-normal">最大回檔</th></tr></thead>
                    <tbody>
                      {rows.map((x) => (
                        <tr key={x.n} className="border-t border-line">
                          <td className="py-2 font-sans text-[13px] text-t1">{x.n}</td>
                          <td className="py-2 text-right" style={{ color: chgColor(x.s.ret) }}>{fmtPct(x.s.ret)}</td>
                          <td className="py-2 text-right text-t2">{fmt(x.s.mdd, 1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-[11px] text-t3">回測 {ymd(r.x[0])} → {ymd(r.x.at(-1))}{p.targets.some((t) => t.tp != null) ? `，停利 ${st.stops} 次` : ""}（實線＝複合投資法、虛線＝原始基金單筆）</p>
                </>
              );
            }
          }
          return (
            <article key={p.id} className="flex min-w-0 flex-col gap-3.5 border-t-2 border-t1 pt-4">
              <span className="text-xs font-bold tracking-[.2em] text-accent">{[p.type === "dca" ? "定時定額" : "母子基金", p.tag].filter((t, i, a) => t && a.indexOf(t) === i).join(" · ")}</span>
              <h3 className="serif text-2xl font-bold leading-snug">{p.name}</h3>
              <div className="flex flex-col">
                {funds.map((f) => (
                  <div key={f.id} className="flex items-baseline gap-3 border-b border-line py-2 text-sm">
                    <span className="w-[7.5em] shrink-0 text-[11px] text-t3">{f.role}</span>
                    <Link href={`/funds/${f.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{byId.get(f.id)!.short}</Link>
                    <span className="num text-[11px] text-t3">{byId.get(f.id)!.rr}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-t2">{params}</p>
              {thumb}
              {summary}
              <p className="text-[13px] leading-[1.75] text-t2">{p.reason}</p>
              <div className="mt-auto flex flex-wrap gap-2.5 pt-1">
                <Link href={calcHref(p)} className="btn btn-primary">用這個組合試算 →</Link>
                <ContactCta label="我想了解" className="btn btn-ghost" />
              </div>
            </article>
          );
  };

  // 兩個版面：複合投資法（母子基金）與定時定額，各自標題；沒有該類型的組合就不顯示該版面
  const sections = [
    { type: "mother-child", id: "composite", title: "複合投資法", sub: "原始基金先單筆投入，依約定日轉申購股票型標的，達停利點回流" },
    { type: "dca", id: "dca", title: "定時定額", sub: "每月固定日期投入同一檔基金，用時間分散進場成本" },
  ] as const;
  const shown = sections.filter((sec) => items.some((p) => p.type === sec.type));

  return (
    <>
      <PageHead eyebrow="PORTFOLIOS · 推薦組合" title="推薦組合"
        desc="我整理的基金搭配與投入方式。每個組合都附上歷史回測摘要，點「用這個組合試算」可直接帶入設定，再依自己的金額與期間調整。" />
      {shown.length > 1 && (
        <nav className="-mt-2 mb-8 flex flex-wrap gap-2" aria-label="組合類型">
          {shown.map((sec) => <a key={sec.id} href={`#${sec.id}`} className="chip">{sec.title}（{items.filter((p) => p.type === sec.type).length}）</a>)}
        </nav>
      )}
      {shown.map((sec) => (
        <div key={sec.id} id={sec.id} className="scroll-mt-6">
          <Section title={sec.title} sub={sec.sub}>
            <div className="grid gap-x-12 gap-y-12 [grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))]">
              {items.filter((p) => p.type === sec.type).map(renderCard)}
            </div>
          </Section>
        </div>
      ))}
      <p className="mt-10 max-w-3xl text-[11px] leading-relaxed text-t3">以上為歷史淨值回測（實際單位淨值、依表單規則逐日模擬，未計手續費與稅負），僅供參考，不代表未來績效，也不構成投資建議。回測區間不同結果會有明顯差異，請於試算頁調整期間與條件後綜合判斷。</p>
    </>
  );
}
