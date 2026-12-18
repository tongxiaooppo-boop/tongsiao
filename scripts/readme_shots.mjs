// README 截圖：npm run build → node scripts/readme_shots.mjs [輸出資料夾]，預設 .cache/readme/*.png（390×844、2 倍，和火車逛逛一樣）
import { chromium } from 'playwright-core'; import { serve } from './serve.mjs'; import fs from 'node:fs';
const OUT = process.argv[2] ?? '.cache/readme'; fs.mkdirSync(OUT, { recursive: true });
const { url, close } = await serve(), b = await chromium.launch({ channel: 'chrome' });
const page = async () => b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const shot = async (p, n) => { await p.waitForTimeout(800); await p.screenshot({ path: `${OUT}/${n}.png` }); console.log(n); };
const chip = (p, k) => p.click(`.chips button[data-k="${k}"]`);
const zoom = async (p, n) => { for (let i = 0; i < n; i++) { await p.click('[aria-label="放大"]'); await p.waitForTimeout(350); } };

let p = await page(); await p.goto(url); await shot(p, 'home');
await p.click('button.stk[aria-label="拱天宮"] img'); await shot(p, 'card');
await chip(p, 'all'); await p.waitForTimeout(600); await chip(p, 'food'); await shot(p, 'food');
await chip(p, 'all'); await p.waitForTimeout(600); await p.evaluate(() => document.querySelector('.grp[aria-label^="市區"]').click()); await shot(p, 'town'); await zoom(p, 2); await shot(p, 'zoom');
await chip(p, 'bike'); await shot(p, 'bike'); await p.close();

p = await page(); await p.goto(url + 'route/'); await shot(p, 'routes');
await p.goto(url + 'route/mazu/'); await shot(p, 'route'); await p.close();

p = await page(); await p.goto(url + 'spot/gongtian/'); await shot(p, 'spot');
await p.goto(url + 'spot/cihui/'); await p.evaluate(() => scrollTo(0, 700)); await shot(p, 'spot2'); await p.close();
await b.close(); close();
