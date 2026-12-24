// 照抄坐火車逛逛 D:/ok/train/src/web/install.ts（安裝一律用這一套，改步驟兩邊一起改）。「安裝到手機」說明頁（install.html）：分頁切換、自動選手機和瀏覽器。這一站不做離線，沒有「下載」分頁。
// 步驟依 Apple、Google 官方說明（2026-12-16 核對），改文字在 install.html。
const TABS = ['ios', 'and'];
const ua = navigator.userAgent;
const $ = id => document.getElementById(id);
const all = sel => document.querySelectorAll(sel);

function show(tab) {
  for (const t of TABS) {
    $(t).hidden = t !== tab;
    $(`t-${t}`).setAttribute('aria-selected', String(t === tab));
  }
}

function browser(chrome) {
  all('.saf').forEach((e) => { e.hidden = chrome; });
  all('.chr').forEach((e) => { e.hidden = !chrome; });
  $('t-saf').setAttribute('aria-selected', String(!chrome));
  $('t-chr').setAttribute('aria-selected', String(chrome));
}

for (const t of TABS) $(`t-${t}`).addEventListener('click', () => show(t));
$('t-saf').addEventListener('click', () => browser(false));
$('t-chr').addEventListener('click', () => browser(true));
browser(/CriOS/.test(ua)); // iPhone 的 Chrome
show(/Android/i.test(ua) ? 'and' : 'ios');
$('inapp').hidden = !/\bLine\/|FBAN|FBAV|FB_IAB|Instagram/.test(ua);

// 安卓 Chrome 支援時，給一顆直接安裝的按鈕
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  const btn = $('install');
  btn.hidden = false;
  btn.onclick = () => {
    btn.hidden = true;
    e.prompt();
  };
});
