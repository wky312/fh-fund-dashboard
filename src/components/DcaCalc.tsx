"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Card, { CtaBanner, StatGrid } from "./Card";
import ContactCta from "./ContactCta";
import DayGrid, { parseDays } from "./DayGrid";
import LineChart from "./LineChart";
import PeriodPicker, { addYears, isDate } from "./PeriodPicker";
import { simulate } from "@/lib/dca";
import { KIND_LABEL, type Kind, type NavSeries } from "@/lib/types";
import { chgColor, fmt, fmtPct, ymd } from "@/lib/format";

export type CalcFund = { id: string; short: string; section: string; kind: Kind; ccy: string | null };

const unit = (ccy: string | null) => (!ccy || ccy === "新臺幣" ? "NT$" : ccy === "美元" ? "US$" : ccy === "人民幣" ? "CN¥" : ccy === "南非幣" ? "ZAR " : "");
const money = (v: number, u: string) => `${u}${fmt(v, 0)}`;
const wan = (v: number) => (Math.abs(v) >= 1e8 ? `${fmt(v / 1e8, 2)}億` : Math.abs(v) >= 1e4 ? `${fmt(v / 1e4, 0)}萬` : fmt(v, 0));

export default function DcaCalc({ funds, latestAsof }: { funds: CalcFund[]; latestAsof: string }) {
  const sp = useSearchParams();
  const initial = funds.find((f) => f.id === sp.get("fund"))?.id ?? funds.find((f) => f.id === "03")?.id ?? funds[0].id;
  const [fundId, setFundId] = useState(initial);
  const [amount, setAmount] = useState(() => Number(sp.get("amount")) || 10000);
  const [days, setDays] = useState<number[]>(() => parseDays(sp.get("days")) ?? [6]);
  const [feePct, setFeePct] = useState(0);
  const [start, setStart] = useState(() => addYears(latestAsof, -(Number(sp.get("years")) || 5)));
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
  const kinds = useMemo(() => (["stock", "balanced"] as Kind[]).filter((k) => funds.some((f) => f.kind === k)), [funds]);
  const firstDate = nav?.d[0];
  const lastDate = nav?.d.at(-1) ?? latestAsof;
  // 日期欄位保留使用者輸入的原始值（逐段輸入時才不會被重設）；只有「計算」時才夾到資料範圍
  const datesOk = isDate(start) && isDate(end);
  const endEff = end > lastDate ? lastDate : end;
  const startEff = firstDate && start < firstDate ? firstDate : start;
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

  const label = "flex flex-col gap-2 text-xs text-t3";
  const AMOUNTS = [3000, 5000, 10000, 20000];
  const th = "py-2 text-right text-[11px] font-normal text-t3";

  return (
    <div className="flex flex-wrap items-start gap-x-12 gap-y-10">
      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-5 border-t-2 border-t1 pt-4 lg:sticky lg:top-4">
        <h2 className="serif text-[20px] font-bold">試算條件</h2>
        <label className={label}>基金
          <select value={fundId} onChange={(e) => { setFundId(e.target.value); setFailed(null); }} className="inp">
            {kinds.map((k) => (
              <optgroup key={k} label={KIND_LABEL[k]}>
                {funds.filter((f) => f.kind === k).map((f) => <option key={f.id} value={f.id}>{f.short}{f.ccy && f.ccy !== "新臺幣" ? `（${f.ccy}）` : ""}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <div className={label}>每次扣款金額（{u.trim() || fund.ccy}）
          <div className="chip-row">
            {AMOUNTS.map((a) => <button key={a} type="button" aria-pressed={amount === a} onClick={() => setAmount(a)} className="chip num">{fmt(a, 0)}</button>)}
          </div>
          <input type="number" min={1000} step={1000} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="inp num" aria-label="自訂扣款金額" />
        </div>
        <DayGrid label="每月扣款日（可複選，遇非營業日順延至下一個營業日）" days={days} onChange={setDays}
          footer={<>每月 {days.length} 次（{days.join("、")} 日），每月共投入 {money(amount * days.length, u)}</>} />
        <PeriodPicker start={start} end={end} onStart={setStart} onEnd={setEnd} firstDate={firstDate} lastDate={lastDate} defaultEnd={latestAsof} />
        <label className={label}>申購手續費（%，選填）
          <input type="number" min={0} max={5} step={0.1} value={feePct} onChange={(e) => setFeePct(Number(e.target.value))} className="inp num" />
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-t2">
          <input type="checkbox" className="sq" checked={showLump} onChange={(e) => setShowLump(e.target.checked)} /> 圖表顯示「單筆一次投入」比較
        </label>
        <p className="text-[11px] leading-relaxed text-t3">
          以基金還原淨值（配息再投入）回測；扣款日遇非交易日順延至下一個淨值日。未計匯率、稅負與其他費用。回測結果僅為歷史模擬，不代表未來績效。
        </p>
      </div>

      <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-8 border-t-2 border-t1 pt-4">
        {!nav && !failed && <div className="py-16 text-center text-xs text-t3">載入淨值資料中…</div>}
        {failed && <div className="py-16 text-center text-xs text-t3">淨值資料載入失敗，請重新整理。</div>}
        {nav && !res && <div className="py-16 text-center text-xs text-t3">{valid ? "此期間沒有可扣款的淨值資料，請調整起訖日。" : "請檢查條件：金額需大於 0、至少選一個扣款日、起日需早於迄日（日期需填完整）。"}</div>}
        {res && (
          <>
            <p className="serif text-[17px] leading-[1.8] text-t2 sm:text-[20px]">
              {fund.short}：自 {ymd(res.first)} 起每月 {days.join("、")} 日各投入 {money(amount, u)}（每月 {money(amount * days.length, u)}），共 {res.n} 次，累積投入 <b className="text-t1">{money(res.invested, u)}</b>，
              截至 {ymd(res.last)} 市值 <b className="text-t1">{money(res.value, u)}</b>，
              報酬率 <b style={{ color: chgColor(res.ret) }}>{fmtPct(res.ret)}</b>。
            </p>
            <StatGrid items={[
              { k: "累積投入", v: money(res.invested, u) },
              { k: "期末市值", v: money(res.value, u) },
              { k: "損益", v: `${res.profit >= 0 ? "+" : ""}${money(res.profit, u)}`, c: chgColor(res.profit) },
              { k: "報酬率", v: fmtPct(res.ret), c: chgColor(res.ret) },
              { k: "年化報酬率 (IRR)", v: res.irr == null ? "—" : fmtPct(res.irr * 100), c: res.irr == null ? undefined : chgColor(res.irr) },
            ]} />

            <Card title="資產成長" sub={`${ymd(res.first)} → ${ymd(res.last)}`}>
              <LineChart x={res.x} fmtY={wan} fill capBottom={0} height={260}
                series={[
                  { key: "dca", name: "定期定額市值", color: "var(--t1)", y: res.dcaLine, width: 1.8 },
                  { key: "inv", name: "累積投入", color: "var(--t3)", y: res.investedLine, dash: "4 3", width: 1.4 },
                  ...(showLump ? [{ key: "lump", name: "單筆投入市值", color: "var(--accent)", y: res.lumpLine, width: 1.4 }] : []),
                ]} />
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-t2">
                <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 bg-t1" />定期定額市值</span>
                <span className="flex items-center gap-1.5"><i className="inline-block h-0 w-4 border-t border-dashed border-t3" />累積投入</span>
                {showLump && <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 bg-accent" />單筆（期初一次投入相同總額）</span>}
              </div>
            </Card>

            <Card title="定期定額 vs 單筆投入" sub="單筆＝在第一次扣款日一次投入相同的累積總額">
              <div className="overflow-x-auto"><table className="num w-full whitespace-nowrap text-[12.5px]">
                <thead><tr className="border-b border-t1">
                  <th className="py-2 text-left font-sans text-[11px] font-normal text-t3">方式</th><th className={`hidden sm:table-cell ${th}`}>投入</th>
                  <th className={th}>期末市值</th><th className={th}>報酬率</th><th className={th}>年化報酬</th>
                </tr></thead>
                <tbody>
                  {[{ n: "定期定額", v: res.value, r: res.ret, i: res.irr }, { n: "單筆一次投入", v: res.lump.value, r: res.lump.ret, i: res.lump.irr }].map((x) => (
                    <tr key={x.n} className="border-b border-line">
                      <td className="py-2.5 font-sans text-[13px] text-t1">{x.n}</td>
                      <td className="hidden py-2.5 text-right text-t2 sm:table-cell">{money(res.invested, u)}</td>
                      <td className="py-2.5 text-right text-t1">{money(x.v, u)}</td>
                      <td className="py-2.5 text-right" style={{ color: chgColor(x.r) }}>{fmtPct(x.r)}</td>
                      <td className="py-2.5 text-right" style={{ color: chgColor(x.i) }}>{x.i == null ? "—" : fmtPct(x.i * 100)}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
              <p className="text-[11px] leading-relaxed text-t3">年化報酬為考慮每期投入時點的內部報酬率（XIRR）；定期定額因資金分批投入，年化報酬不等於報酬率的簡單年化。</p>
            </Card>

            {byYear.length > 0 && (
              <Card title="不同起始年份的結果" sub={`每年 1 月起開始扣款，皆算到 ${ymd(endEff)}（同樣金額與扣款日）`}>
                <div className="overflow-x-auto">
                  <table className="num w-full whitespace-nowrap text-[12.5px]">
                    <thead><tr className="border-b border-t1">
                      <th className="py-2 text-left font-sans text-[11px] font-normal text-t3">起始年</th><th className={`hidden sm:table-cell ${th}`}>期數</th><th className={`hidden sm:table-cell ${th}`}>投入</th>
                      <th className={th}>期末市值</th><th className={th}>報酬率</th><th className={th}>年化報酬</th>
                    </tr></thead>
                    <tbody>
                      {byYear.map((x) => (
                        <tr key={x.y} className="border-b border-line">
                          <td className="py-2 font-sans text-[13px] text-t1">{x.y}</td><td className="hidden py-2 text-right text-t2 sm:table-cell">{x.n}</td>
                          <td className="hidden py-2 text-right text-t2 sm:table-cell">{money(x.invested, u)}</td><td className="py-2 text-right text-t1">{money(x.value, u)}</td>
                          <td className="py-2 text-right" style={{ color: chgColor(x.ret) }}>{fmtPct(x.ret)}</td>
                          <td className="py-2 text-right" style={{ color: chgColor(x.irr) }}>{x.irr == null ? "—" : fmtPct(x.irr * 100)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            <details className="border-y border-line py-3 text-xs text-t2">
              <summary className="cursor-pointer select-none text-[13px] font-medium text-t1">逐次扣款明細（{res.n} 次扣款）＋</summary>
              <div className="mt-3 max-h-80 overflow-auto">
                <table className="num w-full min-w-[560px] text-[11.5px]">
                  <thead><tr className="sticky top-0 bg-background text-[11px] text-t3">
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

            <CtaBanner text="想了解適合你的投入金額與基金組合？">
              <ContactCta label="聯絡我，一起規劃" className="btn btn-primary" />
            </CtaBanner>
          </>
        )}
      </div>
    </div>
  );
}
