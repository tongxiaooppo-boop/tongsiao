# 通霄旅遊地圖

**手機用的苗栗通霄手繪旅遊地圖。** 打開就是整個通霄鎮：點一下景點，看圖、簡介和導航；放大市區或白沙屯，每家小吃都有自己的圖和名字。另有 3 條排好順序的一日遊路線，和 78 個景點解說頁。

### 👉 直接使用：<https://tongsiao.pages.dev>

不用安裝、不用註冊、沒有廣告。用手機開，可以「加到主畫面」當 App 用。

程式碼全部開放（MIT 授權），圖片採 CC BY-NC 4.0，見最下面的[授權](#授權)。

## 畫面

| 打開就是全鎮 | 點景點跳小卡 | 景點解說頁 |
|:---:|:---:|:---:|
| <img src="docs/screenshots/home.webp" width="250" alt="全鎮地圖，景點以手繪小圖標在實際位置，市區和白沙屯用圓標寫出有幾處"> | <img src="docs/screenshots/card.webp" width="250" alt="點拱天宮跳出小卡：圖、一句話簡介、所在路線、導航、解說"> | <img src="docs/screenshots/spot.webp" width="250" alt="拱天宮解說頁：大圖、歷史、看什麼"> |
| **點圓標放大市區** | **再放大，每家店都有名字** | **只看吃的** |
| <img src="docs/screenshots/town.webp" width="250" alt="放大到通霄市區，景點和小吃圓標"> | <img src="docs/screenshots/zoom.webp" width="250" alt="市區街道放大，每家小吃都有小圖和店名"> | <img src="docs/screenshots/food.webp" width="250" alt="只顯示吃的：市區 40 家、白沙屯 21 家"> |
| **選一條路線** | **照著順序走** | **找 YouBike** |
| <img src="docs/screenshots/routes.webp" width="250" alt="三條路線和下載 A3 地圖"> | <img src="docs/screenshots/route.webp" width="250" alt="白沙屯媽祖與新埔路線，沿道路畫出 6 站，下方可查火車"> | <img src="docs/screenshots/bike.webp" width="250" alt="通霄鎮 12 個 YouBike 站"> |

## 功能

- **手繪全鎮地圖**：水彩底圖、沿實際道路畫的路網和鐵路，景點用手繪小圖放在真實座標上。拖動、兩指縮放都可以，放大後才出現店家，縮小時合成「幾家」的圓標，拉線不交叉。
- **134 個地點**：景點、宮廟、小吃、農場，分類一鍵切換。每個地點都能開 Google 地圖導航；吃的直接連到 Google 地圖看營業時間（營業時間不存在本站，避免過期）。
- **78 個解說頁**：主要景點 15 個、其他地點 63 個。寫歷史、看什麼、開放時間、怎麼去、附近還有什麼。
- **3 條一日遊路線**：通霄老街與虎頭山、飛牛牧場、白沙屯媽祖與新埔。路線沿道路畫出，可一站一站走，並連到[坐火車逛逛](https://twtrain.pages.dev)查車次。
- **YouBike**：鎮內 12 站，一按就全部標出站名。
- **下載 A3 海報**：整張手繪地圖存起來就能印，上面有回到網站的 QR code。

## 自己跑一份

需要 [Node.js](https://nodejs.org/) 22 以上。不用申請任何金鑰，網站是純靜態頁面。

```
git clone https://github.com/tongxiaooppo-boop/tongsiao.git
cd tongsiao
npm install
npm run dev     # 建置並開本機伺服器，同一個 Wi-Fi 的手機也能看
```

| 指令 | 做什麼 |
|---|---|
| `npm run check` | 檢查資料格式（座標、欄位、圖檔是否存在），錯一筆就失敗 |
| `npm run build` | 產生 `dist/`，可以放到任何靜態空間（作者用 Cloudflare Pages） |
| `npm test` | 建置後跑全部測試，含手機尺寸的畫面檢查（需要安裝 Chrome，約 2 分鐘） |
| `node scripts/readme_shots.mjs` | 重拍這份 README 的截圖（先 `npm run build`） |

部署時設定網址，分享圖才會是完整連結：`SITE_URL=https://你的網址/ npm run build`。

做圖片和海報的腳本是 Python（需要 Pillow、NumPy）：`npm run img` 把 `art/` 的原圖做成網站用的 `src/img/`；海報是 `node scripts/poster.mjs 3` 再 `python scripts/poster_file.py`。

## 想改內容，看這裡

| 想改什麼 | 檔案 |
|---|---|
| 地點（名稱、座標、分類、簡介、用哪張圖） | `data/places.json`（座標的正本，手動維護） |
| 主要景點的解說頁 | `data/spots.json` |
| 其他地點的解說 | `data/guides.json` |
| 路線（站序、說明、步行分鐘） | `data/routes.json`；沿道路的線條由 `scripts/legs.mjs` 產生 `data/legs.json` |
| YouBike 站 | `data/bikes.json` |
| 剛打開時每張圖的位置 | `src/app/home.js` |
| 地圖、小卡、路線的畫面 | `src/app/`（沒有用框架，地圖引擎是自己寫的 `engine.js`） |
| 頁面 HTML（建置時產生） | `src/pages/` |
| 手繪圖原檔 | `art/`（景點 `spot/`、大圖 `scene/`、小吃 `food/`、海報貼紙 `poster/`） |
| 海報上每張圖的位置 | `data/poster-pos.json`、`scripts/poster.mjs` |
| 整體規劃、框架與欄位說明 | `docs/PLAN.md`、`docs/FRAMEWORK.md` |

`mock/` 是一開始的樣稿，只留著對照，不會上線。

發現店家歇業、資料寫錯，或知道哪間廟、哪個地方的故事，歡迎開 [Issue](https://github.com/tongxiaooppo-boop/tongsiao/issues) 或送 Pull Request。

## 資料來源

| 資料 | 來源 | 授權 |
|---|---|---|
| 鎮界、海岸、道路、鐵路、市區街道 | © OpenStreetMap 貢獻者 | ODbL |
| 地形陰影（畫底圖用） | [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)（Mapzen terrarium）。台灣一帶的原始資料為 SRTM、GMTED2010、ETOPO1：SRTM and GMTED2010 terrain data courtesy of the U.S. Geological Survey；Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration | 公有領域（美國政府資料，依[來源說明](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)標示出處） |
| 地點座標 | Google 地圖查詢後逐筆人工核對 | 只取用位置等事實資訊，每筆附 Google 地圖連結 |
| 景點介紹 | 公開網路資料整理改寫，來源記在 `data/research/` | 只取用事實資訊 |
| YouBike 站點 | YouBike 微笑單車公開站點資料 | 只取用站名與位置 |
| 字型 | 粉圓體（Huninn），`art/font/` | SIL Open Font License |

插圖以 AI 繪製，參考多張實景照片重新構圖，和實景會有出入。開放時間、店家營業以現場或 Google 地圖為準，出發前請再確認。本站不是通霄鎮公所或任何單位的官方網站。

## 授權

- **程式碼**：MIT（見 [LICENSE](LICENSE)），可以自由使用、修改、散布，包含商業用途，保留授權聲明即可。
- **圖片**（`art/`、`src/img/`、`src/file/`、`mock/img/`、`docs/screenshots/` 裡的手繪圖、地圖與海報）：[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hant)。轉用請標示「通霄旅遊地圖」並附本專案連結，不可商用。
- **資料**：依上表各來源的授權條款使用。
