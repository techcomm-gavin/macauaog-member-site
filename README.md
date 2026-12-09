---
AIGC:
    Label: "1"
    ContentProducer: 001191440300708461136T1XGW3
    ProduceID: 35f8e90606d561f98ab15cdca4fe1809_3fafd672f3af11f1b65e52540072b1e8
    ReservedCode1: TlLwg1g56HetEWC9TouofQt5CfW1KL1ijKDYS0j+ZVN1uIMQulKpdXxrq3HdRYu/F3qW0z3tT7mQ4VEJQGwqR5MPr28Hh60ictrFo3EnJ+wntxmE9hRB4Xna6j+H/V8fvdIwQaTH5TpZBJZoENZhE9jfncqumzQX7AN/oW6gPMv3zVgvJwb1MxVcBzw=
    ContentPropagator: 001191440300708461136T1XGW3
    PropagateID: 35f8e90606d561f98ab15cdca4fe1809_3fafd672f3af11f1b65e52540072b1e8
    ReservedCode2: TlLwg1g56HetEWC9TouofQt5CfW1KL1ijKDYS0j+ZVN1uIMQulKpdXxrq3HdRYu/F3qW0z3tT7mQ4VEJQGwqR5MPr28Hh60ictrFo3EnJ+wntxmE9hRB4Xna6j+H/V8fvdIwQaTH5TpZBJZoENZhE9jfncqumzQX7AN/oW6gPMv3zVgvJwb1MxVcBzw=
---

# macauaog-member-site

會員網站 `member.macauaog.org` 的靜態站原始碼。

## 部署架構

| 項目 | 內容 |
| --- | --- |
| Hostinger 帳戶 | `u718564680` |
| 網站 | `member.macauaog.org`（headless static） |
| Document root | `/home/u718564680/domains/member.macauaog.org/public_html` |
| 本 repo 部署位置 | `public_html/portal/` |
| 根目錄入口 | `public_html/.htaccess` 將請求改寫到 `/portal/`（`/api/` 除外） |
| 自動部署 | GitHub push → Hostinger webhook → `portal/` 重新 pull |

## 自動部署

推送到 `main` 分支即會觸發 Hostinger 自動部署：

```
webhook: https://webhooks.hostinger.com/deploy/4fee35a5ef33a2e3acd9074deb53a024
branch : main
target : public_html/portal
```

推送後約 10–30 秒生效；HTML 已設定 `Cache-Control: no-cache`，前端資源使用版本化檔名（例如 `app-20261209a.js`）以避開 Cloudflare 舊快取。

## 目錄

- `index.html` — 首頁
- `member.html` — 我的出席（會員）
- `admin.html` — 幹事後台
- `login.html` — 登入（電郵驗證碼）
- `download/index.html` — APK 下載與 5 步安裝說明
- `apk/index.html` — APK 下載頁
- `assets/` — JS / CSS / 圖示；版本化檔名用於快取破除
- `.htaccess` — HTML 不快取、隱藏檔封鎖、DirectoryIndex

## 注意

- 舊的下載頁 repo（`macauaog-download-page` → `public_html/download`）已不再使用，其自動部署設定已移除。
- 前端只透過 PocketBase API（`/api/`）讀寫資料，repo 內不含任何金鑰或憑證。
- **切勿再用「部署本地目錄」方式覆蓋網站根目錄**：Hostinger 的靜態部署會同步刪除來源目錄以外的檔案，會把 `public_html/portal/` 與根目錄 `.htaccess` 一併清掉，導致站點空白。改版一律走 `git push`。
- 根目錄 `.htaccess` 備份見 `deploy/root.htaccess`，需要重建時上傳到 `public_html/` 即可。
- 若日後要改回「根目錄直接放站點」，須先把 `public_html/` 清空（含 `.htaccess`）才能用 git 部署到根目錄。
*（内容由AI生成，仅供参考）*
