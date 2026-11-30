"use client";

import { useState } from "react";
import FundSelect from "../FundSelect";
import SaveBar from "./SaveBar";
import type { AdminFund } from "./AdminApp";
import type { Featured } from "@/lib/siteSettings";
import { KIND_LABEL } from "@/lib/types";

export default function FeaturedEditor({ initial, funds, dbReady }: { initial: Featured; funds: AdminFund[]; dbReady: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [v, setV] = useState(initial);
  const used = new Set(v.items.map((i) => i.id));
  const opts = (cur: string) => funds.filter((f) => f.id === cur || !used.has(f.id)).map((f) => ({ id: f.id, label: f.short, group: f.section, hint: KIND_LABEL[f.kind] }));
  const groupOf = (id: string) => funds.find((f) => f.id === id)?.group ?? "";
  /** 選基金時自動帶入分類標籤；標籤是空白、或仍等於上一檔基金的分類（沒被手動改過）才會跟著換，改過的就保留 */
  const pickFund = (i: number, id: string) => setV({ ...v, items: v.items.map((x, j) => (j !== i ? x : { ...x, id, tag: x.tag === "" || x.tag === groupOf(x.id) ? groupOf(id) : x.tag })) });
  const setItem = (i: number, p: Partial<Featured["items"][number]>) => setV({ ...v, items: v.items.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= v.items.length) return;
    const items = [...v.items];
    [items[i], items[j]] = [items[j], items[i]];
    setV({ ...v, items });
  };
  const add = () => {
    const f = funds.find((x) => !used.has(x.id));
    if (f) setV({ ...v, items: [...v.items, { id: f.id, tag: f.group, reason: "" }] });
  };
  return (
    <div className="flex flex-col gap-6">
      <label className="flex flex-col gap-1.5 text-xs text-t3">
        <span className="text-[13px] font-medium text-t1">本期主題</span>
        <input value={v.theme} onChange={(e) => setV({ ...v, theme: e.target.value })} placeholder="例：本期推薦" className="inp" />
        <span>顯示在首頁主推基金上方的眉標（例：「本期推薦 · 01 台股高股息」）</span>
      </label>
      <p className="text-xs text-t3">第 1 檔是首頁大版面的「主推」，其餘顯示在下方卡片。用 ↑↓ 調整順序。</p>
      {v.items.map((it, i) => (
        <div key={i} className="flex flex-col gap-3 border border-line p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="serif text-[18px] font-bold">{String(i + 1).padStart(2, "0")}{i === 0 && <span className="ml-2 text-xs font-normal text-accent">首頁主推</span>}</span>
            <div className="flex gap-1.5">
              <button type="button" className="chip !min-h-[34px] !px-3" onClick={() => move(i, -1)} disabled={i === 0} aria-label="上移">↑</button>
              <button type="button" className="chip !min-h-[34px] !px-3" onClick={() => move(i, 1)} disabled={i === v.items.length - 1} aria-label="下移">↓</button>
              <button type="button" className="chip !min-h-[34px]" onClick={() => setV({ ...v, items: v.items.filter((_, j) => j !== i) })}>移除</button>
            </div>
          </div>
          <div className="flex flex-col gap-1.5 text-xs text-t3">基金（可輸入文字搜尋）
            <FundSelect value={it.id} options={opts(it.id)} onChange={(id) => pickFund(i, id)} ariaLabel={`推薦 ${i + 1} 基金`} />
          </div>
          <label className="flex flex-col gap-1.5 text-xs text-t3">分類標籤（選基金時自動帶入該基金的分類，可自行修改）
            <input value={it.tag} onChange={(e) => setItem(i, { tag: e.target.value })} className="inp" maxLength={20} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-t3">推薦理由（{it.reason.length}/600）
            <textarea value={it.reason} onChange={(e) => setItem(i, { reason: e.target.value })} rows={4} maxLength={600} className="inp !py-2 leading-relaxed" style={{ minHeight: 100 }} />
          </label>
        </div>
      ))}
      <div><button type="button" className="chip" onClick={add} disabled={v.items.length >= 12}>＋ 新增推薦基金</button></div>
      <SaveBar settingKey="featured" value={v} dirty={JSON.stringify(v) !== JSON.stringify(saved)} dbReady={dbReady}
        onSaved={(c) => { setSaved(c); setV(c); }} />
    </div>
  );
}
