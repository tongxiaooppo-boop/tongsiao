// 看地圖（/map/）。網址：#<地點 id> 打開那張小卡；#near=<地點 id> 停在那一站，放大到看得見旁邊的店
import { MW, MH, KINDS, SHORT, SPOT_COLOR, clamp, esc, kindIcon } from '../lib.js'; import { BIKES, PLACES } from '../data.js';
import { MapView, BOUNDS } from './engine.js'; import { createCard } from './card.js'; import { arrange, crosses, cuts, group, hit, outward, untangle } from './layout.js';
import { HOME, HOME_AREAS, HOME_NAMES, homeScale } from './home.js';
import { $, P, S, img, sticker, mapTools, getHash, setHash } from './ui.js';

const NEAR = 7;                                                          // 「看附近」和店家小卡的倍率
const CHIPS = [['all', '全部', ''], ['spot', '景點', SPOT_COLOR], ...['food', 'bike', 'temple', 'sight', 'farm'].map(k => [k, ...KINDS[k]])];
const size = p => p.id === 'gongtian' ? 1 : .6;                         // 拱天宮最大，其他景點圖是它的 60%（使用者 12-12 指定）
// 有專屬圖、但沒有解說頁的地方（白沙屯車站）也用貼紙，放大一點才出來
// 東邊山區地點少：看全鎮時也不併成「幾處」，直接寫名字（使用者 12-12 指定）
const inland = p => p.x > 440 && p.y > 430;
const FIRST = ['景18', '景01'];                                          // 慈雲寺、海水浴場：看全鎮就出大圖（使用者 12-12 指定）
// 東邊只寫名字、沒有圖的（受天宮、紫雲寺、迴鄉驛站…）：名字直接寫在點旁邊，不拉線（使用者 12-12 指定）。KEEP 這 4 家一定要有名字，別的圖讓開；再多加會把景點圖擠出畫面
const plain = p => !p.pic && inland(p), KEEP = ['景16', '景62', '景63', '食76'];
const EXTRA = PLACES.filter(p => p.pic && p.kind !== 'food' && !S.has(p.id)), showAt = p => S.has(p.id) ? S.get(p.id).showAt : inland(p) || FIRST.includes(p.id) ? 0 : 1.3;
const SPOT_PLACES = [...[...S.keys()].map(id => P.get(id)), ...EXTRA].map(p => ({ ...p, size: size(p) }));                  // spots.json 的順序就是重要順序
const shown = (p, f) => f === 'all' || p.kind === f || (f === 'spot' && S.has(p.id));
const PILL = [[0, 0], ...[28, 48, 70, 95, 125, 160].flatMap(r => Array.from({ length: 12 }, (_, i) => [Math.sin(i * Math.PI / 6) * r, -Math.cos(i * Math.PI / 6) * r]))];
const WIDE = PILL.slice(-24).map(([x, y]) => [x * 1.25, y * 1.25]);          // 總整理時圓標可以再挪遠一點
// 店名的位置 [位移x, 位移y, 字在左邊]：先試點的旁邊，再由近到遠繞一圈一圈找
const BESIDE = [[0, 0, false], [0, 0, true]], AWAY = Array.from({ length: 22 }, (_, k) => 28 + k * 14).flatMap(r => Array.from({ length: 16 }, (_, i) => [Math.sin(i * Math.PI / 8) * r, -Math.cos(i * Math.PI / 8) * r]).flatMap(([x, y]) => x < -1 ? [[x, y, true], [x, y, false]] : [[x, y, false], [x, y, true]]));
// 看全鎮時，大圓標寫上地名
const AREAS = [['白沙屯', 'gongtian'], ['市區', 'cihui']].map(([n, id]) => [n, P.get(id)]);
let filter = 'all', last = 0, on = '', map;
const card = createCard($('#sheet')), again = () => { last = 0; map?.draw(); };

