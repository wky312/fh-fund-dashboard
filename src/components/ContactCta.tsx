"use client";

import Link from "next/link";
import { useContact } from "./SiteContext";

/** 「我想了解」按鈕：有 LINE 連結就開 LINE，否則去聯絡頁。樣式由呼叫端以 class 決定（btn btn-primary 等） */
export default function ContactCta({ label, className = "btn btn-primary" }: { label: string; className?: string }) {
  const { lineUrl } = useContact();
  return lineUrl ? (
    <a href={lineUrl} target="_blank" rel="noopener noreferrer" className={className}>{label}</a>
  ) : (
    <Link href="/contact" className={className}>{label}</Link>
  );
}
