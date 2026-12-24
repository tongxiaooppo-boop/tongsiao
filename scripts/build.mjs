// 建置：npm run build → dist/（每個網址一個資料夾一個 index.html）。--preview：連結都帶 index.html，給不會自動找首頁檔的地方看（claude.ai 私人頁）
// SITE_URL 環境變數是正式網址（https://…/，分享圖要絕對網址才會顯示）
import fs from 'node:fs'; import path from 'node:path';
import { ROOT, load, check } from './check.mjs';
import { xy, pageOf, placeUrl } from '../src/lib.js';
import { shell } from '../src/pages/shell.js'; import { mapPage } from '../src/pages/map.js';
import { routeList, routePage } from '../src/pages/route.js'; import { spotPage } from '../src/pages/spot.js';

const TRIAL = true;   // 試用版：標題旁加提醒、不給搜尋引擎收錄。正式公開時改成 false
const data = load(), { errors } = check(data);
if (errors.length) { console.log(errors.join('\n')); console.log('FAIL 資料有錯，先跑 npm run check'); process.exit(1); }
const dist = path.join(ROOT, 'dist'), src = path.join(ROOT, 'src'), preview = process.argv.includes('--preview'), index = preview ? 'index.html' : '', site = process.env.SITE_URL || '';
const write = (f, s) => { const p = path.join(dist, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
fs.rmSync(dist, { recursive: true, force: true });

// 給瀏覽器的資料：地點帶底圖座標；內部欄位（source、checked、todo）不送出去
const spotOf = new Map(data.spots.map(s => [s.id, s]));
const guideOf = new Map(data.guides.map(g => [g.id, g]));
const places = data.places.map(({ source, checked, ...p }) => { const [x, y] = xy(p.lat, p.lng), nav = spotOf.get(p.id)?.nav; const g = guideOf.get(p.id); return { ...p, ...(g && { tag: g.tag, page: 1 }), x: +x.toFixed(2), y: +y.toFixed(2), ...(nav && { nav }), ...((p.kind === 'food' || spotOf.get(p.id)?.hours) && { gmap: placeUrl({ source }) }) }; });
const cards = data.spots.map(({ id, tag, showAt, short, alert }) => ({ id, tag, showAt, short, alert }));
const routes = data.routes.map(({ todo, ...r }) => r);
write('data.js', '// 由 scripts/build.mjs 產生，不要手改\n' + Object.entries({ PLACES: places, BIKES: data.bikes.map(b => { const [x, y] = xy(b.lat, b.lng); return { ...b, pic: null, x: +x.toFixed(2), y: +y.toFixed(2) }; }), SPOTS: cards, ROUTES: routes, LEGS: data.legs, LINES: data.map.lines, TOWN: data.map.town }).map(([k, v]) => `export const ${k}=${JSON.stringify(v)};\n`).join(''));

for (const f of ['lib.js', 'style.css', 'app', 'img', 'file', 'icons', 'manifest.webmanifest', 'install.html', 'install.js']) fs.cpSync(path.join(src, f), path.join(dist, f), { recursive: true });

if (TRIAL) write('_headers', '/*\n  X-Robots-Tag: noindex\n');   // Cloudflare Pages 用

/** url：'' | 'map/' | 'route/street/'…；make(ctx) 回傳 { title, desc, share, page, script, body }，見 pages/shell.js */
const pages = [];
function page(url, make) {
  const root = '../'.repeat(url.split('/').length - 1) || './';
  const ctx = { link: (p = '', hash = '') => root + p + index + hash, img: n => `${root}img/${n}.webp`, root, index, site, url, trial: TRIAL, P: new Map(places.map(p => [p.id, p])), spots: data.spots, S: spotOf, routes };
  write(url + 'index.html', shell(ctx, make(ctx))); pages.push(url || '/');
}
page('', mapPage); page('map/', mapPage);   // 首頁就是全鎮地圖；/map/ 是舊網址，也留著
 page('route/', routeList);
for (const r of routes) page(`route/${r.id}/`, c => routePage(c, r));
for (const s of data.spots) page(`spot/${s.id}/`, c => spotPage(c, s));
for (const g of data.guides) page(pageOf(g.id), c => spotPage(c, g));
console.log(`dist：${pages.length} 頁${preview ? '（預覽版）' : ''}`);
