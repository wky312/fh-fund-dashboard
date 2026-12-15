import Link from "next/link";
import { PageHead, Section } from "@/components/Card";
import ContactCta from "@/components/ContactCta";
import ItradeGuide from "@/components/methods/ItradeGuide";
import { mobileShot as m, pcShot as d, type GuideStep } from "@/components/methods/guideShots";
import MethodVideo from "@/components/methods/MethodVideo";
import { Faq, FitBox, Steps } from "@/components/methods/MethodShell";

export const metadata = { title: "強勢通｜投資方法" };

const POOL_URL = "https://www.fhtrust.com.tw/docupload/webfiles/itrade_files/robot_pool1.pdf";

const GUIDE: GuideStep[] = [
  { title: "從上方選單進入", body: "登入 iTrade，點「定時定額/複合/機器人」，再選「新增理財機器人」。",
    mobileNote: "手機版：點左上角選單，展開「復華基金交易」，選「理財機器人」，再點「新增」。",
    pc: [d("d-robo-1", "iTrade 選單：新增理財機器人", 912, 420)], mobile: [m("m-robo-1", "手機版：選單中的理財機器人、新增")] },
  { title: "選「復華強勢通」", body: "畫面上有低點通和強勢通兩個按鈕，按右邊強勢通的「立即申請」。",
    pc: [d("d-robo-2", "選擇復華強勢通，按立即申請", 912, 270)], mobile: [m("m-robo-2", "手機版：選擇復華強勢通，按立即申請")] },
  { title: "看完合約條款", body: "先看投資流程和重要合約約定事項，捲到最下方，按「我已詳閱並同意以上條款，進行合約設定」。",
    pc: [d("d-robo-3", "合約條款最下方的同意按鈕", 775, 242)], mobile: [m("m-robo-3", "手機版：合約條款最下方的同意按鈕")] },
  { title: "填金額、選類型", body: "填合約約定金額（例如 100 萬元；最低 12 萬元，每次加 1 萬元），投資類型建議選「強勢型」。核對扣款帳號、手機和 Email，再按「確定承作」。調整通知會寄到這支手機和這個信箱。",
    pc: [d("d-robo-4", "填合約約定金額、選投資類型、按確定承作", 630, 330)], mobile: [m("m-robo-4", "手機版：填合約約定金額、選強勢型、按確定承作")] },
];

const AMOUNTS = [["100 萬", "3,000 元"], ["200 萬", "6,000 元"], ["500 萬", "15,000 元"]];

const TYPES = [
  { name: "強勢型", who: "積極追求報酬", pool: "股票型、平衡型、組合型" },
  { name: "均衡型", who: "長期累積資產、穩健追求報酬", pool: "股票型、平衡型、組合型、債券型" },
  { name: "溫和型", who: "風險忍受度較低、穩健追求報酬", pool: "股票型、平衡型、組合型、債券型，不含風險等級 RR5 的基金" },
];

