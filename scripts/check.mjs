// 資料檢查：npm run check ＝ 格式（錯誤才失敗，待辦只列數量）；npm run check -- --todo ＝ 列出每一筆待辦；
// npm run check -- --strict ＝ 待辦也算失敗（上線前要過）；--strict=places 只嚴格看地點（階段 2）、--strict=legs 只看路線線條（階段 4）
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { KINDS, MODES, xy, ringOf, inRing, legKey } from '../src/lib.js';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function load() {
  const j = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f + '.json'), 'utf8'));
  return { places: j('places'), spots: j('spots'), guides: j('guides'), bikes: j('bikes'), routes: j('routes'), legs: j('legs'), map: j('map'), imgs: new Set(fs.readdirSync(path.join(ROOT, 'src/img'))) };
}

/** 回傳 { errors: [文字], todos: [{ group: 'places'|'spots'|'routes'|'legs', msg }] } */
export function check({ places, spots, guides, bikes, routes, legs, map, imgs }) {
  const errors = [], todos = [], today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
  const need = (ok, msg) => { if (!ok) errors.push(msg); return ok; }, todo = (group, bad, msg) => { if (bad) todos.push({ group, msg }); };
  const text = v => typeof v === 'string' && v.trim() !== '', date = v => /^\d{4}-\d\d-\d\d$/.test(v) && v <= today, img = f => imgs.has(f + '.webp');
  const ring = ringOf(map.town), inTown = p => Number.isFinite(p?.lat) && Number.isFinite(p?.lng) && inRing(ring, ...xy(p.lat, p.lng));
  const dup = (list, f, name) => { const seen = new Map(); for (const x of list) { const k = f(x); need(!seen.has(k), `${x.id} ${name}和 ${seen.get(k)} 重複`); seen.set(k, x.id); } };
  const spotIds = new Set(spots.map(s => s.id)), placeOf = new Map(places.map(p => [p.id, p]));

  dup(places, p => p.id, 'id '); dup(places, p => p.name, '名稱'); dup(places, p => `${p.lat},${p.lng}`, '座標');
  for (const p of places) {
    const n = `地點 ${p.id} ${p.name}`;
    need(/^[^\s/#?=>]+$/.test(p.id ?? ''), `${n}：id 不能空白，也不能有 / # ? = >`); need(text(p.name), `${n}：沒有名稱`);
    need(Object.hasOwn(KINDS, p.kind) && p.kind !== 'bike', `${n}：分類「${p.kind}」不在 ${Object.keys(KINDS)}`); need(inTown(p), `${n}：座標不在通霄鎮 ${p.lat},${p.lng}`);
    need(typeof p.addr === 'string' && typeof p.desc === 'string', `${n}：addr、desc 要是文字`);
    need(p.tag === undefined || text(p.tag), `${n}：tag 不能是空的`); need(p.pic === null || (text(p.pic) && img(p.pic + '-s') && img(p.pic + '-c')), `${n}：找不到圖 ${p.pic}-s／-c.webp`);
    need(Array.isArray(p.source), `${n}：source 要是陣列`); need(p.checked === null || date(p.checked), `${n}：查證日期格式不對 ${p.checked}`);
    const spot = spotIds.has(p.id); if (spot) { need(p.desc === '', `${n}：有解說頁的地點，簡介只寫在 spots.json`); need(p.pic, `${n}：有解說頁就要有圖`); }
    todo('places', p.checked === null, `${n}：還沒核對`); todo('places', !text(p.addr), `${n}：缺地址`);
    if (!spot) { todo('places', !text(p.desc), `${n}：缺特色`); todo('places', !p.source?.length, `${n}：缺來源`); }
  }

  for (const b of bikes) need(/^yb\d\d$/.test(b.id) && text(b.name) && b.kind === 'bike' && text(b.desc) && inTown(b), `YouBike ${b.id} ${b.name}：欄位不對或不在通霄鎮`);   // 來源：YouBike 官方站點清單
  dup(bikes, b => b.id, 'YouBike id ');

  dup(spots, s => s.id, 'id ');
  for (const s of spots) {
    const n = `景點 ${s.id}`;
    need(/^[a-z]+$/.test(s.id), `${n}：id 要當網址，只能用小寫英文`); need(placeOf.has(s.id), `${n}：places.json 沒有這個地點`);
    need(text(s.tag), `${n}：缺 tag`); need(Number.isFinite(s.showAt), `${n}：缺 showAt`);
    need(text(s.short) && s.short.length <= 25, `${n}：short 要有，25 字內`); need(s.alert === undefined || text(s.alert), `${n}：alert 不能是空的`);
    need(Array.isArray(s.intro) && s.intro.length && s.intro.every(text), `${n}：缺 intro`);
    need(s.highlights?.length === 3 && s.highlights.every(h => text(h) && h.length <= 25), `${n}：highlights 要 3 條，每條 25 字內`);
    need(s.facts?.length && s.facts.every(f => text(f.k) && text(f.v) && text(f.source) && date(f.checked)), `${n}：facts 每條都要有 k、v、source、checked`);
    for (const w of ['必訪', '絕美', '秘境', '打卡']) need(!JSON.stringify(s).includes(w), `${n}：有空話「${w}」`);
    need(text(s.hero) && img(s.hero), `${n}：找不到大圖 ${s.hero}.webp`); for (const k of s.pics ?? [0]) need(img(k), `${n}：找不到圖 ${k}.webp`);
    need(!s.nav || inTown(s.nav), `${n}：nav 座標不在通霄鎮`);
    if (need(Array.isArray(s.todo), `${n}：缺 todo（沒有就寫 []）`)) for (const t of s.todo) todo('spots', true, `${n}：${t}`);
  }

  // guides.json：其他地點的解說。資料少，所以只要求介紹和來源；簡介用 places.json 的 desc
  dup(guides, g => g.id, '解說 id ');
  for (const g of guides) {
    const n = `解說 ${g.id} ${placeOf.get(g.id)?.name}`;
    need(placeOf.has(g.id) && !spotIds.has(g.id), `${n}：places.json 要有這個地點，而且不在 spots.json`); need(text(g.tag) && g.tag.length <= 8, `${n}：tag 要有，8 字內`);
    need(Array.isArray(g.intro) && g.intro.length && g.intro.every(text), `${n}：缺 intro`); need(Array.isArray(g.highlights) && g.highlights.length <= 3 && g.highlights.every(h => text(h) && h.length <= 25), `${n}：highlights 最多 3 條，每條 25 字內`);
    need(Array.isArray(g.facts) && g.facts.every(f => text(f.k) && text(f.v) && text(f.source) && date(f.checked)), `${n}：facts 每條都要有 k、v、source、checked`);
    need(g.sources?.length && g.sources.every(u => /^https?:/.test(u)), `${n}：缺 sources`); need(date(g.checked), `${n}：查證日期格式不對`);
    for (const w of ['必訪', '絕美', '秘境', '打卡', '必吃']) need(!JSON.stringify([g.intro, g.highlights]).includes(w), `${n}：有空話「${w}」`);
  }

  dup(routes, r => r.id, 'id '); const keys = new Map();
  for (const r of routes) {
    const n = `路線 ${r.id}`, st = r.stops ?? [];
    need(/^[a-z]+$/.test(r.id), `${n}：id 只能用小寫英文`); need(text(r.name) && text(r.tagline), `${n}：缺 name 或 tagline`); need(/^#[0-9a-f]{6}$/.test(r.color), `${n}：color 格式不對`);
    need(imgs.has(r.hero + '-s.webp'), `${n}：找不到圖 ${r.hero}-s.webp`); need(text(r.avoid?.say) && r.avoid.days?.every(d => Number.isInteger(d) && d >= 0 && d <= 6), `${n}：avoid 要有 days（0 是週日）和 say`);
    need(st.length >= 2 && new Set(st.map(s => s.spot)).size === st.length, `${n}：至少 2 站，不能重複`);
    st.forEach((s, i) => {
      need(placeOf.has(s.spot), `${n} 第 ${i + 1} 站：places.json 沒有 ${s.spot}`); need(img(placeOf.get(s.spot)?.pic + '-s'), `${n} 第 ${i + 1} 站：${s.spot} 沒有圖`); need(!s.leg?.via || placeOf.has(s.leg.via), `${n} 第 ${i + 1} 站：places.json 沒有 ${s.leg?.via}`);
      need(!s.picks || (text(s.name) && s.picks.length >= 2 && s.picks[0].id === s.spot && s.picks.every(k => placeOf.has(k.id) && text(k.say))), `${n} 第 ${i + 1} 站：picks 至少 2 家、第一家要和 spot 相同，並且要有 name`);
      if (!i) return need(!s.leg, `${n}：第 1 站不能有 leg`);
      need(Object.hasOwn(MODES, s.leg?.mode ?? '') && text(s.leg?.say), `${n} 第 ${i + 1} 站：leg 要有 mode（${Object.keys(MODES)}）和 say`); keys.set(legKey(st[i - 1].spot, s.spot), s.leg?.mode);
    });
    need(r.train?.length && r.train.every(t => text(t.say) && /^\d{4}$/.test(t.to ?? t.from)), `${n}：train 要有 say 和四碼站碼`);
    if (need(Array.isArray(r.todo), `${n}：缺 todo（沒有就寫 []）`)) for (const t of r.todo) todo('routes', true, `${n}：${t}`);
  }

  for (const [k, l] of Object.entries(legs)) {
    need(keys.has(k), `路段 ${k}：沒有路線用到`); need(l.mode === keys.get(k), `路段 ${k}：mode 和 routes.json 不同，要重算`);
    need(l.km > 0 && l.min > 0 && /^M[-\d. ]+(L[-\d. ]+)+$/.test(l.d), `路段 ${k}：要有 km、min、d`);
  }
  for (const k of keys.keys()) todo('legs', !legs[k], `路段 ${k}：還沒算實際路線`);
  return { errors, todos };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = load(), { errors, todos } = check(data), arg = process.argv.slice(2), st = arg.find(a => a.startsWith('--strict'));
  const only = st?.split('=')[1], groups = ['places', 'spots', 'routes', 'legs'];
  if (only && !groups.includes(only)) { console.log(`--strict= 只能接 ${groups}`); process.exit(2); }
  const hard = st ? todos.filter(t => !only || t.group === only) : [];
  for (const e of errors) console.log('錯誤', e); for (const t of arg.includes('--todo') ? todos : hard) console.log('待辦', t.msg);
  console.log(`地點 ${data.places.length}、景點 ${data.spots.length}、路線 ${data.routes.length}、路段 ${Object.keys(data.legs).length}`);
  console.log('待辦 ' + groups.map(g => `${g} ${todos.filter(t => t.group === g).length}`).join('、'));
  const bad = errors.length + hard.length; console.log(bad ? `FAIL ${bad} 個問題` : 'PASS'); process.exit(bad ? 1 : 0);
}
