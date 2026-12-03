"use client";

import { useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import Card, { CtaBanner, StatGrid } from "./Card";
import ContactCta from "./ContactCta";
import type { CalcFund } from "./DcaCalc";
import { addYears, isDate } from "./PeriodPicker";
import ContractCard, { typeName, type FundPools } from "./calc/ContractCard";
import ResultChart from "./calc/ResultChart";
import TxnDetails from "./calc/TxnDetails";
import ScenarioSummary from "./sim/ScenarioSummary";
import FutureTab from "./sim/FutureTab";
import { DEFAULT_STOP_FEE } from "@/lib/composite";
import { useMarket } from "@/lib/engine/load";
import { simulate } from "@/lib/engine/simulate";
import { decodePortfolio, encodePortfolio, type ContractSpec, type SimParam } from "@/lib/engine/specs";
import { validate } from "@/lib/engine/validate";
import { chgColor, fmt, fmtPct, ymd } from "@/lib/format";
import { buildPools, filterEligible, fundsOf } from "@/lib/portfolioPools";
import { defaultFirstPay, defaultPayAmount, MM_FUND } from "@/lib/monthly";

const money = (v: number) => fmt(v, 0);
const COLORS = ["#4A7FA7", "#8A8F3C", "#9266A6", "#C27B3E", "#3F9C94", "#A65E6B", "#6B7FD7", "#B0A030"];

export default function PortfolioCalc({ funds, latestAsof }: { funds: CalcFund[]; latestAsof: string }) {
  const sp = useSearchParams();
  const meta = useMemo(() => Object.fromEntries(funds.map((f) => [f.id, f])), [funds]);
  const pools: FundPools = useMemo(() => buildPools(funds), [funds]);

  // 新合約預設：第一檔股票型基金、最新淨值日往前三年（不早於所涉基金成立日）
  const stock0 = pools.stocks[0] ?? pools.dca[0] ?? funds[0];
  const defaultStart = (...ids: string[]) => ids.reduce((s, id) => (meta[id] && meta[id].inception.replace(/\//g, "-") > s ? meta[id].inception.replace(/\//g, "-") : s), addYears(latestAsof, -3));
  const makeContract = (type: ContractSpec["type"], id: string): ContractSpec => {
    const origin = (pools.origins.find((f) => f.id === "12") ?? pools.origins[0])?.id ?? "";
    const target = { fund: (pools.stocks.find((f) => f.id === "03") ?? pools.stocks[0])?.id ?? "", amount: 33000, tp: 15 }; // 100 萬 ÷ 30 期，取千元整數
    switch (type) {
      case "lump": return { type, id, start: defaultStart(stock0.id), fund: stock0.id, amount: 100_000, feePct: 0 };
      case "dca": return { type, id, start: defaultStart(stock0.id), fund: stock0.id, amount: 10000, days: [1], feePct: 0, double: null, stop: null };
      default: {
        const start = defaultStart(origin, target.fund, ...(type === "monthly" ? [MM_FUND] : []));
        const base = { id, start, origin, initial: 1_000_000, feePct: 0, days: [1], mode: "std" as const, switchFeePct: 0, stopFeePct: DEFAULT_STOP_FEE, targets: [target] };
        return type === "composite" ? { ...base, type }
          : { ...base, type, payDay: 1, firstPay: defaultFirstPay(start, 1), payAmount: defaultPayAmount(1_000_000), multiple: 6 };
      }
    }
  };

  const [init] = useState(() => {
    const p = sp.get("p");
    const dec = p ? decodePortfolio(p) : null;
    // 網址是外部輸入：略過引用了不存在（或不開放）基金的合約，避免引擎找不到基金
    const f = dec ? filterEligible(dec.contracts, pools) : null;
    return { contracts: f?.kept ?? null, end: dec?.end, sim: dec?.sim ?? null, bad: p != null && !dec, dropped: f?.dropped ?? 0 };
  });
  const [contracts, setContracts] = useState<ContractSpec[]>(() => init.contracts ?? [makeContract("lump", "c1")]);
  // 合約編號只增不減（刪除後也不重用）；從網址還原時接在最大編號之後
  const [seq, setSeq] = useState(() => (init.contracts ?? [{ id: "c1" }]).reduce((m, c) => Math.max(m, Number(/^c(\d+)$/.exec(c.id)?.[1] ?? 0)), 0) + 1);
  const [end, setEnd] = useState(init.end && isDate(init.end) ? init.end : latestAsof);
  const [showBy, setShowBy] = useState(true);
  const [sim, setSim] = useState<SimParam | null>(init.sim);

  // 網址同步：合約或結束日改變（防抖）時 replaceState，不捲動、不觸發路由重算，重新整理或分享都能還原
  useEffect(() => {
    const t = setTimeout(() => {
      window.history.replaceState(null, "", `${window.location.pathname}?p=${encodePortfolio(sim ? { end, contracts, sim } : { end, contracts })}${window.location.hash}`);
    }, 400);
    return () => clearTimeout(t);
  }, [contracts, end, sim]);

  const ids = useMemo(() => [...new Set(contracts.flatMap(fundsOf))].filter((id) => meta[id]), [contracts, meta]);
  const { market, error } = useMarket(ids, meta);
  const lastDate = ids.map((i) => meta[i].asof).reduce((a, b) => (a < b ? a : b), latestAsof);
  const endOk = isDate(end);
  const endEff = end > lastDate ? lastDate : end;

  // 每類型依順序編號：「單筆 1」「定時定額 1」…，另附基金簡稱
  const names = useMemo(() => {
    const count: Record<string, number> = {};
    return Object.fromEntries(contracts.map((c) => {
      const n = (count[c.type] = (count[c.type] ?? 0) + 1);
      const f = meta[c.type === "lump" || c.type === "dca" ? c.fund : c.origin];
      return [c.id, `${typeName(c.type)} ${n}`.concat(f ? `・${f.short}` : "")];
    }));
  }, [contracts, meta]);

  const errors = useMemo(() => {
    const out: Record<string, string[]> = {};
    if (!market) return out;
    for (const c of contracts) {
      const e: string[] = [];
      if (!isDate(c.start)) e.push("開始日需填完整");
      else if (endOk) e.push(...validate(c, market, endEff));
      if (c.type === "lump" && !(c.amount > 0)) e.push("單筆投入金額須大於 0");
      if (c.type === "monthly" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(c.firstPay)) e.push("請填入首次領回年月");
      out[c.id] = [...new Set(e)];
    }
    return out;
  }, [market, contracts, endEff, endOk]);

  const valid = useMemo(() => (market && endOk ? contracts.filter((c) => !(errors[c.id] ?? []).length) : []), [market, endOk, contracts, errors]);
  const skipped = market ? contracts.filter((c) => !valid.includes(c)) : [];
  // 試算輸入延後一拍：連續輸入時先保持畫面順暢，再重算
  const dIn = useDeferredValue(useMemo(() => ({ valid, endEff }), [valid, endEff]));
  const dValid = dIn.valid;
  const res = useMemo(() => {
    if (!market || !dValid.length) return null;
    try { return simulate(dValid, dIn.endEff, market); } catch { return null; }
  }, [market, dValid, dIn.endEff]);
  const all = res?.stats.all;
  const colors = useMemo(() => Object.fromEntries(dValid.map((c, i) => [c.id, COLORS[i % COLORS.length]])), [dValid]);

  const lines = useMemo(() => {
    if (!res || !showBy) return [];
    return dValid.map((c) => ({
      label: names[c.id] ?? c.id, color: colors[c.id],
      line: res.byContract[c.id].map((v, i) => (res.x[i] < c.start ? null : v)),
    }));
  }, [res, showBy, dValid, names, colors]);

  const add = (type: ContractSpec["type"]) => { setContracts((cs) => [...cs, makeContract(type, `c${seq}`)]); setSeq(seq + 1); };
  const th = "py-2 text-right text-[11px] font-normal text-t3";
  const rows = res && all ? [{ id: "all", n: "合併", s: all, c: undefined as string | undefined }, ...dValid.map((c) => ({ id: c.id, n: names[c.id] ?? c.id, s: res.stats[c.id], c: colors[c.id] }))] : [];
  const depleted = res
    ? dValid.flatMap((c) => {
        const d = c.type === "monthly" ? res.events[c.id]?.depletedOn : undefined;
        return d && !res.events[c.id]?.stoppedOn ? [{ n: names[c.id] ?? c.id, d }] : [];
      })
    : [];
  const nTxn = res?.txns.length ?? 0;
  const lastTransit = res ? res.inTransit[res.inTransit.length - 1] : 0;

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-5 border-t-2 border-t1 pt-4">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="flex flex-col gap-2">
            <h2 className="serif text-[20px] font-bold">我的合約（{contracts.length}）</h2>
            <span className="text-xs text-t3">新增任意筆合約，每筆各自設定開始日與規則，下方合併計算。</span>
          </div>
          <label className="flex flex-col gap-2 text-xs text-t3">共用結束日
            <span className="flex items-center gap-1.5">
              <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="inp inp-line !px-2 !text-[13px]" />
              <button type="button" className="chip" onClick={() => setEnd(latestAsof)}>最新</button>
            </span>
            {endOk && end > lastDate && end !== latestAsof && <span className="text-accent">結束日晚於最新淨值日，已算到 {ymd(lastDate)}</span>}
            {endOk && end === latestAsof && lastDate < latestAsof && <span>部分基金淨值較舊，已算到 {ymd(lastDate)}</span>}
          </label>
        </div>
        <div className="chip-row">
          <span className="flex min-h-[34px] items-center text-xs text-t3">新增合約</span>
          {(["lump", "dca", "composite", "monthly"] as const).map((t) => (
            <button key={t} type="button" className="chip" onClick={() => add(t)}>＋ {typeName(t)}</button>
          ))}
        </div>
        {init.bad && <div role="alert" className="border border-line p-3 text-xs text-t2">網址中的組合資料無法讀取，已改為預設內容。</div>}
        {init.dropped > 0 && <div role="alert" className="border border-line p-3 text-xs text-t2">網址中有 {init.dropped} 筆合約使用了不開放試算的基金（例如外幣計價），已略過。</div>}
        {contracts.length === 0 && <div className="py-10 text-center text-xs text-t3">尚無合約，請由上方新增。</div>}
        <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr))]">
          {contracts.map((c) => (
            <ContractCard key={c.id} spec={c} name={names[c.id]} errors={errors[c.id] ?? []} pools={pools}
              onChange={(s) => setContracts((cs) => cs.map((x) => (x.id === c.id ? s : x)))}
              onRemove={() => setContracts((cs) => cs.filter((x) => x.id !== c.id))} />
          ))}
        </div>
      </section>

      <div className="flex min-w-0 flex-col gap-8">
        {!market && !error && contracts.length > 0 && <div className="py-16 text-center text-xs text-t3">載入淨值資料中…</div>}
        {error && <div className="py-16 text-center text-xs text-t3">{error}</div>}
        {market && !endOk && <div role="alert" className="border border-line p-4 text-[13px] text-t2">共用結束日需填完整。</div>}
        {market && skipped.length > 0 && endOk && (
          <div role="alert" className="flex flex-col gap-1 border border-line p-4 text-[13px] text-t1">
            <b>以下合約驗證未通過，已略過、不計入合併結果：</b>
            {skipped.map((c) => <span key={c.id} className="text-t2">・{names[c.id]}（詳見合約卡片上的說明）</span>)}
          </div>
        )}
        {market && endOk && !valid.length && contracts.length > 0 && <div className="py-16 text-center text-xs text-t3">沒有可試算的合約，請依卡片上的提示調整。</div>}
        {market && res && all && nTxn === 0 && <div className="py-16 text-center text-xs text-t3">此期間沒有可交易的淨值資料，請調整開始日或結束日。</div>}
        {market && res && all && nTxn > 0 && (
          <>
            <p className="serif text-[17px] leading-[1.8] text-t2 sm:text-[20px]">
              <span className="block">共 <b className="text-t1">{dValid.length}</b> 筆合約，{ymd(res.x[0])} 至 {ymd(res.x.at(-1))}，</span>
              <span className="block">累積投入 <b className="text-t1">{money(all.invested)}</b>，期末總值（含在途）<b className="text-t1">{money(all.value)}</b>
              {all.received > 0 && <>，已領回現金 <b className="text-t1">{money(all.received)}</b></>}，</span>
              <span className="block">損益 <b style={{ color: chgColor(all.profit) }}>{all.profit >= 0 ? "+" : ""}{money(all.profit)}</b>（<b style={{ color: chgColor(all.ret) }}>{fmtPct(all.ret)}</b>）。</span>
            </p>
            <StatGrid items={[
              { k: "累積投入", v: money(all.invested) },
              { k: "期末總值（含在途）", v: money(all.value) },
              { k: "已領回（配息＋月月領）", v: money(all.received) },
              { k: "損益", v: `${all.profit >= 0 ? "+" : ""}${money(all.profit)}`, c: chgColor(all.profit) },
              { k: "年化報酬率 (XIRR)", v: all.irr == null ? "—" : fmtPct(all.irr * 100), c: all.irr == null ? undefined : chgColor(all.irr) },
            ]} />
            <p className="-mt-4 text-[11px] text-t3">
              報酬率 {fmtPct(all.ret)}　最大回檔 {fmt(all.mdd, 1)}%　停利 {all.stops} 次　期末在途資金 {money(lastTransit)}
            </p>

            {depleted.length > 0 && (
              <p className="-mt-4 text-[11px] text-accent">
                {depleted.map((x) => `${x.n}：已用罄（專戶餘額不足一次領回），自 ${ymd(x.d)} 起領回失敗`).join("；")}
              </p>
            )}

            <Card title="合併資產走勢與在途資金" sub={`${ymd(res.x[0])} → ${ymd(res.x.at(-1))}`}
              right={<label className="flex cursor-pointer items-center gap-2 text-xs text-t2"><input type="checkbox" className="sq" checked={showBy} onChange={(e) => setShowBy(e.target.checked)} /> 疊加各合約曲線</label>}>
              <ResultChart r={res} compare={lines} />
            </Card>

            <Card title="合併與各合約統計" sub="各合約依自己的開始日起算；合併列的年化報酬為所有現金流合併計算的 XIRR">
              <div className="overflow-x-auto">
                <table className="num w-full whitespace-nowrap text-[12.5px]">
                  <thead><tr className="border-b border-t1">
                    <th className="py-2 text-left font-sans text-[11px] font-normal text-t3">合約</th>
                    <th className={th}>投入</th><th className={th}>現值</th><th className={th}>已領回</th><th className={th}>損益</th>
                    <th className={th}>報酬率</th><th className={th}>年化報酬</th><th className={th}>最大回檔</th><th className={th}>停利</th>
                  </tr></thead>
                  <tbody>
                    {rows.map((x) => (
                      <tr key={x.id} className={`border-b border-line ${x.id === "all" ? "font-bold" : ""}`}>
                        <td className="py-2.5 pr-3 font-sans text-[13px] text-t1">
                          {x.c && <i className="mr-1.5 inline-block h-2 w-2 align-middle" style={{ background: x.c }} />}{x.n}
                        </td>
                        <td className="py-2.5 text-right text-t2">{money(x.s.invested)}</td>
                        <td className="py-2.5 text-right text-t1">{money(x.s.value)}</td>
                        <td className="py-2.5 text-right text-t2">{x.s.received > 0 ? money(x.s.received) : "—"}</td>
                        <td className="py-2.5 text-right" style={{ color: chgColor(x.s.profit) }}>{x.s.profit >= 0 ? "+" : ""}{money(x.s.profit)}</td>
                        <td className="py-2.5 text-right" style={{ color: chgColor(x.s.ret) }}>{fmtPct(x.s.ret)}</td>
                        <td className="py-2.5 text-right" style={{ color: chgColor(x.s.irr) }}>{x.s.irr == null ? "—" : fmtPct(x.s.irr * 100)}</td>
                        <td className="py-2.5 text-right text-t2">{fmt(x.s.mdd, 1)}%</td>
                        <td className="py-2.5 text-right text-t2">{x.s.stops}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] leading-relaxed text-t3">已領回＝配息現金＋月月領領回金額。最大回檔各合約自其開始日起算；合併列為整體總值曲線的最大回檔。</p>
            </Card>

            <ScenarioSummary contracts={dValid} market={market} funds={funds} latestAsof={latestAsof} />

            <FutureTab contracts={dValid} funds={funds} latestAsof={lastDate} initial={init.sim} autoRun={!!init.sim} onSettings={setSim} />

            <TxnDetails title={`合併交易明細（${nTxn} 筆）`} txns={res.txns} funds={meta} contracts={Object.fromEntries(dValid.map((c) => [c.id, names[c.id] ?? c.id]))} cal={market.cal} />

            <CtaBanner text="想了解適合你的投資組合與投入方式？">
              <ContactCta label="聯絡我，一起規劃" className="btn btn-primary" />
            </CtaBanner>
          </>
        )}

        <div className="flex flex-col gap-1.5 text-[11px] leading-relaxed text-t3">
          <b className="text-t2">試算規則說明</b>
          <p>・各合約依其各自表單的規則計算：單筆、定時定額（含加倍扣款與停利）、複合投資法（母子基金，含停利回流）、月月領（含提撥與領回），詳細規則見各單頁說明；合併結果為各合約逐日加總。</p>
          <p>・T+N 在途：贖回與轉換款項依基金交割天數於 T+N 營業日入帳，期間資金以「在途資金」計入總值；國內股票型與國內平衡型互轉以次一營業日淨值計價。</p>
          <p>・價格採實際單位淨值（非還原淨值）；配息以現金發放，單位數不變，配息與月月領領回皆計入報酬與年化報酬（XIRR）。申購單位數與金額依規定進位，未計匯率、稅負與其他費用。</p>
          <p>・各合約開始日前不持有任何部位、資產為 0；驗證未通過的合約不納入計算。</p>
          <p>・回測結果僅為歷史模擬，不代表未來績效，也不構成投資建議。</p>
        </div>
      </div>
    </div>
  );
}
