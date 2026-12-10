import { Suspense } from "react";
import Link from "next/link";
import { PageHead, Section } from "@/components/Card";
import ContactCta from "@/components/ContactCta";
import DcaPlanner from "@/components/methods/DcaPlanner";
import ItradeGuide from "@/components/methods/ItradeGuide";
import { mobileShot as m, pcShot as d, type GuideStep } from "@/components/methods/guideShots";
import MethodVideo from "@/components/methods/MethodVideo";
import { Faq, FitBox, Steps } from "@/components/methods/MethodShell";
import { methodFunds } from "@/lib/methodFunds";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "定時定額｜投資方法" };

const GUIDE: GuideStep[] = [
  { title: "從主頁進入「定時定額」", body: "登入 iTrade，在主頁找到「定時定額」，按下方的「立即申購」。",
    pc: [d("d-home-dca", "iTrade 主頁：定時定額下方的立即申購", 1090, 306)], mobile: [m("m-home-dca", "iTrade 手機版主頁：定時定額的立即申請")] },
  { title: "一頁填完約定事項", body: "依上面算出的設定填：扣款銀行帳號、扣款基金、扣款金額（最低 3,000 元）、扣款日期只勾「01 日」。加倍扣款和停利機制先都選「否」。公開說明書交付方式擇一，按「確定承作」。",
    pc: [d("d-dca-1", "填寫定時定額約定事項", 863, 554)], mobile: [m("m-dca-1", "手機版：填寫定時定額約定事項")] },
  { title: "核對確認頁", body: "確認頁會列出銀行、基金、金額、扣款日期和各項約定，請逐項核對。扣款日若設在每月 29、30 或 31 日，遇到沒有那天的月份就不會扣款，所以我們建議設 1 號。",
    mobileNote: "手機版會先跳出「基金風險預告書」，看完按「確認」，就會看到確認頁。",
    pc: [d("d-dca-2", "定時定額約定事項確認頁", 838, 338)], mobile: [m("m-dca-2", "手機版：基金風險預告書")] },
  { title: "輸入密碼完成", body: "往下看完風險預告書，輸入交易密碼，按「我已詳閱以上說明，確定承作」就完成了。每月 1 號前，帳戶要有足夠餘額。",
    pc: [d("d-dca-3", "輸入密碼並確定承作", 857, 269)], mobile: [m("m-dca-3", "手機版：確認頁與輸入密碼")] },
];

export default function DcaMethodPage() {
  return <Suspense fallback={<div className="py-24 text-center text-xs text-t3">載入中…</div>}><Body /></Suspense>;
}

async function Body() {
  const funds = methodFunds(await getSettings()).dca;
  return (
    <>
      <PageHead eyebrow="METHOD · 定時定額" title="定時定額：每月固定扣款，不用猜進場時機"
        desc="每個月固定一天、固定金額，自動投資同一檔基金。最低 3,000 元就能開始；薪水較高、或手上已有一筆資產卻怕一次投入的人，也可以每月多扣一些。" />
      <div className="mb-12"><MethodVideo src="/videos/dca-intro.mp4" poster="/videos/dca-intro.jpg" length="3 分半" title="定時定額介紹影片" /></div>

      <Section title="3 步驟開始">
        <Steps items={[
          { title: "選 1 檔基金", body: "先選一檔就好，之後想再加，再加第二檔。" },
          { title: "決定每月金額", body: "最低 3,000 元，以 1,000 元為單位。拿每月收入扣掉開銷後、短期不會動用的錢來投。" },
          { title: "每月 1 號自動扣款", body: "設定一次，之後不用天天盯盤。市場跌的時候，同樣的錢會買到更多單位。" },
        ]} />
      </Section>

      <Section title="照著做：你的設定" sub="輸入金額，馬上看到要買什麼、買多少、怎麼設定">
        <DcaPlanner funds={funds} />
        <p className="text-[11px] leading-relaxed text-t3">基金與金額僅為範例配置，不構成投資建議。按下「看歷史試算」會帶入同樣設定，用歷史淨值回測，結果不代表未來績效。</p>
      </Section>

      <Section title="到 iTrade 怎麼操作">
        <ItradeGuide steps={GUIDE} summary="4 個步驟，從主頁找到入口到輸入密碼完成" />
      </Section>

      <Section title="適合誰、要先知道什麼">
        <FitBox
          fit={["每月有固定收入，但手上沒有一大筆錢", "想分批進場，不想猜高點、低點", "手上有一筆資產，但怕一次投入買在高點，想每月多扣一些慢慢進場"]}
          watch={["基金會漲跌，下跌時帳面會虧損，要有繼續扣下去的心理準備", "定時定額不保證獲利，也不能避免市場下跌的風險", "每月 1 號前，帳戶要有足夠餘額"]} />
      </Section>

      <Section title="常見問題">
        <Faq items={[
          { q: "最少要多少錢？可以扣多少？", a: "每月最低 3,000 元，以 1,000 元為單位。金額沒有一定要小：薪水較高，或已經累積一筆資產但怕一次投入，每月扣 10 萬、30 萬也可以。" },
          { q: "市場下跌時要停扣嗎？", a: "照原本的設定繼續扣。下跌時同樣的金額買到更多單位，市場回升時，這些單位會一起上漲。" },
          { q: "要設加倍扣款或停利嗎？", a: "剛開始不用。加倍扣款是淨值比平均成本低一定幅度時，那次多扣一倍；停利是賺到目標就賣出。這兩個都可以之後到試算頁慢慢比較。我們建議定時定額先不設停利，讓資金持續累積。" },
          { q: "資金累積很多、波動變大了怎麼辦？", a: <>累積到一定金額後，漲跌的金額也會跟著放大。如果覺得波動太大，可以把整筆錢改成<Link href="/methods/composite" className="underline underline-offset-4">複合投資法</Link>來管理。</> },
        ]} />
      </Section>

      <div className="mb-8 flex flex-wrap gap-2.5">
        <Link href="/calc/dca" className="btn btn-primary">自己調整試算 →</Link>
        <Link href="/calc/events" className="btn btn-ghost">看歷史事件表現</Link>
        <ContactCta label="我想了解" className="btn btn-ghost" />
      </div>
    </>
  );
}
