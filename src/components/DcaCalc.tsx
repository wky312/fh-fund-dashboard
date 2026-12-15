"use client";

import { useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import Card, { CtaBanner, StatGrid } from "./Card";
import ContactCta from "./ContactCta";
import { parseDays } from "./DayGrid";
import PeriodPicker, { addYears, isDate } from "./PeriodPicker";
import PresetBar from "./calc/PresetBar";
import ResultChart from "./calc/ResultChart";
import DcaFields, { unit, type DcaForm } from "./calc/DcaFields";
import TxnDetails from "./calc/TxnDetails";
import FutureTab from "./sim/FutureTab";
import ScenarioSummary from "./sim/ScenarioSummary";
import { DEFAULT_STOP_FEE } from "@/lib/composite";
import { useMarket } from "@/lib/engine/load";
import type { FundMetaLite } from "@/lib/engine/market";
import { simulate } from "@/lib/engine/simulate";
import type { DcaPortfolio } from "@/lib/portfolios";
import type { DcaSpec, LumpSpec } from "@/lib/engine/specs";
import { validate } from "@/lib/engine/validate";
import { chgColor, fmt, fmtPct, ymd } from "@/lib/format";

/** server 傳來的基金：引擎需要的欄位＋簡稱＋該基金最新淨值日 */
export type CalcFund = FundMetaLite & { short: string; asof: string; navStart?: string; group?: string };

const money = (v: number, u: string) => `${u}${fmt(v, 0)}`;
const isTwd = (f: CalcFund) => !f.ccy || f.ccy === "新臺幣";
const numParam = (v: string | null, d: number) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : d);

