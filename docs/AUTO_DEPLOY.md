# 資料更新後自動部署

每天的資料更新（GitHub Actions `update-data`）會把新的基金淨值、基準指數 commit 進 repo。網站資料是「部署時打包進去」的，所以資料更新後要重新部署，網站才會顯示最新數字。

## 為什麼不能靠 Vercel 的 Git 自動部署
Vercel 的 Git 整合只放行「團隊成員」推的 commit。資料更新是機器人帳號（`github-actions`）推的，會被標成 **BLOCKED**（訊息：commit author 沒有建立部署的權限）。連 Deploy Hook 也一樣會被擋（它沿用最新 commit 的作者）。

所以 workflow 在 commit 之後，改用 **Vercel CLI + Token** 直接部署（以 Token 擁有者的身分，不受 commit 作者限制）。

## 一次性設定（設定後永久有效）
1. 到 <https://vercel.com/account/tokens> → **Create Token**
   - Name：`github-actions-fh-invest`
   - Scope：`wky312's projects`
   - Expiration：**No Expiration**
2. 把 Token 存進 GitHub secret（在自己的終端機，貼上時不會顯示）：
   ```
   cd C:\Users\WKY\CLAUDE\fh-fund-dashboard
   gh secret set VERCEL_TOKEN
   ```
   或用網頁：GitHub repo → Settings → Secrets and variables → Actions → New repository secret，名稱 `VERCEL_TOKEN`。
3. 到 Actions 頁手動執行一次 `update-data`（或 `gh workflow run update-data.yml`），確認最後的 **Deploy to Vercel** 步驟成功。

沒設定 `VERCEL_TOKEN` 時，workflow 會在日誌顯示警告並略過部署（資料照常更新，排程不會失敗）。

## 注意
- Token 擁有整個 Vercel 帳號的權限，只放在 GitHub secret，不要貼到任何地方；懷疑外洩時到 Vercel 的 Tokens 頁刪除它再重建。
- 部署只在「這次真的有資料變動」時才觸發。
- 專案與團隊代碼（`VERCEL_PROJECT_ID`、`VERCEL_ORG_ID`）寫在 workflow 裡；它們不是機密。
