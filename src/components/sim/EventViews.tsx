"use client";

/**
 * 歷史事件表現的版面（試版面用，選定後其餘會刪除）。
 * 共同原則：所有事件一律列出、同一口徑（高點日進場）；主角是「多久回本」與「進場後 3、5 年」，最深虧損清楚但不搶戲。
 * 顏色：漲紅跌綠（UP 紅＝獲利、DOWN 綠＝虧損）；「回本」用 --rec（深藍／石板／墨黑可選，避開漲跌的紅綠）。
 */
import { useState } from "react";
import { UP, chgColor } from "@/lib/format";

export type EventViewRow = {
  id: string; label: string;
  status: "ok" | "nodata" | "invalid";
  note: string;            // nodata / invalid 的原因
  ongoing: boolean;        // 事件進行中（低點暫定）
  worst: number | null;    // 最深帳面報酬 %（負數＝虧損）
  worstGain: number | null; investedAtWorst: number | null;
  worstMonths: number | null;
  recovered: boolean;
  recoverMonths: number | null; // 自進場起幾個月回本；0＝期間未虧損
  observedMonths: number;       // 進場至今（或資料盡頭）已觀察幾個月，最多 60
  r12: number | null; r36: number | null; r60: number | null; // 進場後 1、3、5 年帳面報酬 %
  irr36: number | null; irr60: number | null;                  // 對應的年化 IRR %
  since: { months: number; ret: number; irr: number | null } | null; // 進場後至今
};

// ---------- 共用小工具 ----------
const mTxt = (m: number) => {
  const y = Math.floor(m / 12), r = m % 12;
  return y > 0 ? (r ? `${y}年${r}個月` : `${y}年`) : `${m}個月`;
};
/** 四捨五入到整數；-0 一律顯示 0%（避免出現「-0%」） */
const p0 = (v: number) => { const r = Math.round(v); return r === 0 ? "0%" : `${r > 0 ? "+" : ""}${r}%`; };
const col = (v: number | null) => chgColor(v == null ? null : Math.round(v));
const fmtInt = (v: number) => Math.round(v).toLocaleString("en-US");
const recoverBig = (r: EventViewRow) =>
  r.recovered ? (r.recoverMonths ? mTxt(r.recoverMonths) : "未虧損") : r.ongoing ? "進行中" : "尚未回本";
const REC = "var(--accent)";                                   // 回本：文字用琥珀
const REC_BAR = "color-mix(in srgb, var(--accent) 50%, var(--bg))"; // 回本：長條用淡一點的琥珀
const DEEP = "var(--t2)";                                       // 虧損（最深虧損、進場後為負）：深灰；想改淺灰就換成 var(--t3)

const NoData = ({ r }: { r: EventViewRow }) => (
  <div className="flex items-baseline gap-3 border-b border-line py-2.5">
    <span className="w-[92px] shrink-0 text-[13px] text-t1">{r.label}</span>
    <span className="text-[12px] text-t3">{r.note}</span>
  </div>
);

// ---------- 總結列（所有版面共用） ----------
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };

export function EventHeadline({ rows }: { rows: EventViewRow[] }) {
  const done = rows.filter((r) => r.status === "ok" && !r.ongoing);
  if (!done.length) return null;
  const rec = done.filter((r) => r.recovered);
  const med = median(rec.map((r) => r.recoverMonths ?? 0));
  const h36 = done.filter((r) => r.r36 != null), h60 = done.filter((r) => r.r60 != null);
  const ongoing = rows.filter((r) => r.status === "ok" && r.ongoing).length;
  const tiles: { big: string; unit: string; cap: string; color: string }[] = [
    { big: `${rec.length}/${done.length}`, unit: "個", cap: "事件已回本", color: REC },
    ...(med != null ? [{ big: med === 0 ? "0" : mTxt(Math.round(med)), unit: "", cap: "回本時間（中位數）", color: REC }] : []),
    ...(h36.length ? [{ big: `${h36.filter((r) => (r.r36 ?? 0) > 0).length}/${h36.length}`, unit: "個", cap: "進場滿 3 年帳面為正", color: UP }] : []),
    ...(h60.length ? [{ big: `${h60.filter((r) => (r.r60 ?? 0) > 0).length}/${h60.length}`, unit: "個", cap: "進場滿 5 年帳面為正", color: UP }] : []),
  ];
  return (
    <div className="@container border-y border-line py-3">
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 @[640px]:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.cap} className="flex flex-col">
            <span className="serif text-[26px] font-black leading-none" style={{ color: t.color }}>{t.big}<span className="ml-0.5 text-[13px] font-medium">{t.unit}</span></span>
            <span className="mt-1 text-[11.5px] text-t3">{t.cap}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-t3">
        統計 {done.length} 個已結束事件（各事件都從高點日進場、不挑時點）{ongoing > 0 && `，另有 ${ongoing} 個進行中的事件不列入`}。
      </p>
    </div>
  );
}

// ---------- 三欄長條 ----------
const Bar = ({ w, c, dashed }: { w: number; c: string; dashed?: boolean }) => (
  <div className="h-[10px] w-full bg-[var(--wash)]">
    {w > 0 && <div className="h-full" style={dashed
      ? { width: `${w}%`, border: `1.5px dashed ${c}`, borderLeft: 0, background: `color-mix(in srgb, ${c} 20%, transparent)` }
      : { width: `${w}%`, background: c }} />}
  </div>
);

