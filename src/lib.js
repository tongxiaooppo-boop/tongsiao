// 共用的純函式與常數：瀏覽器、建置、檢查、測試都用這一份。不准碰 DOM，也不准讀檔。
// 投影和 scripts/geo.py 是同一組數字（底圖 1024×1536 像素、北朝上），兩邊要一起改。
export const MW = 1024, MH = 1536, PXKM = 1536 / 20.8;
const LAT0 = 24.4890, LNG0 = 120.7068, KLAT = 110.77, KLNG = 111.32 * Math.cos(LAT0 * Math.PI / 180);
export const xy = (lat, lng) => [MW / 2 + (lng - LNG0) * KLNG * PXKM, MH / 2 - (lat - LAT0) * KLAT * PXKM];

export const KINDS = { food: ['吃的', '#b85c00'], temple: ['廟宇', '#cf3f2c'], sight: ['風景', '#1a7d9b'], farm: ['農場', '#498030'], bike: ['YouBike', '#9a6600'] };
// 沒有專屬圖的地點用這四個小圖示：刀叉、廟、山、葉子
const ICON = { food: 'M7 3v7a2 2 0 0 0 4 0V3M9 3v18M17 21v-7M17 14c-3 0-3-11 0-11z', temple: 'M3 9c4 0 7-2 9-5 2 3 5 5 9 5M6 10v10M18 10v10M3 20h18M10 20v-6h4v6', sight: 'M2 19 9 7l4 7 3-4 6 9z', farm: 'M5 19C4 9 10 4 20 4c0 10-5 16-15 15zM5 19l8-8', bike: 'M5.5 20a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM18.5 20a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5.5 16.5 9 9h6l3.5 7.5M9 9l3 7.5L15 9M7.5 6h3M15 9l-1-3h3' };
export const kindIcon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
export const SPOT_COLOR = '#16404a';
export const MODES = { walk: '走路', bike: '騎車', train: '搭火車', car: '開車' };

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const km = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / PXKM;                // 兩個地點的直線公里數
export const distText = d => d < .975 ? `${Math.max(50, Math.round(d * 20) * 50)} 公尺` : `${d.toFixed(1)} 公里`;
export const navUrl = p => { const t = p.nav || p; return `https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}`; };
/** 地點在 Google 地圖的頁面，營業時間看那裡；source 裡的固定連結 */
export const placeUrl = p => p.source?.find(u => u.includes('google.com/maps?cid='));
/** 火車逛逛的查車次頁：to 是目的站、from 是出發站（台鐵站碼），會先填好 */
export const trainUrl = ({ from, to }) => `https://twtrain.pages.dev/#/train/${to ? `${from ?? '-'}/${to}` : from}`;
/** 解說頁的網址。沿用調研編號的地點換成英文開頭：景08 → spot/s08/ */
export const pageOf = id => `spot/${id.replace(/^[景圖食]/, c => ({ 景: 's', 圖: 't', 食: 'f' })[c])}/`;
export const legKey = (a, b) => `${a}>${b}`;
/** 地點是不是這一站，或這一站可以挑的其中一家 */
export const atStop = (s, id) => s.spot === id || !!s.picks?.some(k => k.id === id);
/** 某地點在哪些路線裡：[{ route, i }]，i 從 0 起算 */
export const routesOf = (routes, id) => routes.map(route => ({ route, i: route.stops.findIndex(s => atStop(s, id)) })).filter(r => r.i >= 0);
/** 離 p 最近的 n 個（不含自己）：[[地點, 公里]] */
export const nearest = (list, p, n) => list.filter(q => q.id !== p.id).map(q => [q, km(p, q)]).sort((a, b) => a[1] - b[1]).slice(0, n);
/** 'M1 2L3 4…Z' → [[1,2],[3,4],…]；只給單一圈的路徑用 */
export const ringOf = d => d.replace(/[MZ]/g, '').split('L').map(s => s.split(' ').map(Number));
/** 點是否在圈內，或離邊界不到 tol 像素（1 像素約 13.5 公尺） */
export function inRing(ring, x, y, tol = 3) {
  let inside = false, near = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[j], dx = bx - ax, dy = by - ay;
    if (ay > y !== by > y && x < dx * (y - ay) / dy + ax) inside = !inside;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    near = Math.min(near, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return inside || near <= tol;
}
/** 名字太長的，在海報和看全鎮的地圖上用短的 */
export const SHORT = { 食06: '雙翔馬卡龍', 食23: '吳媽媽廚房', 食24: '犇牛牛火鍋', 食37: '阿嬤臭豆腐', 食35: '勇咖聚集所', 食45: '庇薯咖啡館', 食16: '李記肉餅', 食17: '福記臭豆腐', 食38: '老杜牛肉麵', 食39: '阿潔饅頭', 食34: '元寶雞蛋糕', 食44: '豆腐乳', 食01: '小倆口冰店', 食05: '佳味赤肉羹', 食27: '郵局前煎餃', 食52: '阿嬷臭豆腐', 食08: '倈呷冰', 食60: '金好吃火雞肉飯', 食61: '鴨香香麵食', 食72: '陳媽媽艾草粿', 食32: '裕芳食品', 食71: '拓荒者飯麵', 食14: '古阿姨小吃', 食11: '導演夢工廠', 食58: '川味牛肉麵', 食57: '老李牛肉麵', 食59: '家鄉包子', 食62: '邱記台越美食', 食83: '菁饌炸物', 食84: '幸福食堂', 食65: '石成便當', 食66: '美華飲食', 景47: '大井確士碑', 景18: '慈雲寺', 圖04: '月牙灣雕塑', 景22: '新生公園', 景21: '海盜船公園', 圖16: '城南有機農場', 圖23: '活力旺採橘園', 景14: '福興自行車道', 圖10: '黃國清古厝', 圖12: '魯國堂', sunset: '日落大道', 景08: '五雲宮' };
