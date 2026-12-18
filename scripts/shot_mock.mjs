// 樣稿截圖與檢查：node scripts/shot_mock.mjs [--thumb]
// 用手機尺寸逐版操作，截圖放 .cache/shots/（樣稿已凍結）
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire('D:/ok/todo2/package.json')('playwright');
const root = path.resolve('mock'), out = '.cache/shots'; fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'text/plain' }); r.end(b); }); }).listen(0);
const url = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch({ channel: 'chrome' });
const errs = []; let ok = 0, bad = 0; const check = (n, v) => { v ? ok++ : bad++; console.log(v ? 'PASS' : 'FAIL', n); };
async function open(o) { const c = await b.newContext({ locale: 'zh-TW', ...o }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !m.location().url.includes('favicon') && errs.push(m.text())); p.on('response', r => r.status() >= 400 && !r.url().includes('favicon') && errs.push(r.status() + ' ' + r.url())); return p; }
const p = await open({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const go = async h => { await p.goto(url + '#' + h); await p.waitForTimeout(900); }, shot = n => p.screenshot({ path: `${out}/${n}.png` });
const sheetOpen = () => p.locator('#sheet').isVisible(), wide = async n => check(`${n} 沒有橫向捲動`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await go('start'); await p.waitForTimeout(800);
for (const v of 'abcde') { await go(v); await shot(v); await wide(v); }
await go('e-sunset'); await shot('e1');
await go('a'); await p.click('.stk[aria-label="拱天宮"] img', { force: true }); await p.waitForTimeout(900); await shot('a2'); check('A 點貼紙出小卡', await sheetOpen());
check('導航連結帶座標', (await p.getAttribute('#sheet .main', 'href')).includes('24.5714321,120.7092177'));
await p.click('#sheet >> text=解說'); await p.waitForTimeout(400); await shot('detail'); check('解說頁有自己的網址', p.url().endsWith('#a-gongtian'));
await p.click('.back'); await p.waitForTimeout(300); check('返回回到 A', p.url().endsWith('#a') && await p.locator('#detail').isHidden());
await go('b'); await go('a'); await p.click('.chips >> text=吃的'); await p.waitForTimeout(300); await shot('a3');
for (let i = 0; i < 4; i++) { const g = p.locator('.grp'); const n = await g.count(); if (!n) break; let k = 0, m = 0; for (let j = 0; j < n; j++) { const v = parseInt(await g.nth(j).innerText()), q = await g.nth(j).locator('span').boundingBox(); if (v > m && q.x > 0 && q.x < 350 && q.y > 100 && q.y < 720) { m = v; k = j; } } if (!m) break; await g.nth(k).locator('span').click({ force: true }); await p.waitForTimeout(900); await shot('a4-' + i); }
check('A 市區放大看得到店名', await p.locator('.dot u').count() > 3);
await go('b'); await p.evaluate(() => 0); await p.mouse.move(200, 600); await p.mouse.down(); await p.mouse.move(60, 250, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(900); await shot('b2');
await go('a'); await go('b'); await p.click('.art[aria-label="新埔車站"] img', { force: true }); await p.waitForTimeout(900); await shot('b3'); check('B 點圖出小卡', await sheetOpen());
for (const z of ['baishatun', 'xinpuqu', 'town', 'hill']) { await go('c-' + z); await shot('c-' + z); await wide('c-' + z); }
await p.click('.row >> nth=0'); await p.waitForTimeout(900); check('C 點清單出小卡', await sheetOpen()); await shot('c2');
await go('d'); await p.click('text=下一個 ›'); await p.waitForTimeout(1500); await shot('d2'); check('D 下一個會換到第 2 張', (await p.innerText('.step span')) === '2 / 10');
for (let i = 0; i < 5; i++) { await p.click('text=下一個 ›'); await p.waitForTimeout(800); } await p.waitForTimeout(700); await shot('d7'); check('D 走到第 7 張', (await p.innerText('.step span')) === '7 / 10');
for (const r of ['mazu', 'street', 'farm']) { await go('e-' + r); await shot('e-' + r); }
await go('e-street'); await p.click('[data-n]'); await p.waitForTimeout(900); await p.click('[data-n]'); await p.waitForTimeout(900); await shot('e2'); check('E 走到第 2 站', (await p.innerText('.stop h2')).startsWith('明芳珍'));
await p.setViewportSize({ width: 360, height: 620 }); for (const v of 'abcde') { await go(v); await wide('360 寬 ' + v); await shot('s-' + v); }
const w = await open({ viewport: { width: 1280, height: 860 } }); await w.goto(url); await w.waitForTimeout(1500); await w.screenshot({ path: `${out}/home-pc.png` }); await w.goto(url + '#a'); await w.waitForTimeout(1200); await w.screenshot({ path: `${out}/a-pc.png` });
await p.setViewportSize({ width: 390, height: 780 }); await go('start'); await p.screenshot({ path: `${out}/home.png`, fullPage: true }); await wide('首頁');
check('沒有錯誤訊息 ' + [...new Set(errs)].join(' | '), !errs.length);
await b.close(); srv.close(); console.log(bad ? 'FAIL' : 'PASS', `${ok} 過、${bad} 沒過`); process.exit(bad ? 1 : 0);
