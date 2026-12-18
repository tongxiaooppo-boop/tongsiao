// 觀光地圖海報（A3 直式，給人下載）：node scripts/poster.mjs [倍率，預設 3] → .cache/poster.png
// 地點、道路都用網站同一份資料；底圖 art/base.png。要先跑過 npm run build（讀 dist/data.js）和 python scripts/build_img.py poster（貼紙 art/poster/）
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import qrcode from 'qrcode-generator';
import { chromium } from 'playwright-core'; import { ROOT } from './check.mjs';
import { KINDS, SHORT, esc, kindIcon, xy } from '../src/lib.js'; import { arrange, crosses, cuts, hit } from '../src/app/layout.js';
const url = (...p) => pathToFileURL(path.join(ROOT, ...p)).href;
const D = await import(url('dist/data.js')), P = new Map(D.PLACES.map(p => [p.id, p]));
const W = 1100, H = 1556, SX = 1.08, SY = 1, OX = 40, OY = 72;                    // 版面 1 單位 = 0.27 公釐；底圖 → 版面
const pic = n => url('art/poster', n + '.webp');

// 大圖：有專屬圖的放圖，其他只放文字
const MAIN = ['gongtian', 'flyingcow', 'heart', 'saltpath', 'sunset', 'salt', 'garlicvine', 'qiumao', 'xinpu', '景18', '圖04', '景28', 'santend', '景10', '景22', '景05', '食33', '食32', '圖14', '圖12', '圖16', '圖10', '圖23', '景14', '景46', '圖05', '圖26', '景01', '食78', '景16', '景17', '食73', '食23', '食68', '食06', '食79'];
const PICS = new Set(['gongtian', 'flyingcow', 'heart', 'saltpath', 'sunset', 'salt', 'garlicvine', 'qiumao', 'xinpu', '景18', '圖04', '景28', 'santend', '景10', '景22', '景05', 'cihui', 'shrine', 'hutou', '圖02', '景21', '食33', '食32', '食73', '食23', '食68', '食06', '食24', '圖14', '圖23', '景14', '食79', '圖16', '景01']);
// 裝飾：不拉線 [圖, 中心 x, 中心 y, 寬, 高, 小字]（版面座標；高只用來讓別的圖避開）。餵羊、小鴨、犇牛牛火鍋都在飛牛牧場裡面，要放在牧場旁邊並寫小字，不然會被當成別的景點
const DECOR = [['sheep', 659, 1312, 78, 66, '餵羊'], ['duck', 739, 1312, 78, 66, '小鴨'], ['milkhotpot', 852, 1166, 70, 66, '犇牛牛火鍋'], ['dolphin', 405, 120, 125, 115], ['boat', 95, 690, 125, 95], ['turbine', 165, 985, 105, 98], ['train', 742, 45, 105, 64],
  ['hsr', 1015, 262, 125, 70], ['tung', 1030, 605, 100, 94], ['hills', 1030, 478, 115, 58], ['egret', 690, 1403, 80, 82], ['family', 872, 1085, 150, 66]];
// 放大圖：框 [左, 上, 寬, 高]；範圍 [左, 上, 右, 下] 是底圖座標，裡面的地點全放，s 是倍率；at 是全鎮圖上虛線圈的位置（沒寫就用 c）；edge 是裁掉的店，在邊上寫名字 [字, x, y]
const IN = [
  { name: '白沙屯', box: [22, 236, 380, 292], c: [533, 97], at: [533, 93.5], s: 11.4, from: [520, 86, 545, 106], skip: [], size: id => id === 'gongtian' ? 1.25 : 1, edge: ['↑ 導演夢工廠', 60, 54] },
  { name: '通霄市區', box: [22, 1122, 590, 414], c: [317, 761], s: 7.6, from: [284, 735, 349, 785], skip: [] },
];
const TITLE = [0, 0, 500, 224], FOOT = [895, 1468, W, H], pad = b => [b[0], b[1], b[0] + b[2], b[1] + b[3]];

