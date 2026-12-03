"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import Card, { CtaBanner, StatGrid } from "../Card";
import ContactCta from "../ContactCta";
import type { CalcFund } from "../DcaCalc";
import LineChart from "../LineChart";
import Histogram from "./Histogram";
import { toLite } from "./parts";
import { prob, wan } from "./simFormat";
import { toFundInfo, type FundInfo } from "@/lib/engine/market";
import type { ContractSpec } from "@/lib/engine/specs";
import { chgColor, DOWN, fmt, fmtPct, UP, ymd } from "@/lib/format";
import { fundsOf } from "@/lib/portfolioPools";
import type { SimSummary } from "@/lib/sim/aggregate";
import type { ReturnMode } from "@/lib/sim/bootstrap";
import type { Adequacy } from "@/lib/sim/history";
import { DEFAULT_SIM, HORIZONS, MODE_INFO, type SimSettings } from "@/lib/sim/job";
import { addYearsIso } from "@/lib/sim/synth";
import type { PathOut } from "@/lib/sim/runPaths";
import { useBootstrap } from "@/lib/sim/useBootstrap";

const MODES: ReturnMode[] = ["cons", "hist", "zero"];
const FAN = "var(--accent)";

/** 組合的未來情境模擬（Bootstrap，非預測）：使用者按「開始模擬」才跑 */
export default function FutureTab({ contracts, funds, latestAsof, initial, autoRun = false, onSettings }: {
  contracts: ContractSpec[]; funds: CalcFund[]; latestAsof: string;
  initial?: SimSettings | null; autoRun?: boolean; onSettings?: (s: SimSettings) => void;
}) {
  const [settings, setSettings] = useState<SimSettings>(initial ?? DEFAULT_SIM);
  const { state, run } = useBootstrap();
  const [runKey, setRunKey] = useState("");
  const meta = useMemo(() => Object.fromEntries(funds.map((f) => [f.id, f])), [funds]);
  const lite = useMemo(() => Object.fromEntries(funds.map((f) => [f.id, toLite(f)])), [funds]);
  const infos = useMemo(() => {
    const o: Record<string, FundInfo> = {};
    for (const f of funds) { const i = toFundInfo(f); if (i) o[f.id] = i; }
    return o;
  }, [funds]);
  const ids = useMemo(() => [...new Set(contracts.flatMap(fundsOf))].filter((id) => meta[id]), [contracts, meta]);
  const key = JSON.stringify([contracts, latestAsof, settings]);
  const stale = state.status === "done" && runKey !== key;

  const start = (s: SimSettings = settings) => {
    if (!contracts.length) return;
    setRunKey(JSON.stringify([contracts, latestAsof, s]));
    onSettings?.(s);
    run({ contracts, ids, infos, funds: lite, latest: latestAsof, settings: s });
  };
  const pick = (s: SimSettings) => {
    setSettings(s);
    // 已經跑過的話，切換設定就直接重跑（使用者已主動要求過模擬）
    if (state.status === "done" || state.status === "blocked") start(s);
  };

  // 從網址還原（例如由推薦組合卡片「看完整模擬」進入）：合約就緒後自動跑一次
  const auto = useRef(autoRun);
  const autoStart = useEffectEvent(() => start());
  const ready = contracts.length > 0;
  useEffect(() => {
    if (!auto.current || !ready) return;
    // 在 timeout 觸發時才標記已執行（Strict Mode 會先清掉第一次排的 timeout）
    const t = setTimeout(() => {
      auto.current = false;
      autoStart();
      // 內容是載入淨值後才出現，瀏覽器原生的 #future 錨點捲動會落空，這裡補捲一次
      if (window.location.hash === "#future") document.getElementById("future")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
    return () => clearTimeout(t);
  }, [ready]);

  const running = state.status === "loading" || state.status === "running";
  return (
    <section id="future" className="flex scroll-mt-6 flex-col gap-5 border-t-2 border-t1 pt-4">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold tracking-[.2em] text-accent">FUTURE SCENARIOS</span>
        <h2 className="serif text-[22px] font-black">未來情境模擬（非預測）</h2>
        <p className="max-w-3xl text-[13px] leading-relaxed text-t2">
          把組合內基金<b className="text-t1">真實的歷史漲跌</b>切成一個月一段、隨機重新排列，模擬出 1,000 種未來可能的走勢，
          每一種都用和上方相同的合約規則逐日試算。目的是讓你先感受「可能會遇到多大的起伏」，再看報酬的可能範圍——不是預測，也不保證任何結果。
        </p>
      </div>

      <div className="flex flex-col gap-4 border-y border-line py-4">
        <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs text-t3">模擬期間</span>
            <div className="chip-row">
              {HORIZONS.map((y) => (
                <button key={y} type="button" className="chip" aria-pressed={settings.y === y} disabled={running} onClick={() => pick({ ...settings, y })}>{y} 年</button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs text-t3">報酬假設</span>
            <div className="chip-row">
              {MODES.map((a) => (
                <button key={a} type="button" className="chip" aria-pressed={settings.a === a} disabled={running} onClick={() => pick({ ...settings, a })}>{MODE_INFO[a].label}</button>
              ))}
            </div>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-t3">{MODE_INFO[settings.a].note}</p>
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" className="btn btn-primary" disabled={running || !contracts.length} onClick={() => start()}>
            {running ? "模擬中…" : state.status === "done" ? (stale ? "用目前設定重新模擬" : "重新模擬") : "開始模擬"}
          </button>
          {state.status === "running" && <Progress done={state.done} total={state.total} />}
          {state.status === "loading" && <span className="text-xs text-t3">準備歷史資料中…</span>}
          {!running && <span className="text-xs text-t3">所有合約假設從最新淨值日（{ymd(latestAsof)}）同時開始，依相同規則投入。</span>}
        </div>
      </div>

      {state.status === "error" && <div role="alert" className="border border-line p-4 text-[13px] text-t2">{state.message}</div>}
      {state.status === "blocked" && <Blocked a={state.adequacy} />}
      {state.status === "done" && (
        <div className={`flex flex-col gap-8 transition-opacity ${stale ? "opacity-40" : ""}`} aria-busy={running}>
          {stale && <p role="status" className="text-[13px] font-medium text-accent">合約或設定已變更，下方仍是上一次的結果；請按「用目前設定重新模擬」。</p>}
          <Results s={state.summary} paths={state.paths} a={state.adequacy} settings={state.settings} dropped={state.dropped} />
        </div>
      )}
      {state.status === "idle" && (
        <p className="text-[13px] leading-relaxed text-t3">按「開始模擬」後才會計算（約數秒）。結果包含：多少情境會低於投入本金、過程中可能的最大回檔、資產的可能範圍與分布。</p>
      )}
    </section>
  );
}

function Progress({ done, total }: { done: number; total: number }) {
  const pct = total ? (done / total) * 100 : 0;
  return (
    <span className="flex min-w-[200px] flex-1 items-center gap-3" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
      <span className="h-1.5 flex-1 bg-wash"><span className="block h-full bg-t1 transition-[width]" style={{ width: `${pct}%` }} /></span>
      <span className="num text-xs text-t3">{fmt(done, 0)} / {fmt(total, 0)}</span>
    </span>
  );
}

function Blocked({ a }: { a: Adequacy }) {
  return (
    <div role="alert" className="flex flex-col gap-2 border border-line p-4 text-[13px] leading-relaxed text-t2">
      <b className="text-t1">歷史資料不足，暫不提供未來情境模擬</b>
      <p>
        組合內所有基金共同擁有的歷史只有約 {fmt(a.years, 1)} 年（{a.limiting.map((l) => `${l.short} 自 ${ymd(l.navStart)} 起才有淨值`).join("、")}），
        不到 3 年，抽樣很可能沒有經歷過大跌，模擬結果會低估風險。
      </p>
      {a.suggest.some((s) => s.alts.length) && (
        <p>可改用歷史較長的同類基金比較（僅供比較，非推薦）：{a.suggest.filter((s) => s.alts.length).map((s) => `${s.missing.short} → ${s.alts.map((f) => f.short).join("、")}`).join("；")}。</p>
      )}
    </div>
  );
}

const YEAR_ROWS = [1, 2, 3, 5, 7, 10, 15, 20];

function Results({ s, paths, a, settings, dropped }: { s: SimSummary; paths: PathOut[]; a: Adequacy; settings: SimSettings; dropped: string[] }) {
  const Y = settings.y;
  const [pick, setPick] = useState<{ kind: "p10" | "p50" | "p90" | "rand"; i: number } | null>(null);
  const [seed, setSeed] = useState(1);
  const sel = pick ? paths[pick.i] : null;
  const x = s.months;
  const series = [
    { key: "p50", name: "中位數", color: FAN, y: s.bands.p50, width: 2.2 },
    { key: "inv", name: "累積投入", color: "var(--t2)", y: s.invested, width: 1.4, dash: "5 4" },
    ...(sel ? [{ key: "sel", name: pickLabel(pick!.kind), color: "var(--t1)", y: Array.from(sel.wealth), width: 1.6 }] : []),
    { key: "p95", name: "較好 5%", color: FAN, y: s.bands.p95, width: 0.8, opacity: 0.45 },
    { key: "p75", name: "較好 25%", color: FAN, y: s.bands.p75, width: 0.8, opacity: 0.45 },
    { key: "p25", name: "較差 25%", color: FAN, y: s.bands.p25, width: 0.8, opacity: 0.45 },
    { key: "p5", name: "較差 5%", color: FAN, y: s.bands.p5, width: 0.8, opacity: 0.45 },
  ];
  const randomPath = () => {
    // 不用 Math.random：同樣的點擊順序得到同樣的情境，方便和客戶一起看
    const n = paths.length;
    const i = (seed * 7919 + 104729) % n;
    setSeed(seed + 1);
    setPick({ kind: "rand", i });
  };
  const yearRows = YEAR_ROWS.filter((y) => y <= Y).map((y) => {
    // 依日期取「滿 y 年」的月底；最後一列＝模擬終點，與上方期末數字一致
    const target = addYearsIso(x[0], y);
    const found = x.findIndex((d) => d >= target);
    const j = y === Y || found < 0 ? x.length - 1 : found;
    return { y, j, loss: s.lossByMonth[j], p5: s.bands.p5[j], p50: s.bands.p50[j], p95: s.bands.p95[j], inv: s.invested[j] };
  });
  const f = s.final;
  const irr = s.irr;
  return (
    <>
      <p className="text-xs leading-relaxed text-t3">
        抽樣來源：{ymd(a.from)} – {ymd(a.to)}，共約 {fmt(a.years, 1)} 年的真實日報酬
        {a.events.length > 0 && <>（期間經歷 {a.events.map((e) => e.label).join("、")}）</>}
        ；共 {fmt(s.n, 0)} 個情境、每個 {Y} 年。
        {dropped.length > 0 && <span className="text-accent"> 有 {dropped.length} 筆合約不符表單規則，未納入模擬。</span>}
      </p>
      {a.level === "warn" && (
        <p role="alert" className="border-l-2 border-accent pl-3 text-[13px] leading-relaxed text-t2">
          共同歷史只有約 {fmt(a.years, 1)} 年（{a.limiting.map((l) => `${l.short} 自 ${ymd(l.navStart)} 起`).join("、")}），可能沒有涵蓋完整的多空循環，<b className="text-t1">極端風險可能被低估</b>。
          {a.suggest.some((x) => x.alts.length) && <> 可用歷史較長的同類基金對照：{a.suggest.filter((x) => x.alts.length).map((x) => `${x.missing.short} → ${x.alts.map((f) => f.short).join("、")}`).join("；")}。</>}
        </p>
      )}

      <p className="serif text-[17px] leading-[1.8] text-t2 sm:text-[20px]">
        <span className="block">在 {fmt(s.n, 0)} 個情境中，約 <b style={{ color: DOWN }}>{prob(s.pLoss)}</b> 在 {Y} 年後低於投入本金；</span>
        <span className="block"><b style={{ color: DOWN }}>{prob(s.pMdd30)}</b> 的情境裡，投資組合淨值曾從高點下跌 30% 以上；</span>
        <span className="block">一般情況（中位數）帳面最多曾虧 <b style={{ color: DOWN }}>{wan(-s.worst.amtP50)}</b>（{fmt(s.worst.pctP50, 1)}%），較差的 1/10 情境帳面曾虧 <b style={{ color: DOWN }}>{wan(-s.worst.amtP10)}</b> 以上；</span>
        <span className="block">{Y} 年後資產（含已領回）：較差的 1/10 情境低於 <b className="text-t1">{wan(s.finalP10)}</b>，中間一半落在 <b className="text-t1">{wan(f.p25)}～{wan(f.p75)}</b>，累積投入約 <b className="text-t1">{wan(f.invested)}</b>。</span>
      </p>

      <StatGrid items={[
        { k: `${Y} 年後低於本金的機率`, v: prob(s.pLoss), c: DOWN },
        { k: "過程中曾帳面虧損的機率", v: prob(s.pEverLoss) },
        { k: "淨值最大跌幅（中位數／較差 1/10）", v: `${fmt(s.mdd.p50, 0)}%／${fmt(s.mdd.p90, 0)}%` },
        { k: "帳面最多虧（中位數）", v: wan(s.worst.amtP50), c: s.worst.amtP50 < 0 ? DOWN : undefined },
        { k: "年化報酬（中間一半）", v: irr ? `${fmtPct(irr.p25 * 100, 1)}～${fmtPct(irr.p75 * 100, 1)}` : "—" },
      ]} />

      <Card title="資產可能的範圍" sub={`深色帶＝中間一半的情境（25%–75%），淺色帶＝90% 的情境（5%–95%）；虛線＝累積投入`}
        right={
          <div className="chip-row">
            <button type="button" className="chip" onClick={randomPath}>隨機看一個情境</button>
            {(["p10", "p50", "p90"] as const).map((k) => (
              <button key={k} type="button" className="chip" aria-pressed={pick?.kind === k} onClick={() => setPick(pick?.kind === k ? null : { kind: k, i: s.reps[k] })}>{pickLabel(k)}</button>
            ))}
          </div>
        }>
        <LineChart x={x} series={series} height={320} fmtY={(v) => wan(v)}
          ribbons={[
            { key: "90", lo: s.bands.p5, hi: s.bands.p95, color: FAN, opacity: 0.13 },
            { key: "50", lo: s.bands.p25, hi: s.bands.p75, color: FAN, opacity: 0.22 },
          ]} />
        {sel && <PathStory p={sel} label={pickLabel(pick!.kind)} months={x} />}
        <p className="text-[11px] leading-relaxed text-t3">每一條情境都會上上下下；扇形是把 {fmt(s.n, 0)} 條情境在每個月排序後的分位，本身不是任何一條實際會走的路。點「隨機看一個情境」感受單一路徑的起伏。</p>
      </Card>

      <Card title="持有越久，帳面虧損的機率如何變化" sub="各時間點（月底）資產＋已領回低於當時累積投入的情境比例">
        <div className="overflow-x-auto">
          <table className="num w-full whitespace-nowrap text-[12.5px]">
            <thead><tr className="border-b border-t1 text-[11px] text-t3">
              <th className="py-2 text-left font-sans font-normal">第幾年</th>
              <th className="py-2 pl-3 text-left font-normal">低於投入的機率</th>
              <th className="py-2 pl-4 text-right font-normal">累積投入</th>
              <th className="py-2 pl-4 text-right font-normal">較差 5%</th>
              <th className="py-2 pl-4 text-right font-normal">中位數</th>
              <th className="py-2 pl-4 text-right font-normal">較好 5%</th>
            </tr></thead>
            <tbody>
              {yearRows.map((r) => (
                <tr key={r.y} className="border-b border-line">
                  <td className="py-2.5 font-sans text-[13px] text-t1">第 {r.y} 年</td>
                  <td className="py-2.5 pl-3">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-12 bg-wash sm:w-24"><span className="block h-full" style={{ width: `${r.loss * 100}%`, background: DOWN }} /></span>
                      <span className="w-12 text-t1">{prob(r.loss)}</span>
                    </span>
                  </td>
                  <td className="py-2.5 pl-4 text-right text-t2">{wan(r.inv)}</td>
                  <td className="py-2.5 pl-4 text-right" style={{ color: chgColor(r.p5 - r.inv) }}>{wan(r.p5)}</td>
                  <td className="py-2.5 pl-4 text-right" style={{ color: chgColor(r.p50 - r.inv) }}>{wan(r.p50)}</td>
                  <td className="py-2.5 pl-4 text-right" style={{ color: chgColor(r.p95 - r.inv) }}>{wan(r.p95)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] leading-relaxed text-t3">紅字＝高於當時累積投入、綠字＝低於。時間拉長通常讓結果分布變寬，虧損機率不一定降為零。</p>
      </Card>

      <div className="grid gap-8 [grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr))]">
        <Card title={`${Y} 年後資產分布`} sub={`${fmt(s.n, 0)} 個情境的期末資產（含已領回）；綠＝低於投入本金、紅＝高於`}>
          <Histogram bins={s.hist} invested={f.invested} marks={[{ v: f.p5, label: "較差5%" }, { v: f.p50, label: "中位數" }, { v: f.p95, label: "較好5%" }]} />
          <p className="num text-[11px] leading-relaxed text-t3">較差 5%：{wan(f.p5)}　中位數：{wan(f.p50)}　較好 5%：{wan(f.p95)}　（投入 {wan(f.invested)}）</p>
        </Card>
        <Card title="過程中會跌多深" sub="兩個角度：市場有多兇（淨值跌幅）、口袋有多痛（帳面虧損）">
          <div className="grid grid-cols-2">
            <Big k="淨值曾跌 20% 以上" v={prob(s.pMdd20)} />
            <Big k="淨值曾跌 30% 以上" v={prob(s.pMdd30)} />
            <Big k="淨值曾跌 50% 以上" v={prob(s.pMdd50)} />
            <Big k="淨值最大跌幅（較差 1/10）" v={`${fmt(s.mdd.p90, 1)}%`} />
            <Big k="帳面最多虧（中位數）" v={`${wan(s.worst.amtP50)}（${fmt(s.worst.pctP50, 1)}%）`} c={s.worst.amtP50 < 0 ? DOWN : undefined} />
            <Big k="帳面最多虧（較差 1/10）" v={`${wan(s.worst.amtP10)}（${fmt(s.worst.pctP10, 1)}%）`} c={s.worst.amtP10 < 0 ? DOWN : undefined} />
          </div>
          <p className="text-[11px] leading-relaxed text-t3">
            ・淨值跌幅：把組合當成一檔基金看淨值（時間加權），只反映所持部位的漲跌，不受新投入或領回影響，可對照基金月報上的「最大回檔」。<br />
            ・帳面虧損：資產（含已領回）比當時累積投入的本金少最多的那一刻，是對帳單上會看到的虧損。定時定額若大跌發生在初期，帳面虧損通常小於淨值跌幅，是因為當時投入還不多，不是市場跌得少。<br />
            ・遇到下跌時仍依約定扣款／轉申購，是這些情境的前提；中途停扣或贖回，結果會不同。
          </p>
        </Card>
      </div>

      <div className="flex flex-col gap-1.5 text-[11px] leading-relaxed text-t3">
        <b className="text-t2">模擬方法、假設與限制</b>
        <p>・方法：區塊 Bootstrap——從組合內所有基金「都有淨值」的共同期間，隨機抽取 21 個交易日（約一個月）的連續區段拼接成未來走勢；所有基金抽同一段日期，保留基金之間同漲同跌的關係與真實的大跌。</p>
        <p>・報酬假設「{MODE_INFO[settings.a].label}」：{MODE_INFO[settings.a].note}</p>
        <p>・價格以還原淨值（含息）計算，等同配息再投入；實際配息型基金會以現金發放。未計手續費以外的稅負、匯率、贖回費與短線交易費，也不考慮中途停扣、贖回或約定變更。</p>
        <p>・只使用基金自身的真實歷史，沒有用指數推估成立前的走勢；歷史愈短，愈可能低估極端情況。未來可能出現歷史上沒有發生過的事件。</p>
        <p>・「隨機看一個情境」依固定順序從全部情境中輪流抽出，沒有預先挑選結果。過去的波動不代表未來的波動。</p>
        <p>・本模擬為以歷史報酬隨機重組之假設性情境，<b className="text-t2">非預測，不代表未來績效，亦不保證最低收益</b>，不構成投資建議。投資有風險，可能損失本金。</p>
        <p>・基金經金管會核准或同意生效，惟不表示絕無風險。基金經理公司以往之經理績效不保證基金之最低投資收益；基金經理公司除盡善良管理人之注意義務外，不負責基金之盈虧，亦不保證最低之收益，投資人申購前應詳閱基金公開說明書。</p>
      </div>

      <CtaBanner text="想了解這些風險是否適合你？">
        <ContactCta label="洽詢並先做風險屬性評估" className="btn btn-primary" />
      </CtaBanner>
    </>
  );
}

const pickLabel = (k: "p10" | "p50" | "p90" | "rand") => ({ p10: "較差情境（第 10 百分位）", p50: "中間情境", p90: "較好情境（第 90 百分位）", rand: "隨機情境" }[k]);

function PathStory({ p, label, months }: { p: PathOut; label: string; months: string[] }) {
  const gain = p.finalWealth - p.finalInvested;
  const yrs = Math.max(0.1, (Date.parse(months[p.mddAt] ?? months[0]) - Date.parse(months[0])) / (365.25 * 86400000));
  return (
    <p className="border-l-2 border-t1 pl-3 text-[13px] leading-relaxed text-t2">
      <b className="text-t1">{label}</b>：約在第 {fmt(yrs, 1)} 年（{months[p.mddAt]?.slice(0, 7).replace("-", "/")}）淨值出現最大跌幅 <b style={{ color: DOWN }}>{fmt(p.mdd, 1)}%</b>，帳面最多曾虧 <b style={{ color: DOWN }}>{wan(-p.worstGain)}</b>；
      期末資產（含已領回）{wan(p.finalWealth)}，投入 {wan(p.finalInvested)}，
      {gain >= 0 ? "帳面賺" : "帳面賠"} <b style={{ color: gain >= 0 ? UP : DOWN }}>{wan(Math.abs(gain))}</b>
      {p.irr != null && <>，年化 {fmtPct(p.irr * 100, 1)}</>}。
    </p>
  );
}

function Big({ k, v, c }: { k: string; v: string; c?: string }) {
  return (
    <div className="border-b border-line py-3 pr-2">
      <div className="text-[11px] text-t3">{k}</div>
      <div className="num mt-0.5 text-[18px]" style={c ? { color: c } : undefined}>{v}</div>
    </div>
  );
}
