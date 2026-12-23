// 電腦打開＝畫面中間一個手機框（照 D:/ok/twmap/web/desk.js），框裡用 iframe 載入同一頁加 ?app=1；手機、平板完全不變。
// 放在 <head> 用一般 script 載入，才會在畫面出現之前決定；套框時 html 有 desk，shell.js 就不載入該頁自己的程式。
(() => {
  const q = new URLSearchParams(location.search);
  if (window.top !== window) {
    document.documentElement.classList.add('in-desk');   // 框裡不顯示捲軸，滾輪照樣能捲
    // 橫排的分類按鈕：滑鼠滾輪改成左右捲
    addEventListener('wheel', e => { const r = e.target.closest?.('.chips'); if (r && !e.deltaX && r.scrollWidth > r.clientWidth) { r.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  }
  if (window.top !== window || q.has('app') || !matchMedia('(pointer: fine)').matches || innerWidth < 700) return;
  q.set('app', '1'); document.documentElement.classList.add('desk');
  addEventListener('DOMContentLoaded', () => {
    const f = document.createElement('iframe'), wrap = document.createElement('div');
    f.className = 'desk-phone'; f.title = '通霄旅遊地圖'; f.src = `${location.pathname}?${q}${location.hash}`;
    // 框裡換頁或換小卡，外層的網址和標題跟著換，重新整理、複製網址都是同一個畫面
    f.addEventListener('load', () => {
      try {
        const w = f.contentWindow, h = w.history, replace = h.replaceState;
        const sync = () => {
          const s = new URLSearchParams(w.location.search); s.delete('app');
          history.replaceState(null, '', w.location.pathname + (s.size ? '?' + s : '') + w.location.hash); document.title = w.document.title;
        };
        h.replaceState = (...a) => { replace.apply(h, a); sync(); };   // setHash 用 replaceState，不會觸發 hashchange
        w.addEventListener('hashchange', sync); sync();
      } catch { /* 框裡開了別的網站，不同步 */ }
    });
    wrap.className = 'desk-wrap'; wrap.append(f); document.body.replaceChildren(wrap);
  });
})();
