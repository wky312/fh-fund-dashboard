"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Card from "./Card";
import ContactCta from "./ContactCta";
import DayGrid, { parseDays } from "./DayGrid";
import LineChart, { type LSeries } from "./LineChart";
import PeriodPicker, { addYears, isDate } from "./PeriodPicker";
import { simulateMotherChild } from "@/lib/mother-child";
import { KIND_LABEL, type Kind, type NavSeries } from "@/lib/types";
import { chgColor, fmt, fmtPct, ymd } from "@/lib/format";

export type McFund = { id: string; short: string; kind: Kind };

const money = (v: number) => `NT$${fmt(v, 0)}`;
const wan = (v: number) => (Math.abs(v) >= 1e8 ? `${fmt(v / 1e8, 2)}億` : Math.abs(v) >= 1e4 ? `${fmt(v / 1e4, 0)}萬` : fmt(v, 0));
const TP = [null, 10, 15, 20, 30] as const;
const COLORS = { mc: "#5B8DEF", noStop: "#9B7BEA", motherOnly: "#A3A9B3", childOnly: "#E0A33A" } as const;
const inp = "w-full rounded-md border border-line bg-inset px-2.5 py-1.5 text-sm text-t1 outline-none focus:border-line2";

export default function MotherChildCalc({ mothers, childFunds, latestAsof }: { mothers: McFund[]; childFunds: McFund[]; latestAsof: string }) {
  const sp = useSearchParams();
  const pick = (list: McFund[], id: string | null, fallback?: string) => list.find((f) => f.id === id)?.id ?? list.find((f) => f.id === fallback)?.id ?? list[0].id;
  const [motherId, setMotherId] = useState(() => pick(mothers, sp.get("mother"), "12"));
  const [childId, setChildId] = useState(() => pick(childFunds, sp.get("child"), "03"));
  const [initial, setInitial] = useState(() => Number(sp.get("initial")) || 1_000_000);
  const [per, setPer] = useState(() => Number(sp.get("per")) || 10_000);
  const [days, setDays] = useState<number[]>(() => parseDays(sp.get("days")) ?? [6]);
  const [tp, setTp] = useState<number | null>(() => (sp.get("tp") === "none" ? null : Number(sp.get("tp")) > 0 ? Number(sp.get("tp")) : 15));
  const [feePct, setFeePct] = useState(0);
  const [start, setStart] = useState(() => addYears(latestAsof, -(Number(sp.get("years")) || 5)));
  const [end, setEnd] = useState(latestAsof);
  const [show, setShow] = useState<Record<string, boolean>>({ mc: true, noStop: true, motherOnly: true, childOnly: true });
  const [navs, setNavs] = useState<Record<string, NavSeries>>({});

  useEffect(() => {
    let live = true;
    for (const id of [motherId, childId]) {
      if (navs[id]) continue;
      fetch(`/data/nav/${id}.json`).then((r) => r.json() as Promise<NavSeries>)
        .then((n) => { if (live) setNavs((p) => ({ ...p, [id]: n })); }).catch(() => {});
    }
    return () => { live = false; };
  }, [motherId, childId, navs]);

  const mNav = navs[motherId], cNav = navs[childId];
  const firstDate = mNav && cNav ? (mNav.d[0] > cNav.d[0] ? mNav.d[0] : cNav.d[0]) : undefined;
  const lastDate = mNav && cNav ? (mNav.d.at(-1)! < cNav.d.at(-1)! ? mNav.d.at(-1)! : cNav.d.at(-1)!) : latestAsof;
  const datesOk = isDate(start) && isDate(end);
  const endEff = end > lastDate ? lastDate : end;
  const startEff = firstDate && start < firstDate ? firstDate : start;
  const valid = datesOk && initial > 0 && per > 0 && days.length > 0 && startEff < endEff;
  const daysKey = days.join(",");
  const mother = mothers.find((f) => f.id === motherId)!, child = childFunds.find((f) => f.id === childId)!;

  const res = useMemo(
    () => (mNav && cNav && valid ? simulateMotherChild(mNav, cNav, { initial, perTransfer: per, days, start: startEff, end: endEff, stopProfitPct: tp, feePct }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mNav, cNav, valid, initial, per, daysKey, startEff, endEff, tp, feePct],
  );

  const lines = useMemo(() => {
    if (!res) return [];
    const L: (LSeries & { on: boolean })[] = [
      { key: "mc", name: res.stats[0].label, color: COLORS.mc, y: res.total, on: show.mc },
    ];
    if (tp != null) L.push({ key: "noStop", name: "同樣轉入、不停利", color: COLORS.noStop, y: res.noStop, on: show.noStop });
    L.push({ key: "motherOnly", name: "母基金單筆持有", color: COLORS.motherOnly, y: res.motherOnly, on: show.motherOnly });
    L.push({ key: "childOnly", name: "子基金單筆持有", color: COLORS.childOnly, y: res.childOnly, on: show.childOnly });
    return L;
  }, [res, tp, show]);
  const shown = lines.filter((l) => l.on);

  const selectGroup = (list: McFund[], kinds: Kind[]) =>
    kinds.filter((k) => list.some((f) => f.kind === k)).map((k) => (
      <optgroup key={k} label={KIND_LABEL[k]}>{list.filter((f) => f.kind === k).map((f) => <option key={f.id} value={f.id}>{f.short}</option>)}</optgroup>
    ));
  const ready = !!mNav && !!cNav;

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
      <Card title="試算條件" className="h-fit lg:sticky lg:top-16">
        <label className="flex flex-col gap-1 text-xs text-t3">母基金（先單筆投入；平衡型 / 組合型 / 債券型）
          <select value={motherId} onChange={(e) => setMotherId(e.target.value)} className={inp}>{selectGroup(mothers, ["balanced", "combo", "bond"])}</select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-t3">子基金（每月轉入；股票型）
          <select value={childId} onChange={(e) => setChildId(e.target.value)} className={inp}>{selectGroup(childFunds, ["stock"])}</select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs text-t3">母基金單筆金額
            <input type="number" min={10000} step={100000} value={initial} onChange={(e) => setInitial(Number(e.target.value))} className={inp} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-t3">每次轉入子基金
            <input type="number" min={1000} step={1000} value={per} onChange={(e) => setPer(Number(e.target.value))} className={inp} />
          </label>
        </div>
        <DayGrid label="每月轉入日（可複選，遇非營業日順延）" days={days} onChange={setDays}
          footer={<>每月 {days.length} 次，每月自母基金轉出 {money(per * days.length)}，約 {fmt(initial / (per * days.length), 1)} 個月轉完</>} />
        <div className="flex flex-col gap-1 text-xs text-t3">停利點（子基金本輪累積報酬率達此值，全數贖回回流母基金）
          <div className="flex flex-wrap gap-1">
            {TP.map((v) => (
              <button key={String(v)} type="button" onClick={() => setTp(v)}
                className={`rounded border px-2 py-1 ${tp === v ? "border-info bg-info/20 text-t1" : "border-line text-t2 hover:bg-row"}`}>{v == null ? "不停利" : `${v}%`}</button>
            ))}
          </div>
          <input type="number" min={1} max={200} step={1} placeholder="自訂停利 %" value={tp ?? ""} onChange={(e) => setTp(e.target.value === "" ? null : Number(e.target.value))} className={`${inp} mt-1`} />
        </div>
        <PeriodPicker start={start} end={end} onStart={setStart} onEnd={setEnd} firstDate={firstDate} lastDate={lastDate} defaultEnd={latestAsof} />
        <label className="flex flex-col gap-1 text-xs text-t3">子基金申購手續費（%，選填）
          <input type="number" min={0} max={5} step={0.1} value={feePct} onChange={(e) => setFeePct(Number(e.target.value))} className={inp} />
        </label>
        <p className="text-[11px] leading-relaxed text-t3">
          規則：期初單筆投入母基金；每月於轉入日自母基金贖回固定金額、轉申購子基金；子基金累積報酬率達停利點即全數贖回回流母基金，成本重新起算。
          以還原淨值（配息再投入）回測，兩檔淨值日不同時以前一個淨值估算；不計贖回費用、稅負與匯率。歷史模擬不代表未來績效。
        </p>
      </Card>

      <div className="flex min-w-0 flex-col gap-4">
        {!ready && <Card><div className="py-16 text-center text-xs text-t3">載入淨值資料中…</div></Card>}
        {ready && !res && <Card><div className="py-16 text-center text-xs text-t3">{valid ? "此期間沒有足夠的淨值資料，請調整起訖日。" : "請檢查條件：金額需大於 0、至少選一個轉入日、起日需早於迄日（日期需填完整）。"}</div></Card>}
        {res && (() => {
          const main = res.stats[0];
          const motherOnly = res.stats.find((s) => s.key === "motherOnly")!, childOnly = res.stats.find((s) => s.key === "childOnly")!;
          return (
            <>
              <p className="text-sm leading-relaxed text-t2">
                {ymd(res.first)} 起將 <b className="text-t1">{money(initial)}</b> 單筆投入「{mother.short}」，每月 {days.join("、")} 日各轉 {money(per)} 申購「{child.short}」
                {tp == null ? "（不停利）" : `，子基金累積報酬達 ${tp}% 即停利回流`}。
                截至 {ymd(res.last)} 總資產 <b className="text-t1">{money(main.value)}</b>，報酬率 <b style={{ color: chgColor(main.ret) }}>{fmtPct(main.ret)}</b>
                {tp != null && <>，期間停利 <b className="text-t1">{res.stops.length}</b> 次</>}。
                {res.exhaustedOn && <span className="text-warn"> 母基金於 {ymd(res.exhaustedOn)} 已全數轉入子基金。</span>}
              </p>
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-line sm:grid-cols-5">
                {([
                  ["期末總資產", money(main.value), undefined],
                  ["報酬率", fmtPct(main.ret), chgColor(main.ret)],
                  ["年化報酬率 (IRR)", main.irr == null ? "—" : fmtPct(main.irr * 100), main.irr == null ? undefined : chgColor(main.irr)],
                  ["最大回檔", `${fmt(main.mdd, 1)}%`, undefined],
                  ["停利次數", tp == null ? "—" : `${res.stops.length} 次`, undefined],
                ] as [string, string, string | undefined][]).map(([k, v, c]) => (
                  <div key={k} className="bg-card-bg px-4 py-3">
                    <div className="text-[11px] text-t3">{k}</div>
                    <div className="mt-0.5 font-mono text-[15px] text-t1" style={c ? { color: c } : undefined}>{v}</div>
                  </div>
                ))}
              </div>

              <Card title="總資產走勢" sub={`${ymd(res.first)} → ${ymd(res.last)} · 起點皆為 ${money(initial)}`}>
                <LineChart x={res.x} series={shown} fmtY={wan} />
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-t2">
                  {lines.map((l) => (
                    <button key={l.key} type="button" onClick={() => setShow((p) => ({ ...p, [l.key]: !p[l.key] }))} className={`flex items-center gap-1.5 hover:text-t1 ${l.on ? "" : "opacity-40"}`}>
                      <i className="inline-block h-2 w-2 rounded-full" style={{ background: l.color }} />{l.name}
                    </button>
                  ))}
                </div>
              </Card>

              <Card title="母子基金部位" sub="複合投資法下，資產在母基金與子基金之間的分布">
                <LineChart x={res.x} fmtY={wan} fill capBottom={0}
                  series={[{ key: "m", name: `母基金 ${mother.short}`, color: "#A3A9B3", y: res.mother }, { key: "c", name: `子基金 ${child.short}`, color: "#EF5350", y: res.child }]} />
                <div className="flex flex-wrap gap-x-4 text-[11px] text-t2">
                  <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full bg-[#A3A9B3]" />母基金市值（期末 {money(res.motherEnd)}）</span>
                  <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full bg-[#EF5350]" />子基金市值（期末 {money(res.childEnd)}）</span>
                </div>
              </Card>

              <Card title="策略比較" sub="同樣的起始本金">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-0 whitespace-nowrap font-mono text-[12px] tabular-nums">
                    <thead><tr className="text-[11px] text-t3">
                      <th className="py-1.5 text-left font-sans font-normal">策略</th><th className="py-1.5 text-right font-normal">期末資產</th>
                      <th className="py-1.5 text-right font-normal">報酬率</th><th className="hidden py-1.5 text-right font-normal sm:table-cell">年化報酬</th><th className="py-1.5 text-right font-normal">最大回檔</th>
                    </tr></thead>
                    <tbody>
                      {res.stats.map((s) => (
                        <tr key={s.key} className="border-t border-line">
                          <td className="max-w-[130px] whitespace-normal py-2 font-sans text-[12px] leading-tight text-t1 sm:max-w-none"><i className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: COLORS[s.key] }} />{s.label}</td>
                          <td className="py-2 text-right text-t1">{money(s.value)}</td>
                          <td className="py-2 text-right" style={{ color: chgColor(s.ret) }}>{fmtPct(s.ret)}</td>
                          <td className="hidden py-2 text-right sm:table-cell" style={{ color: chgColor(s.irr) }}>{s.irr == null ? "—" : fmtPct(s.irr * 100)}</td>
                          <td className="py-2 text-right text-t2">{fmt(s.mdd, 1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] leading-relaxed text-t3">
                  母基金單筆持有（{mother.short}）最大回檔 {fmt(motherOnly.mdd, 1)}%、子基金單筆持有（{child.short}）最大回檔 {fmt(childOnly.mdd, 1)}%；複合投資法的結果介於兩者之間，
                  實際表現取決於子基金在轉入期間的走勢與停利時點。年化報酬為單筆投入起訖的年化。
                </p>
              </Card>

              {tp != null && (
                <Card title="停利紀錄" sub={res.stops.length ? `共 ${res.stops.length} 次，每次回流母基金後成本重新起算` : "此期間沒有觸發停利"}>
                  {res.stops.length > 0 && (
                    <div className="max-h-72 overflow-auto">
                      <table className="w-full whitespace-nowrap font-mono text-[12px] tabular-nums">
                        <thead><tr className="sticky top-0 bg-card-bg text-[11px] text-t3">
                          <th className="py-1.5 text-left font-sans font-normal">停利日</th><th className="py-1.5 text-right font-normal">本輪成本</th>
                          <th className="py-1.5 text-right font-normal">贖回金額</th><th className="py-1.5 text-right font-normal">報酬</th><th className="hidden py-1.5 text-right font-normal sm:table-cell">歷時</th>
                        </tr></thead>
                        <tbody>
                          {res.stops.map((s) => (
                            <tr key={s.date} className="border-t border-line">
                              <td className="py-1.5 font-sans text-t1">{ymd(s.date)}</td><td className="py-1.5 text-right text-t2">{money(s.cost)}</td>
                              <td className="py-1.5 text-right text-t1">{money(s.proceeds)}</td><td className="py-1.5 text-right" style={{ color: chgColor(s.gainPct) }}>{fmtPct(s.gainPct)}</td>
                              <td className="hidden py-1.5 text-right text-t3 sm:table-cell">{s.held} 天</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-line bg-card-bg px-5 py-4">
                <span className="text-sm text-t2">想了解適合你的母子基金搭配與停利設定？</span>
                <ContactCta label="聯絡我，一起規劃" className="rounded-md bg-[#06C755] px-4 py-2 text-sm font-semibold text-white hover:brightness-110" />
              </div>
            </>
          );
        })()}
      </div>
    </div>
  );
}
