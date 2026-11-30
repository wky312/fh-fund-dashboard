"use client";

import { useState } from "react";
import SaveBar from "./SaveBar";
import type { Contact } from "@/lib/siteSettings";

const FIELDS: { k: keyof Contact; label: string; hint: string; ph: string }[] = [
  { k: "lineUrl", label: "LINE 連結", hint: "「我想了解」按鈕與手機右上「聯絡我」會直接開這個連結；留空則導到聯絡頁", ph: "https://line.me/ti/p/xxxx" },
  { k: "openAccountUrl", label: "線上開戶連結", hint: "聯絡頁的「前往復華線上開戶」", ph: "https://www.fhtrust.com.tw/account/?sales=…" },
  { k: "phone", label: "電話", hint: "聯絡頁顯示，手機點擊可撥打", ph: "02-8161-6786" },
  { k: "email", label: "Email", hint: "聯絡頁顯示，點擊開啟郵件", ph: "name@fhtrust.com.tw" },
];

export default function ContactEditor({ initial, dbReady }: { initial: Contact; dbReady: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [v, setV] = useState(initial);
  return (
    <div className="flex flex-col gap-5">
      {FIELDS.map((f) => (
        <label key={f.k} className="flex flex-col gap-1.5 text-xs text-t3">
          <span className="text-[13px] font-medium text-t1">{f.label}</span>
          <input value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.value })} placeholder={f.ph} className="inp" />
          <span>{f.hint}</span>
        </label>
      ))}
      <SaveBar settingKey="contact" value={v} dirty={JSON.stringify(v) !== JSON.stringify(saved)} dbReady={dbReady}
        onSaved={(c) => { setSaved(c); setV(c); }} />
    </div>
  );
}
