{
  const $ = s => document.querySelector(s), home = $('#home'), app = $('#app'), stage = $('#stage'), sheet = $('#sheet'), detail = $('#detail');
  const P = Object.fromEntries(PLACES.map(p => [p.id, p]));
  const TEN = ['gongtian', 'salt', 'xinpu', 'qiumao', 'heart', 'cihui', 'shrine', 'hutou', 'flyingcow', 'saltpath'];
  const minor = [...PLACES.filter(p => p.k !== 'spot'), ...['mfz', 'nianqing', 'santend'].map(id => ({ ...P[id], k: 'food' }))];
  const draft = id => INFO[id]?.draft;
  const pic = (id, t) => draft(id) ? `img/${id}-s.svg` : `img/${id}-${t}.webp`;   // s＝白邊貼紙，c＝去背
  const km = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / KM;
  const dist = d => d < .975 ? `${Math.max(50, Math.round(d * 20) * 50)} 公尺` : `${d.toFixed(1)} 公里`;
  const navA = p => `<a class="main" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener">導航</a>`;
  const CREDIT = '<div class="credit">© OpenStreetMap 貢獻者</div>';
  let map = null, ver = '', sub = '', cur = '';

  // ---------- 共用：小卡、解說頁 ----------
  let onClose = null;
  function closeSheet() { sheet.hidden = true; const f = onClose; onClose = null; f?.(); }
  function fillSheet(html, mini, done) {
    closeSheet(); onClose = done; sheet.className = mini ? 'mini' : '';
    sheet.innerHTML = html + '<button class="x" type="button" aria-label="關閉">×</button>';
    sheet.querySelector('.x').onclick = closeSheet; sheet.hidden = false;
  }
  function openSheet(p, done) {
    const i = INFO[p.id];
    fillSheet((i ? `<div class="card"><img src="${pic(p.id, 'c')}" alt=""><h2>${p.n}<br><small>${i.kind}</small></h2><p>${i.short}</p></div>`
      : `<div class="card"><h2>${p.n}</h2><p class="kind">${KINDS[p.k][0]}</p></div>`)
      + `<div class="go">${navA(p)}${i ? `<a href="#${ver}-${p.id}">解說</a>` : ''}</div>`, !i, done);
  }
  function listSheet(ps) {
    fillSheet(`<div class="card"><h2>這裡有 ${ps.length} 個地方</h2></div><div class="more">${ps.map(p => `<button type="button" data-i="${p.id}">${p.n}</button>`).join('')}</div>`, true);
    sheet.querySelectorAll('[data-i]').forEach(b => b.onclick = () => openSheet(ps.find(p => p.id === b.dataset.i)));
  }
  function showDetail(id) {
    const p = P[id], i = INFO[id], near = TEN.filter(t => t !== id).map(t => [t, km(P[t], p)]).sort((a, b) => a[1] - b[1]).slice(0, 3);
    detail.innerHTML = `<button class="back" type="button">‹ 回地圖</button><div class="scr"><img class="hero ${i.draft ? 'draft' : ''}" src="${i.draft ? pic(id) : `img/${id}.webp`}" alt="${p.n}手繪圖">
      <div class="in"><div class="kind">${i.kind}</div><h1>${p.n}</h1><p>${i.short}</p>${i.more.map(t => `<p>${t}</p>`).join('')}
      <dl>${i.facts.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
      ${i.pics ? `<div class="pics">${i.pics.map(k => `<img src="img/${k}.webp" alt="">`).join('')}</div>` : ''}
      <h2>附近還有</h2><div class="near">${near.map(([t, d]) => `<a href="#${ver}-${t}"><img src="${pic(t, 'c')}" alt="">${P[t].n}<small>直線 ${dist(d)}</small></a>`).join('')}</div>
      <p class="note">樣稿文字，上線前會再查一次開放時間和票價。${i.draft ? '圖是暫時的示意圖，等有照片再畫。' : ''}</p></div></div>
      <div class="navbar"><div class="go">${navA(p)}</div></div>`;
    detail.querySelector('.back').onclick = () => { location.hash = cur; };
    detail.hidden = false;
  }
  function controls(m) {
    const d = document.createElement('div'); d.className = 'zoom';
    d.innerHTML = '<button type="button" aria-label="放大">+</button><button type="button" aria-label="縮小">−</button>';
    d.firstChild.onclick = () => m.fly(m.x, m.y, m.s * 1.8, 0, 300); d.lastChild.onclick = () => m.fly(m.x, m.y, m.s / 1.8, 0, 300);
    m.el.append(d); m.el.insertAdjacentHTML('beforeend', CREDIT);
  }
  const stk = (id, w) => `<span style="--w:${w}px"><img src="${pic(id, 's')}" alt=""><em>${P[id].n}</em></span>`;
  const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

  // 貼紙排位：照重要順序放，擠到就往旁邊挪，用細線拉回原點
  const ORDER = ['gongtian', 'cihui', 'flyingcow', 'xinpu', 'salt', 'hutou', 'heart', 'shrine', 'qiumao', 'saltpath'];
  const DIRS = [[0, -.62], [.75, -.2], [-.75, -.2], [.7, .5], [-.7, .5], [0, .7], [-1.1, -.7], [1.1, -.7], [-1.25, .1], [1.25, .1], [-1.2, .9], [1.2, .9], [0, -1.5], [0, 1.5], [-1.9, -.4], [1.9, -.4], [-1.9, .6], [1.9, .6], [-1.2, 1.7], [1.2, 1.7], [-1.2, -1.6], [1.2, -1.6]];
  function arrange(ids, s, w) {
    const h = w * .9, out = {}, boxes = [], pts = ids.map(i => [P[i].x * s, P[i].y * s]);
    for (const id of ORDER.filter(i => ids.includes(i))) {
      const X = P[id].x * s, Y = P[id].y * s; let best = [0, 0, [0, 0, 0, 0]], bc = 1e9;
      DIRS.forEach(([a, b], n) => {
        const x = X + a * w, y = Y + b * h, bx = [x - w * .52, y - h * .5, x + w * .52, y + h * .5];
        if (bx[0] < 2 || bx[2] > MW * s - 2 || bx[1] < 2) return;
        const c = n + boxes.filter(q => hit(q, bx)).length * 60 + pts.filter(([u, v]) => u > bx[0] && u < bx[2] && v > bx[1] && v < bx[3]).length * 4;
        if (c < bc) { bc = c; best = [a * w, b * h, bx]; }
      });
      boxes.push(best[2]); out[id] = best;
    }
    return { out, boxes };
  }
  const leaders = (c, m) => {
    for (const i of m.items) {
      if (!i.lead) continue;
      const path = () => { c.beginPath(); c.moveTo(i.x, i.y); c.lineTo(i.x + i.ox / m.s, i.y + i.oy / m.s); };
      path(); c.strokeStyle = '#fff'; c.lineWidth = 4.5 / m.s; c.stroke(); path(); c.strokeStyle = '#16404a'; c.lineWidth = 1.8 / m.s; c.stroke();
      c.beginPath(); c.arc(i.x, i.y, 5 / m.s, 0, 7); c.fillStyle = '#c93a27'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2 / m.s; c.stroke();
    }
  };

  // ---------- A 貼紙地圖 ----------
  function viewA() {
    stage.innerHTML = '<div class="chips" role="group" aria-label="分類"></div><div class="m"></div>';
    let filter = 'all', last = 0, on = '';
    const chips = stage.querySelector('.chips'), again = () => { last = 0; map?.draw(); };
    chips.innerHTML = [['all', '全部', ''], ...['spot', 'food', 'temple', 'sight', 'farm'].map(k => [k, ...KINDS[k]])]
      .map(([k, n, c]) => `<button type="button" data-k="${k}" aria-pressed="${k === 'all'}">${c ? `<i style="--c:${c}"></i>` : ''}${n}</button>`).join('');
    chips.onclick = e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.k; chips.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); closeSheet(); again(); };
    const choose = (p, s) => { openSheet(p, () => { on = ''; again(); }); on = p.id; again(); map.fly(p.x, p.y, s || map.s, 110); };
    const build = m => {
      m.clear(); const s = m.s, w = clamp(66 + s * 24, 84, 124), ids = ['all', 'spot'].includes(filter) ? TEN : [], { out, boxes } = arrange(ids, s, w);
      for (const id of ids) { const it = m.add(P[id].x, P[id].y, stk(id, w), 'stk' + (on === id ? ' on' : ''), P[id].n, () => choose(P[id], Math.max(map.s, 1.3))); [it.ox, it.oy] = out[id]; it.lead = true; }
      // 其他地點：近的併成「幾家」，放大自然散開
      const ps = minor.filter(p => filter === 'all' || p.k === filter).map(p => ({ p, X: p.x * s, Y: p.y * s }));
      const R = s > 11 ? 12 : 44, used = new Set(), groups = [], free = b => !boxes.some(q => hit(q, b));
      for (const a of ps) { if (used.has(a)) continue; const g = ps.filter(b => !used.has(b) && Math.hypot(a.X - b.X, a.Y - b.Y) < R); g.forEach(b => used.add(b)); groups.push(g); }
      for (const g of groups.sort((a, b) => b.length - a.length)) {
        const X = g.reduce((t, b) => t + b.X, 0) / g.length, Y = g.reduce((t, b) => t + b.Y, 0) / g.length;
        if (g.length > 2 || (g.length === 2 && R === 12)) {
          const food = g.filter(b => b.p.k === 'food').length, col = KINDS[food * 2 >= g.length ? 'food' : filter === 'all' ? 'sight' : filter][1];
          const box = ([a, b]) => [X + a - 28, Y + b - 24, X + a + 28, Y + b + 24];
          const pos = [[0, 0], [0, 48], [46, 22], [-46, 22], [0, -48], [62, 60], [-62, 60], [0, 92], [92, 0], [-92, 0], [-110, 60], [110, 60], [0, 130]].find(o => free(box(o))) || [0, 0];
          boxes.push(box(pos)); const q = g.map(b => b.p), span = Math.max(...q.map(p => Math.hypot(p.x - q[0].x, p.y - q[0].y)));
          const it = m.add(X / s, Y / s, `<span style="--c:${col}">${g.length} ${food === g.length ? '家' : '處'}</span>`, 'grp', `${g.length} 個地方，點了放大`, () => { closeSheet(); if (m.s >= m.o.max * .95 || span < 1) listSheet(q); else m.fit(q, 70, 0, 650, m.o.max); });
          [it.ox, it.oy] = pos;
        } else for (const { p, X, Y } of g) {
          if (on !== p.id && s < 6 && !free([X - 7, Y - 7, X + 7, Y + 7])) continue;
          const nb = [X - 8, Y - 9, X + p.n.length * 14 + 18, Y + 9], named = on === p.id || (s > 1.4 && free(nb));
          boxes.push(named ? nb : [X - 8, Y - 8, X + 8, Y + 8]);
          m.add(p.x, p.y, `<i></i>${named ? `<u>${p.n}</u>` : ''}`, 'dot' + (named ? ' named' : '') + (on === p.id ? ' on' : ''), p.n, () => choose(p)).el.style.setProperty('--c', KINDS[p.k][1]);
        }
      }
    };
    map = new MapView(stage.querySelector('.m'), { wash: .36, outside: .45, max: 16, tap: closeSheet, start: m => { m.s = Math.max(m.min, m.w / 640); m.x = 405; m.y = 470; },
      layout: m => { if (!last || Math.abs(Math.log(m.s / last)) > .05) { last = m.s; build(m); } }, over: leaders });
    controls(map);
  }

  // ---------- B 水彩大地圖：位置用手排，圖跟著地圖一起放大 ----------
  const ART = { gongtian: [725, 150, 270], salt: [318, 190, 230], xinpu: [222, 385, 250], qiumao: [165, 585, 230], heart: [690, 400, 215], shrine: [520, 650, 230], hutou: [545, 880, 215], cihui: [135, 905, 235], flyingcow: [590, 1300, 330], saltpath: [885, 1000, 215] };
  function viewB() {
    stage.innerHTML = '<div class="m"></div>';
    const over = c => {
      for (const [id, [x, y]] of Object.entries(ART)) {
        const p = P[id]; c.beginPath(); c.moveTo(p.x, p.y); c.quadraticCurveTo((p.x + x) / 2, (p.y + y) / 2 - 22, x, y);
        c.strokeStyle = '#fffbe6'; c.lineWidth = 7; c.setLineDash([]); c.stroke(); c.strokeStyle = '#a4532c'; c.lineWidth = 2.6; c.setLineDash([9, 7]); c.stroke(); c.setLineDash([]);
        c.beginPath(); c.arc(p.x, p.y, 7.5, 0, 7); c.fillStyle = '#c93a27'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
      }
    };
    map = new MapView(stage.firstChild, { outside: .3, max: 2.6, tap: closeSheet, start: m => { m.s = m.min; m.x = m.y = 0; }, layout: m => { for (const i of m.items) i.scale = m.s; }, over });
    const word = (x, y, t, f, c, v) => map.add(x, y, `<span class="${v ? 'v' : ''}" style="font-size:${f}px;color:${c};${v ? `letter-spacing:${v}px` : ''}">${t}</span>`, 'word');
    word(84, 150, '通霄', 100, '#0b4356', 4); word(62, 722, '臺灣海峽', 28, '#2c6a80', 12); word(292, 700, '通霄市區', 27, '#7a3413');
    word(930, 50, '往後龍', 25, '#3d545a'); word(80, 1470, '往苑裡', 25, '#3d545a'); word(945, 640, '往銅鑼', 25, '#3d545a');
    map.add(120, 1240, '<svg width="130" height="130" viewBox="-50 -54 100 100"><circle r="34" fill="#fffbe6cc" stroke="#a4532c" stroke-width="2"/><path d="M0-30L8 0 0 30-8 0z" fill="#fff" stroke="#a4532c" stroke-width="1.5"/><path d="M0-30L8 0H-8z" fill="#c93a27"/><text y="-38" text-anchor="middle" font-size="16" fill="#7a3413">北</text></svg>', 'word');
    map.add(285, 62, '<svg width="110" height="80" viewBox="0 0 110 80"><path d="M12 48h86l-14 20H26z" fill="#c93a27"/><path d="M12 48h86l-4 6H16z" fill="#fff"/><path d="M40 28h30v20H40z" fill="#fff" stroke="#51686e"/><path d="M46 33h8v8h-8zM58 33h8v8h-8z" fill="#8fd0ea"/><path d="M76 48V14l14 8-14 7" fill="#f3b23c" stroke="#51686e"/><path d="M4 72q12-8 24 0t24 0 24 0 24 0" fill="none" stroke="#fff" stroke-width="3"/></svg>', 'word');
    for (const [id, [x, y, w]] of Object.entries(ART)) {
      const it = map.add(x, y, `<span style="--w:${w}px"><img src="${pic(id, 'c')}" alt=""><em>${P[id].n}</em></span>`, 'art', P[id].n, () => { openSheet(P[id], () => it.el.classList.remove('on')); it.el.classList.add('on'); map.fly(x, y, Math.max(map.s, .8), 110); });
    }
    controls(map); map.el.insertAdjacentHTML('beforeend', '<div class="tip">拖動看全圖，點圖看介紹</div>');
    map.el.addEventListener('pointerdown', () => map.el.querySelector('.tip')?.remove(), { once: true }); map.draw(true);
  }

  // ---------- C 分區繪本 ----------
  function viewC() {
    const z = ZONES.find(z => z.id === sub), inZone = z => TEN.filter(t => INFO[t].zone === z.id);
    if (!z) {
      stage.innerHTML = `<div class="zones"><h1>今天想去通霄哪一區？</h1>${ZONES.map(z => `<a href="#c-${z.id}" style="--c:${z.c};--bp:${(z.view[0] / MW * 100).toFixed()}% ${(z.view[1] / MH * 100).toFixed()}%"><div><h2>${z.n}</h2><p>${z.t}<br>${inZone(z).length} 個景點</p></div><img src="${pic(z.hero, 's')}" alt=""></a>`).join('')}</div>`;
      return;
    }
    const k = ZONES.indexOf(z), ids = inZone(z), food = minor.filter(p => p.k === 'food' && z.in(p)), next = ZONES[(k + 1) % 4], prev = ZONES[(k + 3) % 4];
    stage.innerHTML = `<div class="zhead" style="--c:${z.c}"><a href="#c" aria-label="回到四個分區">‹</a><h1>${z.n}</h1><small>第 ${k + 1} 區，共 4 區</small></div><div class="zmap"><div class="m"></div></div>
      <div class="zlist">${ids.map(i => `<button type="button" class="row" data-i="${i}"><img src="${pic(i, 'c')}" alt=""><span><b>${P[i].n}</b><span>${INFO[i].short}</span></span></button>`).join('')}
      ${food.length ? `<h3>這一區吃的，${food.length} 家</h3><div class="more">${food.map(p => `<button type="button" data-i="${p.id}">${p.n}</button>`).join('')}</div>` : ''}</div>
      <div class="flip"><a href="#c-${prev.id}" style="--c:${prev.c}">‹ ${prev.n}</a><a href="#c-${next.id}" style="--c:${next.c}">${next.n} ›</a></div>`;
    let last = 0, on = '';
    const open = id => { const p = food.find(m => m.id === id) || P[id]; on = id; last = 0; openSheet(p, () => { on = ''; last = 0; map?.draw(); }); on = id; map.fly(p.x, p.y, Math.max(map.s, INFO[id] && !INFO[id].extra ? 0 : 6)); };
    const build = m => {
      m.clear(); const w = 104, { out, boxes } = arrange(ids, m.s, w);
      for (const p of food) {
        const X = p.x * m.s, Y = p.y * m.s, nb = [X - 8, Y - 9, X + p.n.length * 14 + 18, Y + 9], named = on === p.id || (m.s > 7 && !boxes.some(q => hit(q, nb))); if (named) boxes.push(nb);
        m.add(p.x, p.y, `<i></i>${named ? `<u>${p.n}</u>` : ''}`, 'dot' + (on === p.id ? ' on' : ''), p.n, () => open(p.id)).el.style.setProperty('--c', KINDS.food[1]);
      }
      for (const id of ids) { const it = m.add(P[id].x, P[id].y, stk(id, w), 'stk' + (on === id ? ' on' : ''), P[id].n, () => open(id)); [it.ox, it.oy] = out[id]; it.lead = true; }
    };
    map = new MapView(stage.querySelector('.m'), { wash: .2, outside: .4, max: 16, tap: closeSheet, start: m => { [m.x, m.y] = z.view; m.s = Math.min(m.w, m.h * 1.15) / z.view[2]; },
      layout: m => { if (!last || Math.abs(Math.log(m.s / last)) > .05) { last = m.s; build(m); } }, over: leaders });
    controls(map);
    stage.querySelector('.zlist').onclick = e => { const b = e.target.closest('[data-i]'); if (b) open(b.dataset.i); };
  }

  // ---------- D 上圖下卡 ----------
  function viewD() {
    stage.innerHTML = `<div class="dtop"><div class="m"></div></div><div class="deck" tabindex="0" aria-label="景點卡片">${TEN.map(i => `<section><img src="${pic(i, 'c')}" alt=""><h2>${P[i].n} <span class="kind">${INFO[i].kind}</span></h2><p>${INFO[i].short}</p><div class="go">${navA(P[i])}<a href="#d-${i}">解說</a></div></section>`).join('')}</div>
      <div class="step"><button type="button">‹ 上一個</button><span></span><button type="button">下一個 ›</button></div>`;
    const deck = stage.querySelector('.deck'), [bk, fw] = stage.querySelectorAll('.step button'), cnt = stage.querySelector('.step span'); let at = -1;
    const go = i => deck.children[i]?.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
    const set = (i, ms) => {
      if (i === at) return; at = i; const p = P[TEN[i]]; cnt.textContent = `${i + 1} / ${TEN.length}`; bk.disabled = !i; fw.disabled = i === TEN.length - 1;
      map.clear(); TEN.forEach((id, n) => { if (n !== i) map.add(P[id].x, P[id].y, '<i></i>', 'dot', P[id].n, () => go(n)).el.style.setProperty('--c', '#16404a'); });
      const it = map.add(p.x, p.y, stk(p.id, 124), 'stk on'); it.oy = -66; it.lead = true;
      map.fly(p.x, p.y, INFO[p.id].zone === 'town' ? 5 : 1.8, -48, ms);
    };
    map = new MapView(stage.querySelector('.m'), { wash: .2, outside: .4, max: 12, over: leaders });
    map.el.insertAdjacentHTML('beforeend', CREDIT);
    let t; deck.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { const c = deck.scrollLeft + deck.clientWidth / 2, i = [...deck.children].findIndex(x => x.offsetLeft - deck.offsetLeft + x.offsetWidth > c); if (i >= 0 && deck.isConnected) set(i); }, 70); });
    deck.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(at + d); } });
    bk.onclick = () => go(at - 1); fw.onclick = () => go(at + 1); set(0, 0);
  }

  // ---------- E 主題路線 ----------
  function viewE() {
    const r = ROUTES.find(r => r.id === sub);
    if (!r) { stage.innerHTML = `<div class="themes"><h1>來通霄想玩什麼？</h1>${ROUTES.map(r => `<a href="#e-${r.id}" style="--c:${r.c}"><img src="${pic(r.pic, 's')}" alt=""><h2>${r.n}</h2><p>${r.t}<br>共 ${r.s.length} 站</p></a>`).join('')}</div>`; return; }
    const ps = r.s.map(i => P[i]);
    stage.innerHTML = `<div class="zhead" style="--c:${r.c}"><a href="#e" aria-label="重新選主題">‹</a><h1>${r.n}</h1><small>共 ${ps.length} 站</small></div><div class="m"></div><div class="stop" style="--c:${r.c}"></div>`;
    const box = stage.querySelector('.stop');
    const over = (c, m) => {
      c.beginPath(); ps.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x, p.y)); c.strokeStyle = '#fff'; c.lineWidth = 9 / m.s; c.stroke();
      c.strokeStyle = r.c; c.lineWidth = 5 / m.s; c.setLineDash([2 / m.s, 10 / m.s]); c.stroke(); c.setLineDash([]);
    };
    const set = (i, ms) => {
      const p = ps[i], prev = ps[i - 1]; map.clear();
      ps.forEach((q, n) => { if (n !== i) map.add(q.x, q.y, `<span>${n + 1}</span>${p ? '' : `<u>${q.n}</u>`}`, 'num', `第 ${n + 1} 站 ${q.n}`, () => set(n)).el.style.setProperty('--c', r.c); });
      if (p) { map.add(p.x, p.y, stk(p.id, 118), 'stk on').oy = -82; map.add(p.x, p.y, `<span>${i + 1}</span>`, 'num on').el.style.setProperty('--c', r.c); }
      const bars = `<div class="bars">${ps.map((_, n) => `<i class="${n <= i ? 'y' : ''}"></i>`).join('')}</div>`;
      box.innerHTML = p ? `${bars}<div class="card"><img src="${pic(p.id, 'c')}" alt=""><h2>${p.n}<br><small>${prev ? `離上一站直線 ${dist(km(p, prev))}` : '從這裡開始'}</small></h2><p>${INFO[p.id].short}</p></div><div class="go"><button type="button" class="main" data-n>${i < ps.length - 1 ? '下一站' : '看整條'}</button>${navA(p).replace(' class="main"', '')}<a href="#e-${p.id}">解說</a></div>`
        : `${bars}<h2 class="all">${ps.map(q => q.n).join(' → ')}</h2><div class="go"><button type="button" class="main" data-n>從第 1 站開始</button></div>`;
      box.querySelector('[data-n]').onclick = () => set(i < ps.length - 1 ? i + 1 : -1);
      map.resize();
      if (p) { const near = Math.min(...ps.filter(q => q !== p).map(q => km(q, p))); map.fly(p.x, p.y, clamp(2.2 / near, 1.1, 9), -45, ms); } else map.fit(ps, 62, 0, ms);
    };
    map = new MapView(stage.querySelector('.m'), { wash: .26, outside: .45, max: 12, over });
    map.el.insertAdjacentHTML('beforeend', CREDIT); set(-1, 0);
  }

  // ---------- 首頁與切換 ----------
  home.innerHTML = `<header><h1>通霄旅遊地圖，5 種做法</h1><p>同樣 10 個景點、同一張水彩底圖，只有看法不同。每一種都點進去玩一下，再選喜歡的，也可以混搭。</p></header>
    <ul>${VERS.map(v => `<li><a href="#${v.id}"><img src="img/shot-${v.id}.webp" alt=""><div>${v.pick ? '<span class="pick">推薦</span>' : ''}<h2>${v.id.toUpperCase()}　${v.n}</h2><p>${v.t}</p><dl><dt>適合</dt><dd>${v.good}</dd><dt>缺點</dt><dd>${v.bad}</dd></dl></div></a></li>`).join('')}</ul>
    <footer><p>推薦用 A 當主體，市區和白沙屯借用 C 的分區放大。通霄店家多又常變，A 只要改資料，不必重畫圖。</p><p>心形公路和挑鹽古道還沒有照片，先用簡單示意圖。道路、街道資料 © OpenStreetMap 貢獻者。</p></footer>`;
  const VIEW = { a: viewA, b: viewB, c: viewC, d: viewD, e: viewE };
  function route() {
    const [v, s = ''] = location.hash.slice(1).split('-');
    if (!VIEW[v]) { closeSheet(); home.hidden = false; app.hidden = true; map?.destroy(); map = null; cur = ''; return; }
    home.hidden = true; app.hidden = false; ver = v;
    const spot = !!INFO[s], key = spot ? (cur.split('-')[0] === v ? cur : v) : s ? `${v}-${s}` : v; // 解說頁蓋在原本畫面上，回來時地圖不動
    if (key !== cur) { closeSheet(); map?.destroy(); map = null; cur = key; sub = key.split('-')[1] || ''; stage.textContent = ''; VIEW[v](); }
    $('#tabs').innerHTML = `<a href="#start">‹ 五個版本</a>${VERS.map(x => `<a href="#${x.id}" aria-label="${x.id.toUpperCase()} ${x.n}" ${x.id === v ? 'aria-current="page"' : ''}><b>${x.id.toUpperCase()}</b></a>`).join('')}`;
    if (spot) showDetail(s); else detail.hidden = true;
  }
  addEventListener('hashchange', route); route();
}
