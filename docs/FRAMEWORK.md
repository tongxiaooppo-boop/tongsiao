# 框架（階段 1 定案，2026-12-12 版）

寫程式的人照這份填實作。**不得改**：目錄、資料欄位、下面列的函式名稱和參數、網址格式、測試名稱。覺得有問題就停下回報。

## 指令

| 指令 | 做什麼 | 現在的結果 |
|---|---|---|
| `npm run check` | 資料格式檢查，錯一筆就失敗 | `PASS`，最後列出待辦數量 |
| `npm run check -- --todo` | 列出每一筆待辦（還沒核對、缺來源…） | |
| `npm run check -- --strict=places` | 地點的待辦也算失敗，**階段 2 的驗收** | `PASS`（12-12 起） |
| `npm run check -- --strict=legs` | 路段線條也要齊，**階段 4 的驗收** | 現在會 FAIL |
| `npm run check -- --strict` | 全部待辦清空，**上線前** | 現在會 FAIL |
| `npm test` | 先建置，再跑全部測試，截圖在 `.cache/shots/` | 48 過、0 沒過、16 待補 |
| `npm run dev` | 開網頁給電腦和同一個 Wi-Fi 的手機看 | |
| `npm run img` | 換圖或加圖後重做 `src/img/` | |

## 目錄

| 位置 | 內容 |
|---|---|
| `data/` | 資料，改店家只動這裡。`map.json` 由 `scripts/build_map.py` 產生 |
| `src/lib.js` | 共用純函式和常數：投影、距離、導航連結、分類。不碰畫面、不讀檔 |
| `src/pages/` | 建置時執行，產生 HTML：外框 `shell`、`map`（首頁也是這頁）、`route`、解說頁 `spot` |
| `src/app/` | 瀏覽器執行：`engine` 地圖、`layout` 貼紙排位、`ui` 小零件、`card` 小卡、`explore` 看地圖、`route` 走路線、`spot` 返回鍵、`desk` 電腦版手機框 |
| `src/img/` | `npm run img` 產生：`<圖>.webp` 大圖、`-s` 白邊貼紙、`-c` 去背小圖 |
| `dist/` | 建置結果，不進 git，不要手改 |
| `mock/` | 樣稿，凍結，只供對照 |

## 資料欄位

**`places.json`**：全部地點，一行一筆。
- `id`：`spots.json` 有的用英文，其他沿用調研編號。**定了就不改**，網址會用到。
- `kind`：`food`、`temple`、`sight`、`farm`。「是不是重點景點」看 `spots.json` 有沒有，不寫在這裡，所以拱天宮在「景點」和「廟宇」都找得到。
- `lat`、`lng`、`addr`；`desc` 一句特色（有解說頁的留空，簡介只寫在 `spots.json`）。
- `pic`：圖的代號，沒有就 `null`。
- `source`：網址陣列。`checked`：核對日期，還沒核對是 `null`。

**`spots.json`**：有解說頁的 15 個，**順序就是重要順序**，前面的貼紙先排位。
- `tag` 類型、`short` 小卡用的一句話（25 字內）、`alert` 小卡第一行的警語（選填）、`intro` 段落、`highlights` 3 條、`facts`（`k`、`v`、`source`、`checked`）。**使用者 12-12 指定：首頁、小卡、路線字要少；解說頁要完整，不縮水、不收合。**
- `showAt`：地圖放大到幾倍才出貼紙，0 是一直有；三家店是 5。
- `nav`：導航要去的座標和地圖標記不同時才填。`hours` 設 true 就給 Google 地圖的營業時間連結（吃的自動有）。`hero` 大圖、`pics` 其他圖、`todo` 還沒確定的事。

**`guides.json`**：其他地點的解說（12-12 加）。`id`（`places.json` 的）、`tag`、`intro`、`highlights`（0–3 條）、`facts`（可以是空的）、`sources`、`checked`。

**`bikes.json`**：YouBike 站（`kind` 一律 `bike`），不放進 `places.json`，所以不算在地點數裡。

**`routes.json`**：`stops` 依序排列；第 2 站起要有 `leg`：`mode`（`walk`、`bike`、`train`、`car`）和 `say`（怎麼過去，句尾不加句號）。`avoid.days`：0 是週日。`train`：連到火車逛逛查車次的按鈕，`to` 目的站、`from` 出發站（台鐵站碼）；`spots.json` 的 `train` 是那個車站的站碼。`spot` 是 `places.json` 的 id。選填：`name`（這一站的名稱，沒寫就用地點名）、`say`（卡片說明）、`picks`（挑一家：`id`、`say`，第一家要和 `spot` 相同，也是路線經過的那家）、`leg.via`（中途經過的地點，例如先回車站借車）。

**`legs.json`**：程式算的實際路線，鍵是 `起點>終點`，值 `{ mode, km, min, d }`，`d` 是底圖像素的線條 `M1 2L3 4…`。由 `node scripts/legs.mjs` 產生（要上網），改了站點或交通方式就重跑。沒有的路段，網頁先畫直的虛線。

## 網址

| 網址 | 畫面 |
|---|---|
| `/`、`/map/`、`/route/` | 前兩個都是全鎮地圖（`/map/` 是舊網址）、選路線 |
| `/map/#<地點 id>` | 打開那張小卡 |
| `/map/#near=<地點 id>` | 停在那裡並放大，看得到旁邊的店 |
| `/route/<路線>/#<景點 id>` | 停在那一站；沒有 `#` 就看整條 |
| `/spot/<景點>/` | 解說頁 |

站內連結一律用 `link(路徑, '#…')`，不要自己拼 `../`。

## 不能改的介面

- `lib.js`：`xy(lat, lng)`、`km(a, b)`、`navUrl(p)`、`routesOf(routes, id)`、`nearest(list, p, n)`、`legKey(a, b)`
- `MapView(el, { max, wash, outside, start, layout, over, tap })`，方法 `fly(x, y, s, dy, ms)`、`fit(點們, 邊距, dy, ms, max)`、`add(x, y, html, class, 名稱, 點擊)`、`clear()`、`draw()`
- `createCard(el)` → `open(地點, 關閉時)`、`list(地點們, 選了做什麼)`、`close()`
- `explore.js` 的 `choose(地點)`：打開小卡的唯一入口，搜尋也要走這裡
- `route.js` 的 `go(第幾站)`：0 起算，-1 看整條

## 各階段要補的

測試名稱已經寫在 `test/app.test.mjs` 最後（`test.todo`），補的人把它改成真的測試，名稱不動。
- **階段 3**：搜尋框放在分類按鈕上面；沒有專屬圖的地點要有分類小圖（廟、農場、公園、漁港、小吃，**還沒畫**）；「看附近」現在旁邊多半只有圓點和「幾家」，要讓店名優先露出來。
- **階段 4**：新增 `scripts/build_legs.mjs` 產生 `legs.json`。`osm-streets.json` 只有市區、白沙屯、新埔，山線的路網要另外補。
- **階段 5**：分享圖 `img/og/<景點>.jpg`，`shell.js` 的 `share` 現在先指到 webp 大圖。