export default function RobotMethodPage() {
  return (
    <>
      <PageHead eyebrow="METHOD · 理財機器人" title="強勢通：系統挑基金，你同意才調整"
        desc="復華的理財機器人。依市場狀況調整你的持股比例，挑表現強勢的基金，自動汰弱留強。要調整時通知你，授權後執行。" />
      <div className="mb-12"><MethodVideo src="/videos/robot-intro.mp4" poster="/videos/robot-intro.jpg" length="2 分鐘" title="強勢通介紹影片" /></div>

      <Section title="強勢通幫你做什麼">
        <Steps items={[
          { title: "看市場，調比例", body: "依景氣和市場狀況，決定股票、債券等各類資產的持股比例。" },
          { title: "挑表現強勢的基金", body: "比較各國家、區域、產業基金的相對強弱，把資金放在走勢較強的標的。" },
          { title: "自動汰弱留強", body: "系統持續追蹤，轉弱的基金換掉、強勢的留下。調整建議由系統產生，你授權後執行。" },
        ]} />
      </Section>

      <Section title="3 步驟開始">
        <Steps items={[
          { title: "投入一筆錢", body: "最低 12 萬元，100 萬、200 萬、500 萬也都可以（以 1 萬元為單位）。這筆錢會先申購復華貨幣市場基金。" },
          { title: "系統配置基金", body: "從下一個營業日起，系統依你選的類型算出 1 到 10 檔基金和比例，從貨幣市場基金轉過去。" },
          { title: "收到通知，授權調整", body: "系統每月檢視，整體賺或賠超過 1% 就用 Email 或簡訊通知，正負 1% 以內不通知；市場有重大變動時另外通知。10 天內到 iTrade 授權才會執行。" },
        ]} />
      </Section>

      <Section title="開始前先知道這三件事">
        <Steps items={[
          { title: "沒授權，就不會調整", body: "通知日起 10 個日曆日內沒有完成授權，投資組合維持原樣。" },
          { title: "終止合約，不會自動贖回", body: "終止合約和贖回基金是兩件事。要拿回資金，必須另外申請買回。" },
          { title: "這些情況合約會自動終止", body: "扣款失敗、贖回任何一部分原始基金或標的基金，或投顧委任契約終止。" },
        ]} />
      </Section>

      <Section title="一次配置，金額可以更大" sub="不必只投最低的 12 萬元。之後基金轉換調整，不會再收任何手續費">
        <div className="grid gap-x-10 gap-y-6 md:grid-cols-3">
          {AMOUNTS.map(([amount, fee]) => (
            <div key={amount} className="flex flex-col gap-2 border-t border-t1 pt-3">
              <span className="serif text-[34px] font-bold leading-none">{amount}</span>
              <p className="text-sm leading-[1.75] text-t2">合約手續費 0.3% 約 {fee}，<b className="font-medium text-t1">可用紅利點數折抵</b>。</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] leading-relaxed text-t3">金額僅為舉例。網路自動扣款單筆申購上限 500 萬元、每日 3,000 萬元，扣款銀行可能另有限額。想投入 1,000 萬元以上，請先和我們聯絡。紅利點數折抵依復華投信現行規定辦理。</p>
      </Section>

      <Section title="三種投資類型" sub="申請時三選一，我們建議選強勢型">
        <div className="grid gap-x-10 gap-y-6 md:grid-cols-3">
          {TYPES.map((t) => (
            <div key={t.name} className="flex flex-col gap-2 border-t border-t1 pt-3">
              <h3 className="serif text-xl font-bold">{t.name}{t.name === "強勢型" && <span className="ml-2 text-sm font-medium text-accent">建議</span>}</h3>
              <p className="text-sm leading-[1.75] text-t2">{t.who}</p>
              <p className="text-sm leading-[1.75] text-t2"><b className="font-medium text-t1">標的：</b>{t.pool}</p>
            </div>
          ))}
        </div>
        <p className="text-sm leading-[1.75] text-t2">強勢型不含債券型基金，<b className="font-medium text-t1">多頭市場時較能跟上漲勢</b>。</p>
        <p className="text-[11px] leading-relaxed text-t3">
          標的基金為復華投信發行的新臺幣計價基金或級別，<a href={POOL_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">看全部標的清單</a>。單一基金每次調整時的初始比例為 0% 到 50%。
        </p>
      </Section>

      <Section title="到 iTrade 怎麼操作">
        <ItradeGuide steps={GUIDE} summary="4 個步驟，從選單進入到填寫合約設定"
          note="畫面取自復華投信 iTrade 交易網，姓名、帳號與聯絡資料已遮蔽，紅框是要按或要填的地方；圖中的金額與類型僅為示範。點圖可放大。畫面如有更新，以 iTrade 現行頁面為準。" />
      </Section>

      <Section title="適合誰、要先知道什麼">
        <FitBox
          fit={["手上有一筆短期用不到的錢（12 萬元起，數百萬元也適用）", "不想自己挑基金、抓進出時間", "願意留意通知，並在期限內上網授權"]}
          watch={["要先簽「復華理財機器人證券投資顧問委任契約」，且風險屬性為「積極型」", "國中畢業以下或持有重大傷病證明者，只能選溫和型", "合約手續費率 0.3%（可用紅利點數折抵）；之後基金轉換調整，不會再收任何手續費", "系統建議不保證獲利，基金淨值下跌時帳面會虧損"]} />
      </Section>

      <Section title="常見問題">
        <Faq items={[
          { q: "「損益正負 1%」是什麼意思？", a: "系統每月檢視你整個投資組合。賺超過 1% 或賠超過 1%，會發調整建議通知；在正負 1% 以內就不發。市場有重大變動時的不定期通知，不受這個門檻限制。" },
          { q: "最多可以投多少？", a: "不必只投 12 萬元，100 萬、500 萬都能一次配置。網路自動扣款單筆上限 500 萬元，更大的金額請先和我們聯絡。" },
          { q: "系統會自己幫我換基金嗎？", a: "不會。原始基金申購後的第一次配置之後，每次調整都要你登入 iTrade 授權。" },
          { q: "為什麼要簽投顧委任契約？", a: "自動化工具提供投資建議屬於投顧業務，依規定要先簽委任契約才能使用。" },
          { q: "通知後沒空處理怎麼辦？", a: "超過 10 個日曆日沒有授權，這次就不調整，原本的投資組合照舊。" },
          { q: "當天申請了想取消？", a: "到「查詢/取消當日新增或變更合約」取消，截止時間是當天晚上 10 點。" },
          { q: "跟定時定額、複合投資法差在哪？", a: <>強勢通由系統挑基金和比例。<Link href="/methods/dca" className="underline underline-offset-4">定時定額</Link>和<Link href="/methods/composite" className="underline underline-offset-4">複合投資法</Link>則是你自己選基金，再按固定規則投入。</> },
        ]} />
      </Section>

      <p className="mb-5 text-[11px] leading-relaxed text-t3">基金投資有賺有賠，過去績效不代表未來績效，申購前請詳閱公開說明書。內容整理自 iTrade 合約頁與復華投信官網（2026 年 12 月），條件以現行合約為準。</p>
      <div className="mb-8 flex flex-wrap gap-2.5">
        <ContactCta label="我想了解" className="btn btn-primary" />
        <Link href="/methods" className="btn btn-ghost">看其他投資方法</Link>
      </div>
    </>
  );
}
