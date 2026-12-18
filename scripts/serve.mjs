// 看 dist/：npm run dev。測試也用 serve()
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
export function serve(port = 0, host = '127.0.0.1') {
  const srv = http.createServer((q, r) => {
    let u; try { u = decodeURIComponent(q.url.split('?')[0]); } catch { r.writeHead(400).end(); return; }
    const f = path.join(dist, u.endsWith('/') ? u + 'index.html' : u); if (!f.startsWith(dist + path.sep)) { r.writeHead(404).end(); return; }
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'text/plain', 'cache-control': 'no-store' }); r.end(b); });
  });
  return new Promise((ok, no) => srv.once('error', no).listen(port, host, () => ok({ url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() })));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await serve(5180, '0.0.0.0'); console.log('電腦：', url);
  for (const a of Object.values(os.networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal) console.log('同一個 Wi-Fi 的手機：', `http://${a.address}:5180/`);
}
