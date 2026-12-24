import { esc } from '../lib.js';
export const routeList = c => ({
  title: '選路線，跟著走｜來去通霄', desc: `${c.routes.map(r => r.name).join('、')}，選一條跟著走。`, share: 'xinpu', page: 'full',
  body: `<div id="app"><header class="bar"><a href="${c.link()}" aria-label="回地圖">‹</a><h1>選路線</h1><a class="swap" href="${c.link('map/')}">看地圖</a></header>
<main class="themes">${c.routes.map(r => `<a href="${c.link(`route/${r.id}/`)}" style="--c:${r.color}"><img src="${c.img(r.hero + '-s')}" alt=""><h2>${esc(r.name).replace('與', '<wbr>與')}</h2><p>${esc(r.tagline)}<br>共 ${r.stops.length} 站</p></a>`).join('')}
<a href="${c.root}file/tongxiao-a3.jpg" download="通霄旅遊地圖-A3.jpg" style="--c:#0c4356"><img src="${c.img('poster-a3')}" alt=""><h2>下載地圖</h2><p>整張圖存起來<br>可以印成 A3</p></a>
<a href="${c.root}install.html" style="--c:#4a5d3a"><img src="${c.root}icons/icon-192.png" alt=""><h2>安裝到手機</h2><p>放到桌面<br>點圖示就打開</p></a></main></div>`,
});
export const routePage = (c, r) => ({
  title: `${r.name}｜來去通霄`, desc: `${r.tagline}。${r.stops.map(s => s.name ?? c.P.get(s.spot).name).join(' → ')}`, share: c.S.get(r.hero).hero, page: 'full', script: 'route.js', data: { route: r.id },
  body: `<div id="app" style="--c:${r.color}"><header class="bar"><a href="${c.link('route/')}" aria-label="重新選路線">‹</a><h1>${esc(r.name)}</h1><a class="swap" href="${c.link('map/')}">看地圖</a></header>
<div id="stage"></div><section class="stop" aria-live="polite"></section></div>`,
});