const stage = $('#stage'); stage.innerHTML = '<div class="chips" role="group" aria-label="分類"></div><div class="m"></div>';
const chips = stage.querySelector('.chips');
chips.innerHTML = CHIPS.map(([k, n, c]) => `<button type="button" data-k="${k}" aria-pressed="${k === 'all'}">${c ? `<i style="--c:${c}"></i>` : ''}${n}</button>`).join('');
chips.onclick = e => { const b = e.target.closest('button'); if (b?.dataset.k === 'all') home(); else if (b?.dataset.k === 'bike') home('bike'); else if (b) { card.close(); setFilter(b.dataset.k); } };
function setFilter(k) { filter = k; for (const b of chips.children) b.setAttribute('aria-pressed', b.dataset.k === k); again(); }

/** 回到剛打開的樣子：全部分類、整個通霄鎮（點標題或「全部」） */
const CENTER = [(BOUNDS[0] + BOUNDS[2]) / 2, (BOUNDS[1] + BOUNDS[3]) / 2];
function home(k = 'all') { card.close(); setFilter(k); map.fly(...CENTER, map.whole); }
$('#home').onclick = () => home();
/** 打開小卡並把地圖移過去。點圖、清單、搜尋、網址進來都走這裡 */
function choose(p, s = map.s, ms) {
  if (!shown(p, filter)) setFilter(p.kind === 'bike' ? 'bike' : 'all');
  card.open(p, () => { on = ''; setHash(''); again(); }); on = p.id; setHash(p.id); again(); map.fly(p.x, p.y, s, 110, ms);
}

