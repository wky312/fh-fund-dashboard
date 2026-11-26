"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Card from "./Card";
import ContactCta from "./ContactCta";
import LineChart from "./LineChart";
import { simulate } from "@/lib/dca";
import type { NavSeries } from "@/lib/types";
import { chgColor, fmt, fmtPct, ymd } from "@/lib/format";

export type CalcFund = { id: string; short: string; section: string; ccy: string | null };

const unit = (ccy: string | null) => (!ccy || ccy === "新臺幣" ? "NT$" : ccy === "美元" ? "US$" : ccy === "人民幣" ? "CN¥" : ccy === "南非幣" ? "ZAR " : "");
const money = (v: number, u: string) => `${u}${fmt(v, 0)}`;
const wan = (v: number) => (Math.abs(v) >= 1e8 ? `${fmt(v / 1e8, 2)}億` : Math.abs(v) >= 1e4 ? `${fmt(v / 1e4, 0)}萬` : fmt(v, 0));
const addYears = (iso: string, n: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + n); return d.toISOString().slice(0, 10); };

const PRESETS = [{ k: "1Y", y: 1 }, { k: "3Y", y: 3 }, { k: "5Y", y: 5 }, { k: "10Y", y: 10 }, { k: "成立以來", y: 0 }] as const;

