// 剛打開的版面檢查：node scripts/home_shot.mjs（要先 npm run build）。各種手機實際可用的大小都截一張，並量出界、互疊、拉線交叉 → .cache/home-*.png
import { chromium } from 'playwright-core'; import { serve } from './serve.mjs'; import { crosses, cuts } from '../src/app/layout.js'; import fs from 'node:fs';
const Z = [['user', 338, 646], ['user2', 407, 768], ['360', 360, 640], ['375', 375, 548], ['375b', 375, 667], ['390', 390, 664], ['412', 412, 760], ['430', 430, 740], ['390x844', 390, 844], ['desk', 1280, 800]];
const { url, close } = await serve(), b = await chromium.launch({ channel: 'chrome' }); let bad = 0; fs.mkdirSync('.cache', { recursive: true });
await Promise.all(Z.map(async ([n, w, h]) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }); await p.goto(url + '?app=1'); await p.waitForTimeout(700); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(100);
  const d = await p.evaluate(() => { const R = e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, v = document.querySelector('.m').getBoundingClientRect();
    return { v: [v.left, v.top, v.right, v.bottom], ui: [...document.querySelectorAll('.zoom,.credit')].map(R), it: [...document.querySelectorAll('.stk,.grp,.dot')].map(e => { const o = new DOMMatrix(e.style.transform), l = e.dataset.lead?.split(',').map(Number), X = v.left + o.e, Y = v.top + o.f; return { n: e.ariaLabel, r: [...e.querySelectorAll('img,em,u,i')].concat(e.matches('.grp') ? [e.firstChild] : []).map(R), l: l && [X - l[0], Y - l[1], X, Y] }; }) }; });
  const hit = (a, b, g = 2) => a[0] < b[2] - g && b[0] < a[2] - g && a[1] < b[3] - g && b[1] < a[3] - g, out = [];
  d.it.forEach((a, i) => {
    if (a.r.some(q => q[0] < d.v[0] - 1 || q[1] < d.v[1] - 1 || q[2] > d.v[2] + 1 || q[3] > d.v[3] + 1)) out.push(a.n + ' 出界'); if (a.r.some(q => d.ui.some(u => hit(q, u)))) out.push(a.n + ' 碰到按鈕');
    d.it.forEach((c, j) => { if (j > i && a.r.some(x => c.r.some(y => hit(x, y)))) out.push(a.n + '＋' + c.n + ' 互疊'); if (j > i && a.l && c.l && Math.hypot(a.l[0] - c.l[0], a.l[1] - c.l[1]) > 3 && crosses(a.l, c.l)) out.push(a.n + '×' + c.n + ' 線交叉'); if (j !== i && a.l && c.r.some(q => cuts(a.l, q))) out.push(a.n + ' 的線穿過 ' + c.n); });
  });
  bad += out.length; console.log(n, `${w}×${h}`, out.length ? out.join('、') : 'OK'); await p.screenshot({ path: `.cache/home-${n}.png` }); await p.close();
}));
await b.close(); close(); console.log(bad ? `FAIL ${bad}` : `PASS home ${Z.length}`); process.exit(bad ? 1 : 0);
