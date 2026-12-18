// 比對重查結果：node scripts/locate.mjs --places .cache/q.tsv 之後跑 node scripts/compare.mjs .cache/q.tsv
// 只列有問題的：沒查到、不在通霄鎮、歇業、位置差 50 公尺以上、地址門牌不同、名稱對不上。名稱對不上要人看，常只是寫法不同。
import fs from 'node:fs';
import { km, xy } from '../src/lib.js';
const places = JSON.parse(fs.readFileSync(new URL('../data/places.json', import.meta.url), 'utf8'));
const rows = new Map(fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean).map(l => { const c = l.split('\t'); return [c[0], c]; }));
const clean = s => s.replace(/（.*?）|\(.*?\)|通霄|白沙屯|苗栗|[\s·・,，]/g, '').replaceAll('臺', '台').replaceAll('嬷', '嬤');
const no = s => (s.match(/[\d之-]+(?=\s*號)/g) ?? []).pop()?.replaceAll('之', '-');
let bad = 0;
for (const p of places) {
  const r = rows.get(p.id), why = [];
  if (!r?.[2]) why.push('沒查到'); else {
    const [, , name, status, , addr, lat, lng] = r, at = (a, b) => { const [x, y] = xy(+a, +b); return { x, y }; }, d = Math.round(km(at(p.lat, p.lng), at(lat, lng)) * 1000);
    if (/歇業|暫停|暫時/.test(status)) why.push(status);
    if (addr.trim() && /[鄉鎮市區]/.test(addr) && !addr.includes('通霄鎮')) why.push('不在通霄鎮');
    if (!lat) why.push('沒有座標'); else if (d > 50) why.push(`位置差 ${d} 公尺`);
    if (no(p.addr) && no(addr) && no(p.addr) !== no(addr)) why.push('門牌不同');
    const a = clean(p.name), b = clean(name); let hit = 0; for (const c of new Set(a)) if (b.includes(c)) hit++;
    if (hit < new Set(a).size * .6) why.push('名稱對不上');
  }
  if (why.length) { bad++; console.log(`${p.id} ${p.name}：${why.join('、')}｜查到 ${r?.[2] ?? ''}｜${r?.[5]?.trim() ?? ''}｜${r?.[6] ?? ''},${r?.[7] ?? ''}`); }
}
console.log(`查 ${rows.size} 筆，要看的 ${bad} 筆`);
