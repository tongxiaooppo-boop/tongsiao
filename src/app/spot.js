// 解說頁的返回鍵：從地圖或路線來的就回到原本那個畫面；直接打開網址的照連結回地圖
const a = document.querySelector('.back'), from = document.referrer && new URL(document.referrer);
const m = from && from.origin === location.origin && history.length > 1 && from.pathname.match(/\/(map|route\/[a-z]+)\/(index\.html)?$/);
if (m) { if (m[1] !== 'map') a.textContent = '‹ 回路線'; a.onclick = e => { e.preventDefault(); history.back(); }; }
