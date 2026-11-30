# 後台管理（/admin）

在網站上直接修改「推薦基金」「推薦組合」「聯絡資訊」，存檔後前台立即更新，不需要重新部署，也不用靠 prompt。

## 怎麼用
1. 開 `https://<網站>/admin`，輸入管理密碼登入（登入狀態 7 天）。
2. 三個分頁：
   - **推薦基金**：選基金（可輸入文字搜尋）、填分類標籤與推薦理由；第 1 檔是首頁大版面「主推」，用 ↑↓ 調順序。
   - **推薦組合**：母子基金（複合投資法）或定期定額；設定基金、金額、扣款日、標的、停利點、回測年數與推薦理由。前台會自動對每個組合跑歷史回測。
   - **聯絡資訊**：LINE、線上開戶連結、電話、Email。
3. 按「儲存並發布到前台」。儲存前會檢查格式（網址只接受 http/https、基金代號要存在、金額門檻等），不合格會顯示原因而不會存入。
4. 「看前台」連結可直接開對應頁面確認。

資料庫沒有資料或連不上時，網站自動使用 `src/config/*` 的內建預設值，前台不會壞。

## 架構與安全
- 資料表 `site_settings(key, value jsonb)`，key ＝ `featured` / `contact` / `portfolios`。建表 SQL 見 `supabase/site_settings.sql`（Supabase 專案 **FHactiveETF**，與其他站共用，只新增這一張表＋一個函式）。
- 前台讀取：伺服器端用 anon key 讀（RLS 只允許 select），結果以 Next.js `use cache` 快取（標籤 `site-settings`），後台存檔時 `updateTag` 立即失效。
- 寫入：只能呼叫 RPC `save_site_setting(p_secret, p_key, p_value)`；`p_secret` 存在資料庫的 `fh_private` schema（不經 API 暴露）與 Vercel 伺服器端環境變數 `ADMIN_RPC_SECRET`。沒有 secret 一律拒絕，anon 也無法直接 insert/update。
- 登入：單一管理密碼（`ADMIN_PASSWORD`，只在伺服器端以常數時間比對）→ 簽章 cookie（HMAC-SHA256，httpOnly、sameSite=strict、path=/admin，production 加 secure）。失敗會延遲 0.8 秒，10 分鐘內失敗 8 次暫時鎖定。每個儲存動作都再驗證一次 cookie。
- 後台頁 `noindex`，不在導覽列出現。

## 環境變數（Vercel → Project → Settings → Environment Variables，Production）
| 名稱 | 說明 |
|---|---|
| `ADMIN_PASSWORD` | 管理密碼（自己決定，建議 16 字元以上） |
| `ADMIN_SESSION_SECRET` | 簽 cookie 的隨機字串（換掉會讓所有人登出） |
| `SUPABASE_URL` | `https://qfftywezvmgazjzbkflm.supabase.co` |
| `SUPABASE_ANON_KEY` | Supabase 的 publishable key（可公開的那把） |
| `ADMIN_RPC_SECRET` | 寫入密鑰，需與資料庫 `fh_private.admin_secret` 一致 |

本機開發：放在 `.env.local`（已被 git 忽略）。

## 換密碼 / 換寫入密鑰
- 換管理密碼：改 `ADMIN_PASSWORD` 後重新部署，舊登入全部失效。
- 換寫入密鑰：在 Supabase SQL 執行
  `update fh_private.admin_secret set secret = '<新隨機字串>' where id = 1;`，同時更新 Vercel 的 `ADMIN_RPC_SECRET` 並重新部署。

## 新增一種可編輯內容
1. `src/lib/siteSettings.ts`：加型別、預設值、`clean…` 驗證，並加入 `SETTING_KEYS` 與 `cleanSetting`。
2. `supabase/site_settings.sql` 的 `save_site_setting` 允許的 key 加上新名稱（並對資料庫套用）。
3. 新增編輯器元件放進 `src/components/admin/AdminApp.tsx` 的分頁；前台用 `getSettings()` 讀取。
