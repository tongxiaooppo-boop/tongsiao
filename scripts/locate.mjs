// 由 D:/ok/tools/gmap/gmap.mjs 改來，輸出多五欄：緯度、經度、類型、評論數、固定連結。
// node scripts/locate.mjs --places 輸出.tsv ＝ 用「名稱＋地址」重查 data/places.json 全部地點（每季一次），再跑 node scripts/compare.mjs 輸出.tsv 看有變的。
// 查 Google 地圖的營業狀態與時間（無頭 Chrome，不登入、不用 API）。說明見同資料夾 README.md。
import fs from 'node:fs';
import { spawn } from 'node:child_process';
const args = process.argv.slice(2);
if (!args.length) { console.log('用法：node gmap.mjs "地點" ["地點2" …]　或　node gmap.mjs --list 清單.tsv 輸出.tsv'); process.exit(1); }
const placesMode = args[0] === '--places', listMode = args[0] === '--list';
const out = placesMode ? args[1] : listMode ? args[2] : null;
const lines = placesMode ? JSON.parse(fs.readFileSync(new URL('../data/places.json', import.meta.url), 'utf8')).map((p) => `${p.id}\t${p.name} ${p.addr || '苗栗縣通霄鎮'}`) : listMode ? fs.readFileSync(args[1], 'utf8').split(/\r?\n/) : args.map((q) => `-\t${q}`);
const PORT = 20000 + (process.pid % 20000);
const profile = `D:/ok/tongxiao/.cache/profile-${process.pid}`;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--lang=zh-TW', '--window-size=1200,1600', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 30 && !target; i++) { await sleep(500); try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page'); } catch {} }
if (!target) { console.log('Chrome 沒有啟動'); chrome.kill(); process.exit(1); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let seq = 0; const wait = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m.result); wait.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { const id = ++seq; wait.set(id, r); ws.send(JSON.stringify({ id, method, params })); setTimeout(() => { if (wait.has(id)) { wait.delete(id); r(undefined); } }, 15000); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true }))?.result?.value;
const READ = `(() => {
  const h = [...document.querySelectorAll('h1')].map(x => x.textContent.trim()).filter(Boolean);
  const days = [...new Set([...document.querySelectorAll('[aria-label*="複製營業時間"]')].map(x => x.getAttribute('aria-label').replace(/, 複製營業時間/, '')))];
  const main = [...document.querySelectorAll('[role=main]')].map(x => x.innerText).join('\\n');
  const st = (main.match(/(永久歇業|暫停營業|暫時關閉|24 小時營業|營業中[^\\n]*|已打烊[^\\n]*|休息[^\\n]*|即將[^\\n]*)/) || [''])[0];
  const addr = (document.querySelector('[data-item-id=address]')?.getAttribute('aria-label') || '').replace('地址: ', '');
  const first = document.querySelector('a[href*="/maps/place/"]')?.href || '';
  const cat = document.querySelector('button[jsaction*="category"]')?.textContent.trim() || '';
  const n = (main.match(/\\((\\d[\\d,]*)\\)/) || ['', ''])[1];
  return { cat, n, url: location.href, place: location.href.includes('/maps/place/'), h: h[0] || '', days, st, addr, first, len: main.length };
})()`;
const BTN = `(() => { const b = document.querySelector('[jsaction*="openhours"][role=button]'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const c = b.getBoundingClientRect(); return { x: c.x + c.width / 2, y: c.y + c.height / 2 } })()`;
const done = new Set(out && fs.existsSync(out) ? fs.readFileSync(out, 'utf8').split('\n').map((l) => l.split('\t').slice(0, 2).join('\t')) : []);
const short = (d) => d.replace('星期', '').replace(/、/, ' ').replace(/ 到 /g, '-');
for (const line of lines) {
  if (!line.includes('\t') || done.has(line)) continue;
  const [route, q] = line.split('\t');
  await send('Page.navigate', { url: 'https://www.google.com/maps/search/' + encodeURIComponent(q) + '?hl=zh-TW' });
  let r;
  const poll = async () => { for (let i = 0; i < 14; i++) { await sleep(700); r = await ev(READ); if (r?.url.includes('/sorry/')) break; if (r && ((r.place && r.h && (r.days.length || r.addr)) || (!r.place && r.first))) break; } };
  await poll();
  if (r?.url.includes('/sorry/')) { console.log('BLOCKED，停止'); break; }
  let pick = '';
  if (r && !r.place && r.first) { pick = '(多筆取第一)'; await send('Page.navigate', { url: r.first }); await sleep(800); await poll(); }
  await sleep(600);
  const pos = await ev(BTN);
  if (pos) {
    await sleep(300);
    const p = (await ev(BTN)) || pos;
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await sleep(1200);
  }
  r = (await ev(READ)) || r || { h: '', st: '', days: [], addr: '' };
  const days = r.days.map(short).join('; ');
  const href = decodeURIComponent((await ev('location.href')) || '');
  const c = [...href.matchAll(/!3d(-?[\d.]+)!4d(-?[\d.]+)/g)].pop() || ['', '', ''];
  const hex = [...href.matchAll(/!1s0x[\da-f]+:(0x[\da-f]+)/g)].pop()?.[1];
  const link = hex ? `https://www.google.com/maps?cid=${BigInt(hex)}` : '';
  if (out) fs.appendFileSync(out, [route, q, r.h + pick, r.st, days, r.addr, c[1], c[2], r.cat, r.n, link].join('\t') + '\n');
  else console.log(`${q}\n  找到：${r.h || '（沒找到）'}${pick}\n  狀態：${r.st}\n  時間：${days}\n  地址：${r.addr}`);
  await sleep(1500);
}
await send('Browser.close');
ws.close(); chrome.kill();
for (let i = 0; i < 10; i++) { try { fs.rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(500); } }
console.log('done');
