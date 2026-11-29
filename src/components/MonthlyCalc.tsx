"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import Card, { CtaBanner, StatGrid } from "./Card";
import ContactCta from "./ContactCta";
import DayGrid, { parseDays } from "./DayGrid";
import type { CalcFund } from "./DcaCalc";
import LineChart from "./LineChart";
import PeriodPicker, { isDate } from "./PeriodPicker";
import ResultChart from "./calc/ResultChart";
import TargetRows from "./calc/TargetRows";
import TxnTable from "./calc/TxnTable";
import { addYears, MODES, resolveWindow, startFloor, type CompositeCfg } from "@/lib/composite";
import { useMarket } from "@/lib/engine/load";
import type { Target } from "@/lib/engine/specs";
import { validate } from "@/lib/engine/validate";
import { chgColor, fmt, fmtPct, ymd } from "@/lib/format";
import { defaultFirstPay, defaultPayAmount, parseMonthlyParams, runMonthly, specFromMonthly, type MonthlyCfg } from "@/lib/monthly";
import { KIND_LABEL, type Kind } from "@/lib/types";

const money = (v: number) => `NT$${fmt(v, 0)}`;
const INITIALS = [500_000, 1_000_000, 2_000_000, 3_000_000];
const wan = (v: number) => (Math.abs(v) >= 1e8 ? `${(v / 1e8).toFixed(2)}億` : Math.abs(v) >= 1e4 ? `${Math.round(v / 1e4).toLocaleString("en-US")}萬` : Math.round(v).toLocaleString("en-US"));