// 道路佔掉的格子（2 單位一格，做成累加表）：字和圖壓到路要扣分。near 是放大圖，連小街道也算
const CELL = 2, SEG = Object.fromEntries(Object.entries(D.LINES).map(([k, v]) => [k, v.split('M').filter(Boolean).map(q => q.split('L').map(t => t.trim().replace('Z', '').split(/\s+/).map(Number)))]));
function onRoad(to, near) {
  const n = Math.ceil(W / CELL) + 1, m = Math.ceil(H / CELL) + 1, g = new Float32Array(n * m);
  for (const [k, w, r] of [...(near ? [['street', .6, 1]] : []), ['tertiary', .8, 1], ['secondary', 1, 2], ['trunk', 1, 2], ['primary', 1, 2], ['motorway', 1, 3], ['rail', 1, 2]]) for (const line of SEG[k] ?? []) for (let i = 1; i < line.length; i++) {
    const [a, b] = to(...line[i - 1]), [c, d] = to(...line[i]), t = Math.ceil(Math.hypot(c - a, d - b) / CELL) || 1; if (t > 4000) continue;
    for (let j = 0; j <= t; j++) { const x = Math.round((a + (c - a) * j / t) / CELL), y = Math.round((b + (d - b) * j / t) / CELL); for (let u = x - (r >> 1); u <= x + (r - 1 >> 1); u++) for (let v = y - (r >> 1); v <= y + (r - 1 >> 1); v++) if (u >= 0 && v >= 0 && u < n && v < m) g[v * n + u] = Math.max(g[v * n + u], w); }
  }
  const A = new Float64Array((n + 1) * (m + 1)); for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) A[(y + 1) * (n + 1) + x + 1] = g[y * n + x] + A[y * (n + 1) + x + 1] + A[(y + 1) * (n + 1) + x] - A[y * (n + 1) + x];
  const at = (x, y) => A[Math.max(0, Math.min(m, Math.round(y / CELL))) * (n + 1) + Math.max(0, Math.min(n, Math.round(x / CELL)))];
  return (l, t, r, b) => at(r, b) - at(l, b) - at(r, t) + at(l, t);
}
/** 店名直接寫在點旁邊（右、左、上、下、斜角），擠不下才挪遠一點、用短線拉回。fs 是字級，taken 是已經放了的框，lines 是景點圖的拉線 */
function names(ps, fs, area, taken, lines, road, pin = {}) {
  const N = ps.length, g = 6, dots = ps.map(p => [p.x - 4.5, p.y - 4.5, p.x + 4.5, p.y + 4.5]);
  const cands = ps.map((p, i) => [0, 4, 9, 14, 20, 27, 35, 44, 55, 70].flatMap((far, n) => [[1, 0, 0], [-1, 0, 1], [0, -1, 2], [0, 1, 2], [1, -1, 3], [1, 1, 3], [-1, -1, 4], [-1, 1, 4], [.5, -1, 3], [.5, 1, 3], [-.5, -1, 4], [-.5, 1, 4]].map(([a, b, c]) => {
    const w = p.name.length * fs / 2, h = fs * .56, x = p.x + a * (w + g * (b ? .3 : 1)) + a * far, y = p.y + b * (h + g * .8) + b * far * .8, box = [x - w, y - h, x + w, y + h];
    const out = box[0] < area[0] || box[1] < area[1] || box[2] > area[2] || box[3] > area[3], l = n > 1 ? [p.x, p.y, x, y] : null;
    return { box, l, x, y, c: c + (n ? 10 + far * 1.5 + far * far / 10 : 0) + (out ? 9000 : 0) + taken.filter(q => hit(q, box)).length * 3000 + dots.filter((q, k) => k !== i && hit(q, box)).length * 500 + lines.filter(q => cuts(q, box)).length * 600 + (l ? lines.filter(q => crosses(q, l)).length * 400 + [...dots.filter((_, k) => k !== i), ...taken].filter(q => cuts(l, q)).length * 900 : 0) + road(...box) * .9 };
  })));
  // 擠到程式排不好的，在 poster-pos.json 的「店名」手動指定 [往右, 往下]
  ps.forEach((p, i) => { if (!pin[p.id]) return; const [a, b] = pin[p.id], w = p.name.length * fs / 2, h = fs * .56, x = p.x + a, y = p.y + b; cands[i] = [{ box: [x - w, y - h, x + w, y + h], l: Math.hypot(Math.max(0, Math.abs(a) - w), Math.max(0, Math.abs(b) - h)) > 9 ? [p.x, p.y, x, y] : null, x, y, c: 0 }]; });
  const clash = (a, b) => (hit(a.box, b.box) ? 2500 : 0) + (a.l && b.l && crosses(a.l, b.l) ? 800 : 0) + (a.l && cuts(a.l, b.box) ? 400 : 0) + (b.l && cuts(b.l, a.box) ? 400 : 0);
  const solve = put => { for (let n = 0, go = true; go && n < 12; n++) { go = false; for (let i = 0; i < N; i++) { let b = null, bc = Infinity; for (const q of cands[i]) { let c = q.c; for (let j = 0; j < N && c < bc; j++) if (j !== i && put[j]) c += clash(q, put[j]); if (c < bc) { bc = c; b = q; } } if (b !== put[i]) { put[i] = b; go = true; } } } return put; };
  const score = put => put.reduce((t, a, i) => t + a.c + put.slice(i + 1).reduce((u, b) => u + clash(a, b), 0), 0);
  let best = solve(ps.map(() => null)), bs = score(best), seed = 11; const rnd = n => (seed = seed * 16807 % 2147483647) % n;
  for (let k = 0; k < 400 && N > 3; k++) { const c = rnd(N), near = ps.map((p, i) => [Math.hypot(p.x - ps[c].x, p.y - ps[c].y), i]).sort((a, b) => a[0] - b[0]).slice(0, 6).map(q => q[1]), next = solve(best.map((q, i) => near.includes(i) && rnd(3) ? null : q)), t = score(next); if (t < bs) { bs = t; best = next; } }
  return best;
}
// 景點圖的位置存在 data/poster-pos.json（離自己的點多遠，[往右, 往下]）：要挪哪張就改哪個數字，別張不會動。加參數 redo 才全部重排
// 網址框的 QR code（向量，四周留白 4 格）。框的大小是使用者定的 237×85，不能再大；網址不帶最後的斜線，格子才不會變密
const qr = qrcode(0, 'M'); qr.addData('https://tongsiao.pages.dev'); qr.make(); const QN = qr.getModuleCount();
const QR = `<svg viewBox="-4 -4 ${QN + 8} ${QN + 8}" shape-rendering="crispEdges"><path fill="#0c4356" d="${Array.from({ length: QN * QN }, (_, k) => qr.isDark(k / QN | 0, k % QN) ? `M${k % QN} ${k / QN | 0}h1v1h-1z` : '').join('')}"/></svg>`;
const POSF = path.join(ROOT, 'data/poster-pos.json'), POS = fs.existsSync(POSF) ? JSON.parse(fs.readFileSync(POSF, 'utf8')) : {}, REDO = process.argv.includes('redo');
/** 一塊地圖：先放景點圖（拉線到點），再把店名寫在點旁邊。f 是景點圖的縮放，fs 是店名字級，area 是可放的範圍 */
function panel(label, ids, to, area, { f = 1, fs = 13, w = 80, size = () => 1, block = [], near = false }) {
  const all = ids.map(id => { const p = P.get(id), [x, y] = to(p.x, p.y); return { id, name: SHORT[id] ?? p.name, x, y, big: PICS.has(id), c: KINDS[p.kind][1], p }; });
  const road = onRoad(to, near), big = all.filter(p => p.big), small = all.filter(p => !p.big), ps = big.map(p => ({ ...p, x: p.x / f, y: p.y / f, size: size(p.id) }));
  const keep = small.map(p => [p.x - 7, p.y - 7, p.x + 7, p.y + 7]);
  const fixed = !REDO && POS[label] && ps.every(p => POS[label][p.id]) && { boxes: [], lines: [] };
  if (fixed) ps.forEach(p => { const [dx, dy] = POS[label][p.id], pw = w * p.size, W2 = Math.max(pw * 1.04, p.name.length * 15 + 20) / 2, h2 = (pw * .8 + 20) / 2, x = p.x + dx, y = p.y + dy; fixed.boxes.push([x - W2, y - h2, x + W2, y + h2]); fixed.lines.push([p.x, p.y, x, y]); });
  const a = fixed || arrange(ps, 1, w, area.map(v => v / f), [...block, ...keep].map(b => b.map(v => v / f)), 2, (i, dx, dy) => { const p = ps[i], pw = w * p.size, x = p.x + dx, y = p.y + dy; return road(...[x - pw / 2, y - pw * .4, x + pw / 2, y + pw * .4].map(v => v * f)) * .4; });
  if (!fixed) { console.log(label, '重新排位'); POS[label] = Object.fromEntries(ps.map((p, i) => [p.id, [Math.round(a.lines[i][2] - p.x), Math.round(a.lines[i][3] - p.y)]])); }
  const boxes = a.boxes.map(b => b.map(v => v * f)), L = a.lines.map(l => l.map(v => v * f)), t = names(small, fs, area, [...block, ...boxes, ...big.map(p => [p.x - 6, p.y - 6, p.x + 6, p.y + 6])], L, road, POS['店名']);
  const thru = t.reduce((n, q, i) => n + (q.l ? t.filter((b, j) => j !== i && cuts(q.l, b.box)).length + all.filter(p => p.id !== small[i].id && cuts(q.l, [p.x - 4, p.y - 4, p.x + 4, p.y + 4])).length : 0), 0);
  const every = [...boxes, ...t.map(q => q.box)], ln = [...L, ...t.map(q => q.l).filter(Boolean)]; let over = 0, bad = 0;
  every.forEach((b, i) => every.slice(i + 1).forEach(q => { if (hit(b, q)) over++; })); ln.forEach((b, i) => ln.slice(i + 1).forEach(q => { if (crosses(b, q)) bad++; }));
  console.log(label, all.length, '個地點，互相蓋到', over, '，拉線交叉', bad, '，店名有拉線的', t.filter(q => q.l).length, '，店名的線壓到別家', thru, '，出界', every.filter(b => b[0] < area[0] || b[1] < area[1] || b[2] > area[2] || b[3] > area[3]).length, '，線穿過別的框', L.reduce((n, l, i) => n + [...block, ...boxes.filter((_, j) => j !== i)].filter(q => cuts(l, q) && !hit(q, [l[0] - 1, l[1] - 1, l[0] + 1, l[1] + 1])).length, 0), '，最長拉線', Math.round(Math.max(0, ...L.map(l => Math.hypot(l[2] - l[0], l[3] - l[1])))));
  // 線只畫到貓頭鷹的框邊，中空的地方才不會看到線
  const line = L.map(([X, Y, U, V], i) => { const b = boxes[i], k = ps[i].id !== '圖04' ? 0 : Math.min(1, ((b[2] - b[0]) / 2 - 16) / (Math.abs(U - X) || 1e-6), ((b[3] - b[1]) / 2 - 16) / (Math.abs(V - Y) || 1e-6)); return `<path d="M${X} ${Y}L${U + (X - U) * k} ${V + (Y - V) * k}"/>`; }).join('');
  const thin = t.map((q, i) => q.l ? `<path d="M${q.l[0]} ${q.l[1]}L${q.l[2]} ${q.l[3]}" stroke="${small[i].c}"/>` : '').join('');
  const dots = all.map(p => `<circle cx="${p.x}" cy="${p.y}" r="${p.big ? 4.4 : 3.2}" fill="${p.big ? '#c93a27' : p.c}"/>`).join('');
  const marks = ps.map((p, i) => { const b = boxes[i], pw = w * p.size; return `<div class="k" style="left:${(b[0] + b[2]) / 2}px;top:${(b[1] + b[3]) / 2}px;transform:translate(-50%,-50%) scale(${f})"><img src="${pic(p.p.pic)}" style="width:${pw}px;height:${pw * .8}px"><b>${esc(p.name)}</b></div>`; }).join('')
    + t.map((q, i) => `<b class="n" style="--c:${small[i].c};left:${q.x}px;top:${q.y}px;font-size:${fs}px">${esc(small[i].name)}</b>`).join('');
  return { svg: `<g class="ld w">${line}</g><g class="ld">${line}</g><g class="th">${thin}</g><g class="dt">${dots}</g>`, marks };
}

