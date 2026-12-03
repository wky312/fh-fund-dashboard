// 歷史事件回測用的事件清單（可自行增刪、調整日期；show:false 可隱藏）。
// 日期取自「高成長（基金 03，1998 起）」還原淨值的高點與低點，是近似值：其他基金的高低點可能略有不同。
// 規則：投入日預設＝高點日（刻意不挑進場時點）；觀察到低點後 24 個月（夾到最新淨值日）；
// 所有事件一律列出，包含尚未回本者與進行中者，不依結果挑選。
export type MarketEvent = {
  id: string;
  label: string; // 完整名稱
  short: string; // 手機/小卡片用簡稱
  kind: "major" | "minor"; // minor 在 /portfolios 摘要中不列出，但在完整版仍顯示
  status: "completed" | "ongoing"; // ongoing：低點為暫定、不顯示回本與後續
  show: boolean;
  peak: string; // ISO，事件前高點
  trough: string; // ISO，事件低點（ongoing 為暫定）
  start?: string; // 投入日，預設＝peak
  end?: string; // 觀察迄日，預設＝trough + 24 個月
  note: string; // 一句背景說明（客觀描述，不做預測）
};

export const EVENTS: MarketEvent[] = [
  { id: "dotcom", label: "2000–2002 網路泡沫", short: "00 網路泡沫", kind: "major", status: "completed", show: true,
    peak: "2000-04-10", trough: "2002-10-11", note: "科技股泡沫破裂，加上 2001 年 911 事件，全球股市連跌三年。" },
  { id: "tw2004", label: "2004 台股修正", short: "04 台股修正", kind: "minor", status: "completed", show: true,
    peak: "2004-04-14", trough: "2004-08-04", note: "總統大選前後的政治不確定性、中國宏觀調控與油價上漲，台股明顯回檔。" },
  { id: "em2006", label: "2006 新興市場修正", short: "06 新興修正", kind: "minor", status: "completed", show: true,
    peak: "2006-05-04", trough: "2006-06-21", note: "全球升息預期升溫，新興市場在 5–6 月短期急跌。" },
  { id: "gfc", label: "2007–2009 金融海嘯", short: "08 金融海嘯", kind: "major", status: "completed", show: true,
    peak: "2007-10-01", trough: "2008-12-05", note: "美國次貸危機演變成全球金融危機，雷曼兄弟倒閉。" },
  { id: "eurozone", label: "2011 歐債危機", short: "11 歐債危機", kind: "major", status: "completed", show: true,
    peak: "2011-05-03", trough: "2011-12-19", note: "希臘等歐洲國家主權債務危機，加上美國信評遭調降。" },
  { id: "china2015", label: "2015 中國股災", short: "15 中國股災", kind: "major", status: "completed", show: true,
    peak: "2015-07-03", trough: "2015-08-24", note: "中國股市大跌與人民幣貶值，引發全球市場震盪。" },
  { id: "h2-2018", label: "2018 下半年", short: "18 下半年", kind: "major", status: "completed", show: true,
    peak: "2018-06-07", trough: "2018-10-26", note: "美中貿易戰升溫與美國升息，第四季全球股市明顯下跌。" },
  { id: "covid", label: "2020 疫情", short: "20 疫情", kind: "major", status: "completed", show: true,
    peak: "2020-01-02", trough: "2020-03-19", note: "新冠疫情造成全球股市短時間急跌，隨後在各國寬鬆政策下反彈。" },
  { id: "hike2022", label: "2022 美國升息", short: "22 升息", kind: "major", status: "completed", show: true,
    peak: "2021-12-30", trough: "2022-10-26", note: "美國聯準會快速升息對抗通膨，股債同步下跌。" },
  { id: "tariff2025", label: "2025 關稅衝擊", short: "25 關稅", kind: "major", status: "completed", show: true,
    peak: "2025-01-07", trough: "2025-04-09", note: "美國宣布大幅調升關稅，全球股市在 4 月初急跌。" },
  { id: "h2-2026", label: "2026 下半年", short: "26 下半年", kind: "major", status: "ongoing", show: true,
    peak: "2026-06-22", trough: "2026-11-20", note: "目前仍在進行中：低點為暫定，尚無法判斷後續走勢，因此不顯示回本與期末結果。" },
];

/** 進場時點：相對事件高點日往前推 N 個月（刻意固定、不依結果挑選）；hindsight＝事後諸葛對照（低點日進場），畫面須標明「事後才知道」 */
export type EntryOption = { id: string; label: string; short: string; monthsBefore: number; hindsight?: boolean };
export const ENTRY_OPTIONS: EntryOption[] = [
  { id: "peak", label: "事件高點日進場", short: "高點日", monthsBefore: 0 },
  { id: "m1", label: "高點前 1 個月進場", short: "前 1 個月", monthsBefore: 1 },
  { id: "m3", label: "高點前 3 個月進場", short: "前 3 個月", monthsBefore: 3 },
  { id: "m6", label: "高點前 6 個月進場", short: "前 6 個月", monthsBefore: 6 },
  { id: "y1", label: "高點前 1 年進場", short: "前 1 年", monthsBefore: 12 },
  { id: "trough", label: "低點日進場（事後對照）", short: "低點日", monthsBefore: 0, hindsight: true },
];
export const DEFAULT_ENTRY = "peak";
export const entryById = (id: string | null | undefined): EntryOption => ENTRY_OPTIONS.find((o) => o.id === id) ?? ENTRY_OPTIONS[0];

/** 進場後觀察期間（月） */
export const HORIZONS: { months: number; label: string }[] = [
  { months: 1, label: "1 個月" }, { months: 3, label: "3 個月" }, { months: 6, label: "6 個月" },
  { months: 12, label: "1 年" }, { months: 24, label: "2 年" }, { months: 36, label: "3 年" },
  { months: 60, label: "5 年" }, { months: 120, label: "10 年" },
];