export default function MonthlyCalc({ origins, stocks, mm, latestAsof }: { origins: CalcFund[]; stocks: CalcFund[]; mm: CalcFund; latestAsof: string }) {
  const sp = useSearchParams();
  const meta = useMemo(() => Object.fromEntries([...origins, ...stocks, mm].map((f) => [f.id, f])), [origins, stocks, mm]);
  const parsed = useMemo(() => parseMonthlyParams((k) => sp.get(k), (v) => parseDays(v, 31)), [sp]);

  const [originId, setOriginId] = useState(() => origins.find((f) => f.id === parsed.cfg.origin)?.id ?? origins.find((f) => f.id === "12")?.id ?? origins[0].id);
  const [initial, setInitial] = useState(parsed.cfg.initial);
  const [days, setDays] = useState<number[]>(parsed.cfg.days);
  const [mode, setMode] = useState<CompositeCfg["mode"]>(parsed.cfg.mode);
  const [r, setR] = useState(parsed.cfg.r ?? -10);
  const [feePct, setFeePct] = useState(parsed.cfg.feePct);
  const [switchFeePct, setSwitchFeePct] = useState(parsed.cfg.switchFeePct);
  const [stopFeePct, setStopFeePct] = useState(parsed.cfg.stopFeePct);
  const [targets, setTargets] = useState<Target[]>(() => {
    const seen = new Set<string>();
    const ok = parsed.cfg.targets.filter((t) => stocks.some((f) => f.id === t.fund) && !seen.has(t.fund) && seen.add(t.fund));
    return ok.length ? ok : [{ fund: stocks.find((f) => f.id === "03")?.id ?? stocks[0].id, amount: 10000, tp: 15 }];
  });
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

  const firstPay = firstPayOv ?? (isDate(startEff) ? defaultFirstPay(startEff, payDay) : "");
  const payAmount = payOv ?? defaultPayAmount(initial);

  const cfg: MonthlyCfg = useMemo(() => ({
    origin: originId, initial, days, mode, r: mode === "custom" ? r : undefined, feePct, switchFeePct, stopFeePct, targets,
    payDay, firstPay, payAmount, multiple,
  }), [originId, initial, days, mode, r, feePct, switchFeePct, stopFeePct, targets, payDay, firstPay, payAmount, multiple]);

  const errors = useMemo(() => {
    if (!market) return [];
    if (!datesOk) return ["日期需填完整"];
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(firstPay)) return ["請填入首次領回年月"];
    return validate(specFromMonthly(cfg, startEff), market, endEff);
  }, [market, cfg, startEff, endEff, datesOk, firstPay]);

  const run = useMemo(() => (market && datesOk && !errors.length ? runMonthly(market, cfg, startEff, endEff) : null), [market, cfg, startEff, endEff, errors, datesOk]);
  const res = run?.res;
  const st = res ? res.stats[run!.spec.id] : null;
  const ev = res ? res.events[run!.spec.id] : undefined;
  const payouts = useMemo(() => (res ? res.txns.filter((t) => t.tag === "payout") : []), [res]);
  const okPay = payouts.filter((t) => t.amount > 0).length;
  const failPay = payouts.length - okPay;
  const nProv = res ? res.txns.filter((t) => t.tag === "provision").length : 0;
  const acct = res?.byFund[mm.id];
  const lastAcct = acct ? acct[acct.length - 1] : 0;

  const label = "flex flex-col gap-2 text-xs text-t3";
  const th = "py-2 text-right text-[11px] font-normal text-t3";
  const originKinds = (["balanced", "combo", "bond"] as Kind[]).filter((k) => origins.some((f) => f.kind === k));
  const fundNames = meta;
  const perMonth = targets.reduce((s, t) => s + t.amount, 0) * days.length;
  const modeInfo = MODES.find((m) => m.id === mode)!;

  return (
    <div className="flex flex-wrap items-start gap-x-12 gap-y-10">
      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-5 border-t-2 border-t1 pt-4 lg:sticky lg:top-4">
        <h2 className="serif text-[20px] font-bold">試算條件</h2>
        <label className={label}>原始基金（母基金，先單筆投入；平衡型 / 組合型 / 債券型）
          <select value={originId} onChange={(e) => { setOriginId(e.target.value); setTargets((ts) => ts.filter((t) => t.fund !== e.target.value)); }} className="inp">
            {originKinds.map((k) => (
              <optgroup key={k} label={KIND_LABEL[k]}>{origins.filter((f) => f.kind === k).map((f) => <option key={f.id} value={f.id}>{f.short}</option>)}</optgroup>
            ))}
          </select>
        </label>
        <div className={label}>原始基金首次申購金額（≥ 240,000）
          <div className="chip-row">
            {INITIALS.map((a) => <button key={a} type="button" aria-pressed={initial === a} onClick={() => setInitial(a)} className="chip num">{a / 10000} 萬</button>)}
          </div>
          <input type="number" min={240000} step={10000} value={initial} onChange={(e) => setInitial(Number(e.target.value))} className="inp num" aria-label="自訂首次申購金額" />
        </div>
        <label className={label}>原始基金申購手續費率（%，選填）
          <input type="number" min={0} max={5} step={0.1} value={feePct} onChange={(e) => setFeePct(Number(e.target.value))} className="inp num" />
        </label>
        <TargetRows targets={targets} onChange={setTargets} exclude={originId} options={stocks} />
        <DayGrid max={31} label="約定轉申購日（可複選，遇非營業日順延至下一個營業日）" days={days} onChange={setDays}
          footer={<>每月 {days.length} 次，標準型每月約自原始基金轉出 {money(perMonth)}。29–31 日在沒有該日的月份會略過。</>} />
        <div className={label}>扣款型態
          <div className="chip-row">
            {MODES.map((m) => <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)} className="chip">{m.label}</button>)}
          </div>
          <span className="text-[11px] text-t3">{modeInfo.desc}</span>
          {mode === "custom" && (
            <label className={label}>標的淨值較平均成本跌幅達（%，須為不高於 -5 的整數）
              <input type="number" max={-5} step={1} value={r} onChange={(e) => setR(Number(e.target.value))} className="inp num" />
            </label>
          )}
        </div>
        <PeriodPicker start={start} end={end} onStart={setStart} onEnd={setEnd} firstDate={floor} lastDate={lastDate} defaultEnd={latestAsof} />

        <div className="flex flex-col gap-5 border-t border-line pt-5">
          <b className="text-[13px] text-t1">月月領設定</b>
          <div className={label}>每月領回日
            <div className="chip-row">
              {([1, 15] as const).map((d) => <button key={d} type="button" aria-pressed={payDay === d} onClick={() => setPayDay(d)} className="chip num">每月 {d} 日</button>)}
            </div>
            <span className="text-[11px] text-t3">遇非營業日順延至下一個營業日</span>
          </div>
          <label className={label}>首次領回年月（須滿開始日後三十日；預設開始日後 2 個月）
            <input type="month" value={firstPay} onChange={(e) => setFirstPayOv(e.target.value || null)} className="inp num" />
            {firstPayOv != null && <button type="button" className="chip self-start" onClick={() => setFirstPayOv(null)}>恢復預設</button>}
          </label>
          <label className={label}>每月領回金額（千元整數倍，上限為首次申購金額的 2% ＝ {money(Math.floor(initial * 0.02))}）
            <input type="number" min={1000} step={1000} value={payAmount} onChange={(e) => setPayOv(Number(e.target.value))} className="inp num" />
            {payOv != null && <button type="button" className="chip self-start" onClick={() => setPayOv(null)}>恢復預設</button>}
          </label>
          <label className={label}>提撥倍數（專戶餘額低於領回金額時，一次提撥「領回金額 × 倍數」，2–24 倍）
            <input type="number" min={2} max={24} step={1} value={multiple} onChange={(e) => setMultiple(Number(e.target.value))} className="inp num" />
          </label>
        </div>

        <label className={label}>約定轉申購手續費率（%，選填）
          <input type="number" min={0} max={5} step={0.1} value={switchFeePct} onChange={(e) => setSwitchFeePct(Number(e.target.value))} className="inp num" />
        </label>
        <label className={label}>停利轉申購手續費率（%，選填）
          <input type="number" min={0} max={5} step={0.1} value={stopFeePct} onChange={(e) => setStopFeePct(Number(e.target.value))} className="inp num" />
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
        {market && res && st && !res.txns.length && <div className="py-16 text-center text-xs text-t3">此期間沒有可交易的淨值資料，請調整起訖日。</div>}
        {run && res && st && ev && res.txns.length > 0 && (
          <>
            <p className="serif text-[17px] leading-[1.8] text-t2 sm:text-[20px]">
              {ymd(res.x[0])} 起將 <b className="text-t1">{money(initial)}</b> 單筆投入「{origin.short}」，每月 {days.join("、")} 日依「{modeInfo.label}」轉申購{" "}
              {targets.map((t) => meta[t.fund].short).join("、")}，並提撥到「{mm.short}」專戶，自 {ymd(ev.firstPayDate)} 起每月 {payDay} 日領回 <b className="text-t1">{money(payAmount)}</b>。
              期間共成功領回 <b className="text-t1">{okPay}</b> 次、累計 <b className="text-t1">{money(st.received)}</b>
              {failPay > 0 && <>，領回失敗 <b className="text-accent">{failPay}</b> 次</>}
              ；截至 {ymd(res.x.at(-1))} 合約現值 <b className="text-t1">{money(st.value)}</b>，年化報酬率{" "}
              <b style={{ color: st.irr == null ? undefined : chgColor(st.irr) }}>{st.irr == null ? "—" : fmtPct(st.irr * 100)}</b>。
              {ev.stoppedOn ? <span className="text-accent"> 已因連續三次領回失敗，於 {ymd(ev.stoppedOn)} 停止合約。</span> : <span> 合約至試算期末仍持續中。</span>}
            </p>
            <StatGrid items={[
              { k: "累積投入", v: money(st.invested) },
              { k: "期末合約現值", v: money(st.value) },
              { k: "累計領回", v: money(st.received) },
              { k: "年化報酬率 (XIRR，含領回)", v: st.irr == null ? "—" : fmtPct(st.irr * 100), c: st.irr == null ? undefined : chgColor(st.irr) },
              { k: "合約停止日", v: ev.stoppedOn ? ymd(ev.stoppedOn) : "持續中" },
            ]} />
            <p className="-mt-4 text-[11px] text-t3">
              提撥 {nProv} 次　期末專戶餘額 {money(lastAcct)}　成功領回 {okPay} 次{failPay > 0 ? `　領回失敗 ${failPay} 次` : ""}
            </p>

            <Card title="合約現值與在途資金" sub={`${ymd(res.x[0])} → ${ymd(res.x.at(-1))}`}>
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

            <details className="border-y border-line py-3 text-xs text-t2">
              <summary className="cursor-pointer select-none text-[13px] font-medium text-t1">交易明細（{res.txns.length} 筆）＋</summary>
              <div className="mt-3"><TxnTable txns={res.txns} funds={fundNames} cal={market?.cal} /></div>
            </details>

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
