// 底部小卡。createCard(el) → { open(地點, 關閉時做什麼), list(地點們, 選了做什麼), close() }
import { KINDS, esc, pageOf, routesOf } from '../lib.js'; import { ROUTES } from '../data.js'; import { S, img, link, navA } from './ui.js';
export function createCard(el) {
  let onClose = null;
  const close = () => { el.hidden = true; const f = onClose; onClose = null; f?.(); };
  function fill(html, mini, done) {
    close(); onClose = done; el.className = mini ? 'mini' : ''; el.innerHTML = html + '<button class="x" type="button" aria-label="關閉">×</button>';
    el.querySelector('.x').onclick = close; el.hidden = false; el.scrollTop = 0;
  }
  function open(p, done) {
    const s = S.get(p.id), text = s ? s.short : p.desc;
    fill(`<div class="card">${s?.alert ? `<p class="alert">${esc(s.alert)}</p>` : ''}${p.pic ? `<img src="${img(p.pic + '-c')}" alt="">` : ''}<h2>${esc(p.name)}<br><small>${esc(s?.tag ?? p.tag ?? KINDS[p.kind][0])}</small></h2>${text ? `<p>${esc(text)}</p>` : ''}</div>
      ${routesOf(ROUTES, p.id).map(({ route: r }) => `<a class="inroute" style="--c:${r.color}" href="${link(`route/${r.id}/`, '#' + p.id)}">在〈${esc(r.name)}〉路線裡 ›</a>`).join('')}
      ${p.gmap ? `<a class="inroute" style="--c:#0b4356" href="${esc(p.gmap)}" target="_blank" rel="noopener">營業時間看 Google 地圖 ›</a>` : ''}
      <div class="go">${navA(p)}${s || p.page ? `<a href="${link(pageOf(p.id))}">解說</a>` : ''}</div>`, !p.pic, done);
  }
  function list(ps, pick) {
    fill(`<div class="card"><h2>這裡有 ${ps.length} 個地方</h2></div><div class="more">${ps.map(p => `<button type="button" data-i="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>`, true);
    for (const b of el.querySelectorAll('[data-i]')) b.onclick = () => pick(ps.find(p => p.id === b.dataset.i));
  }
  return { open, list, close };
}
