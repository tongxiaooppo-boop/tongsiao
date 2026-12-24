// 用手機尺寸的 Chrome 實際操作 dist/。test.todo 是後面階段要補的案例：名稱和預期結果由框架定，補的人照著寫，不要改名稱
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { pageOf } from '../src/lib.js'; import { serve } from '../scripts/serve.mjs'; import { load } from '../scripts/check.mjs'; import { crosses } from '../src/app/layout.js'; import { HOME } from '../src/app/home.js';

const data = load(), SHOTS = '.cache/shots'; let srv, browser, page, errs = [];
before(async () => {
  fs.mkdirSync(SHOTS, { recursive: true }); srv = await serve(); browser = await chromium.launch({ channel: 'chrome' });
  const c = await browser.newContext({ locale: 'zh-TW', viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  page = await c.newPage(); page.on('pageerror', e => errs.push(e.message));
  page.on('response', r => { if (r.status() >= 400 && !r.url().includes('favicon')) errs.push(`${r.status()} ${r.url()}`); });
});
after(async () => { await browser?.close(); srv?.close(); });
const open = async u => { await page.goto('about:blank'); await page.goto(srv.url + u); await page.waitForTimeout(250); };
const shot = n => page.screenshot({ path: `${SHOTS}/${n}.png` }), hash = () => decodeURIComponent(new URL(page.url()).hash);
const URLS = ['', 'map/', 'route/', ...data.routes.map(r => `route/${r.id}/`), ...data.spots.map(s => `spot/${s.id}/`)];

// ---------- 框架（階段 1） ----------
test('21 個網址直接打開都有內容、沒有錯誤訊息', async () => {
  errs = []; assert.equal(URLS.length, 21);
  for (const u of URLS) { await open(u); assert.ok((await page.innerText('body')).length > 20, u); await shot('p-' + (u.replace(/\//g, '-') || 'home')); }
  assert.deepEqual(errs, []);
});
test('360 寬不橫向捲動', async () => {
  await page.setViewportSize({ width: 360, height: 620 });
  for (const u of URLS) { await open(u); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), u); if (u.split('/').length < 4) await shot('s-' + (u.replace(/\//g, '-') || 'home')); }
  await page.setViewportSize({ width: 390, height: 780 });
});
test('首頁就是全鎮地圖：四邊都在畫面裡、景點貼紙不出界，小圖示切到路線', async () => {
  await open(''); await shot('home-map'); assert.match(await page.innerText('h1'), /來去通霄/);
  const v = await page.locator('.m').boundingBox(), n = await page.locator('.stk').count(); assert.equal(n, Object.keys(HOME).length);
  for (let i = 0; i < n; i++) for (const t of ['img', 'em']) { const b = await page.locator('.stk').nth(i).locator(t).boundingBox(); assert.ok(b.x >= v.x && b.y >= v.y - 1 && b.x + b.width <= v.x + v.width && b.y + b.height <= v.y + v.height + 1, `第 ${i + 1} 張 ${t} 出界`); }
  await page.click('[aria-label="選路線"]'); await page.waitForURL('**/route/'); await page.click('text=看地圖'); await page.waitForURL('**/map/');
});
test('剛打開的版面：十種手機和電腦大小都不出界、不互疊、線不交叉、不碰到按鈕', async () => {
  const { execFileSync } = await import('node:child_process'); assert.match(execFileSync(process.execPath, ['scripts/home_shot.mjs'], { encoding: 'utf8' }), /PASS home 10/);
});
test('小吃圖看得到：縮小時圓標上有圖，放大後店家旁有圖', async () => {
  await open(''); assert.ok(await page.locator('.grp img').count() > 0); await open('map/#near=食46'); await page.waitForTimeout(200); assert.ok(await page.locator('.dot img').count() > 1); await shot('food');
});
test('營業時間不寫死：吃的小卡和解說頁都給 Google 地圖連結，廟和景點的小卡沒有', async () => {
  const u = 'https://www.google.com/maps?cid=17032370563330569737', a = 'a[href*="maps?cid="]';
  await open('map/#食28'); assert.equal(await page.getAttribute('#sheet ' + a, 'href'), u); await shot('hours-card');
  await open('spot/f28/'); assert.equal(await page.getAttribute('dl ' + a, 'href'), u); await shot('hours-page');
  await open('map/#景18'); assert.equal(await page.locator('#sheet ' + a).count(), 0);
  for (const g of data.guides.filter(g => g.id.startsWith('食'))) assert.ok(!g.facts.some(f => f.k === '營業'), g.id);
});
test('地圖點拱天宮：出小卡、導航帶座標、網址記住、關掉後網址清空', async () => {
  await open('map/'); await page.click('.stk[aria-label="拱天宮"] img', { force: true }); await page.waitForTimeout(200); await shot('card');
  assert.match(await page.innerText('#sheet h2'), /拱天宮/); assert.match(await page.getAttribute('#sheet .main', 'href'), /destination=24\.5714321,120\.7092177/);
  assert.equal(hash(), '#gongtian'); await page.click('#sheet .x'); assert.equal(hash(), ''); assert.equal(await page.isVisible('#sheet'), false);
});
test('分類「廟宇」只剩廟，拱天宮還在、新埔車站不見', async () => {
  await open('map/'); await page.click('.chips >> text=廟宇'); await page.waitForTimeout(200);
  assert.equal(await page.locator('.stk[aria-label="拱天宮"]').count(), 1); assert.equal(await page.locator('.stk[aria-label="新埔車站"]').count(), 0);
});
test('點標題或「全部」：關掉小卡、回到全部分類和全鎮', async () => {
  const at = () => page.locator('.stk[aria-label="拱天宮"]').evaluate(e => e.style.transform); await open(''); const start = await at();
  for (const back of ['#home', '.chips >> text=全部']) {
    await page.click('.chips >> text=廟宇'); await page.evaluate(() => { location.hash = 'cihui'; }); await page.waitForTimeout(200); assert.notEqual(await at(), start); if (back === '#home') assert.equal(await page.isVisible('#sheet'), true);
    await page.click(back); await page.waitForTimeout(300); assert.equal(await at(), start); assert.equal(await page.isVisible('#sheet'), false); assert.equal(hash(), ''); assert.equal(await page.getAttribute('.chips [data-k=all]', 'aria-pressed'), 'true');
  }
});
test('拱天宮的圖最大，其他景點圖是它的 60%', async () => {
  await open(''); const w = await page.locator('.stk > span').evaluateAll(a => a.map(e => [e.parentNode.ariaLabel, parseFloat(e.style.getPropertyValue('--w'))])), big = w.find(x => x[0] === '拱天宮')[1];
  for (const [n, v] of w) if (n !== '拱天宮') assert.ok(Math.abs(v / big - .6) < .01, n);
});
test('白沙屯車站放大後用貼紙，跟其他景點圖一樣大', async () => {
  await open('map/#near=景05'); await shot('station'); const w = n => page.locator(`.stk[aria-label="${n}"] > span`).evaluate(e => e.style.getPropertyValue('--w')); assert.equal(await w('白沙屯車站'), await w('新埔車站'));
});
test('有自己圖的地方不會縮成店家小圖示：從全鎮一路放大，上田咖啡等都是大圖或併在圓標裡', async () => {
  const own = data.places.filter(p => p.pic && (data.spots.some(s => s.id === p.id) || p.kind !== 'food')).map(p => p.name);
  await open(''); for (let i = 0; i < 9; i++) { await page.click('[aria-label="放大"]'); await page.waitForTimeout(120); const s = await page.locator('.dot').evaluateAll(a => a.map(e => e.ariaLabel)); assert.deepEqual(s.filter(n => own.includes(n)), [], `第 ${i + 1} 次放大`); }
  await open('map/#flyingcow'); await page.click('#sheet .x'); await page.waitForTimeout(150); await shot('santend'); assert.equal(await page.locator('.stk[aria-label="上田咖啡"]').count(), 1);
});
test('按「YouBike」：12 站都在畫面裡、都寫出站名、不重疊；點了出小卡可以導航；按「全部」就收起來', async () => {
  for (const [w, h] of [[390, 780], [360, 620]]) {
    await page.setViewportSize({ width: w, height: h }); await open(''); await page.click('[aria-label="放大"]'); await page.click('.chips >> text=YouBike'); await page.waitForTimeout(300); await shot('bike-' + w);
    const v = await page.locator('.m').boundingBox(), b = await page.locator('.dot u').evaluateAll(a => a.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })); assert.equal(b.length, 12); assert.equal(await page.locator('.dot').count(), 12);
    for (const [i, p] of b.entries()) { assert.ok(p[0] >= v.x && p[1] >= v.y && p[2] <= v.x + v.width && p[3] <= v.y + v.height, `${w} 第 ${i + 1} 站出界`); for (const q of b.slice(i + 1)) assert.ok(!(p[0] < q[2] - 1 && q[0] < p[2] - 1 && p[1] < q[3] - 1 && q[1] < p[3] - 1), `${w} 站名重疊`); }
  }
  await page.setViewportSize({ width: 390, height: 780 }); await page.click('.dot[aria-label="拱天宮"]', { force: true }); await page.waitForTimeout(300); await shot('bike-card');
  assert.match(await page.innerText('#sheet'), /拱天宮[\s\S]*YouBike[\s\S]*38 個車柱/); assert.match(await page.getAttribute('#sheet .main', 'href'), /destination=24\.5721,120\.7106/); assert.equal(hash(), '#yb05');
  await page.click('.chips >> text=全部'); await page.waitForTimeout(300); assert.equal(await page.locator('.dot.bike').count(), 0);
});
test('拖動地圖不會誤點開小卡', async () => {
  await open('map/'); const b = await page.locator('.stk[aria-label="拱天宮"] img').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 60, y + 90, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(200); assert.equal(await page.isVisible('#sheet'), false);
});
test('每個地點的網址都打得開它的小卡', async () => {
  await open('map/');
  for (const p of data.places) {
    await page.evaluate(id => { location.hash = encodeURIComponent(id); }, p.id); await page.waitForFunction(n => document.querySelector('#sheet:not([hidden]) h2')?.textContent.includes(n), p.name, { timeout: 2000 });
    assert.equal(await page.locator('.marks .on').count(), 1, p.name);
  }
});
test('小卡跳到路線那一站：慈惠宮 → 老街第 2 站', async () => {
  await open('map/#cihui'); await page.click('text=在〈通霄老街與虎頭山〉路線裡'); await page.waitForURL('**/route/street/#cihui'); assert.match(await page.innerText('.stop h2'), /慈惠宮[\s\S]*第 2 站，共 7 站/);
});
test('挑一家的站：列出三家，點第二家打開它的小卡，再跳回同一站', async () => {
  await open('route/street/'); await page.click('[data-n]'); assert.equal(await page.locator('.picks a').count(), 3); await page.click('.picks >> text=賴家煎包');
  await page.waitForURL('**/map/**'); await page.waitForTimeout(300); assert.match(await page.innerText('#sheet h2'), /賴家煎包/);
  await page.click('text=在〈通霄老街與虎頭山〉路線裡'); await page.waitForURL('**/route/street/**'); assert.match(await page.innerText('.stop h2'), /水煎包[\s\S]*第 1 站/);
});
test('選路線頁第四格：下載 A3 地圖', async () => {
  await open('route/'); assert.equal(await page.locator('.themes a').count(), 5); assert.equal(await page.locator('.themes a[href$="install.html"]').count(), 1); await shot('themes');
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('text=下載地圖')]); assert.equal(d.suggestedFilename(), '通霄旅遊地圖-A3.jpg'); assert.ok(fs.statSync(await d.path()).size > 1e6);
});
test('路線沿著道路畫，整條都在畫面裡，號碼不互相蓋住', async () => {
  assert.equal(Object.keys(data.legs).length, data.routes.reduce((n, r) => n + r.stops.length - 1, 0));
  await page.setViewportSize({ width: 338, height: 640 });
  for (const r of data.routes) {
    await open(`route/${r.id}/`); const m = await page.locator('#stage').boundingBox(), c = []; for (const e of await page.locator('.num span').all()) { const b = await e.boundingBox(); c.push([b.x + b.width / 2, b.y + b.height / 2]); }
    assert.equal(c.length, r.stops.length); c.forEach(([x, y], i) => { assert.ok(x > m.x + 20 && x < m.x + m.width - 20 && y > m.y + 20 && y < m.y + m.height - 20, `${r.id} 第 ${i + 1} 站出界`); for (const [u, v] of c.slice(i + 1)) assert.ok(Math.hypot(x - u, y - v) > 34, `${r.id} 第 ${i + 1} 站被蓋住`); });
  }
  await page.setViewportSize({ width: 390, height: 780 });
});
test('每條路線都能從第 1 站走到最後一站再回整條', async () => {
  for (const r of data.routes) {
    await open(`route/${r.id}/`);
    for (const s of r.stops) { await page.click('[data-n]'); assert.equal(hash(), '#' + s.spot); } await shot('r-' + r.id);
    assert.equal(await page.innerText('[data-n]'), '看整條'); await page.click('[data-n]'); assert.equal(hash(), '');
  }
});
test('路線按「看附近」：地圖停在同一站，旁邊看得到店名，返回還在那一站', async () => {
  await open('route/street/#mfz'); await page.click('text=看附近'); await page.waitForURL('**/map/**'); await page.waitForTimeout(300); await shot('near');
  assert.match(await page.innerText('#sheet h2'), /明芳珍/); assert.ok(await page.locator('.dot u, .grp').count() > 0);
  await page.goBack(); await page.waitForTimeout(300); assert.match(await page.innerText('.stop h2'), /明芳珍/);
});
test('解說頁返回：從地圖來回地圖小卡，從路線來回路線那一站，直接打開回地圖', async () => {
  await open('map/#salt'); await page.click('#sheet >> text=解說'); await page.waitForURL('**/spot/salt/'); await page.click('.back'); await page.waitForURL('**/map/#salt');
  await open('route/farm/#santend'); await page.click('.stop >> text=解說'); await page.waitForURL('**/spot/santend/'); assert.equal(await page.innerText('.back'), '‹ 回路線'); await page.click('.back'); await page.waitForURL('**/route/farm/#santend');
  await open('spot/heart/'); await page.click('.back'); await page.waitForURL('**/map/#heart');
});
test('蒜香藤花廊：小卡和解說頁第一段都是花期', async () => {
  await open('map/#garlicvine'); assert.match(await page.locator('#sheet p').first().innerText(), /5 月和 11 月初/); await open('spot/garlicvine/'); assert.match(await page.locator('.in p').first().innerText(), /5 月和 11 月初/);
});

test('放到最大：每個地點都有圖和名字，沒有只剩圓點的，名字互不重疊', async () => {
  await open('map/#near=食46'); await page.click('#sheet .x'); for (let i = 0; i < 4; i++) { await page.click('[aria-label="放大"]'); await page.waitForTimeout(150); } await shot('max');
  assert.deepEqual(await page.locator('.dot:not(.named)').evaluateAll(a => a.map(e => e.ariaLabel)), []);
  assert.equal(await page.locator('.dot.named').count() + await page.locator('.stk').count() + await page.locator('.grp').count(), data.places.length);
  const bad = await page.evaluate(() => { const b = [...document.querySelectorAll('.dot u')].map(e => [e.textContent, e.getBoundingClientRect()]); return b.flatMap(([n, p], i) => b.slice(i + 1).filter(([, q]) => p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1).map(([k]) => n + '×' + k)); });
  assert.deepEqual(bad, []);
});

test('拉線不交叉：全部、景點、吃的，從看全鎮一路放到最大', async () => {
  for (const k of ['all', 'spot', 'food']) {
    await open('map/'); await page.click(`.chips [data-k=${k}]`); await page.mouse.move(195, 390); const bad = [];
    for (let z = 0; z < 45; z++) {
      await page.waitForTimeout(60);
      const l = await page.evaluate(() => [...document.querySelectorAll('.marks>[data-lead]')].map(e => { const [x, y] = e.style.transform.match(/-?[\d.]+/g).map(Number), [a, b] = e.dataset.lead.split(',').map(Number); return [e.ariaLabel, [x - a, y - b, x, y]]; }));
      l.forEach(([n, a], i) => l.slice(i + 1).forEach(([m, b]) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1 && crosses(a, b)) bad.push(`${k} 第 ${z} 步 ${n}×${m}`); })); await page.mouse.wheel(0, -60);
    }
    assert.deepEqual(bad, []);
  }
});

test('其他地點的解說：有資料的小卡才有「解說」按鈕，每一頁都打得開，360 寬不橫向捲動', async () => {
  errs = []; const g = new Set(data.guides.map(x => x.id)), no = data.places.find(p => !g.has(p.id) && !data.spots.some(s => s.id === p.id)); await page.setViewportSize({ width: 360, height: 620 });
  for (const x of data.guides) {
    const p = data.places.find(q => q.id === x.id); await open(pageOf(x.id)); const b = await page.innerText('main'); assert.ok(b.includes(p.name) && b.includes(x.intro[0]), p.name);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), p.name);
  }
  await page.setViewportSize({ width: 390, height: 780 }); await open(pageOf('景05')); await shot('g-station'); await open(pageOf('食01')); await shot('g-food'); await open(pageOf('景08')); await shot('g-temple');
  await open('map/#食01'); assert.match(await page.innerText('#sheet small'), /冰店/); await page.click('#sheet >> text=解說'); await page.waitForURL('**/' + pageOf('食01')); await page.click('.back'); await page.waitForURL('**/map/**'); assert.equal(hash(), '#食01');
  await open('map/#' + no.id); await page.waitForTimeout(200); assert.equal(await page.locator('#sheet >> text=解說').count(), 0); assert.deepEqual(errs, []);
});

