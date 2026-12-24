import { esc } from '../lib.js';
/** 每一頁的外框。v = { title, desc, share?: 圖代號, page: body 的 class, script?: app/ 裡的檔名, data?: {…}, body } */
export function shell(c, v) {
  const data = Object.entries(v.data || {}).map(([k, x]) => ` data-${k}="${esc(x)}"`).join('');
  const og = c.site ? `<meta property="og:url" content="${new URL(c.url, c.site).href}">${v.share ? `<meta property="og:image" content="${new URL(`img/${v.share}.webp`, c.site).href}">` : ''}` : '';
  return `<!doctype html>
<html lang="zh-Hant" data-root="${c.root}" data-index="${c.index}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${c.trial ? '<meta name="robots" content="noindex">\n' : ''}<title>${esc(v.title)}</title>
<meta name="description" content="${esc(v.desc)}">
<meta property="og:type" content="website"><meta property="og:locale" content="zh_TW"><meta property="og:title" content="${esc(v.title)}"><meta property="og:description" content="${esc(v.desc)}">${og}
<link href="https://fonts.googleapis.com/css2?family=Huninn&display=swap" rel="stylesheet">
<link rel="icon" type="image/png" sizes="64x64" href="${c.root}icons/icon-64.png"><link rel="apple-touch-icon" href="${c.root}icons/icon-180.png"><link rel="manifest" href="${c.root}manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="來去通霄">
<link href="${c.root}style.css" rel="stylesheet">
<script src="${c.root}app/desk.js"></script>${v.script ? `<link rel="modulepreload" href="${c.root}app/${v.script}">` : ''}
</head>
<body class="${v.page}"${data}>
${v.body}
${v.script ? `<script type="module">document.documentElement.classList.contains('desk') || import('${c.root}app/${v.script}')</script>` : ''}
</body>
</html>
`;
}
export const OSM = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap 貢獻者</a>';
