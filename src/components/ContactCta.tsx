import Link from "next/link";
import { SITE } from "@/config/site";

/** 「我想了解」按鈕：有 LINE 連結就開 LINE，否則去聯絡頁 */
export default function ContactCta({ label, className = "" }: { label: string; className?: string }) {
  const { lineUrl } = SITE.contact;
  return lineUrl ? (
    <a href={lineUrl} target="_blank" rel="noopener noreferrer" className={className}>{label}</a>
  ) : (
    <Link href="/contact" className={className}>{label}</Link>
  );
}
