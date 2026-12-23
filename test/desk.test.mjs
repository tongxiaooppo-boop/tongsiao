// 電腦打開看到手機框（src/app/desk.js）；手機沒有框
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { chromium } from 'playwright-core'; import { serve } from '../scripts/serve.mjs';
let srv, browser, ctx, errs = [];
before(async () => { fs.mkdirSync('.cache/shots', { recursive: true }); srv = await serve(); browser = await chromium.launch({ channel: 'chrome' }); ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); ctx.setDefaultTimeout(8000); });
after(async () => { await browser?.close(); srv?.close(); });
const open = async (u, c = ctx) => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(srv.url + u); return p; };
const inner = async p => (await p.waitForSelector('.desk-phone')).contentFrame(), at = p => decodeURIComponent(p.url().slice(srv.url.length));

test('電腦看到 390 寬的手機框，外層不跑地圖程式、不捲動', async () => {
  const loaded = [], p = await ctx.newPage(); p.on('request', r => r.frame() === p.mainFrame() && loaded.push(r.url())); await p.goto(srv.url);
  const f = await inner(p); await f.waitForSelector('.stk em'); await p.screenshot({ path: '.cache/shots/desk-home.png' });
  assert.equal(await f.evaluate(() => innerWidth), 390); assert.equal(await f.evaluate(() => innerHeight), 840); assert.equal(await f.locator('iframe').count(), 0);
  assert.ok(!loaded.some(u => u.endsWith('/data.js'))); assert.equal(await p.locator('#app').count(), 0);
  assert.ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight)); await p.close();
});
test('框裡換頁、開小卡、上一頁，外層網址和標題跟著變；重新整理回到同一個畫面', async () => {
  const p = await open(''), f = await inner(p); await f.click('[aria-label="選路線"]'); await p.waitForURL('**/route/'); assert.match(await p.title(), /選路線/);
  await f.click('.themes a >> nth=0'); await p.waitForURL('**/route/street/'); await f.click('[data-n]'); await p.waitForURL(/street\/#./); const u = at(p); assert.ok(!u.includes('app='));
  await p.reload(); const g = await inner(p); await g.waitForSelector('.num.on span'); assert.equal(at(p), u);
  await g.goto(srv.url + 'map/#gongtian'); await g.waitForSelector('#sheet h2'); await p.waitForURL('**/map/#gongtian');
  await g.click('#sheet a:has-text("解說")'); await p.waitForURL('**/spot/gongtian/'); await g.click('.back'); await p.waitForURL('**/map/#gongtian');
  await g.click('#sheet .x'); await p.waitForURL('**/map/'); assert.equal(at(p), 'map/'); assert.deepEqual(errs, []); await p.close();
});
test('每一種頁面的手機框都在正中間、整個看得到', async () => {
  for (const [w, h] of [[1440, 900], [1366, 650]]) for (const u of ['', 'route/', 'route/street/', 'spot/gongtian/', 'spot/f28/']) {
    const p = await open(u); await p.setViewportSize({ width: w, height: h }); await inner(p); const b = await p.locator('.desk-phone').boundingBox();
    assert.ok(b.y >= 10 && Math.abs(b.y * 2 + b.height - h) <= 1 && Math.abs(b.x * 2 + b.width - w) <= 1, `${u} ${w}×${h}`); await p.close();
  }
});
test('框裡的分類按鈕可以用滾輪左右捲到最後一個', async () => {
  const p = await open(''), f = await inner(p); await f.waitForSelector('.stk em'); await f.hover('.chips button >> nth=1'); await p.mouse.wheel(0, 900); await p.waitForTimeout(200);
  const r = await f.locator('.chips button').last().evaluate(e => e.getBoundingClientRect().right); assert.ok(r <= 390, r); await p.close();
});
test('框裡的外部連結都開新分頁', async () => {
  for (const u of ['map/#食28', 'route/mazu/', 'spot/f28/', 'spot/xinpu/']) { const p = await open(u), f = await inner(p); await f.waitForSelector('a[target=_blank]'); assert.equal(await f.locator('a[href^="http"]:not([target=_blank])').count(), 0, u); await p.close(); }
});
test('手機、平板、窄視窗、?app=1 都沒有框', async () => {
  const m = await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }), n = await browser.newContext({ viewport: { width: 390, height: 844 } });
  for (const [u, c] of [['', m], ['', n], ['?app=1', ctx]]) { const p = await open(u, c); await p.waitForSelector('.stk em'); assert.equal(await p.locator('iframe').count(), 0); await p.close(); }
});
