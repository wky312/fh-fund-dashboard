# HANDOFF — 換機從這裡開始（2026-11-26）

## 目前進度
- ✅ Phase 0：private repo `wky312/fh-fund-dashboard`
- ✅ Phase 1 資料管線：54 檔（PDF 第一頁）淨值＋配息 → 還原指數 → 指標，輸出 `public/data/funds.json`、`public/data/nav/*.json`；原始快取 `data/nav_raw/`（已 commit，增量更新用）
- ✅ 與內部 PDF（2026/11/25）逐欄比對腳本；公會月底規模/單位數抓取（`scripts/fetch_scale.py`）
- ⬜ **尚未做**：Next.js 前端、Vercel 專案、Supabase 後台（推薦基金/聯絡設定）、試算頁、市場多空頁
- ⬜ GitHub Actions（`.github/workflows/update-data.yml`）已寫好但**還沒手動觸發測試**；需確認 push 權限與排程

## 先讀
1. `docs/PLAN.md`：版面、功能、分期（使用者已核准）
2. `docs/DATA_NOTES.md`：復華 API 坑、與 PDF 差異、規模/單位數/同類平均來源盤點

## 環境
- Python 3.12+，`pip install requests pdfplumber`（pdfplumber 只在解析 PDF 時需要）
- 跑資料：`python scripts/update_funds.py`（增量；`--only 01,03` 可限定；`--rebuild-only` 只重算）
- 比對 PDF：`python scripts/compare_pdf.py 0.05`
- 重解 PDF 參考值：`python scripts/parse_pdf_ref.py <pdf> data/reference/pdf_20261125.json`（PDF 在使用者本機 Downloads，未入庫）
- ⚠ Windows 上 `python -I` 會忽略 `PYTHONIOENCODING`，印中文會亂碼 → 寫檔再讀，或用 `sys.stdout.reconfigure(encoding="utf-8")`

## 待決定／待使用者回覆
- 內部 Excel 的**年化波動公式**（目前簡單日報酬×√252，比 PDF 高 0.5~1pp）
- 單位數/規模每日更新：使用者每日上傳 PDF/Excel，或接受公會月底數字（落後 1~2 個月）
- 同類型平均：目前是 PDF 2026/11/25 快照；公會 IN2421（晨星類別）查詢參數待排查
- 聯絡資訊：LINE、復華線上開戶網址、電話/Email 尚未提供

## 下一步（建議順序）
1. Next.js 骨架（App Router + TS + Tailwind），讀 `public/data/funds.json`
2. 基金總覽頁（PDF 分組、三種欄位視角、台灣漲紅跌綠）→ 區間報酬頁（參考 macro-dashboard 設計）→ 單檔頁
3. 給使用者看 localhost → 同意後才 `vercel --prod`（Git 自動部署預設不可靠，手動部署）
4. Supabase 後台（推薦基金）→ 試算 → 市場多空

## 規則提醒
- 部署上線前必須使用者明說；漲紅跌綠；對外前建議法遵確認（績效揭露、風險警語）
