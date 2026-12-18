// 貼紙排位與「幾家」分組。純計算，不碰 DOM；s 是地圖倍率，框一律 [左, 上, 右, 下] 螢幕像素
import { MW } from '../lib.js';
export const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const cross = ([a, b, c, d], [e, f, g, h]) => { const o = (x, y, u, v, p, q) => (u - x) * (q - y) - (v - y) * (p - x); return o(a, b, c, d, e, f) * o(a, b, c, d, g, h) < 0 && o(e, f, g, h, a, b) * o(e, f, g, h, c, d) < 0; };
/** 兩條線段有沒有交叉 */
export const crosses = cross;
/** 線段 [x1, y1, x2, y2] 有沒有碰到框 */
export const cuts = (l, b) => hit([Math.min(l[0], l[2]), Math.min(l[1], l[3]), Math.max(l[0], l[2]), Math.max(l[1], l[3])], b)
  && (inside(l[0], l[1], b) || inside(l[2], l[3], b) || cross(l, [b[0], b[1], b[2], b[3]]) || cross(l, [b[0], b[3], b[2], b[1]]));
const inside = (x, y, b) => x > b[0] && x < b[2] && y > b[1] && y < b[3];
// 相對位置要一樣：甲在乙的北邊，甲的圖就不要排到乙的圖南邊，東西同理。a、b 是兩條拉線，離得遠的不管
const turned = (a, b) => {
  const x = a[0] - b[0], y = a[1] - b[1]; if (x > 160 || x < -160 || y > 160 || y < -160) return 0;
  const u = a[2] - b[2], v = a[3] - b[3]; return (Math.abs(x) > 5 && x * u < 0 && Math.abs(u) > 10 ? 70 : 0) + (Math.abs(y) > 5 && y * v < 0 && Math.abs(v) > 10 ? 70 : 0);
};
// 候選位置：24 個方向 × 9 種遠近，單位是框的寬高
const SPOTS = [.62, .75, .9, 1.1, 1.35, 1.65, 2, 2.5, 3].flatMap(r => Array.from({ length: 24 }, (_, i) => [Math.sin(i * Math.PI / 12) * r, -Math.cos(i * Math.PI / 12) * r]));
/**
 * 放貼紙：盡量靠近自己的點，貼紙不互疊、不蓋到別人的點，拉線不交叉、不穿過別張貼紙。ps 前面的重要，先挑位置。
 * w 是圖寬，ps 裡的 size 是這一張的倍數。area 是可以放的範圍，block 是不能放的框（例如按鈕），hard 是多花點時間排好，給 2 就絕不互疊（海報用）。lean 是方向規律（見 outward）。回傳 { out: Map(id → [位移x, 位移y, 框]), boxes, lines }，boxes、lines 照 ps 的順序
 */