type Span = 3 | 5 | "now";
const irrTxt = (v: number | null) => (v == null ? null : `年化 ${Math.round(v) > 0 ? "+" : ""}${Math.round(v)}%`);

/** 每個事件一列、三欄各一條長條：最深虧損（黑，欄位較窄）｜回本時間（淡琥珀）｜進場後 3 年／5 年／至今 的報酬（紅）與年化 IRR */
export function ViewTriple({ rows }: { rows: EventViewRow[] }) {
  const [y, setY] = useState<Span>(5);
  const pick = (r: EventViewRow): { v: number | null; irr: number | null; months?: number } =>
    y === 3 ? { v: r.r36, irr: r.irr36 } : y === 5 ? { v: r.r60, irr: r.irr60 } : { v: r.since?.ret ?? null, irr: r.since?.irr ?? null, months: r.since?.months };
  const ok = rows.filter((r) => r.status === "ok");
  const maxDown = Math.max(20, ...ok.map((r) => Math.abs(Math.min(0, r.worst ?? 0))));
  const maxRec = Math.max(12, ...ok.map((r) => (r.recovered ? r.recoverMonths ?? 0 : r.observedMonths)));
  const maxRet = Math.max(20, ...ok.map((r) => Math.abs(pick(r).v ?? 0)));
  const HEAD = "flex items-center gap-1.5 text-[12px] font-medium text-t1";
  const dot = (c: string) => <i className="inline-block h-2.5 w-2.5" style={{ background: c }} />;
  const GRID = "grid grid-cols-[0.6fr_1fr_1fr] gap-x-4 @[640px]:grid-cols-[92px_0.6fr_1fr_1fr] @[640px]:gap-x-6";
  const opts: { k: Span; t: string }[] = [{ k: 3, t: "3 年" }, { k: 5, t: "5 年" }, { k: "now", t: "至今" }];
  return (
    <div className="@container flex flex-col">
      <div className={`${GRID} items-end border-b border-t1 pb-2`}>
        <span className="hidden @[640px]:block" />
        <span className={HEAD}>{dot(DEEP)}最深虧損</span>
        <span className={HEAD}>{dot(REC_BAR)}回本時間</span>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={HEAD}>{dot(UP)}進場後</span>
          <div className="flex">
            {opts.map((o, i) => (
              <button key={String(o.k)} type="button" aria-pressed={y === o.k} onClick={() => setY(o.k)}
                className={`border border-t1 px-2 py-0.5 text-[12px] ${i ? "border-l-0" : ""} ${y === o.k ? "bg-t1 text-[var(--bg)]" : "text-t1"}`}>{o.t}</button>
            ))}
          </div>
        </div>
      </div>
      {rows.map((r) => {
        if (r.status !== "ok") return <NoData key={r.id} r={r} />;
        const { v, irr, months } = pick(r);
        const worstAbs = Math.abs(Math.min(0, r.worst ?? 0));
        const recM = r.recovered ? r.recoverMonths ?? 0 : r.observedMonths;
        return (
          <div key={r.id} className={`${GRID} items-center gap-y-1.5 border-b border-line py-2.5`}>
            <span className="col-span-3 text-[13.5px] font-medium text-t1 @[640px]:col-span-1">{r.label}</span>
            <div className="flex flex-col gap-1">
              <span className="num flex flex-wrap items-baseline gap-x-1.5 text-[15px] font-bold" style={{ color: DEEP }}>
                {r.worst == null ? "—" : p0(r.worst)}
                {r.worstGain != null && <span className="text-[11px] font-normal text-t3">{fmtInt(Math.abs(r.worstGain))}元</span>}
              </span>
              <Bar w={(worstAbs / maxDown) * 100} c={DEEP} />
            </div>
            <div className="flex flex-col gap-1">
              <span className="serif text-[15px] font-bold" style={{ color: REC }}>{recoverBig(r)}</span>
              <Bar w={r.recovered && !r.recoverMonths ? 0 : (recM / maxRec) * 100} c={REC_BAR} dashed={!r.recovered} />
            </div>
            <div className="flex flex-col gap-1">
              {v != null ? (
                <span className="num flex flex-wrap items-baseline gap-x-2">
                  <b className="text-[17px] font-bold" style={{ color: v < 0 ? DEEP : col(v) }}>{p0(v)}</b>
                  {irrTxt(irr) && <span className="text-[11px] text-t3">{irrTxt(irr)}</span>}
                  {months != null && <span className="text-[11px] text-t3">（{mTxt(months)}）</span>}
                </span>
              ) : <span className="num text-[13px] text-t3">{r.ongoing && y !== "now" ? "—" : `未滿${y === 3 ? 3 : 5}年`}</span>}
              <Bar w={v == null ? 0 : (Math.abs(v) / maxRet) * 100} c={v != null && v < 0 ? DEEP : UP} />
            </div>
          </div>
        );
      })}
      <p className="pt-2 text-[10.5px] leading-relaxed text-t3">
        每一欄的長條都從同一條起點線開始、同欄共用刻度，可直接比較各事件的長短；虛線＝至今還沒回本。年化為進場日至該時點的年化內部報酬率（IRR），不滿 1 年不顯示；「至今」括號內為進場後經過的時間。
      </p>
    </div>
  );
}
