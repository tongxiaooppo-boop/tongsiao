// 瀏覽器端各頁共用的小零件
import { navUrl, esc } from '../lib.js'; import { BIKES, PLACES, SPOTS } from '../data.js';
const { root, index } = document.documentElement.dataset;
export const $ = s => document.querySelector(s);
/** 站內連結一律走這裡：link('map/', '#gongtian') */
export const link = (p = '', hash = '') => root + p + index + hash;
export const img = n => `${root}img/${n}.webp`;
export const P = new Map([...PLACES, ...BIKES].map(p => [p.id, p])), S = new Map(SPOTS.map(s => [s.id, s]));
export const navA = (p, main = true) => `<a ${main ? 'class="main" ' : ''}href="${esc(navUrl(p))}" target="_blank" rel="noopener">導航</a>`;
/** 景點貼紙；w 是寬度像素 */
export const sticker = (p, w) => `<span style="--w:${w}px"><img src="${img(p.pic + '-s')}" alt=""><em>${esc(p.name)}</em></span>`;
/** 網址 # 後面的內容；同一頁換狀態用 setHash，不會多出一堆「上一頁」 */
export const getHash = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };
export const setHash = h => history.replaceState(null, '', h ? '#' + encodeURIComponent(h) : location.pathname + location.search);
export function mapTools(m) {
  const d = document.createElement('div'); d.className = 'zoom';
  d.innerHTML = '<button type="button" aria-label="放大">+</button><button type="button" aria-label="縮小">−</button>';
  d.firstChild.onclick = () => m.fly(m.x, m.y, m.s * 1.8, 0, 300); d.lastChild.onclick = () => m.fly(m.x, m.y, m.s / 1.8, 0, 300);
  m.el.append(d); m.el.insertAdjacentHTML('beforeend', '<div class="credit">© OpenStreetMap 貢獻者</div>');
}
