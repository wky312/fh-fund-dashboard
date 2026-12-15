"use client";

import { useState } from "react";

/** 影片下方的「複製影片連結／複製本頁連結」，方便貼給客戶 */
export default function CopyLinks({ src }: { src: string }) {
  const [done, setDone] = useState<"" | "video" | "page">("");
  async function copy(kind: "video" | "page") {
    const url = kind === "video" ? new URL(src, location.origin).href : location.origin + location.pathname;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const t = document.createElement("textarea");
      t.value = url; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }
    setDone(kind);
    setTimeout(() => setDone(""), 2000);
  }
  const cls = "text-xs text-accent underline underline-offset-4";
  return (
    <span className="ml-3 inline-flex gap-3">
      <button type="button" className={cls} onClick={() => copy("video")}>{done === "video" ? "已複製" : "複製影片連結"}</button>
      <button type="button" className={cls} onClick={() => copy("page")}>{done === "page" ? "已複製" : "複製本頁連結"}</button>
    </span>
  );
}
