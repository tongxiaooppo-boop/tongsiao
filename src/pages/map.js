// 首頁就是這一頁（使用者 12-12 指定）：進來直接看全鎮，右上角小圖示切到路線
const ROUTE_ICON = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="5.5" r="2.5"/><path d="M8 18.5h8a3.2 3.2 0 0 0 0-6.5H8a3.2 3.2 0 0 1 0-6.5h8"/></svg>';
export const mapPage = c => ({
  title: '來去通霄｜通霄旅遊地圖', desc: '通霄的廟、老街、夕陽和牧場，都在一張手繪地圖上。點景點看介紹，按一下就導航。', share: 'gongtian', page: 'full', script: 'explore.js',
  body: `<div id="app"><header class="bar top"><h1><button type="button" id="home" aria-label="來去通霄，回到全鎮">來去通霄${c.trial ? '<small>試用版，資料核對中</small>' : ''}</button></h1><a class="swap icon" href="${c.link('route/')}" aria-label="選路線">${ROUTE_ICON}<span>路線</span></a></header>
<div id="stage"></div><section id="sheet" aria-live="polite" hidden></section></div>`,
});