export default function DcaCalc({ funds, latestAsof, presets = [] }: { funds: CalcFund[]; latestAsof: string; presets?: DcaPortfolio[] }) {
  const sp = useSearchParams();
  const dcaFunds = useMemo(() => funds.filter((f) => (f.kind === "stock" || f.kind === "balanced") && isTwd(f)), [funds]);
  // 停利轉申購基金：非股票型、非可分配收益型、新臺幣、有交割天數（server 已排除 ETF）
  const stopFunds = useMemo(() => funds.filter((f) => f.kind !== "stock" && !f.distributing && isTwd(f) && f.settle_days != null), [funds]);
  const meta = useMemo(() => Object.fromEntries(funds.map((f) => [f.id, f])), [funds]);

  // 網址沒指定基金時，以第一組推薦組合為預設
  const preset = sp.get("fund") ? undefined : presets[0];
  const initial = dcaFunds.find((f) => f.id === (preset?.fund ?? sp.get("fund")))?.id ?? dcaFunds.find((f) => f.id === "03")?.id ?? dcaFunds[0].id;
  const [form, setForm] = useState<DcaForm>(() => ({
    fund: initial, amount: numParam(sp.get("amount"), preset?.amount ?? 10000), days: parseDays(sp.get("days"), 31) ?? preset?.days ?? [1], feePct: numParam(sp.get("fee"), 0),
    double: sp.get("dbl") != null ? { r: numParam(sp.get("dbl"), -10) } : null,
    stop: sp.get("tp") != null
      ? { tp: numParam(sp.get("tp"), 20), to: stopFunds.find((f) => f.id === sp.get("to"))?.id ?? stopFunds[0]?.id ?? "", feePct: numParam(sp.get("tofee"), DEFAULT_STOP_FEE) }
      : null,
  }));
  const { fund: fundId, amount, days, feePct } = form;
  const [start, setStart] = useState(() => addYears(latestAsof, -(Number(sp.get("years")) || preset?.years || 5)));
  const [end, setEnd] = useState(latestAsof);
  const [showLump, setShowLump] = useState(true);

  const activePreset = presets.find((p) => p.fund === form.fund && p.amount === form.amount && p.days.join() === form.days.join()
    && !form.double && !form.stop && start === addYears(latestAsof, -p.years) && end === latestAsof);
  const pickPreset = (id: string) => {
    const p = presets.find((x) => x.id === id);
    if (!p) return;
    setForm({ fund: p.fund, amount: p.amount, days: p.days, feePct: form.feePct, double: null, stop: null });
    setStart(addYears(latestAsof, -p.years));
    setEnd(latestAsof);
  };

  const stopTo = form.stop ? form.stop.to : null;
  const { market, error } = useMarket(stopTo ? [fundId, stopTo] : [fundId], meta);

  const fund = meta[fundId];
  const u = unit(fund.ccy);
  const lastDate = fund.asof;
  // 日期欄位保留使用者輸入的原始值（逐段輸入時才不會被重設）；只有「計算」時才夾到資料範圍
  const datesOk = isDate(start) && isDate(end);
  const endEff = end > lastDate ? lastDate : end;
  const floor = useMemo(() => {
    if (!market) return undefined;
    let f = "";
    for (const id of stopTo ? [fundId, stopTo] : [fundId]) {
      const info = market.fund(id);
      const k = market.firstIdx(id);
      const d = k >= 0 ? market.cal.d[k] : info.inception;
      f = [f, info.inception, d].reduce((a, b) => (a > b ? a : b));
    }
    return f;
  }, [market, fundId, stopTo]);
  const startEff = floor && start < floor ? floor : start;

  const spec: DcaSpec = useMemo(() => ({
    type: "dca", id: "dca", start: startEff, fund: fundId, amount, days, feePct,
    double: form.double, stop: form.stop,
  }), [startEff, fundId, amount, days, feePct, form.double, form.stop]);

  // 試算輸入延後一拍：連續輸入時先保持畫面順暢，再重算
  const dIn = useDeferredValue(useMemo(() => ({ spec, endEff }), [spec, endEff]));
  const dSpec = dIn.spec;
  const dEnd = dIn.endEff;
  const evContracts = useMemo(() => [dSpec], [dSpec]);
  const errors = useMemo(() => {
    if (!market) return [];
    if (!datesOk) return ["日期需填完整"];
    return validate(dSpec, market, dEnd);
  }, [market, dSpec, dEnd, datesOk]);

  const res = useMemo(() => {
    if (!market || !datesOk || errors.length) return null;
    try { return simulate([dSpec], dEnd, market); } catch { return null; }
  }, [market, dSpec, dEnd, errors, datesOk]);
  const debits = useMemo(() => res?.txns.filter((t) => t.tag === "debit" || t.tag === "debit2x") ?? [], [res]);

  // 單筆比較：首次扣款日一次投入「各次申購金額（不含手續費）」總和，同手續費率
  const lump = useMemo(() => {
    if (!market || !debits.length) return null;
    const ls: LumpSpec = { type: "lump", id: "lump", start: debits[0].date, fund: dSpec.fund, amount: debits.reduce((s, t) => s + t.amount, 0), feePct: dSpec.feePct };
    return simulate([ls], dEnd, market);
  }, [market, debits, dSpec, dEnd]);
  const lumpLine = useMemo(() => {
    if (!res || !lump) return null;
    const m = new Map(lump.x.map((d, i) => [d, lump.total[i]]));
    return res.x.map((d) => m.get(d) ?? null);
  }, [res, lump]);

  // 各年度 1/1 起扣到結束日：只跑基金有資料的年份
  const byYear = useMemo(() => {
    if (!market || !res || !floor) return [];
    const endY = Number(dEnd.slice(0, 4));
    const out: { y: number; n: number; invested: number; value: number; ret: number; irr: number | null }[] = [];
    for (let y = endY - 1; y >= endY - 10; y--) {
      if (floor > `${y}-02-20`) continue;
      const s = `${y}-01-01` < floor ? floor : `${y}-01-01`;
      const r = simulate([{ ...dSpec, start: s }], dEnd, market);
      const st = r.stats.dca;
      if (st.invested > 0) out.push({ y, n: r.txns.filter((t) => t.tag === "debit" || t.tag === "debit2x").length, invested: st.invested, value: st.value, ret: st.ret, irr: st.irr });
    }
    return out;
  }, [market, res, floor, dEnd, dSpec]);

  const th = "py-2 text-right text-[11px] font-normal text-t3";
  const st = res?.stats.dca;
  const lst = lump?.stats.lump;
  const nDbl = debits.filter((t) => t.tag === "debit2x").length;
  const fundNames = Object.fromEntries(funds.map((f) => [f.id, f]));

  return (
    <div className="flex flex-wrap items-start gap-x-12 gap-y-10">
      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-5 border-t-2 border-t1 pt-4 lg:sticky lg:top-4">
        <h2 className="serif text-[20px] font-bold">試算條件</h2>
        <PresetBar items={presets} activeId={activePreset?.id} onPick={pickPreset} />
        <DcaFields value={form} onChange={(p) => setForm((f) => ({ ...f, ...p }))} dcaFunds={dcaFunds} stopFunds={stopFunds} fund={fund}
          afterDays={<PeriodPicker start={start} end={end} onStart={setStart} onEnd={setEnd} firstDate={floor} lastDate={lastDate} defaultEnd={latestAsof} />} />

        <label className="flex cursor-pointer items-center gap-2 text-xs text-t2">
          <input type="checkbox" className="sq" checked={showLump} onChange={(e) => setShowLump(e.target.checked)} /> 圖表顯示「單筆一次投入」比較
        </label>
      </div>

      <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-8 border-t-2 border-t1 pt-4">
        {!market && !error && <div className="py-16 text-center text-xs text-t3">載入淨值資料中…</div>}
        {error && <div className="py-16 text-center text-xs text-t3">{error}</div>}
        {market && errors.length > 0 && (
          <div role="alert" className="flex flex-col gap-1 border border-line p-4 text-[13px] text-t1">
            <b>請調整條件後再試算：</b>
            {errors.map((e) => <span key={e} className="text-t2">・{e}</span>)}
          </div>
        )}
        {market && !errors.length && !res && <div className="py-16 text-center text-xs text-t3">請檢查條件（日期需填完整）。</div>}
        {market && res && st && !debits.length && <div className="py-16 text-center text-xs text-t3">此期間沒有可扣款的淨值資料，請調整起訖日。</div>}
        {res && st && debits.length > 0 && (
          <>
            <p className="serif text-[17px] leading-[1.8] text-t2 sm:text-[20px]">
              <span className="block">{fund.short}：自 {ymd(debits[0].date)} 起每月 {days.join("、")} 日各投入 {money(amount, u)}（每月 {money(amount * days.length, u)}），</span>
              <span className="block">共投入 {debits.length} 次{nDbl ? `（含加倍 ${nDbl} 次）` : ""}，累積投入 <b className="text-t1">{money(st.invested, u)}</b></span>
              <span className="block">截至 {ymd(res.x.at(-1))} 資產 <b className="text-t1">{money(st.value, u)}</b>，報酬率 <b style={{ color: chgColor(st.ret) }}>{fmtPct(st.ret)}</b>。</span>
            </p>
            <StatGrid items={[
              { k: "累積投入", v: money(st.invested, u) },
              { k: "期末資產", v: money(st.value, u) },
              { k: "損益", v: `${st.profit >= 0 ? "+" : ""}${money(st.profit, u)}`, c: chgColor(st.profit) },
              { k: "報酬率", v: fmtPct(st.ret), c: chgColor(st.ret) },
              { k: "年化報酬率 (IRR)", v: st.irr == null ? "—" : fmtPct(st.irr * 100), c: st.irr == null ? undefined : chgColor(st.irr) },
            ]} />
            <p className="-mt-4 text-[11px] text-t3">
              最大回檔 {fmt(st.mdd, 1)}%{stopTo ? `　停利 ${st.stops} 次` : ""}{st.received > 0 ? `　已領配息 ${money(st.received, u)}（現金發放，已計入報酬）` : ""}
            </p>

            <Card title="資產成長" sub={`${ymd(res.x[0])} → ${ymd(res.x.at(-1))}`}>
              <ResultChart r={res} compare={showLump && lumpLine ? [{ label: "單筆（首次扣款日一次投入相同申購總額）", line: lumpLine }] : []} />
            </Card>

            {lst && (
              <Card title="定期定額 vs 單筆投入" sub="單筆＝在第一次扣款日一次投入全部扣款的申購金額合計（不含手續費），同手續費率">
                <div className="overflow-x-auto"><table className="num w-full whitespace-nowrap text-[12.5px]">
                  <thead><tr className="border-b border-t1">
                    <th className="py-2 text-left font-sans text-[11px] font-normal text-t3">方式</th><th className={`hidden sm:table-cell ${th}`}>投入</th>
                    <th className={th}>期末資產</th><th className={th}>報酬率</th><th className={th}>年化報酬</th>
                  </tr></thead>
                  <tbody>
                    {[{ n: "定期定額", s: st }, { n: "單筆一次投入", s: lst }].map((x) => (
                      <tr key={x.n} className="border-b border-line">
                        <td className="py-2.5 font-sans text-[13px] text-t1">{x.n}</td>
                        <td className="hidden py-2.5 text-right text-t2 sm:table-cell">{money(x.s.invested, u)}</td>
                        <td className="py-2.5 text-right text-t1">{money(x.s.value, u)}</td>
                        <td className="py-2.5 text-right" style={{ color: chgColor(x.s.ret) }}>{fmtPct(x.s.ret)}</td>
                        <td className="py-2.5 text-right" style={{ color: chgColor(x.s.irr) }}>{x.s.irr == null ? "—" : fmtPct(x.s.irr * 100)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
                <p className="text-[11px] leading-relaxed text-t3">年化報酬為考慮每期投入時點的內部報酬率（XIRR）；定期定額因資金分批投入，年化報酬不等於報酬率的簡單年化。</p>
              </Card>
            )}

            {byYear.length > 0 && (
              <Card title="不同起始年份的結果" sub={`每年 1 月起開始扣款，皆算到 ${ymd(dEnd)}（同樣金額、扣款日與條件；僅列基金已有資料的年份）`}>
                <div className="overflow-x-auto">
                  <table className="num w-full whitespace-nowrap text-[12.5px]">
                    <thead><tr className="border-b border-t1">
                      <th className="py-2 text-left font-sans text-[11px] font-normal text-t3">起始年</th><th className={`hidden sm:table-cell ${th}`}>期數</th><th className={`hidden sm:table-cell ${th}`}>投入</th>
                      <th className={th}>期末資產</th><th className={th}>報酬率</th><th className={th}>年化報酬</th>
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

            {market && <ScenarioSummary contracts={evContracts} market={market} funds={funds} latestAsof={latestAsof} />}

            <FutureTab contracts={evContracts} funds={funds} latestAsof={latestAsof} />

            <TxnDetails title={`交易明細（${res.txns.length} 筆）`} txns={res.txns} funds={fundNames} cal={market?.cal} />

            <CtaBanner text="想了解適合你的投入金額與基金組合？">
              <ContactCta label="聯絡我，一起規劃" className="btn btn-primary" />
            </CtaBanner>
          </>
        )}

        <div className="flex flex-col gap-1.5 text-[11px] leading-relaxed text-t3">
          <b className="text-t2">試算規則說明</b>
          <p>・扣款日：每月所選日期遇非營業日順延至下一個營業日；連續多個約定日皆遇非營業日時，只遞延一筆到次一營業日（同一營業日不會有多筆）；29–31 日於沒有該日的月份略過。</p>
          <p>・加倍扣款：前一營業日淨值較平均成本跌幅達門檻時，該次扣款金額為約定金額 2 倍，該次手續費率以約定費率 8 折計算。</p>
          <p>・停利：以持有基金目前淨值相對平均成本計算，達停利點即全數贖回，轉申購所選基金（手續費率另計）；停利後成本重新起算。</p>
          <p>・T+N 在途：贖回款項依基金交割天數於 T+N 營業日入帳後才轉申購，期間資金以「在途資金」計入資產，申購以入帳日淨值計價。</p>
          <p>・價格採實際單位淨值（非還原淨值）；配息以現金發放，單位數不變，領回金額計入報酬與年化報酬（XIRR）。申購單位數與金額依規定進位，未計匯率、稅負與其他費用。</p>
          <p>・回測結果僅為歷史模擬，不代表未來績效，也不構成投資建議。</p>
        </div>
      </div>
    </div>
  );
}
