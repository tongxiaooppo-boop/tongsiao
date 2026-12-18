// 路線每一段沿實際道路的線條、公里、分鐘 → data/legs.json。改了 routes.json 的站或交通方式就重跑：node scripts/legs.mjs
// 道路資料 OpenStreetMap，路線服務 routing.openstreetmap.de。leg.min 是使用者給的分鐘數，有寫就用它；leg.via 是中途要經過的地點 id（例如先回車站借車）
import fs from 'node:fs'; import { load } from './check.mjs'; import { xy, legKey } from '../src/lib.js';
const { places, spots, routes } = load(), P = new Map(places.map(p => [p.id, { ...p, ...spots.find(s => s.id === p.id)?.nav }])), out = {};
const PROFILE = { walk: 'foot', bike: 'bike', car: 'car' };
const px = ([lng, lat]) => xy(lat, lng).map(v => +v.toFixed(2)).join(' ');
for (const r of routes) for (let i = 1; i < r.stops.length; i++) {
  const { spot, leg } = r.stops[i], from = r.stops[i - 1].spot, pts = [from, leg.via, spot].filter(Boolean).map(id => P.get(id));
  const u = `https://routing.openstreetmap.de/routed-${PROFILE[leg.mode]}/route/v1/driving/${pts.map(p => `${p.lng},${p.lat}`).join(';')}?overview=full&geometries=geojson`;
  const j = await (await fetch(u)).json(); if (j.code !== 'Ok') throw new Error(`${from}>${spot}：${j.code}`);
  const t = j.routes[0], a = places.find(p => p.id === from), b = places.find(p => p.id === spot);
  const line = [[a.lng, a.lat], ...t.geometry.coordinates, [b.lng, b.lat]].map(px).filter((v, n, all) => v !== all[n - 1]);
  out[legKey(from, spot)] = { mode: leg.mode, km: +(t.distance / 1000).toFixed(2), min: leg.min ?? Math.max(1, Math.round(t.duration / 60)), d: 'M' + line.join('L') };
  console.log(a.name, '→', b.name, leg.mode, `${Math.round(t.distance)} 公尺`, `${(t.duration / 60).toFixed(1)} 分`, '離路', j.waypoints.map(w => Math.round(w.distance)).join('、'), '公尺，', line.length, '點');
  await new Promise(f => setTimeout(f, 1100));
}
fs.writeFileSync(new URL('../data/legs.json', import.meta.url), '{\n' + Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n') + '\n}\n');