export default function DcaCalc({ funds, latestAsof }: { funds: CalcFund[]; latestAsof: string }) {
  const sp = useSearchParams();
  const initial = funds.find((f) => f.id === sp.get("fund"))?.id ?? funds.find((f) => f.id === "03")?.id ?? funds[0].id;
  const [fundId, setFundId] = useState(initial);
  const [amount, setAmount] = useState(10000);
  const [days, setDays] = useState<number[]>([6]);
  const [feePct, setFeePct] = useState(0);
  const [start, setStart] = useState(addYears(latestAsof, -5));
  const [end, setEnd] = useState(latestAsof);
  const [showLump, setShowLump] = useState(true);
  const [navs, setNavs] = useState<Record<string, NavSeries>>({});
  const [failed, setFailed] = useState<string | null>(null);

  const nav = navs[fundId];
  useEffect(() => {
    if (navs[fundId]) return;
    let live = true;
    fetch(`/data/nav/${fundId}.json`).then((r) => r.json() as Promise<NavSeries>)
      .then((n) => { if (live) setNavs((p) => ({ ...p, [fundId]: n })); })
      .catch(() => { if (live) setFailed(fundId); });
    return () => { live = false; };
  }, [fundId, navs]);

  const fund = funds.find((f) => f.id === fundId)!;
  const u = unit(fund.ccy);
  const sections = useMemo(() => [...new Set(funds.map((f) => f.section))], [funds]);
  const firstDate = nav?.d[0];
  const lastDate = nav?.d.at(-1) ?? latestAsof;
  // 日期欄位保留使用者輸入的原始值（逐段輸入時才不會被重設）；只有「計算」時才夾到資料範圍
  const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
  const datesOk = isDate(start) && isDate(end);
  const endEff = end > lastDate ? lastDate : end;
  const startEff = firstDate && start < firstDate ? firstDate : start;
  const clampedNote = datesOk && firstDate && start < firstDate ? `起日早於此基金淨值資料起點，已自動從 ${ymd(firstDate)} 起算` : null;
  const valid = datesOk && amount > 0 && days.length > 0 && startEff < endEff;
  const daysKey = days.join(",");

  const res = useMemo(
    () => (nav && valid ? simulate(nav, { amount, days, start: startEff, end: endEff, feePct }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nav, valid, amount, daysKey, startEff, endEff, feePct],
  );

  // 各年度 1/1 起扣到最新：看「起始時間點」對結果的影響
  const byYear = useMemo(() => {
    if (!nav || !valid) return [];
    const endY = Number(endEff.slice(0, 4));
    const out: { y: number; invested: number; value: number; ret: number; irr: number | null; n: number }[] = [];
    for (let y = endY - 1; y >= endY - 10; y--) {
      if (!firstDate || firstDate > `${y}-02-20`) continue;
      const r = simulate(nav, { amount, days, start: `${y}-01-01`, end: endEff, feePct });
      if (r) out.push({ y, invested: r.invested, value: r.value, ret: r.ret, irr: r.irr, n: r.n });
    }
    return out;
  }, [nav, valid, amount, days, endEff, feePct, firstDate]);

  const setPreset = (y: number) => { setEnd(lastDate); setStart(y === 0 ? (firstDate ?? addYears(latestAsof, -20)) : addYears(lastDate, -y)); };
  const inp = "rounded-md border border-line bg-inset px-2.5 py-1.5 text-sm text-t1 outline-none focus:border-line2";

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
      <Card title="試算條件" className="h-fit lg:sticky lg:top-16">
        <label className="flex flex-col gap-1 text-xs text-t3">基金
          <select value={fundId} onChange={(e) => { setFundId(e.target.value); setFailed(null); }} className={inp}>
            {sections.map((s) => (
              <optgroup key={s} label={s}>
                {funds.filter((f) => f.section === s).map((f) => <option key={f.id} value={f.id}>{f.short}{f.ccy && f.ccy !== "新臺幣" ? `（${f.ccy}）` : ""}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-t3">每次扣款金額（{u.trim() || fund.ccy}）
          <input type="number" min={1000} step={1000} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className={inp} />
        </label>
        <div className="flex flex-col gap-1.5 text-xs text-t3">
          <span>每月扣款日（可複選，遇非營業日順延至下一個營業日）</span>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 28 }, (_, k) => k + 1).map((dd) => {
              const on = days.includes(dd);
              return (
                <button key={dd} type="button" aria-pressed={on}
                  onClick={() => setDays((cur) => (on ? (cur.length > 1 ? cur.filter((x) => x !== dd) : cur) : [...cur, dd].sort((a, b) => a - b)))}
                  className={`rounded border py-1 font-mono text-[12px] ${on ? "border-info bg-info/20 text-t1" : "border-line text-t3 hover:bg-row hover:text-t2"}`}>{dd}</button>
              );
            })}
          </div>
          <span className="text-t2">每月 {days.length} 次（{days.join("、")} 日），每月共投入 {money(amount * days.length, u)}</span>
        </div>
        <div className="flex flex-col gap-1 text-xs text-t3">投資期間
          <div className="flex flex-wrap gap-1">
            {PRESETS.map((p) => (
              <button key={p.k} type="button" onClick={() => setPreset(p.y)} className="rounded border border-line px-2 py-1 text-t2 hover:bg-row hover:text-t1">{p.k}</button>
            ))}
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={`${inp} w-full`} />
            <span>→</span>
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={`${inp} w-full`} />
          </div>
          {firstDate && <span>此基金淨值資料自 {ymd(firstDate)} 起，至 {ymd(lastDate)}</span>}
          {clampedNote && <span className="text-warn">{clampedNote}</span>}
          {datesOk && end > lastDate && <span className="text-warn">迄日晚於最新淨值日，已算到 {ymd(lastDate)}</span>}
        </div>
        <label className="flex flex-col gap-1 text-xs text-t3">申購手續費（%，選填）
          <input type="number" min={0} max={5} step={0.1} value={feePct} onChange={(e) => setFeePct(Number(e.target.value))} className={inp} />
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-t2">
          <input type="checkbox" checked={showLump} onChange={(e) => setShowLump(e.target.checked)} /> 圖表顯示「單筆一次投入」比較
        </label>
        <p className="text-[11px] leading-relaxed text-t3">
          以基金還原淨值（配息再投入）回測；扣款日遇非交易日順延至下一個淨值日。未計匯率、稅負與其他費用。回測結果僅為歷史模擬，不代表未來績效。
        </p>
      </Card>

      <div className="flex min-w-0 flex-col gap-4">
        {!nav && !failed && <Card><div className="py-16 text-center text-xs text-t3">載入淨值資料中…</div></Card>}
        {failed && <Card><div className="py-16 text-center text-xs text-t3">淨值資料載入失敗，請重新整理。</div></Card>}
        {nav && !res && <Card><div className="py-16 text-center text-xs text-t3">{valid ? "此期間沒有可扣款的淨值資料，請調整起訖日。" : "請檢查條件：金額需大於 0、至少選一個扣款日、起日需早於迄日（日期需填完整）。"}</div></Card>}
        {res && (
          <>
            <p className="text-sm leading-relaxed text-t2">
              {fund.short}：自 {ymd(res.first)} 起每月 {days.join("、")} 日各投入 {money(amount, u)}（每月 {money(amount * days.length, u)}），共 {res.n} 次，累積投入 <b className="text-t1">{money(res.invested, u)}</b>，
              截至 {ymd(res.last)} 市值 <b className="text-t1">{money(res.value, u)}</b>，
              報酬率 <b style={{ color: chgColor(res.ret) }}>{fmtPct(res.ret)}</b>。
            </p>
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-line sm:grid-cols-5">
              {([
                ["累積投入", money(res.invested, u), undefined],
                ["期末市值", money(res.value, u), undefined],
                ["損益", `${res.profit >= 0 ? "+" : ""}${money(res.profit, u)}`, chgColor(res.profit)],
                ["報酬率", fmtPct(res.ret), chgColor(res.ret)],
                ["年化報酬率 (IRR)", res.irr == null ? "—" : fmtPct(res.irr * 100), res.irr == null ? undefined : chgColor(res.irr)],
              ] as [string, string, string | undefined][]).map(([k, v, c]) => (
                <div key={k} className="bg-card-bg px-4 py-3">
                  <div className="text-[11px] text-t3">{k}</div>
                  <div className="mt-0.5 font-mono text-[15px] text-t1" style={c ? { color: c } : undefined}>{v}</div>
                </div>
              ))}
            </div>

            <Card title="資產成長" sub={`${ymd(res.first)} → ${ymd(res.last)}`}>
              <LineChart x={res.x} fmtY={wan} fill capBottom={0}
                series={[
                  { key: "dca", name: "定期定額市值", color: "#5B8DEF", y: res.dcaLine },
                  { key: "inv", name: "累積投入", color: "#A3A9B3", y: res.investedLine },
                  ...(showLump ? [{ key: "lump", name: "單筆投入市值", color: "#E0A33A", y: res.lumpLine }] : []),
                ]} />
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-t2">
                <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full bg-[#5B8DEF]" />定期定額市值</span>
                <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full bg-[#A3A9B3]" />累積投入</span>
                {showLump && <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full bg-[#E0A33A]" />單筆（期初一次投入相同總額）</span>}
              </div>
            </Card>

            <Card title="定期定額 vs 單筆投入" sub="單筆＝在第一次扣款日一次投入相同的累積總額">
              <div className="overflow-x-auto"><table className="w-full min-w-0 whitespace-nowrap font-mono sm:min-w-[460px] text-[12px] tabular-nums">
                <thead><tr className="text-[11px] text-t3">
                  <th className="py-1.5 text-left font-normal font-sans">方式</th><th className="hidden py-1.5 text-right font-normal sm:table-cell">投入</th>
                  <th className="py-1.5 text-right font-normal">期末市值</th><th className="py-1.5 text-right font-normal">報酬率</th><th className="py-1.5 text-right font-normal">年化報酬</th>
                </tr></thead>
                <tbody>
                  {[{ n: "定期定額", v: res.value, r: res.ret, i: res.irr }, { n: "單筆一次投入", v: res.lump.value, r: res.lump.ret, i: res.lump.irr }].map((x) => (
                    <tr key={x.n} className="border-t border-line">
                      <td className="py-2 font-sans text-t1">{x.n}</td>
                      <td className="hidden py-2 text-right text-t2 sm:table-cell">{money(res.invested, u)}</td>
                      <td className="py-2 text-right text-t1">{money(x.v, u)}</td>
                      <td className="py-2 text-right" style={{ color: chgColor(x.r) }}>{fmtPct(x.r)}</td>
                      <td className="py-2 text-right" style={{ color: chgColor(x.i) }}>{x.i == null ? "—" : fmtPct(x.i * 100)}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
              <p className="text-[11px] text-t3">年化報酬為考慮每期投入時點的內部報酬率（XIRR）；定期定額因資金分批投入，年化報酬不等於報酬率的簡單年化。</p>
            </Card>

            {byYear.length > 0 && (
              <Card title="不同起始年份的結果" sub={`每年 1 月起開始扣款，皆算到 ${ymd(endEff)}（同樣金額與扣款日）`}>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-0 whitespace-nowrap font-mono sm:min-w-[460px] text-[12px] tabular-nums">
                    <thead><tr className="text-[11px] text-t3">
                      <th className="py-1.5 text-left font-normal font-sans">起始年</th><th className="hidden py-1.5 text-right font-normal sm:table-cell">期數</th><th className="hidden py-1.5 text-right font-normal sm:table-cell">投入</th>
                      <th className="py-1.5 text-right font-normal">期末市值</th><th className="py-1.5 text-right font-normal">報酬率</th><th className="py-1.5 text-right font-normal">年化報酬</th>
                    </tr></thead>
                    <tbody>
                      {byYear.map((x) => (
                        <tr key={x.y} className="border-t border-line">
                          <td className="py-1.5 font-sans text-t1">{x.y}</td><td className="hidden py-1.5 text-right text-t2 sm:table-cell">{x.n}</td>
                          <td className="hidden py-1.5 text-right text-t2 sm:table-cell">{money(x.invested, u)}</td><td className="py-1.5 text-right text-t1">{money(x.value, u)}</td>
                          <td className="py-1.5 text-right" style={{ color: chgColor(x.ret) }}>{fmtPct(x.ret)}</td>
                          <td className="py-1.5 text-right" style={{ color: chgColor(x.irr) }}>{x.irr == null ? "—" : fmtPct(x.irr * 100)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            <details className="rounded-[10px] border border-line bg-card-bg px-4 py-3 text-xs text-t2">
              <summary className="cursor-pointer select-none">逐次扣款明細（{res.n} 次扣款）</summary>
              <div className="mt-3 max-h-80 overflow-auto">
                <table className="w-full min-w-[560px] font-mono text-[11.5px] tabular-nums">
                  <thead><tr className="sticky top-0 bg-card-bg text-[11px] text-t3">
                    <th className="py-1 text-left font-normal">扣款日</th><th className="py-1 text-right font-normal">扣款金額</th><th className="py-1 text-right font-normal">還原淨值指數</th>
                    <th className="py-1 text-right font-normal">累積單位</th><th className="py-1 text-right font-normal">累積投入</th><th className="py-1 text-right font-normal">當時市值</th>
                  </tr></thead>
                  <tbody>
                    {res.rows.map((r) => (
                      <tr key={r.date} className="border-t border-line">
                        <td className="py-1 text-t1">{ymd(r.date)}</td><td className="py-1 text-right">{money(r.amount, u)}</td><td className="py-1 text-right">{fmt(r.price)}</td>
                        <td className="py-1 text-right">{fmt(r.units, 3)}</td><td className="py-1 text-right">{money(r.cumInvested, u)}</td><td className="py-1 text-right">{money(r.value, u)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-line bg-card-bg px-5 py-4">
              <span className="text-sm text-t2">想了解適合你的投入金額與基金組合？</span>
              <ContactCta label="聯絡我，一起規劃" className="rounded-md bg-[#06C755] px-4 py-2 text-sm font-semibold text-white hover:brightness-110" />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
