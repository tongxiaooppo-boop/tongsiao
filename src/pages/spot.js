// 解說頁：建置時就寫成完整的 HTML，沒有 JS 也看得到內容
import { KINDS, esc, kindIcon, navUrl, nearest, distText, routesOf, trainUrl } from '../lib.js';
/** s 是 spots.json 的一筆，或 guides.json 的一筆（沒有 short、hero、pics，用地點的 desc 和 pic） */
export function spotPage(c, s) {
  const p = c.P.get(s.id), short = s.short ?? p.desc, hero = s.hero ?? p.pic, food = !s.hero && p.kind === 'food', pics = s.pics ?? [], dates = [...s.facts.map(f => f.checked), ...(s.checked ? [s.checked] : [])].sort(), hours = p.gmap, near = nearest(c.spots.map(t => c.P.get(t.id)), p, 3), inRoutes = routesOf(c.routes, s.id);
  return {
    title: `${p.name}｜通霄旅遊地圖`, desc: short, share: s.hero ?? 'gongtian', page: 'spot', script: 'spot.js',
    body: `<header class="bar"><a class="back" href="${c.link('map/', '#' + s.id)}">‹ 回地圖</a></header>
<main>${s.hero ? `<img class="hero" src="${c.img(hero)}" alt="${esc(p.name)}手繪圖">` : hero ? `<img class="hero food" src="${c.img(hero + '-c')}" alt="">` : `<div class="hero none" style="--c:${KINDS[p.kind][1]}">${kindIcon(p.kind)}</div>`}<div class="in">
<h1>${esc(p.name)}</h1><div class="kind">${esc(s.tag)}</div>
${s.alert ? `<p class="alert">${esc(s.alert)}</p>` : ''}<p class="lead">${esc(short)}</p>${s.intro.map(t => `<p>${esc(t)}</p>`).join('')}
${s.highlights.length ? `<h2>${food ? '吃什麼' : '看什麼'}</h2><ul class="look">${s.highlights.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
${s.facts.length || hours || s.train ? `<dl>${hours ? `<dt>營業時間</dt><dd><a href="${esc(hours)}" target="_blank" rel="noopener">看 Google 地圖 ›</a></dd>` : ''}${s.facts.map(f => `<dt>${esc(f.k)}</dt><dd>${esc(f.v)}</dd>`).join('')}${s.train ? `<dt>火車時刻</dt><dd><a href="${trainUrl({ to: s.train })}" target="_blank" rel="noopener">查到${esc(p.name)}的火車 ›</a></dd>` : ''}</dl>` : ''}
${pics.length ? `<div class="pics">${pics.map(k => `<img src="${c.img(k)}" alt="" loading="lazy">`).join('')}</div>` : ''}
${inRoutes.length ? `<h2>在這些路線裡</h2><div class="more">${inRoutes.map(({ route: r }) => `<a href="${c.link(`route/${r.id}/`, '#' + s.id)}">${esc(r.name)}</a>`).join('')}</div>` : ''}
<h2>附近還有</h2><div class="near">${near.map(([q, d]) => `<a href="${c.link(`spot/${q.id}/`)}"><img src="${c.img(q.pic + '-c')}" alt="">${esc(q.name)}<small>直線 ${distText(d)}</small></a>`).join('')}</div>
<p class="note">${dates[0]} 查證${hero ? food ? '，圖為手繪示意，不是店家實際的餐點' : '，圖為手繪' : ''}${food ? '。營業時間常會變，去之前先問' : ''}</p>
</div></main>
<div class="navbar"><div class="go"><a class="main" href="${esc(navUrl(p))}" target="_blank" rel="noopener">導航</a></div></div>`,
  };
}