const R = (k, c, w, dash = '') => `<path d="${D.LINES[k]}" stroke="${c}" stroke-width="${w}" ${dash && `stroke-dasharray="${dash}"`} vector-effect="non-scaling-stroke"/>`;
const ROADS = [['tertiary', 2.2, '#fffdf2'], ['secondary', 4, '#fff3c4'], ['trunk', 5.5, '#ffcf70'], ['primary', 5.5, '#ffd98a'], ['motorway', 7, '#f59a55']];
const roads = (z, near) => (near ? R('walk', '#cbb98f', 1.2, '3 3') + R('street', '#cfc4a4', 5) + R('street', '#fff', 3.6) + `<g fill="#ead9bd">${R('house', '#cdb48c', .6)}</g>` : '') + R('river', '#69b6d6', 2.4 * z)
  + ROADS.map(([k, w]) => R(k, '#8c6e3c', w * z + 1.8)).join('') + ROADS.map(([k, w, c]) => R(k, c, w * z)).join('') + R('hsr', '#8a7d9c', 2.2 * z, '10 5') + R('rail', '#333', 4.6 * z) + R('rail', '#fff', 2.8 * z, '8 8');

const main = (x, y) => [x * SX + OX, y * SY + OY];
const SIZE = { gongtian: 1.6, flyingcow: 1.45, heart: 1.2, saltpath: 1.3, garlicvine: 1.55, 景28: 1.15, santend: 1.15, 景05: .85, xinpu: .85, 食33: .66, 食32: .66, 食73: .62, 食23: .7, 食68: .62, 食06: .62, 食24: .72, 圖14: 1.1, 圖23: .95, 景14: 1.05, 食79: .95, 圖16: 1.05, 景01: .95 };
// 路線編號：從 OpenStreetMap 資料找出那條路在指定高度附近的點 [編號, 顯示, 底圖高度, 顏色]
const ways = (j => Array.isArray(j) ? j : j.elements ?? Object.values(j).flatMap(v => v?.elements ?? v))(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/osm-raw.json'), 'utf8'))).filter(w => w?.tags?.ref && w.geometry);
const signAt = [];
const signs = [['61', '61', 600, 'red'], ['1', '1', 900, 'blue'], ['3', '國道3', 560, 'green'], ['121', '121', 1040, ''], ['128', '128', 660, ''], ['130', '130', 1400, '']].map(([ref, t, at, c]) => {
  const n = ways.filter(w => w.tags.ref.split(';').some(r => r.replace(/\D/g, '') === ref) && (ref !== '3' || w.tags.highway === 'motorway')).flatMap(w => w.geometry.map(g => xy(g.lat, g.lon))).filter(([x]) => x > 100 && x < 930).sort((a, b) => Math.abs(a[1] - at) - Math.abs(b[1] - at))[0];
  if (!n) { console.log('找不到路', ref); return ''; } const [x, y] = main(...n); signAt.push([x - 24, y - 12, x + 24, y + 12]); return `<s class="${c}" style="left:${x}px;top:${y}px">${t}</s>`;
}).join('');
const ways2 = [['往後龍', 660, 30], ['往苑裡', 110, 985], ['往銅鑼', 940, 700], ['往三義', 900, 1330]].map(([t, x, y]) => { const [a, b] = main(x, y); signAt.push([a - 28, b - 10, a + 28, b + 10]); return `<em style="left:${a}px;top:${b}px">${t}</em>`; }).join('');

const M = panel('全鎮', MAIN, main, [8, 8, W - 8, H - 8], { w: 112, size: id => SIZE[id] ?? 1, block: [...DECOR.map(([, x, y, w, h]) => [x - w / 2, y - h / 2, x + w / 2, y + h / 2]), TITLE, FOOT, ...signAt, ...IN.map(i => pad(i.box)), ...IN.map(i => { const [x, y] = main(...(i.at ?? i.c)); return [x - 24, y - 24, x + 24, y + 24]; })] });
const insets = IN.map(i => {
  const [x, y, w, h] = i.box, dx = w / 2 - i.c[0] * i.s, dy = h / 2 + 10 - i.c[1] * i.s, [l, t, r, b] = i.from;
  const ids = D.PLACES.filter(p => p.x > l && p.x < r && p.y > t && p.y < b && !i.skip.includes(p.id)).map(p => p.id);
  const q = panel(i.name, ids, (a, c) => [a * i.s + dx, c * i.s + dy], [8, 40, w - 18, h - 18], { f: .74, fs: 9.6, w: 88, near: true, size: i.size, block: i.edge ? [[i.edge[1] - 40, i.edge[2] - 8, i.edge[1] + 40, i.edge[2] + 8]] : [] });
  return `<section style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><svg width="${w}" height="${h}"><g fill="none" stroke-linecap="round" transform="translate(${dx} ${dy}) scale(${i.s})">${roads(1.2, true)}</g>${q.svg}</svg>${q.marks}${i.edge ? `<b class="n" style="--c:${KINDS.food[1]};left:${i.edge[1]}px;top:${i.edge[2]}px;font-size:9.6px">${i.edge[0]}</b>` : ''}<h2>${i.name}放大圖</h2></section>`;
}).join('');
const zoom = IN.map(i => { const [x, y] = main(...(i.at ?? i.c)); return `<circle cx="${x}" cy="${y}" r="30" fill="#fff7" stroke="#c93a27" stroke-width="2.5" stroke-dasharray="6 4"/>`; }).join('');

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:H;src:url(${url('art/font/Huninn.ttf')})}*{box-sizing:border-box;margin:0}
body{width:${W}px;height:${H}px;position:relative;overflow:hidden;font-family:H;color:#16343c;background:linear-gradient(90deg,#9fd5ea,#c3dd85 60%)}
svg{position:absolute;left:0;top:0;overflow:hidden}
.ld{fill:none;stroke:#16404a;stroke-width:1.5}.ld.w{stroke:#fff;stroke-width:4.2}.dt circle{stroke:#fff;stroke-width:1.6}
.k{position:absolute;display:grid;justify-items:center}.k img{object-fit:contain;object-position:bottom;filter:drop-shadow(0 2px 2px #16343c55)}
.d{position:absolute;transform:translate(-50%,-50%);display:grid;justify-items:center}.d img{filter:drop-shadow(0 2px 2px #16343c55)}.d b{font:400 12px/1.1 H;color:#10303a;margin-top:-2px;-webkit-text-stroke:3px #fffef4;paint-order:stroke fill}
.k b,.n{font:400 15px/1.2 H;white-space:nowrap;-webkit-text-stroke:3.4px #fffef4;paint-order:stroke fill}.k b{margin-top:-1px;color:#10303a}.n{position:absolute;transform:translate(-50%,-50%);color:color-mix(in srgb,var(--c) 55%,#0c1f26);-webkit-text-stroke-width:2.4px}.th{fill:none;stroke-width:1}
section{position:absolute;background:#f7f3d8;border:5px solid #fff;border-radius:26px;overflow:hidden;box-shadow:0 4px 14px #16343c55}
section h2{position:absolute;left:0;top:0;font:400 19px/1 H;background:#0c4356;color:#fff;padding:9px 18px 9px 16px;border-radius:0 0 18px 0}
h1{position:absolute;left:30px;top:22px;font:400 106px/1 H;color:#0c4356;-webkit-text-stroke:14px #fff;paint-order:stroke fill;letter-spacing:4px}h1 small{font-size:58px;color:#d06c08;display:block;margin-top:2px;letter-spacing:10px}
.foot{position:absolute;right:8px;bottom:10px;transform:scale(.8);transform-origin:100% 100%;width:237px;height:85px;display:flex;align-items:center;background:#fff;border-radius:16px;font-size:14px;line-height:1.4;white-space:nowrap;box-shadow:0 3px 9px #16343c44}.foot svg{position:static;width:85px;height:85px;flex:none}.foot small{font-size:11px}.foot b{font-size:15.5px;font-weight:400;color:#0c4356}
s{position:absolute;transform:translate(-50%,-50%);text-decoration:none;font-size:13px;line-height:1;background:#fff;border:1.8px solid #333;border-radius:5px;padding:3px 6px;white-space:nowrap}s.red{background:#c9302c;color:#fff;border-color:#fff}s.blue{background:#1f4e9e;color:#fff;border-color:#fff}s.green{background:#1f8a4c;color:#fff;border-color:#fff}
em{position:absolute;transform:translate(-50%,-50%);font:400 15px/1 H;color:#5b4a1e;white-space:nowrap;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 4px #fff}
</style><body>
<svg width="${W}" height="${H}">${[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => `<image href="${url('art/base.png')}" width="${1024 * SX}" height="${1536 * SY}" preserveAspectRatio="none" transform="translate(${OX + (a < 0 ? .6 : 0)} ${OY + (b < 0 ? .6 : 0)}) scale(${a} ${b})"/>`).join('')}<rect width="${W}" height="${H}" fill="#fafae8" opacity=".22"/><g fill="none" stroke-linecap="round" transform="translate(${OX} ${OY}) scale(${SX} ${SY})">${roads(.9)}<path d="${D.TOWN}" stroke="#46783c" stroke-width="2" stroke-dasharray="8 6" vector-effect="non-scaling-stroke"/></g>${zoom}${M.svg}</svg>
${DECOR.map(([n, x, y, w, , t]) => `<div class="d" style="left:${x}px;top:${y}px"><img src="${pic(n)}" style="width:${w}px">${t ? `<b>${t}</b>` : ''}</div>`).join('')}${signs}${ways2}${M.marks}${insets}<h1>通霄<small>觀光地圖</small></h1>
<div class="foot">${QR}<p>手機掃一下，看網頁版<br><b>tongsiao.pages.dev</b><br><small>© OpenStreetMap 貢獻者</small></p></div></body>`;
fs.writeFileSync(POSF, JSON.stringify(POS).replace(/\],/g, '],\n').replace(/\},/g, '},\n') + '\n');
const out = path.join(ROOT, '.cache'); fs.writeFileSync(path.join(out, 'poster.html'), html);
const b = await chromium.launch({ channel: 'chrome' }), g = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.argv[2] ?? 3) || 3 });
await g.goto(url('.cache/poster.html'), { waitUntil: 'load' }); await g.evaluate(() => document.fonts.ready); await g.screenshot({ path: path.join(out, 'poster.png') }); await b.close(); console.log('→ .cache/poster.png');
