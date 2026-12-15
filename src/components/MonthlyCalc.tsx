"use client";

import { useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import Card, { CtaBanner, StatGrid } from "./Card";
import ContactCta from "./ContactCta";
import { parseDays } from "./DayGrid";
import type { CalcFund } from "./DcaCalc";
import LineChart from "./LineChart";
import PeriodPicker, { isDate } from "./PeriodPicker";
import ResultChart from "./calc/ResultChart";
import CompositeFields from "./calc/CompositeFields";
import MonthlyFields, { type MonthlyForm } from "./calc/MonthlyFields";
import TxnDetails from "./calc/TxnDetails";
import FutureTab from "./sim/FutureTab";
import ScenarioSummary from "./sim/ScenarioSummary";
import WealthChart, { WealthSummary } from "./calc/WealthChart";
import { addYears, MODES, resolveWindow, startFloor, type CompositeCfg } from "@/lib/composite";
import { useMarket } from "@/lib/engine/load";
import { validate } from "@/lib/engine/validate";
import { chgColor, fmt, fmtPct, ymd } from "@/lib/format";
import { defaultFirstPay, defaultPayAmount, parseMonthlyParams, runMonthly, specFromMonthly, type MonthlyCfg } from "@/lib/monthly";

const money = (v: number) => `NT$${fmt(v, 0)}`;
const wan = (v: number) => (Math.abs(v) >= 1e8 ? `${(v / 1e8).toFixed(2)}億` : Math.abs(v) >= 1e4 ? `${Math.round(v / 1e4).toLocaleString("en-US")}萬` : Math.round(v).toLocaleString("en-US"));

export default function MonthlyCalc({ origins, stocks, mm, latestAsof }: { origins: CalcFund[]; stocks: CalcFund[]; mm: CalcFund; latestAsof: string }) {
  const sp = useSearchParams();
  const meta = useMemo(() => Object.fromEntries([...origins, ...stocks, mm].map((f) => [f.id, f])), [origins, stocks, mm]);
  const parsed = useMemo(() => parseMonthlyParams((k) => sp.get(k), (v) => parseDays(v, 31)), [sp]);

  const [cfg0, setCfg] = useState<CompositeCfg>(() => {
    const seen = new Set<string>();
    const ok = parsed.cfg.targets.filter((t) => stocks.some((f) => f.id === t.fund) && !seen.has(t.fund) && seen.add(t.fund));
    return {
      ...parsed.cfg,
      origin: origins.find((f) => f.id === parsed.cfg.origin)?.id ?? origins.find((f) => f.id === "12")?.id ?? origins[0].id,
      r: parsed.cfg.r ?? -10,
      targets: ok.length ? ok : [{ fund: stocks.find((f) => f.id === "03")?.id ?? stocks[0].id, amount: 33000, tp: 15 }],
    };
  });
  const { origin: originId, initial, days, mode, targets } = cfg0;
  const [payDay, setPayDay] = useState<1 | 15>(parsed.payDay);
  const [firstPayOv, setFirstPayOv] = useState<string | null>(parsed.firstPay); // null＝跟著開始日自動（+2 個月）
  const [payOv, setPayOv] = useState<number | null>(parsed.payAmount); // null＝跟著首次申購金額自動
  const [multiple, setMultiple] = useState(parsed.multiple);
  const [start, setStart] = useState(() => addYears(latestAsof, -(parsed.years ?? 5)));
  const [end, setEnd] = useState(latestAsof);

  const origin = meta[originId];
  const ids = useMemo(() => [originId, ...targets.map((t) => t.fund), mm.id], [originId, targets, mm.id]);
  const { market, error } = useMarket(ids, meta);

  const lastDate = ids.map((i) => meta[i]?.asof ?? latestAsof).reduce((a, b) => (a < b ? a : b));
  const datesOk = isDate(start) && isDate(end);
  const floor = useMemo(() => (market ? startFloor(market, ids) : undefined), [market, ids]);
  const { startEff, endEff } = useMemo(
    () => (market ? resolveWindow(market, ids, start, end, lastDate) : { startEff: start, endEff: end > lastDate ? lastDate : end }),
    [market, ids, start, end, lastDate],
  );

  const defFirstPay = isDate(startEff) ? defaultFirstPay(startEff, payDay) : "";
  const defPayAmount = defaultPayAmount(initial);
  const firstPay = firstPayOv ?? defFirstPay;
  const payAmount = payOv ?? defPayAmount;
  const onMonthly = (p: Partial<MonthlyForm>) => {
    if (p.payDay !== undefined) setPayDay(p.payDay);
    if (p.firstPay !== undefined) setFirstPayOv(p.firstPay && p.firstPay !== defFirstPay ? p.firstPay : null);
    if (p.payAmount !== undefined) setPayOv(p.payAmount !== defPayAmount ? p.payAmount : null);
    if (p.multiple !== undefined) setMultiple(p.multiple);
  };

  const cfg: MonthlyCfg = useMemo(() => ({ ...cfg0, payDay, firstPay, payAmount, multiple }), [cfg0, payDay, firstPay, payAmount, multiple]);

  // 試算輸入延後一拍：連續輸入時先保持畫面順暢，再重算
  const dIn = useDeferredValue(useMemo(() => ({ cfg, startEff, endEff }), [cfg, startEff, endEff]));
  const errors = useMemo(() => {
    if (!market) return [];
    if (!datesOk) return ["日期需填完整"];
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(dIn.cfg.firstPay)) return ["請填入首次領回年月"];
    return validate(specFromMonthly(dIn.cfg, dIn.startEff), market, dIn.endEff);
  }, [market, dIn, datesOk]);

  const run = useMemo(() => {
    if (!market || !datesOk || errors.length) return null;
    try { return runMonthly(market, dIn.cfg, dIn.startEff, dIn.endEff); } catch { return null; }
  }, [market, dIn, errors, datesOk]);
  const res = run?.res;
  const evContracts = useMemo(() => (run ? [run.spec] : []), [run]);
  const allFunds = useMemo(() => [...origins, ...stocks, mm], [origins, stocks, mm]);
  const st = res ? res.stats[run!.spec.id] : null;
  const ev = res ? res.events[run!.spec.id] : undefined;
  const payouts = useMemo(() => (res ? res.txns.filter((t) => t.tag === "payout") : []), [res]);
  const okPay = payouts.filter((t) => t.amount > 0).length;
  const failPay = payouts.length - okPay;
  const nProv = res ? res.txns.filter((t) => t.tag === "provision").length : 0;
  const acct = res?.byFund[mm.id];
  const lastAcct = acct ? acct[acct.length - 1] : 0;

  const th = "py-2 text-right text-[11px] font-normal text-t3";
  const fundNames = meta;
  const modeInfo = MODES.find((m) => m.id === mode)!;

  return (
    <div className="flex flex-wrap items-start gap-x-12 gap-y-10">
      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-5 border-t-2 border-t1 pt-4 lg:sticky lg:top-4">
        <h2 className="serif text-[20px] font-bold">試算條件</h2>
        <CompositeFields cfg={cfg0} onChange={(p) => setCfg((c) => ({ ...c, ...p }))} origins={origins} stocks={stocks} showMonths={false} periodPlan="monthly"
          afterMode={<>
            <PeriodPicker start={start} end={end} onStart={setStart} onEnd={setEnd} firstDate={floor} lastDate={lastDate} defaultEnd={latestAsof} />
            <MonthlyFields value={{ payDay, firstPay, payAmount, multiple }} onChange={onMonthly} initial={initial} defaults={{ firstPay: defFirstPay, payAmount: defPayAmount }} />
          </>} />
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
        {market && res && st && !res.txns.length && <div className="py-16 text-center text-xs text-t3">此期間沒有可交易的淨值資料，請調整起訖日。</div>}
        {run && res && st && ev && res.txns.length > 0 && (
          <>
            <p className="serif text-[17px] leading-[1.8] text-t2 sm:text-[20px]">
              <span className="block">{ymd(res.x[0])} 起將 <b className="text-t1">{money(initial)}</b> 單筆投入「{origin.short}」，每月 {days.join("、")} 日依「{modeInfo.label}」轉申購{" "}
              {targets.map((t) => meta[t.fund].short).join("、")}，</span>
              <span className="block">並提撥到「{mm.short}」專戶，自 {ymd(ev.firstPayDate)} 起每月 {payDay} 日領回 <b className="text-t1">{money(payAmount)}</b>。</span>
              <span className="block">期間共成功領回 <b className="text-t1">{okPay}</b> 次、累計 <b className="text-t1">{money(st.received)}</b>
              {failPay > 0 && <>，領回失敗 <b className="text-accent">{failPay}</b> 次</>}。</span>
              <span className="block">截至 {ymd(res.x.at(-1))} 合約現值 <b className="text-t1">{money(st.value)}</b>，年化報酬率{" "}
              <b style={{ color: st.irr == null ? undefined : chgColor(st.irr) }}>{st.irr == null ? "—" : fmtPct(st.irr * 100)}</b>。</span>
              {ev.stoppedOn ? <span className="block text-accent">已因連續三次領回失敗，於 {ymd(ev.stoppedOn)} 停止合約。</span>
                : ev.depletedOn ? <span className="block text-accent">已用罄（專戶餘額不足一次領回），自 {ymd(ev.depletedOn)} 起領回失敗。</span>
                : <span className="block">合約至試算期末仍持續中。</span>}
            </p>
            <WealthSummary invested={st.invested} value={st.value} received={st.received} profit={st.profit} ret={st.ret} />

            <StatGrid items={[
              { k: "年化報酬率 (XIRR，含領回)", v: st.irr == null ? "—" : fmtPct(st.irr * 100), c: st.irr == null ? undefined : chgColor(st.irr) },
              { k: "最大回檔（含已領回）", v: `${fmt(st.mdd, 1)}%` },
              { k: "成功領回", v: `${okPay} 次${failPay > 0 ? `（失敗 ${failPay} 次）` : ""}` },
              { k: "提撥專戶", v: `${nProv} 次` },
              { k: "期末專戶餘額", v: money(lastAcct) },
              { k: "合約狀態", v: ev.stoppedOn ? `${ymd(ev.stoppedOn)} 停止` : ev.depletedOn ? "已用罄（專戶餘額不足一次領回）" : "持續中" },
            ]} />

            <Card title="總資產成長（含已領回）" sub={`${ymd(res.x[0])} → ${ymd(res.x.at(-1))} · 領回的錢加回來，看整體有沒有賺`}>
              <WealthChart x={res.x} value={res.total} transit={res.inTransit} received={res.received} invested={res.invested} />
            </Card>

            <Card title="合約現值與在途資金" sub="不含已領回的金額；領回會讓合約現值逐步下降，整體成果請看上方「總資產」">
              <ResultChart r={res} />
            </Card>

            <Card title="專戶餘額與累計領回" sub={`「${mm.short}」專戶餘額、累計領回（含配息現金）`}>
              <div className="flex flex-col gap-5">
                <LineChart x={res.x} fmtY={wan} capBottom={0} height={220}
                  series={[
                    { key: "acct", name: "專戶餘額", color: "var(--accent)", y: acct ?? [], width: 1.8 },
                    { key: "rec", name: "累計領回", color: "var(--t1)", y: res.received, width: 1.6 },
                  ]} />
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-t2">
                  <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 bg-accent" />專戶餘額</span>
                  <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 bg-t1" />累計領回</span>
                </div>
              </div>
            </Card>

            <Card title="每月領回紀錄" sub={`共 ${payouts.length} 個領回日：成功 ${okPay} 次${failPay ? `、失敗 ${failPay} 次` : ""}`}>
              {payouts.length > 0 && (
                <div className="max-h-72 overflow-auto">
                  <table className="num w-full whitespace-nowrap text-[12.5px]">
                    <thead><tr className="sticky top-0 border-b border-t1 bg-background">
                      <th className="py-2 text-left font-sans text-[11px] font-normal text-t3">領回日</th>
                      <th className={th}>領回金額</th><th className={th}>專戶淨值</th><th className={th}>狀態</th>
                    </tr></thead>
                    <tbody>
                      {payouts.map((t, i) => (
                        <tr key={i} className="border-b border-line">
                          <td className="py-2 font-sans text-t1">{ymd(t.date)}</td>
                          <td className="py-2 text-right text-t1">{t.amount > 0 ? money(t.amount) : "—"}</td>
                          <td className="py-2 text-right text-t3">{fmt(t.price, 4)}</td>
                          <td className={`py-2 text-right font-sans ${t.amount > 0 ? "text-t2" : "text-accent"}`}>{t.amount > 0 ? "成功" : "領回失敗"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="text-[11px] leading-relaxed text-t3">領回日專戶餘額不足領回金額即為失敗，連續三次失敗且已無持有部位時合約停止。</p>
            </Card>

            {market && evContracts.length > 0 && <ScenarioSummary contracts={evContracts} market={market} funds={allFunds} latestAsof={latestAsof} />}

            <FutureTab contracts={evContracts} funds={allFunds} latestAsof={latestAsof} />

            <TxnDetails title={`交易明細（${res.txns.length} 筆）`} txns={res.txns} funds={fundNames} cal={market?.cal} />

            <CtaBanner text="想了解適合你的月月領搭配與領回設定？">
              <ContactCta label="聯絡我，一起規劃" className="btn btn-primary" />
            </CtaBanner>
          </>
        )}

        <div className="flex flex-col gap-1.5 text-[11px] leading-relaxed text-t3">
          <b className="text-t2">試算規則說明（金複合月月領）</b>
          <p>・首次領回日須為授權生效日起滿三十日後；每月 1 日或 15 日領回（遇非營業日順延），領回金額須為千元整數倍，且不得超過首次申購金額的 2%。</p>
          <p>・提撥倍數：專戶餘額低於領回金額時，自原始基金（不足時再依比例自各標的）轉換申購「領回金額 × 提撥倍數」到專戶；專戶為復華貨幣市場基金。</p>
          <p>・T+N 在途：提撥款項依基金交割天數於 T+N 營業日入帳，入帳前不能領回，期間資金以「在途資金」計入合約現值。</p>
          <p>・領回日專戶餘額不足即領回失敗；連續三次領回失敗且已無持有部位時，合約停止。</p>
          <p>・轉申購與扣款型態、停利回流規則同複合投資法；停利價款回流原始基金。</p>
          <p>・價格採實際單位淨值（非還原淨值）；配息以現金發放，單位數不變，領回與配息現金皆計入報酬與年化報酬（XIRR）。申購單位數與金額依規定進位，未計匯率、稅負與其他費用。</p>
          <p>・回測結果僅為歷史模擬，不代表未來績效，也不構成投資建議。</p>
        </div>
      </div>
    </div>
  );
}