export function arrange(ps, s, w, area = [2, 2, MW * s - 2, Infinity], block = [], hard = false, lean = () => 0) {
  const pts = ps.map(p => [p.x * s, p.y * s]);
  const cands = ps.map((p, i) => {
    const [X, Y] = pts[i], pw = w * (p.size ?? 1), h = pw * .8 + 20, W = Math.max(pw * 1.04, (p.name?.length ?? 0) * 15 + 20), near = block.filter(q => hit(q, [X - W * 3.6, Y - h * 3.6, X + W * 3.6, Y + h * 3.6]));   // 搆不到的不必算
    return SPOTS.map(([a, b]) => {
      const dx = a * W, dy = b * h, x = X + dx, y = Y + dy, box = [x - W / 2, y - h / 2, x + W / 2, y + h / 2];
      const over = Math.max(0, area[0] - box[0], box[2] - area[2]) + Math.max(0, area[1] - box[1], box[3] - area[3]);
      const d = Math.hypot(dx, dy); let c = d + d * d / 120 + lean(i, dx, dy) * (hard ? .3 : 1) + (over ? (hard === 2 ? 30000 : 12000) + over * 5 : 0) + near.filter(q => hit(q, box)).length * (hard === 2 ? 30000 : 2000);
      pts.forEach(([u, v], j) => { if (inside(u, v, [box[0] - 7, box[1] - 7, box[2] + 7, box[3] + 7])) c += j === i ? (hard === true ? 250 : 60) : hard === 2 ? 400 : 250; if (j !== i && cuts([X, Y, x, y], [u - 8, v - 8, u + 8, v + 8])) c += 200; });
      return { dx, dy, box, line: [X, Y, x, y], c: c + near.filter(q => cuts([X, Y, x, y], q)).length * (hard === 2 ? 2500 : 450) };
    }).sort((a, b) => a.c - b.c);   // 分數好的先試，後面的不用算
  });
  const through = hard === 2 ? 5000 : 450, lap = hard === 2 ? 4000 : hard && area[3] - area[1] < 632 ? 1500 : 800;   // 小手機比較擠，互疊扣多一點
  const clash = (a, b) => (hit(a.box, b.box) ? lap : 0) + (cross(a.line, b.line) ? (hard === 2 ? 4000 : 600) : 0) + (cuts(a.line, b.box) ? through : 0) + (cuts(b.line, a.box) ? through : 0) + turned(a.line, b.line) * (hard === 2 ? 1 : hard ? 3 : 1);
  // 一張一張換到更好的位置，直到不再變。看全鎮（hard）最擠，容易卡住：每次拿掉三張重排，有變好才留下
  function solve(put, order) {
    let total = 0;
    for (let n = 0, moved = true; moved && n < 8; n++) {
      moved = false; total = 0;
      for (const i of order) {
        let best = null, bc = Infinity;
        for (const q of cands[i]) { if (q.c >= bc) break; let c = q.c; for (let j = 0; j < put.length && c < bc; j++) if (j !== i && put[j]) c += clash(q, put[j]); if (c < bc) { bc = c; best = q; } }
        if (best !== put[i]) { put[i] = best; moved = true; } total += bc;
      }
    }
    return { put, total };
  }
  const ids = ps.map((_, i) => i), N = ids.length; let best = solve(ids.map(() => null), ids), seed = 7;
  const rnd = n => (seed = seed * 16807 % 2147483647) % n;   // 固定的亂數，同樣的畫面每次排出來都一樣
  for (let k = 0; hard && N > 4 && k < (hard === 2 ? 3000 : 300); k++) {
    const out = new Set([rnd(N), rnd(N), rnd(N)]), next = solve(best.put.map((q, i) => out.has(i) ? null : q), [...[...out].sort(() => rnd(2) - .5), ...ids.filter(i => !out.has(i))]);
    if (next.total < best.total) best = next;
  }
  const { put } = best;
  return { cands, put, out: new Map(ps.map((p, i) => [p.id, [put[i].dx, put[i].dy, put[i].box]])), boxes: put.map(q => q.box), lines: put.map(q => q.line) };
}
/** 相距 r 像素內的併成一組，大組在前 */
export function group(ps, s, r) {
  const used = new Set(), gs = [];
  for (const a of ps) { if (used.has(a)) continue; const g = ps.filter(b => !used.has(b) && Math.hypot(a.x - b.x, a.y - b.y) * s < r); g.forEach(b => used.add(b)); gs.push(g); }
  return gs.sort((a, b) => b.length - a.length);
}
/**
 * 拉線的方向規律：在附近那群地點裡偏東的往東拉，偏西的往西、偏北的往北、偏南的往南。
 * pts 是全部地點的螢幕座標；回傳 (i, dx, dy) → 要加的分數，方向順著是 0，完全相反最多加 1.2 倍長度
 */
export function outward(pts, r = 170) {
  const dir = pts.map(([x, y]) => {
    let a = 0, b = 0, n = 0; for (const [u, v] of pts) { const w = Math.exp(-((u - x) ** 2 + (v - y) ** 2) / (r * r)); if (w > .01) { a += (x - u) * w; b += (y - v) * w; n += w; } }
    a /= n; b /= n; const d = Math.hypot(a, b) || 1, k = Math.min(1, d / 30); return [a / d, b / d, k];
  });
  return (i, dx, dy) => { const [a, b, k] = dir[i], d = Math.hypot(dx, dy); return d ? (d - a * dx - b * dy) * .6 * k : 0; };
}
/**
 * 總整理：貼紙、圓標、店名各自排好之後，把互相交叉或穿過別人的重新排。
 * nodes：[{ at: [x, y], now: 選項, opts: () => [[最低分, 選項或產生選項的函式]], set(選項) }]；選項是 { box, line（沒有拉線是 null）, c（自己的分數）}。回傳剩下幾處交叉
 */