// ---------- 階段 3：看地圖 ----------
test.todo('搜尋「煎包」：列出 4 家煎包店，點吳家煎包會打開它的小卡');
test.todo('搜尋「臺鹽」和「台鹽」都找得到臺鹽觀光園區');
test.todo('搜尋不到：寫「找不到」，不留空白');
test.todo('用手點（不靠網址）：一直放大，每個地點都點得到自己的小卡');
test.todo('放到最大仍疊在一起的店，點了出清單，清單裡每家都打得開');
test.todo('市區縮小時，有煎包店的「幾家」圓標旁邊有水煎包圖');
test.todo('沒有專屬圖的地點，小卡顯示分類小圖');
test.todo('兩指放大縮小，手指中間的地點不會跑掉');
// ---------- 階段 4：選路線 ----------
test.todo('11 段路都畫實際走的路，不是直線；npm run check -- --strict=legs 通過');
test.todo('每一站寫得出怎麼過去、幾分鐘、幾公里');
test.todo('火車那一段沿著鐵路畫，寫出在哪站上車、哪站下車');
test.todo('今天是該避開的日子，路線第一頁先提醒；不是就只寫一般說明');
// ---------- 階段 5：解說頁 ----------
test.todo('15 個解說頁關掉 JavaScript 也看得到介紹、事實、導航');
test.todo('設 SITE_URL 建置後，每頁 og:image 是 1200×630 的 jpg，檔案存在、小於 300 KB');
test.todo('附近還有：除了景點，也列最近的 3 家吃的');
test.todo('開放、票價的查證日期超過 14 天，上線檢查會擋下來');
