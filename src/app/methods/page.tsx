import Link from "next/link";
import { PageHead } from "@/components/Card";

export const metadata = { title: "投資方法" };

const METHODS = [
  { href: "/methods/dca", no: "01", title: "定時定額", line: "每月固定一天、固定金額，自動扣款買基金。", who: "每月有收入、沒有一大筆錢的人", min: "每月 3,000 元起" },
  { href: "/methods/composite", no: "02", title: "複合投資法", line: "一筆錢先放母基金，每月分批轉進子基金，賺到 15% 就賣出回母基金。", who: "手上已有一筆錢、怕一次投入的人", min: "總資金 24 萬元起" },
  { href: "/methods/robot", no: "03", title: "強勢通", line: "理財機器人依市場調整持股比例、汰弱留強，你同意才執行。", who: "有一筆錢、不想自己挑基金、能承受較大波動的人", min: "12 萬元起，限積極型投資人" },
];

export default function MethodsHub() {
  return (
    <>
      <PageHead eyebrow="METHODS · 投資方法" title="投資方法"
        desc="三種方法，都不用自己猜高低點。看介紹、照步驟設定就能開始。" />
      <div className="grid gap-x-12 gap-y-10 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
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
        <b className="font-medium text-t1">不確定選哪個？</b>每月有收入，選定時定額；手上已經有一筆錢，選複合投資法。不想自己挑基金，可以看強勢通。定時定額和複合投資法也能搭配：先用定時定額累積，累積成一筆錢後，再用複合投資法管理。
      </p>
    </>
  );
}
