import { Suspense } from "react";
import Link from "next/link";
import { PageHead, Section } from "@/components/Card";
import ContactCta from "@/components/ContactCta";
import CompositePlanner from "@/components/methods/CompositePlanner";
import ItradeGuide from "@/components/methods/ItradeGuide";
import { mobileShot as m, pcShot as d, type GuideStep } from "@/components/methods/guideShots";
import MethodVideo from "@/components/methods/MethodVideo";
import { Faq, FitBox, Steps } from "@/components/methods/MethodShell";
import { methodFunds } from "@/lib/methodFunds";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "複合投資法｜投資方法" };

const GUIDE: GuideStep[] = [
  { title: "從主頁進入「金複合」", body: "登入 iTrade，在主頁找到「金複合」，按下方的「立即申購」。",
    pc: [d("d-home-comp", "iTrade 主頁：金複合下方的立即申購", 1090, 306)], mobile: [m("m-home-comp", "iTrade 手機版主頁：金複合的立即申請")] },
  { title: "選原始基金來源", body: "第一次投入新的錢，選第一個「以自動扣款轉帳申購交易承作合約」；已經持有母基金，選第二個「以原有存量基金承作合約」。",
    pc: [d("d-comp-1", "選擇原始基金來源", 759, 270)], mobile: [m("m-comp-1", "手機版：選擇原始基金來源")] },
  { title: "選母基金、填金額、勾每月 1 日", body: "原始基金別就是母基金。約定授權金額是你的總資金，最低 24 萬元。轉申購日只勾「01 日」，再按「填寫複合標的基金約定事項」。",
    pc: [d("d-comp-2", "填入母基金、授權金額與轉申購日", 759, 343)], mobile: [m("m-comp-2", "手機版：填入母基金、授權金額與轉申購日")] },
  { title: "填子基金、每次轉入金額、停利點", body: "標的基金 A 選子基金，填上面算出的「每月轉到子基金」金額、停利點 15%，扣款型態選「標準型」。再選公開說明書交付方式，按「確定承作」。",
    pc: [d("d-comp-3", "填寫標的基金、轉申購金額、停利點與扣款型態", 662, 735)],
    mobile: [m("m-comp-3", "手機版：標的基金 A、轉申購金額與停利點"), m("m-comp-4", "手機版：扣款型態、公開說明書與確定承作")] },
  { title: "核對內容，輸入密碼完成", body: "確認頁會列出你填的所有項目，核對授權金額、轉申購日和標的基金。無誤後輸入交易密碼，按「我已詳閱以上說明，確定承作」才算完成。當天新增的合約，要取消的話，截止時間是晚上 10 點。",
    mobileNote: "手機版會先跳出「基金風險預告書」，看完按「確認」，再到確認頁最下方輸入密碼。",
    pc: [d("d-comp-4", "約定事項確認頁", 722, 405), d("d-comp-5", "輸入密碼並確定承作", 857, 135)],
    mobile: [m("m-comp-5", "手機版：基金風險預告書"), m("m-comp-6", "手機版：確認頁與輸入密碼")] },
];

export default function CompositeMethodPage() {
  return <Suspense fallback={<div className="py-24 text-center text-xs text-t3">載入中…</div>}><Body /></Suspense>;
}

async function Body() {
  const options = methodFunds(await getSettings()).composites;
  return (
    <>
      <PageHead eyebrow="METHOD · 複合投資法（母子基金）" title="複合投資法：一筆錢，分批進場、賺到就回家"
        desc="先把一筆錢放進比較穩健的母基金，每月 1 號固定轉一小筆到子基金。子基金賺到你設定的幅度就賣出，錢回到母基金，再開始下一輪。" />
      <div className="mb-12"><MethodVideo src="/videos/composite-intro.mp4" poster="/videos/composite-intro.jpg" length="2 分鐘" title="複合投資法介紹影片" /></div>

      <Section title="3 步驟開始">
        <Steps items={[
          { title: "一筆錢放進母基金", body: "母基金選平衡型或債券型，像水庫一樣穩穩蓄水。第一步一次投入全部資金，最低 24 萬元。" },
          { title: "每月 1 號轉進子基金", body: "固定從母基金轉一小筆到股票型的子基金，分批進場，不怕一次買在高點。" },
          { title: "賺到 15% 就賣出", body: "子基金賺到 15%，系統自動賣出，錢回到母基金。之後每月轉入照常，再開始下一輪。" },
        ]} />
      </Section>

      <Section title="照著做：你的設定" sub="輸入資金，馬上看到要買什麼、買多少、怎麼設定">
        <CompositePlanner options={options} />
        <p className="text-[11px] leading-relaxed text-t3">基金與金額僅為範例配置，不構成投資建議。按下「看歷史試算」會帶入同樣設定，用歷史淨值回測，結果不代表未來績效。</p>
      </Section>

      <Section title="到 iTrade 怎麼操作">
        <ItradeGuide steps={GUIDE} summary="5 個步驟，從主頁找到入口到輸入密碼完成" />
      </Section>

      <Section title="適合誰、要先知道什麼">
        <FitBox
          fit={["手上已經有一筆錢（至少 24 萬元）", "怕一次全部投入、剛好買在高點", "想分批進場，但不想每個月自己動手"]}
          watch={["子基金是股票型，下跌時帳面會虧損", "母基金是平衡型或債券型，也會有漲跌", "從母基金轉到子基金需要幾個營業日，這段時間的錢是「在途」，試算頁會顯示", "複合投資法不保證獲利，也不能避免市場下跌的風險"]} />
      </Section>

      <Section title="常見問題">
        <Faq items={[
          { q: "為什麼是 1 檔母基金加 1 檔子基金？", a: "越簡單越容易照著做。熟悉之後，子基金最多可以到 2 檔，我們不建議一開始就放太多檔。" },
          { q: "每月轉多少、轉多久？", a: "這裡預設分 36 期，大約 3 年把母基金轉完：每月金額＝總資金 ÷ 36，捨去到千元。想轉得快或慢，可以到試算頁自己改。" },
          { q: "跟定時定額差在哪？", a: <>定時定額是每月從薪水扣錢；複合投資法是你已經有一筆錢，先放在母基金，再慢慢轉進子基金。每月有收入的人，可以先看<Link href="/methods/dca" className="underline underline-offset-4">定時定額</Link>。</> },
          { q: "賣出之後呢？", a: "賣出的錢回到母基金，每月 1 號的轉入照常進行，成本重新計算，開始下一輪。" },
        ]} />
      </Section>

      <div className="mb-8 flex flex-wrap gap-2.5">
        <Link href="/calc/mother-child" className="btn btn-primary">自己調整試算 →</Link>
        <Link href="/calc/events" className="btn btn-ghost">看歷史事件表現</Link>
        <ContactCta label="我想了解" className="btn btn-ghost" />
      </div>
    </>
  );
}
