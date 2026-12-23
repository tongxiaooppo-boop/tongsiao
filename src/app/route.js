// 走路線（/route/<路線>/）。網址：#<景點 id> 直接停在那一站，沒有就看整條
import { MODES, atStop, clamp, distText, esc, km, legKey, pageOf, ringOf, trainUrl } from '../lib.js'; import { ROUTES, LEGS } from '../data.js';
import { MapView } from './engine.js'; import { $, P, S, img, link, navA, sticker, mapTools, getHash, setHash } from './ui.js';

const r = ROUTES.find(r => r.id === document.body.dataset.route), ps = r.stops.map(s => P.get(s.spot)), box = $('.stop');
const full = r.stops.map((s, i) => s.name ?? ps[i].name), tag = r.stops.map((s, i) => s.picks ? s.name : ps[i].name);   // 卡片上的站名、地圖上的短名
const legs = r.stops.slice(1).map((s, i) => LEGS[legKey(r.stops[i].spot, s.spot)]);
const paths = legs.map((l, i) => new Path2D(l ? l.d : `M${ps[i].x} ${ps[i].y}L${ps[i + 1].x} ${ps[i + 1].y}`));
const shape = [...ps, ...legs.flatMap(l => l ? ringOf(l.d).map(([x, y]) => ({ x, y })) : [])];   // 整條路線的範圍，繞路的地方也要看得到
let map, at = -1;
// 算好的路段畫實線，還沒算的先畫直的虛線
function over(c, m) {
  const draw = (col, w) => paths.forEach((p, i) => { c.setLineDash(legs[i] ? [] : [2 / m.s, 10 / m.s]); c.strokeStyle = col; c.lineWidth = w / m.s; c.stroke(p); });
  draw('#fff', 9); draw(r.color, 5); c.setLineDash([]);
}
/** 號碼靠太近就推開，站名蓋到別的號碼或站名就先不寫（放大後會出現） */
function spread(m) {
  const ns = m.items.filter(t => t.el.classList.contains('num')).map(t => { const [x, y] = m.toScreen(t.x, t.y); return { t, x, y, x0: x, y0: y, on: t.el.classList.contains('on'), u: t.el.querySelector('u') }; });
  for (let k = 0; k < 40; k++) for (const a of ns) for (const b of ns) {
    if (a === b || a.on) continue; const dx = a.x - b.x || .1, dy = a.y - b.y || .1, d = Math.hypot(dx, dy), need = b.on ? 48 : 42;
    if (d < need) { const f = (need - d) / d * (b.on ? 1 : .5); a.x += dx * f; a.y += dy * f; }
  }
  const shown = []; for (const a of ns) { a.t.ox = a.x - a.x0; a.t.oy = a.y - a.y0; if (!a.u) continue;
    const w = a.u.offsetWidth / 2, box = [a.x - w, a.y + 21, a.x + w, a.y + 44];
    const bad = ns.some(b => b !== a && b.x + 20 > box[0] && b.x - 20 < box[2] && b.y + 20 > box[1] && b.y - 20 < box[3]) || shown.some(s => s[0] < box[2] && s[2] > box[0] && s[1] < box[3] && s[3] > box[1]);
    a.u.style.visibility = bad ? 'hidden' : ''; if (!bad) shown.push(box); }
}
const bars = i => `<div class="bars">${ps.map((_, n) => `<i class="${n <= i ? 'y' : ''}"></i>`).join('')}</div>`;
function how(i) { // 怎麼從上一站過來
  if (!i) return ''; const { mode, say } = r.stops[i].leg, l = legs[i - 1];
  return l && l.km >= .1 ? `${MODES[mode]}約 ${l.min} 分鐘（${distText(l.km)}）。${say}` : say;
}
/** 停在第 i 站（0 起算）；-1 是看整條 */
function go(i, ms) {
  at = i; const p = ps[i], st = r.stops[i]; setHash(p?.id); map.clear();
  const pins = () => {
  ps.forEach((q, n) => { if (n !== i) map.add(q.x, q.y, `<span>${n + 1}</span>${p ? '' : `<u>${esc(tag[n])}</u>`}`, 'num', `第 ${n + 1} 站 ${full[n]}`, () => go(n)); });
  if (p) { const low = map.h < 210; map.add(p.x, p.y, sticker({ ...p, name: tag[i] }, low ? 84 : 118), 'stk on').oy = low ? -66 : -82; map.add(p.x, p.y, `<span>${i + 1}</span>`, 'num on'); }
  };
  box.innerHTML = p ? `${bars(i)}<div class="card"><img src="${img(p.pic + '-c')}" alt=""><h2>${esc(full[i])}<br><small>第 ${i + 1} 站，共 ${ps.length} 站</small></h2><p>${esc(st.say ?? S.get(p.id)?.short ?? p.desc)}</p></div>${st.picks ? `<div class="picks">${st.picks.map(k => `<a href="${link('map/', '#' + k.id)}">${esc(P.get(k.id).name.replace(/（.*）/, ''))}<small>${esc(k.say)}</small></a>`).join('')}</div>` : ''}${how(i) ? `<p class="how">${esc(how(i))}</p>` : ''}
    <div class="go"><button type="button" class="main" data-n>${i < ps.length - 1 ? '下一站' : '看整條'}</button>${st.picks ? '' : navA(p, false) + (S.has(p.id) || p.page ? `<a href="${link(pageOf(p.id))}">解說</a>` : '')}<a href="${link('map/', '#near=' + p.id)}">看附近</a></div>`
    : `${bars(-1)}<ol class="all">${full.map((n, k) => `<li><b>${k + 1}</b>${esc(n)}</li>`).join('')}</ol><p class="how">${esc(r.avoid.say)}。</p><div class="go"><button type="button" class="main" data-n>從第 1 站開始</button>${r.train.map(t => `<a href="${trainUrl(t)}" target="_blank" rel="noopener">${esc(t.say)}</a>`).join('')}</div>`;
  box.querySelector('[data-n]').onclick = () => go(i < ps.length - 1 ? i + 1 : -1);
  map.resize(); pins();   // 下方卡片高度變了，地圖要重量尺寸，貼紙大小看剩多高
  if (p) map.fly(p.x, p.y, clamp(2.2 / Math.min(...ps.filter(q => q !== p).map(q => km(q, p))), 1.1, 9), 34 - map.h / 2 < -70 ? -70 : 34 - map.h / 2, ms); else map.fit(shape, 64, 14, ms);
}
const fromHash = ms => go(r.stops.findIndex(s => atStop(s, getHash())), ms);
$('#stage').innerHTML = '<div class="m"></div>'; map = new MapView($('.m'), { wash: .26, outside: .45, max: 12, over, layout: spread }); mapTools(map);
addEventListener('hashchange', () => { if ((ps[at]?.id ?? '') !== getHash()) fromHash(); }); fromHash(0);