export function untangle(nodes) {
  const put = nodes.map(n => n.now), opts = nodes.map(() => null), all = i => opts[i] ??= nodes[i].opts().sort((a, b) => a[0] - b[0]);   // 由近到遠，用到才算分數
  const reach = q => q.r ??= q.line ? [Math.min(q.box[0], q.line[0]), Math.min(q.box[1], q.line[1]), Math.max(q.box[2], q.line[0]), Math.max(q.box[3], q.line[1])] : q.box;
  const clash = (a, b) => (a.line && b.line ? turned(a.line, b.line) * .2 : 0) + (hit(reach(a), reach(b)) ? (hit(a.box, b.box) ? 6000 : 0) + (a.line && b.line && cross(a.line, b.line) ? 1500 : 0) + (a.line && cuts(a.line, b.box) ? 500 : 0) + (b.line && cuts(b.line, a.box) ? 500 : 0) : 0);
  const bad = (a, b) => hit(a.box, b.box) || (a.line && b.line && cross(a.line, b.line)) || (a.line && cuts(a.line, b.box)) || (b.line && cuts(b.line, a.box));
  const near = nodes.map((a, i) => nodes.flatMap((b, j) => j !== i && Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < 620 ? [j] : []));
  const full = (i, q, skip) => near[i].reduce((t, j) => j === skip || !put[j] ? t : t + clash(q, put[j]), 0);
  const pick = (i, skip) => { let best = put[i], bc = Infinity; for (const e of all(i)) { if (e[0] >= bc) break; const q = typeof e[1] === 'function' ? e[1] = e[1]() : e[1]; let c = q.c; if (c >= bc) continue; for (const j of near[i]) if (j !== skip && put[j]) { c += clash(q, put[j]); if (c >= bc) break; } if (c < bc) { bc = c; best = q; } } return best; };
  const pairs = () => { const out = []; put.forEach((a, i) => { const r = reach(a); for (const j of near[i]) if (j > i && hit(r, reach(put[j])) && bad(a, put[j])) out.push([i, j]); }); return out; };
  const stamp = nodes.map(() => 0), tried = new Map(); let clock = 0;
  for (let n = 0; n < 6; n++) {
    const list = pairs(); let moved = false; clock++;
    for (const [i, j] of list) {
      if (!bad(put[i], put[j])) continue;
      // 上次解不開、附近又沒有變的，不必再試
      const k = i * 1e4 + j, last = tried.get(k) ?? -1; if (![i, j].some(q => stamp[q] > last || near[q].some(w => stamp[w] > last))) continue; tried.set(k, ++clock);
      // 四種試法：只動一個，或兩個都拿起來換先後重放
      const old = [put[i], put[j]], score = () => put[i].c + put[j].c + full(i, put[i], j) + full(j, put[j], i) + clash(put[i], put[j]);
      let top = [score(), ...old]; const keep = () => { const c = score(); if (c < top[0] - .01) top = [c, put[i], put[j]]; [put[i], put[j]] = old; };
      put[i] = pick(i); keep(); put[j] = pick(j); keep();
      put[i] = pick(i, j); put[j] = pick(j); keep(); put[j] = pick(j, i); put[i] = pick(i); keep();
      [, put[i], put[j]] = top; if (put[i] !== old[0]) { stamp[i] = ++clock; moved = true; } if (put[j] !== old[1]) { stamp[j] = ++clock; moved = true; }
    }
    if (!moved) break;
  }
  nodes.forEach((n, i) => { if (put[i] !== n.now) n.set(put[i]); });
  return pairs().length;
}
