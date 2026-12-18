// 資料檢查和純計算。每條規則都故意改壞一筆，確認檢查程式抓得到
import test from 'node:test'; import assert from 'node:assert/strict';
import { load, check } from '../scripts/check.mjs';
import { xy, ringOf, inRing, nearest, routesOf, navUrl, distText, legKey } from '../src/lib.js';
import { arrange, group, hit } from '../src/app/layout.js';

const good = load(), clone = () => ({ ...structuredClone({ ...good, imgs: null }), imgs: new Set(good.imgs) });
test('現在的資料格式全過', () => assert.deepEqual(check(good).errors, []));

const BREAK = [ // [改壞什麼, 怎麼改, 錯誤訊息要出現的字]
  ['地點 id 重複', d => { d.places[1].id = d.places[0].id; }, /id 和 .* 重複/],
  ['地點名稱重複', d => { d.places[20].name = d.places[21].name; }, /名稱和 .* 重複/],
  ['兩個地點同座標', d => { Object.assign(d.places[21], { lat: d.places[20].lat, lng: d.places[20].lng }); }, /座標和 .* 重複/],
  ['分類寫錯', d => { d.places[0].kind = 'temples'; }, /分類「temples」/],
  ['分類寫成 constructor', d => { d.places[0].kind = 'constructor'; }, /分類「constructor」/],
  ['座標在苗栗市', d => { Object.assign(d.places[0], { lat: 24.5602, lng: 120.8214 }); }, /不在通霄鎮/],
  ['沒有座標', d => { delete d.places[0].lat; }, /不在通霄鎮/],
  ['座標寫成文字', d => { d.places[0].lat = '24.57'; }, /不在通霄鎮/],
  ['圖檔不存在', d => { d.places[0].pic = 'nothing'; }, /找不到圖 nothing/],
  ['查證日期是未來', d => { d.places[0].checked = '2099-01-01'; }, /查證日期/],
  ['景點沒有對應地點', d => { d.places = d.places.filter(p => p.id !== 'cihui'); }, /places.json 沒有這個地點/],
  ['景點簡介太長', d => { d.spots[0].short = '長'.repeat(26); }, /short 要有，25 字內/],
  ['事實沒寫來源', d => { d.spots[0].facts[0].source = ''; }, /facts 每條/],
  ['寫了空話', d => { d.spots[0].intro[0] += '必訪'; }, /空話「必訪」/],
  ['路線站點不存在', d => { d.routes[0].stops[1].spot = 'nowhere'; }, /沒有 nowhere/],
  ['路線少了怎麼去', d => { delete d.routes[0].stops[1].leg; }, /leg 要有 mode/],
  ['挑一家裡的店不存在', d => { d.routes[0].stops[0].picks[1].id = 'nowhere'; }, /picks/],
  ['避開星期寫成 7', d => { d.routes[0].avoid.days = [7]; }, /avoid/],
  ['路段沒有路線用到', d => { d.legs['a>b'] = { mode: 'walk', km: 1, min: 12, d: 'M1 2L3 4' }; }, /沒有路線用到/],
  ['路段交通方式和路線不同', d => { d.legs['salt>qiumao'] = { mode: 'walk', km: 1, min: 12, d: 'M1 2L3 4' }; }, /要重算/],
];
for (const [name, f, re] of BREAK) test(`改壞抓得到：${name}`, () => { const d = clone(); f(d); assert.match(check(d).errors.join('\n'), re); });

test('投影和 scripts/geo.py 相同：拱天宮 530.09, 93.71', () => assert.deepEqual(xy(24.5714321, 120.7092177).map(v => +v.toFixed(2)), [530.09, 93.71]));
test('鎮界判斷：通霄車站在內、苑裡車站在外', () => {
  const r = ringOf(good.map.town); assert.equal(inRing(r, ...xy(24.4914, 120.6783)), true); assert.equal(inRing(r, ...xy(24.4434, 120.6515)), false);
});
test('附近的地點不含自己、由近到遠', () => {
  const ps = [['a', 0], ['b', 30], ['c', 10], ['d', 20]].map(([id, x]) => ({ id, x, y: 0 })); assert.deepEqual(nearest(ps, ps[0], 2).map(([p]) => p.id), ['c', 'd']);
});
test('慈惠宮在老街第 2 站；挑一家的賴家煎包算第 1 站', () => { const at = id => routesOf(good.routes, id).map(({ route, i }) => [route.id, i]); assert.deepEqual(at('cihui'), [['street', 1]]); assert.deepEqual(at('食48'), [['street', 0]]); });
test('三條路線的站點和順序，和火車逛逛的通霄一日遊相同', () => assert.deepEqual(Object.fromEntries(good.routes.map(r => [r.id, r.stops.map(s => s.name ?? good.places.find(p => p.id === s.spot).name).join('→')])), {
  street: '水煎包→慈惠宮→明芳珍餅行→午餐→燈籠牆、日式老屋、通霄神社→虎頭山→念清居咖啡', farm: '飛牛牧場→上田咖啡', mazu: '白沙屯車站→拱天宮、集市→午餐→臺鹽觀光園區→秋茂園→新埔車站' }));
test('有另外的導航座標時，導航用那一個', () => assert.ok(navUrl({ lat: 1, lng: 2, nav: { lat: 3, lng: 4 } }).endsWith('destination=3,4')));
test('距離文字：380 公尺寫 400 公尺，2.14 公里寫 2.1 公里', () => { assert.equal(distText(.38), '400 公尺'); assert.equal(distText(2.14), '2.1 公里'); assert.equal(legKey('a', 'b'), 'a>b'); });
test('三個點近的併一組、遠的自己一組', () => assert.deepEqual(group([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 500, y: 0 }], 1, 44).map(g => g.length), [2, 1]));
test('兩個景點靠很近，貼紙不疊在一起', () => {
  const { boxes } = arrange([{ id: 'a', x: 500, y: 700 }, { id: 'b', x: 505, y: 703 }], 1, 100); assert.equal(hit(boxes[0], boxes[1]), false);
});
