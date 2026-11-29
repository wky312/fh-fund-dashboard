"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import Card, { CtaBanner, StatGrid } from "./Card";
import ContactCta from "./ContactCta";
import DayGrid, { parseDays } from "./DayGrid";
import type { CalcFund } from "./DcaCalc";
import PeriodPicker, { isDate } from "./PeriodPicker";
import ResultChart from "./calc/ResultChart";
import TargetRows from "./calc/TargetRows";
import TxnTable from "./calc/TxnTable";
import { addYears, alignLine, MODES, parseCompositeParams, resolveWindow, runComposite, startFloor, stopRecords, type CompositeCfg } from "@/lib/composite";
import { useMarket } from "@/lib/engine/load";
import type { Target } from "@/lib/engine/specs";
import { validate } from "@/lib/engine/validate";
import { chgColor, fmt, fmtPct, ymd } from "@/lib/format";
import { KIND_LABEL, type Kind } from "@/lib/types";

const money = (v: number) => `NT$${fmt(v, 0)}`;
const INITIALS = [500_000, 1_000_000, 2_000_000, 3_000_000];

export default function MotherChildCalc({ origins, stocks, latestAsof }: { origins: CalcFund[]; stocks: CalcFund[]; latestAsof: string }) {
  const sp = useSearchParams();
  const meta = useMemo(() => Object.fromEntries([...origins, ...stocks].map((f) => [f.id, f])), [origins, stocks]);
  const parsed = useMemo(() => parseCompositeParams((k) => sp.get(k), (v) => parseDays(v, 31)), [sp]);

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
  const [start, setStart] = useState(() => addYears(latestAsof, -(parsed.years ?? 5)));
  const [end, setEnd] = useState(latestAsof);
  const [showCmp, setShowCmp] = useState<Record<string, boolean>>({ noStop: true, origin: true, first: true });

  const origin = meta[originId];
  const ids = useMemo(() => [originId, ...targets.map((t) => t.fund)], [originId, targets]);
  const { market, error } = useMarket(ids, meta);

  const lastDate = ids.map((i) => meta[i]?.asof ?? latestAsof).reduce((a, b) => (a < b ? a : b));
  const datesOk = isDate(start) && isDate(end);
  const floor = useMemo(() => (market ? startFloor(market, ids) : undefined), [market, ids]);
  const { startEff, endEff } = useMemo(
    () => (market ? resolveWindow(market, ids, start, end, lastDate) : { startEff: start, endEff: end > lastDate ? lastDate : end }),
    [market, ids, start, end, lastDate],
  );

  const cfg: CompositeCfg = useMemo(() => ({
    origin: originId, initial, days, mode, r: mode === "custom" ? r : undefined, feePct, switchFeePct, stopFeePct, targets,
  }), [originId, initial, days, mode, r, feePct, switchFeePct, stopFeePct, targets]);

  const errors = useMemo(() => {
    if (!market) return [];
    if (!datesOk) return ["日期需填完整"];
    return validate({ type: "composite", id: "composite", start: startEff, origin: cfg.origin, initial: cfg.initial, feePct: cfg.feePct, days: cfg.days,
      mode: cfg.mode, r: cfg.r, switchFeePct: cfg.switchFeePct, stopFeePct: cfg.stopFeePct, targets: cfg.targets }, market, endEff);
  }, [market, cfg, startEff, endEff, datesOk]);

  const run = useMemo(() => (market && datesOk && !errors.length ? runComposite(market, cfg, startEff, endEff) : null), [market, cfg, startEff, endEff, errors, datesOk]);
  const res = run?.res;
  const st = res ? res.stats[run!.spec.id] : null;
  const stops = useMemo(() => (res ? stopRecords(res.txns, originId) : []), [res, originId]);
  const exhaustedOn = res ? res.events[run!.spec.id]?.exhaustedOn : undefined;
  const nSwitch = res ? res.txns.filter((t) => t.tag.startsWith("switch")).length : 0;
  const hasStop = targets.some((t) => t.tp !== null);

  const lines = useMemo(
    () => (run && res ? run.comps.filter((c) => showCmp[c.key]).map((c) => ({ label: c.label, line: alignLine(res.x, c) })) : []),
    [run, res, showCmp],
  );

  const label = "flex flex-col gap-2 text-xs text-t3";
  const th = "py-2 text-right text-[11px] font-normal text-t3";
  const originKinds = (["balanced", "combo", "bond"] as Kind[]).filter((k) => origins.some((f) => f.kind === k));
  const fundNames = Object.fromEntries([...origins, ...stocks].map((f) => [f.id, f]));
  const perMonth = targets.reduce((s, t) => s + t.amount, 0) * days.length;
  const rows = run && st ? [{ n: "複合投資法", s: st }, ...run.comps.map((c) => ({ n: c.label, s: c.stat }))] : [];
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
          footer={<>每月 {days.length} 次，標準型每月約自原始基金轉出 {money(perMonth)}，約 {fmt(initial / Math.max(perMonth, 1), 1)} 個月轉完。29–31 日在沒有該日的月份會略過。</>} />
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
        <label className={label}>約定轉申購手續費率（%，選填）
          <input type="number" min={0} max={5} step={0.1} value={switchFeePct} onChange={(e) => setSwitchFeePct(Number(e.target.value))} className="inp num" />
        </label>
        <label className={label}>停利轉申購手續費率（%，選填）
          <input type="number" min={0} max={5} step={0.1} value={stopFeePct} onChange={(e) => setStopFeePct(Number(e.target.value))} className="inp num" />
        </label>
        <div className={label}>圖表對照線
          {([["noStop", "同樣轉入、不停利"], ["origin", "原始基金單筆持有"], ["first", "第一檔標的單筆持有"]] as const).map(([k, n]) => (
            <label key={k} className="flex cursor-pointer items-center gap-2 text-xs text-t2">
              <input type="checkbox" className="sq" checked={showCmp[k]} onChange={(e) => setShowCmp((p) => ({ ...p, [k]: e.target.checked }))} /> {n}
            </label>
          ))}
        </div>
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
        {run && res && st && res.txns.length > 0 && (
          <>
            <p className="serif text-[17px] leading-[1.8] text-t2 sm:text-[20px]">
              {ymd(res.x[0])} 起將 <b className="text-t1">{money(initial)}</b> 單筆投入「{origin.short}」，每月 {days.join("、")} 日依「{modeInfo.label}」轉申購{" "}
              {targets.map((t) => `${meta[t.fund].short}（每次約當 ${money(t.amount)}${t.tp == null ? "，不停利" : `，停利 ${t.tp}%`}）`).join("、")}，共轉換 {nSwitch} 筆。
              截至 {ymd(res.x.at(-1))} 總資產 <b className="text-t1">{money(st.value)}</b>，報酬率 <b style={{ color: chgColor(st.ret) }}>{fmtPct(st.ret)}</b>
              {hasStop && <>，期間停利 <b className="text-t1">{st.stops}</b> 次</>}。
              {exhaustedOn && <span className="text-accent"> 原始基金於 {ymd(exhaustedOn)} 起已無可轉換的價值（用罄）。</span>}
            </p>
            <StatGrid items={[
              { k: "累積投入", v: money(st.invested) },
              { k: "期末總資產", v: money(st.value) },
              { k: "報酬率", v: fmtPct(st.ret), c: chgColor(st.ret) },
              { k: "年化報酬率 (IRR)", v: st.irr == null ? "—" : fmtPct(st.irr * 100), c: st.irr == null ? undefined : chgColor(st.irr) },
              { k: "最大回檔", v: `${fmt(st.mdd, 1)}%` },
            ]} />
            <p className="-mt-4 text-[11px] text-t3">
              {hasStop ? `停利 ${st.stops} 次　` : ""}{st.received > 0 ? `已領配息 ${money(st.received)}（現金發放，已計入報酬）` : ""}
            </p>

            <Card title="資產走勢與在途資金" sub={`${ymd(res.x[0])} → ${ymd(res.x.at(-1))}`}>
              <ResultChart r={res} compare={lines} />
            </Card>

            <Card title="策略比較" sub="同樣的起始本金、同一套引擎">
              <div className="overflow-x-auto">
                <table className="num w-full whitespace-nowrap text-[12.5px]">
                  <thead><tr className="border-b border-t1">
                    <th className="py-2 text-left font-sans text-[11px] font-normal text-t3">策略</th><th className={th}>期末資產</th>
                    <th className={th}>報酬率</th><th className={`hidden sm:table-cell ${th}`}>年化報酬</th><th className={th}>最大回檔</th>
                  </tr></thead>
                  <tbody>
                    {rows.map((x) => (
                      <tr key={x.n} className="border-b border-line">
                        <td className="max-w-[130px] whitespace-normal py-2.5 font-sans text-[13px] leading-tight text-t1 sm:max-w-none">{x.n}</td>
                        <td className="py-2.5 text-right text-t1">{money(x.s.value)}</td>
                        <td className="py-2.5 text-right" style={{ color: chgColor(x.s.ret) }}>{fmtPct(x.s.ret)}</td>
                        <td className="hidden py-2.5 text-right sm:table-cell" style={{ color: chgColor(x.s.irr) }}>{x.s.irr == null ? "—" : fmtPct(x.s.irr * 100)}</td>
                        <td className="py-2.5 text-right text-t2">{fmt(x.s.mdd, 1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] leading-relaxed text-t3">單筆持有＝同一起始日把「首次申購金額」一次投入該基金（同申購手續費率）。複合投資法含各標的在途資金與配息現金，年化報酬為考慮各期現金流的 XIRR。</p>
            </Card>

            {hasStop && (
              <Card title="停利紀錄" sub={stops.length ? `共 ${stops.length} 次，停利價款回流原始基金後該標的成本重新起算` : "此期間沒有觸發停利"}>
                {stops.length > 0 && (
                  <div className="max-h-72 overflow-auto">
                    <table className="num w-full whitespace-nowrap text-[12.5px]">
                      <thead><tr className="sticky top-0 border-b border-t1 bg-background">
                        <th className="py-2 text-left font-sans text-[11px] font-normal text-t3">停利日</th>
                        <th className="py-2 text-left font-sans text-[11px] font-normal text-t3">標的</th><th className={th}>本輪成本</th>
                        <th className={th}>贖回價金</th><th className={th}>報酬</th><th className={`hidden sm:table-cell ${th}`}>歷時</th>
                      </tr></thead>
                      <tbody>
                        {stops.map((s, i) => (
                          <tr key={i} className="border-b border-line">
                            <td className="py-2 font-sans text-t1">{ymd(s.date)}</td>
                            <td className="max-w-[110px] truncate py-2 font-sans text-t2">{meta[s.fund]?.short ?? s.fund}</td>
                            <td className="py-2 text-right text-t2">{money(s.cost)}</td>
                            <td className="py-2 text-right text-t1">{money(s.proceeds)}</td>
                            <td className="py-2 text-right" style={{ color: chgColor(s.gainPct) }}>{fmtPct(s.gainPct)}</td>
                            <td className="hidden py-2 text-right text-t3 sm:table-cell">{s.held} 天</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            )}

            <details className="border-y border-line py-3 text-xs text-t2">
              <summary className="cursor-pointer select-none text-[13px] font-medium text-t1">交易明細（{res.txns.length} 筆）＋</summary>
              <div className="mt-3"><TxnTable txns={res.txns} funds={fundNames} cal={market?.cal} /></div>
            </details>

            <CtaBanner text="想了解適合你的母子基金搭配與停利設定？">
              <ContactCta label="聯絡我，一起規劃" className="btn btn-primary" />
            </CtaBanner>
          </>
        )}

        <div className="flex flex-col gap-1.5 text-[11px] leading-relaxed text-t3">
          <b className="text-t2">試算規則說明</b>
          <p>・期初單筆申購原始基金；約定日（遇非營業日順延，同月兩日順延到同一天各轉一次；29–31 日於沒有該日的月份略過）自原始基金轉換申購各標的。</p>
          <p>・扣款型態：標準＝固定金額；加強＝標的淨值低於平均成本轉入 2 倍、手續費 8 折；積極＝低於平均成本 2 倍（8 折）、低於 8 成 3 倍（6 折）；自訂＝淨值較平均成本跌幅達門檻轉入 2 倍（8 折）。尚無持倉時一律 1 倍。</p>
          <p>・停利回流：各標的以目前淨值相對平均成本計算，達停利點即全數贖回，價款轉回原始基金（手續費率另計），該標的成本重新起算，授權繼續。</p>
          <p>・原始基金可轉換價值不足時，依各標的需求比例分配剩餘；用罄後不再轉換。在途中尚未入帳的單位不可再贖回。</p>
          <p>・T+N 在途：贖回款項依基金交割天數於 T+N 營業日入帳後才轉申購，期間資金以「在途資金」計入資產；國內股票型與國內平衡型互轉以次一營業日淨值計價。</p>
          <p>・價格採實際單位淨值（非還原淨值）；配息以現金發放，單位數不變，領回金額計入報酬與年化報酬（XIRR）。申購單位數與金額依規定進位，未計匯率、稅負與其他費用。</p>
          <p>・回測結果僅為歷史模擬，不代表未來績效，也不構成投資建議。</p>
        </div>
      </div>
    </div>
  );
}