// 貼紙可以放的範圍：看全鎮時整張都要在畫面裡，還要避開右下角的按鈕；放大後只要不出底圖
function room(m) {
  const s = m.s; if (s > m.whole * 1.15) return [[2, 2, MW * s - 2, MH * s - 2]];
  const x = (BOUNDS[0] + BOUNDS[2]) / 2 * s, y = (BOUNDS[1] + BOUNDS[3]) / 2 * s, R = x + m.w / 2, B = y + m.h / 2;
  return [[x - m.w / 2 + 4, y - m.h / 2 + 4, R - 4, B - 4], [[R - 64, B - 132, R, B], [R - 150, B - 24, R, B]]];
}
/** 剛打開的固定版面，位置寫在 home.js */
function buildHome(m) {
  const s = m.s, f = homeScale(s), all = filter === 'all', put = (it, [x, y], p, lead) => { it.ox = (x - p.x) * s; it.oy = (y - p.y) * s; it.scale = f; it.lead = lead; };
  if (all) for (const [name, id, r, at] of HOME_AREAS) {
    const c = P.get(id), g = PLACES.filter(p => !HOME[p.id] && Math.hypot(p.x - c.x, p.y - c.y) < r), food = g.filter(p => p.kind === 'food'), pic = (g.find(p => p.pic === 'jianbao') ?? food.find(p => p.pic)).pic;
    const col = KINDS.food[1];
    put(m.add(c.x, c.y, `<span style="--c:${col}"><img src="${img(pic + '-s')}" alt=""><b>${name}</b>${g.length} 處</span>`, 'grp area', `${name}${g.length} 個地方，點了放大`, () => { card.close(); m.fit(g, 70, 0, 650, m.o.max); }), at, c, col);   // 線從中心地點拉出來，才不會和它自己的線交叉
  }
  for (const [id, at] of Object.entries(HOME)) { const p = P.get(id); if (shown(p, filter)) put(m.add(p.x, p.y, sticker({ ...p, name: SHORT[id] ?? p.name }, 80 * size(p)), 'stk', p.name, () => choose(p, Math.max(m.s, 1.3))), at, p, SPOT_COLOR); }
  if (all) for (const [id, left] of Object.entries(HOME_NAMES)) {
    const p = P.get(id), it = m.add(p.x, p.y, `<i class="k">${kindIcon(p.kind)}</i><u style="${left ? 'left:auto;right' : 'left'}:32px">${esc(SHORT[id] ?? p.name)}</u>`, 'dot named', p.name, () => choose(p)); it.el.style.setProperty('--c', KINDS[p.kind][1]); it.scale = f;
  }
  for (const i of m.items) if (i.lead) i.el.dataset.lead = `${i.ox},${i.oy}`;
}
function build(m) {
  m.clear(); if ((filter === 'all' || filter === 'spot') && !on && m.s <= m.whole * 1.15) return buildHome(m);
  const s = m.s, w = clamp(50 + s * 36, 60, 108), bike = filter === 'bike', ps = bike ? BIKES : PLACES.filter(p => shown(p, filter));
  const far = s < .7, lite = s <= 1.4 && !bike, deep = s > 14, R = bike ? .01 : deep ? 2 : s > 6 ? 26 : far ? 60 : 44, isPill = g => g.length > 2 || (g.length === 2 && deep), [area, btn = []] = room(m);
  let stk = SPOT_PLACES.filter(p => shown(p, filter) && (s >= (showAt(p) ?? 0) || on === p.id));
  // 其他地點：近的併成「幾家」，放大自然散開。選中的那家不併進去，不然看不出選了誰
  const others = () => ps.filter(p => !stk.some(q => q.id === p.id));
  // 有自己圖的地方，只要沒被併進圓標就用大圖，不等到 showAt（例：上田咖啡旁邊很空）
  if (!far) { const alone = new Set(group(others().filter(p => p.id !== on), s, R).filter(g => !isPill(g)).flat().map(p => p.id)); stk = SPOT_PLACES.filter(p => alone.has(p.id) || stk.includes(p)); }
  if (lite) stk = stk.map(p => ({ ...p, name: SHORT[p.id] ?? p.name }));   // 看全鎮時名牌用短名，才有位置給別家
  const boxes = [...btn, ...stk.map(p => [p.x * s - 9, p.y * s - 9, p.x * s + 9, p.y * s + 9])], lines = [], free = b => !boxes.some(q => hit(q, b));
  const rest = others(), chosen = rest.filter(p => p.id === on);
  const groups = [...(chosen.length ? [chosen] : []), ...rest.filter(p => p.id !== on && lite && inland(p)).map(p => [p]), ...group(rest.filter(p => p.id !== on && !(lite && inland(p))), s, R)];
  // 放大後，圓標和景點貼紙都要讓開各家店的點
  const spots = s < 6 ? [] : groups.filter(g => !isPill(g)).flat().map(p => [p.x * s - 8, p.y * s - 8, p.x * s + 8, p.y * s + 8]);
  for (const p of groups.filter(g => !isPill(g)).flat()) if (KEEP.includes(p.id) && !bike && s < 6 && (m.h >= 640 || !far)) { const X = p.x * s, Y = p.y * s, L = (SHORT[p.id] ?? p.name).length * 14 + 24, left = X + L > area[2]; spots.push(left ? [X - L, Y - 9, X + 14, Y + 9] : [X - 14, Y - 9, X + L, Y + 9]); }
  // 方向規律：東邊的往東拉、西邊的往西拉。圓標以整組的中心算一點
  const mid = g => [g.reduce((t, p) => t + p.x, 0) / g.length, g.reduce((t, p) => t + p.y, 0) / g.length], heads = [...stk.map(p => [p.id, p.x, p.y]), ...groups.flatMap(g => isPill(g) ? [[g, ...mid(g)]] : g.map(p => [p.id, p.x, p.y]))];
  const away = outward(heads.map(q => [q[1] * s, q[2] * s])), idx = new Map(heads.map((q, i) => [q[0], i])), lean = (k, dx, dy) => away(idx.get(k), dx, dy), nodes = [];
  function pill(g) {
    const [x, y] = mid(g);
    const food = g.filter(p => p.kind === 'food').length, most = food * 2 >= g.length, col = KINDS[most ? 'food' : KINDS[filter] ? filter : 'sight'][1];
    // 小吃為主的圓標放一張小吃圖，水煎包優先
    const pic = most && (g.find(p => p.pic === 'jianbao') ?? g.find(p => p.kind === 'food' && p.pic))?.pic, small = far && g.length < 15;
    const area1 = far && !small ? AREAS.find(([, q]) => Math.hypot(q.x - x, q.y - y) < 150)?.[0] : '', W = small ? 24 : area1 ? 36 : 30, H = small ? 18 : area1 ? 28 : 24;
    const box = ([a, b]) => [x * s + a - W, y * s + b - (pic ? H + (area1 ? 38 : 28) : H), x * s + a + W, y * s + b + H], out = b => b[0] < area[0] || b[1] < area[1] || b[2] > area[2] || b[3] > area[3];
    // 市區的圓標固定放在南邊，北邊留給海水浴場和慈惠宮，線才不會交叉（使用者 12-12 指定）
    // 挑最近的空位（大圓標偏海那一側）：不蓋圖、不蓋點，也盡量不壓到拉線
    const cost = o => { const b = box(o); return Math.hypot(...o) + lean(g, ...o) + (far && !small && o[0] > 0 ? 80 : 0) + (area1 === '市區' && o[1] < 40 ? 300 : 0) + (out(b) ? 500 : 0) + boxes.filter(q => hit(q, b)).length * 900 + spots.filter(q => hit(q, b)).length * 300 + lines.filter(l => cuts(l, b)).length * 80; };
    const [pos, c] = PILL.reduce((t, o) => { const c = cost(o); return c < t[1] ? [o, c] : t; }, [[0, 0], Infinity]);
    if (small && c > 75) return;   // 看全鎮時，小圓標要放得離自己很遠就先不放，放大一點會出來
    const own = boxes.slice(), opt = o => ({ o, box: box(o), line: Math.hypot(...o) > W + 10 ? [x * s, y * s, x * s + o[0], y * s + o[1]] : null });
    boxes.push(box(pos)); const span = Math.max(...g.map(p => Math.hypot(p.x - g[0].x, p.y - g[0].y)));
    const it = m.add(x, y, `<span style="--c:${col}">${pic ? `<img src="${img(pic + '-s')}" alt="">` : ''}${area1 ? `<b>${area1}</b>` : ''}${g.length} ${food === g.length ? '家' : '處'}</span>`, small ? 'grp small' : area1 ? 'grp area' : 'grp', `${area1}${g.length} 個地方，點了放大`, () => {
      card.close(); if (m.s >= m.o.max * .95 || span < 1) card.list(g, p => choose(p)); else m.fit(g, 70, 0, 650, m.o.max);
    });
    [it.ox, it.oy] = pos;
    // 固定不動的只有按鈕和各地點的圓點，其他會動的由 untangle 比
    const still = [...btn, ...own.slice(btn.length, btn.length + stk.length)], base = o => { const q = opt(o); return { ...q, c: Math.hypot(...o) + Math.hypot(...o) ** 2 / 60 + lean(g, ...o) + (out(q.box) ? 5000 : 0) + (still.filter(b => hit(b, q.box)).length + spots.filter(b => hit(b, q.box)).length) * 900 }; };
    if (!area1 && !small) nodes.push({ at: [x * s, y * s], now: base(pos), opts: () => [...PILL, ...WIDE].map(o => [Math.hypot(...o), () => base(o)]), set: q => { [it.ox, it.oy] = q.o; it.lead = q.line ? col : undefined; } });
    else nodes.push({ at: [x * s, y * s], now: base(pos), opts: () => [], set() {} });
    if (!small && Math.hypot(...pos) > W + 10) { it.lead = col; lines.push([x * s, y * s, x * s + pos[0], y * s + pos[1]]); if (area1) boxes.push([x * s - 8, y * s - 8, x * s + 8, y * s + 8]); }   // 離得遠就拉線回去
  }
  // 看全鎮時，市區和白沙屯兩個大圓標先放在自己的位置，景點貼紙再讓開
  const big = g => far && isPill(g) && g.length >= 15; groups.filter(big).forEach(pill);
  const a = arrange(stk, s, w, area, boxes.slice(0, btn.length).concat(boxes.slice(btn.length + stk.length), spots), s <= m.whole * 1.15, (i, dx, dy) => lean(stk[i].id, dx, dy)); boxes.push(...a.boxes); lines.push(...a.lines);
  for (const p of stk) { const it = m.add(p.x, p.y, sticker(p, w * p.size), 'stk' + (on === p.id ? ' on' : ''), P.get(p.id).name, () => choose(P.get(p.id), Math.max(m.s, 1.3))); [it.ox, it.oy] = a.out.get(p.id); it.lead = SPOT_COLOR;
    const i = stk.indexOf(p); nodes.push({ at: [p.x * s, p.y * s], now: a.put[i], opts: () => a.cands[i].map(q => [q.c, q]), set: q => { [it.ox, it.oy] = [q.dx, q.dy]; } }); }
  const solo = []; for (const g of groups) if (!big(g)) isPill(g) ? pill(g) : solo.push(...g);
  // 先把每家的圓點佔住，店名才不會蓋到別家的點；還看得遠時，疊在一起的點先不放
  const dots = new Map(); for (const p of solo) { const X = p.x * s, Y = p.y * s, b = [X - 7, Y - 7, X + 7, Y + 7]; if (on === p.id || bike || s >= 6 || (free(b) && ![...dots.values()].some(q => hit(q, b)))) dots.set(p, b); }
  // 店名先試自己的點旁邊（右、左），都排完後，擠不下的再挪到附近空位，用細線拉回來。放到最大時每家都要有名字
  const reach = p => plain(p) && s < 6 ? 0 : deep || bike ? Infinity : s > 6 ? 80 : lite && inland(p) ? 120 : 0, named = new Map(), label = p => lite && SHORT[p.id] || p.name;
  const face = (p, [a, b, left]) => { const r = p.pic ? 18 : 12, L = label(p).length * 14 + r + 10, x = p.x * s + a, y = p.y * s + b; const t = plain(p) ? 7 : r; return left ? [x - L, y - t, x + r, y + t] : [x - r, y - t, x + L, y + t]; };
  const put = (p, o) => { const b = face(p, o); named.set(p, o); boxes.push(b); if (o[0] || o[1]) lines.push([p.x * s, p.y * s, p.x * s + o[0], p.y * s + o[1]]); };
  const inside = b => b[0] >= area[0] && b[1] >= area[1] && b[2] <= area[2] && b[3] <= area[3];
  const open = (p, b) => inside(b) && free(b) && ![...dots].some(([q, d]) => q !== p && hit(d, b));
  for (const p of [...dots.keys()].sort((a, b) => KEEP.includes(b.id) - KEEP.includes(a.id))) if (!lite || inland(p)) { const o = BESIDE.find(o => open(p, face(p, o))); if (o || on === p.id) put(p, o ?? BESIDE[0]); }
  for (const p of dots.keys()) {
    if (named.has(p) || !reach(p)) continue; let best = null, bc = Infinity;
    const X = p.x * s, Y = p.y * s, around = [X - 620, Y - 380, X + 620, Y + 380], bs = boxes.filter(q => hit(q, around)), ds = [...dots].filter(([q, d]) => q !== p && hit(d, around)).map(q => q[1]);   // 只和搆得到的比
    for (const o of AWAY) {
      const d = Math.hypot(o[0], o[1]); if (d > reach(p) || d >= bc) break;   // AWAY 由近到遠，後面只會更差
      const b = face(p, o); if (!inside(b) || bs.some(q => hit(q, b)) || ds.some(q => hit(q, b))) continue;
      const l = [X, Y, X + o[0], Y + o[1]], c = d + lean(p.id, ...o) + lines.filter(q => crosses(l, q)).length * 400 + bs.filter(q => cuts(l, q)).length * 150;
      if (c < bc) { bc = c; best = o; }
    }
    if (best) put(p, best);
  }
  // 三種各自排完，再一起整理一次：有交叉的重排。還沒放到最大時，真的排不開的店名先不寫，再放大就有
  for (const p of dots.keys()) {
    const X = p.x * s, Y = p.y * s, o = named.get(p), others = () => [...btn, ...[...dots].filter(([q]) => q !== p).map(q => q[1]), ...stk.map(q => [q.x * s - 9, q.y * s - 9, q.x * s + 9, q.y * s + 9])].filter(q => hit(q, [X - 620, Y - 380, X + 620, Y + 380]));
    const opt = (o, st) => { const b = face(p, o), l = o[0] || o[1] ? [X, Y, X + o[0], Y + o[1]] : null; return { o, box: b, line: l, c: Math.hypot(o[0], o[1]) + (l ? 12 + lean(p.id, o[0], o[1]) + st.filter(q => cuts(l, q)).length * 150 : 0) + (inside(b) ? 0 : 5000) + st.filter(q => hit(q, b)).length * 3000 }; };
    const bare = { o: null, box: dots.get(p), line: null, c: 700 };
    nodes.push({ at: [X, Y], now: o ? opt(o, others()) : bare, opts: () => { const st = others(); return !o ? [] : [...BESIDE, ...AWAY.filter(q => Math.hypot(q[0], q[1]) <= reach(p))].map(q => [Math.hypot(q[0], q[1]), () => opt(q, st)]).concat(deep || bike || on === p.id ? [] : [[bare.c, bare]]); }, set: q => { if (q.o) named.set(p, q.o); else named.delete(p); } });
  }
  untangle(nodes);
  for (const p of dots.keys()) {
    const o = named.get(p), r = p.pic ? 18 : 12, body = !o ? '<i></i>' : p.pic ? `<img src="${img(p.pic + '-s')}" alt="">` : `<i class="k">${kindIcon(p.kind)}</i>`;
    const it = m.add(p.x, p.y, `${body}${o ? `<u style="${o[2] ? 'left:auto;right' : 'left'}:${20 + r}px">${esc(label(p))}</u>` : ''}`, 'dot' + (bike ? ' bike' : '') + (o ? ' named' : '') + (on === p.id ? ' on' : ''), p.name, () => choose(p, bike ? Math.max(m.s, 4) : m.s));
    it.el.style.setProperty('--c', KINDS[p.kind][1]); if (o && (o[0] || o[1])) { [it.ox, it.oy] = o; it.lead = KINDS[p.kind][1]; }
  }
  for (const i of m.items) if (i.lead) i.el.dataset.lead = `${i.ox},${i.oy}`;   // 給測試量拉線有沒有交叉
}
// 貼紙被挪開時，用細線拉回原點
function leaders(c, m) {
  for (const i of m.items) {
    if (!i.lead) continue; const path = () => { c.beginPath(); c.moveTo(i.x, i.y); c.lineTo(i.x + i.ox / m.s, i.y + i.oy / m.s); };
    path(); c.strokeStyle = '#fff'; c.lineWidth = 4.5 / m.s; c.stroke(); path(); c.strokeStyle = i.lead; c.lineWidth = 1.8 / m.s; c.stroke();
    c.beginPath(); c.arc(i.x, i.y, 5 / m.s, 0, 7); c.fillStyle = i.lead === SPOT_COLOR ? '#c93a27' : i.lead; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2 / m.s; c.stroke();
  }
}
map = new MapView(stage.querySelector('.m'), {
  wash: .36, outside: .45, max: 28, tap: card.close, over: leaders, start: m => { m.s = m.whole; [m.x, m.y] = CENTER; },
  layout: m => { if (!last || Math.abs(Math.log(m.s / last)) > .05) { last = m.s; build(m); } },
});
mapTools(map);
function fromHash(ms) { const h = getHash(), near = h.startsWith('near='), p = P.get(near ? h.slice(5) : h); if (p) choose(p, near || !S.has(p.id) ? NEAR : 1.3, ms); }
addEventListener('hashchange', () => fromHash()); fromHash(0);
