import Link from "next/link";
import { PageHead } from "@/components/Card";

export const metadata = { title: "投資方法" };

const METHODS = [
  { href: "/methods/dca", no: "01", title: "定時定額", line: "每月固定一天、固定金額，自動扣款買基金。", who: "每月有收入、沒有一大筆錢的人", min: "每月 3,000 元起" },
  { href: "/methods/composite", no: "02", title: "複合投資法", line: "一筆錢先放母基金，每月分批轉進子基金，賺到 15% 就賣出回母基金。", who: "手上已有一筆錢、怕一次投入的人", min: "總資金 24 萬元起" },
];

export default function MethodsHub() {
  return (
    <>
      <PageHead eyebrow="METHODS · 投資方法" title="投資方法"
        desc="兩種簡單的方法，都不用猜高低點。看影片、照步驟設定，馬上知道買什麼、買多少。" />
      <div className="grid gap-x-12 gap-y-10 [grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))]">
        {METHODS.map((m) => (
          <Link key={m.href} href={m.href} className="flex flex-col gap-3 border-t-2 border-t1 pt-4 hover:opacity-80">
            <span className="serif text-[44px] font-bold leading-none text-t3">{m.no}</span>
            <h2 className="serif text-[26px] font-bold leading-tight">{m.title}</h2>
            <p className="text-sm leading-[1.75] text-t2">{m.line}</p>
            <p className="text-sm text-t2"><b className="font-medium text-t1">適合：</b>{m.who}<br /><b className="font-medium text-t1">門檻：</b>{m.min}</p>
            <span className="text-sm font-medium text-accent">看介紹與設定 →</span>
          </Link>
        ))}
      </div>
      <p className="mt-12 border-y border-t1 py-5 text-sm leading-[1.75] text-t2">
        <b className="font-medium text-t1">不確定選哪個？</b>每月有收入，選定時定額；手上已經有一筆錢，選複合投資法。兩個也可以搭配：先用定時定額累積，累積成一筆錢後，再用複合投資法管理。
      </p>
    </>
  );
}
