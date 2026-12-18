# 通霄旅遊地圖

苗栗縣通霄鎮的手繪風旅遊地圖，手機網頁版：**https://tongsiao.pages.dev**

- 全鎮地圖：點景點跳小卡（圖、短介紹、導航、解說），放大後看得到店家
- 3 條一日遊路線（市區老街、農場、白沙屯媽祖），可連到火車時刻查詢
- 78 個景點解說頁、YouBike 站點、可下載 A3 海報

## 開發

```bash
npm install
npm run check   # 檢查資料
npm run dev     # 建置並開本機伺服器
npm test        # 建置＋測試（需要 Playwright 用的 Chromium）
```

資料都在 `data/`（`places.json` 是地點座標的正本），網站原始碼在 `src/`，建置與工具腳本在 `scripts/`，計劃與框架說明在 `docs/`。`mock/` 是早期樣稿，只供對照。

## 授權

- **程式碼**：MIT，見 [LICENSE](LICENSE)。
- **圖片**（`art/`、`src/img/`、`src/file/`、`mock/img/` 裡的手繪圖、地圖與海報）：[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hant)，轉用請標示「通霄旅遊地圖」並附本專案連結，不可商用。
- **地圖資料**：道路、海岸、鎮界取自 © [OpenStreetMap](https://www.openstreetmap.org/copyright) 貢獻者，依 ODbL 授權。
- **字型**：`art/font/Huninn.ttf`（粉圓體），SIL Open Font License，見 `art/font/OFL.txt`。
- 地點資訊整理自公開網路資料與 Google 地圖，開放時間請以現場或 Google 地圖為準。
