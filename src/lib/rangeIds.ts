// /returns 頁把基準指數與基金放在同一份清單：指數 id 加前綴，日線另放在 public/data/bench/
export const IDX_PREFIX = "idx-";
export const IDX_SECTION = "指數";
export const isIdx = (id: string) => id.startsWith(IDX_PREFIX);
/** 基金 → /data/nav/<id>.json；指數 → /data/bench/<id>.json（同 NavSeries 格式，i = n） */
export const seriesUrl = (id: string) => (isIdx(id) ? `/data/bench/${id.slice(IDX_PREFIX.length)}.json` : `/data/nav/${id}.json`);
