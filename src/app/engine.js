// 地圖引擎：畫布畫底圖和道路，景點用一般元素疊上去。座標一律是底圖像素（見 lib.js 的 xy）
// o：max 最大倍率、wash 底圖變淡多少、outside 鎮外變淡多少、start(m) 第一次定位、layout(m) 每次重畫前排元素、over(c, m) 在道路上面加畫、tap() 點到空白處
import { MW, MH, clamp } from '../lib.js'; import { LINES, TOWN } from '../data.js'; import { img } from './ui.js';
const BASE = new Image(); BASE.src = img('base');
const PATHS = Object.fromEntries(Object.entries(LINES).map(([k, v]) => [k, new Path2D(v)]));
const tx = TOWN.replace(/[MZ]/g, '').split('L').map(v => v.split(' ').map(Number)), X = tx.map(v => v[0]), Y = tx.map(v => v[1]);
/** 通霄鎮的範圍 [左, 上, 右, 下]，底圖像素 */
export const BOUNDS = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
const OUTSIDE = new Path2D('M-9 -9H1033V1545H-9Z' + TOWN), EDGE = new Path2D(TOWN);
export const calm = matchMedia('(prefers-reduced-motion: reduce)');

export class MapView {
  constructor(el, o = {}) {
    this.el = el; this.o = { max: 14, wash: 0, outside: .5, ...o };
    el.classList.add('map');
    el.innerHTML = '<canvas></canvas><div class="marks"></div>';
    this.cv = el.firstChild; this.marks = el.lastChild; this.items = [];
    this.x = MW / 2; this.y = MH / 2; this.s = 0; this.pt = new Map();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el);
    BASE.decode().then(() => this.draw(), () => {});
    el.addEventListener('pointerdown', e => this.down(e));
    el.addEventListener('pointermove', e => this.move(e));
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, e => this.up(e));
    // 拖動後放開不算點擊；鍵盤觸發的 click（detail 為 0）一律放行
    el.addEventListener('click', e => {
      if (this.moved && e.detail) { e.stopPropagation(); e.preventDefault(); }
      else if (!e.target.closest('button')) this.o.tap?.();
    }, true);
    el.addEventListener('wheel', e => { e.preventDefault(); const r = el.getBoundingClientRect(); this.stop(); this.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * .0018)); }, { passive: false });
    el.addEventListener('dblclick', e => { if (e.target.closest('button')) return; const r = el.getBoundingClientRect(); const [x, y] = this.toMap(e.clientX - r.left, e.clientY - r.top); this.fly(x, y, this.s * 2); });
    this.resize();
  }
  destroy() { this.ro.disconnect(); this.stop(); cancelAnimationFrame(this.raf); this.dead = true; }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    const first = !this.s, d = Math.min(devicePixelRatio || 1, 2.5);
    this.w = w; this.h = h; this.d = d; this.cv.width = w * d; this.cv.height = h * d;
    // 最小倍率：底圖鋪滿畫面，但一定要縮得到看見全鎮（電腦的寬畫面兩側會留白）
    this.whole = Math.min(w / (BOUNDS[2] - BOUNDS[0] + 20), h / (BOUNDS[3] - BOUNDS[1] + 20)); this.min = Math.min(Math.max(w / MW, h / MH), this.whole); this.s = Math.max(this.s, this.min);
    if (first) this.o.start?.(this);
    this.fix(); this.draw(true);
  }
  fix() {
    this.s = clamp(this.s, this.min, this.o.max);
    const keep = (v, half, size) => half * 2 > size ? size / 2 : clamp(v, half, size - half);
    this.x = keep(this.x, this.w / 2 / this.s, MW); this.y = keep(this.y, this.h / 2 / this.s, MH);
  }
  toMap(px, py) { return [this.x + (px - this.w / 2) / this.s, this.y + (py - this.h / 2) / this.s]; }
  toScreen(x, y) { return [(x - this.x) * this.s + this.w / 2, (y - this.y) * this.s + this.h / 2]; }
  zoomAt(px, py, k) {
    const [mx, my] = this.toMap(px, py); this.s = clamp(this.s * k, this.min, this.o.max);
    this.x = mx - (px - this.w / 2) / this.s; this.y = my - (py - this.h / 2) / this.s; this.fix(); this.draw();
  }
  down(e) { this.stop(); if (!this.pt.size) { this.moved = false; this.dist = 0; } this.pt.set(e.pointerId, [e.clientX, e.clientY]); this.v = [0, 0]; this.t = e.timeStamp; }
  move(e) {
    const a = this.pt.get(e.pointerId); if (!a) return;
    const r = this.el.getBoundingClientRect(), b = [e.clientX, e.clientY], dx = b[0] - a[0], dy = b[1] - a[1];
    this.pt.set(e.pointerId, b);
    if (this.pt.size === 1) {
      this.dist += Math.hypot(dx, dy); if (this.dist < 7) return;
      if (!this.moved) { this.moved = true; this.el.setPointerCapture(e.pointerId); }
      this.x -= dx / this.s; this.y -= dy / this.s;
      const dt = Math.max(1, e.timeStamp - this.t); this.v = [.6 * this.v[0] + .4 * dx / dt, .6 * this.v[1] + .4 * dy / dt]; this.t = e.timeStamp;
      this.fix(); this.draw();
    } else {
      this.moved = true; const o = [...this.pt].find(([id]) => id !== e.pointerId)[1];
      const k = Math.hypot(b[0] - o[0], b[1] - o[1]) / (Math.hypot(a[0] - o[0], a[1] - o[1]) || 1);
      this.x -= dx / 2 / this.s; this.y -= dy / 2 / this.s;
      this.zoomAt((b[0] + o[0]) / 2 - r.left, (b[1] + o[1]) / 2 - r.top, k);
    }
  }
  up(e) {
    if (!this.pt.delete(e.pointerId) || this.pt.size) return;
    if (!this.moved || calm.matches || e.timeStamp - this.t > 60) return;
    let [vx, vy] = this.v, t = performance.now();
    const f = n => {
      const dt = clamp(n - t, 0, 40); t = n; this.x -= vx * dt / this.s; this.y -= vy * dt / this.s;
      const k = Math.exp(-dt / 220); vx *= k; vy *= k; this.fix(); this.draw();
      if (Math.hypot(vx, vy) > .02) this.an = requestAnimationFrame(f);
    };
    this.an = requestAnimationFrame(f);
  }
  stop() { cancelAnimationFrame(this.an); }
  // 移到某點；dy 是要讓該點離畫面中央往上多少像素（避開下方卡片）
  fly(x, y, s = this.s, dy = 0, ms = 650) {
    this.stop(); s = clamp(s, this.min, this.o.max); y += dy / s;
    const a = [this.x, this.y, Math.log(this.s)], b = [x, y, Math.log(s)], t0 = performance.now();
    if (calm.matches || !ms) { [this.x, this.y, this.s] = [x, y, s]; this.fix(); return this.draw(); }
    const f = n => {
      const t = clamp((n - t0) / ms, 0, 1), k = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      this.s = Math.exp(a[2] + (b[2] - a[2]) * k); this.x = a[0] + (b[0] - a[0]) * k; this.y = a[1] + (b[1] - a[1]) * k;
      this.fix(); this.draw(); if (t < 1) this.an = requestAnimationFrame(f);
    };
    this.an = requestAnimationFrame(f);
  }
  fit(ps, pad = 70, dy = 0, ms, max = 9) {
    const X = ps.map(p => p.x), Y = ps.map(p => p.y), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    const s = Math.min((this.w - pad * 2) / (x1 - x0 || 1), (this.h - pad * 2) / (y1 - y0 || 1), max);
    this.fly((x0 + x1) / 2, (y0 + y1) / 2, s, dy, ms);
  }
  // 疊在地圖上的元素；ox、oy 是螢幕像素位移
  add(x, y, html, cls, label, click) {
    const el = document.createElement(click ? 'button' : 'div'); if (click) { el.type = 'button'; el.setAttribute('aria-label', label); el.addEventListener('click', click); }
    el.className = cls; el.innerHTML = html; this.marks.append(el);
    const it = { x, y, el, ox: 0, oy: 0 }; this.items.push(it); return it;
  }
  clear() { this.marks.textContent = ''; this.items = []; }
  draw(now) {
    if (this.dead) return; if (now) return this.paint(); if (this.q) return;
    this.q = true; this.raf = requestAnimationFrame(() => { this.q = false; this.paint(); });
  }
  paint() {
    const c = this.cv.getContext('2d'), { s, d, w, h } = this; if (!s) return;
    this.o.layout?.(this);
    const line = (k, col, px, dash) => { if (!PATHS[k]) return; c.strokeStyle = col; c.lineWidth = px / s; c.setLineDash(dash ? dash.map(v => v / s) : []); c.stroke(PATHS[k]); };
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#dcebf0'; c.fillRect(0, 0, w * d, h * d);
    c.setTransform(s * d, 0, 0, s * d, (w / 2 - this.x * s) * d, (h / 2 - this.y * s) * d);
    c.imageSmoothingQuality = 'high'; c.lineJoin = c.lineCap = 'round';
    if (BASE.complete && BASE.naturalWidth) c.drawImage(BASE, 0, 0, MW, MH);
    const wash = Math.max(this.o.wash, clamp((s - 2) / 4, 0, 1) * .55);
    if (wash) { c.fillStyle = `rgba(250,250,232,${wash})`; c.fillRect(-9, -9, MW + 18, MH + 18); }
    c.fillStyle = `rgba(255,255,255,${this.o.outside})`; c.fill(OUTSIDE, 'evenodd');
    c.lineCap = 'butt'; c.strokeStyle = 'rgba(70,110,60,.55)'; c.lineWidth = 1.6 / s; c.setLineDash([7 / s, 5 / s]); c.stroke(EDGE);
    c.lineCap = 'round'; const z = clamp(Math.sqrt(s / .55), 1, 3.2);
    line('river', 'rgba(96,172,208,.8)', 1.3 * z);
    if (s > 3) {
      c.globalAlpha = clamp((s - 3) / 1.5, 0, 1); line('walk', '#cbb98f', 1.6, [4, 4]); line('street', '#cfc4a4', 1.5 * z); line('street', '#fff', 1.1 * z);
      if (s > 4) { c.fillStyle = '#ead9bd'; c.fill(PATHS.house); line('house', '#cdb48c', .8); } c.globalAlpha = 1;
    }
    const R = [['tertiary', 1, '#fffdf2'], ['secondary', 1.6, '#fff3c4'], ['trunk', 2.2, '#ffd98a'], ['primary', 2.4, '#ffe2a0'], ['motorway', 2.6, '#f7b267']];
    for (const [k, p] of R) line(k, 'rgba(140,110,60,.55)', p * z + 1.4);
    for (const [k, p, col] of R) line(k, col, p * z);
    c.lineCap = 'butt'; line('hsr', 'rgba(130,120,150,.75)', 1.1 * z, [8, 4]);
    line('rail', '#4a4a4a', 1.5 * z + 1); line('rail', '#fff', 1.5 * z - .6, [6, 6]);
    c.setLineDash([]); c.lineCap = 'round'; this.o.over?.(c, this);
    for (const i of this.items) { const [px, py] = this.toScreen(i.x, i.y); i.el.style.transform = `translate(${(px + i.ox).toFixed(1)}px,${(py + i.oy).toFixed(1)}px)${i.scale ? ` scale(${i.scale})` : ''}`; }
  }
}
