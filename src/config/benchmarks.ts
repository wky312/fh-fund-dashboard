// 基金總覽「基準指數」列：基金群組（label）→ 要顯示的指數 id。
// 指數資料由 scripts/fetch_benchmarks.py 每日更新到 public/data/benchmarks.json（id 見該腳本的 BENCH）。
// 要增減指數：在腳本 BENCH 加一筆、這裡把 id 放進對應群組即可。
export const GROUP_BENCHMARKS: Record<string, string[]> = {
  "國內股票": ["TWII", "TWOII"],
  "美國股票": ["SPX", "NDX", "SOX"],
  "全球股票": ["SPX", "NDX", "SOX"],
  "大中華": ["CSI300", "SSEC", "HSI"],
  "中國A股": ["CSI300", "SSEC", "HSI"],
  "中國平衡": ["CSI300", "SSEC", "HSI"],
};
