/* Re:af トップ デザイン案（2026/12/28）— 3 案共通の動き。依存ライブラリなし。
   Hero（#hv）には触れない。ヘッダー・ハンバーガー・固定ボタンは assets/js/main.js がそのまま担当する。
   ① [data-r]       … スクロールで 1 回だけ入る（IntersectionObserver）
   ② [data-hs]      … 横スクロール（scroll-snap）の前へ／次へボタン
   ③ [data-pin]     … 縦スクロールで横に送る区間（PC かつ動きを減らす設定でないときだけ。他は素の横スワイプ）
   ④ [data-flow]    … 案B：ページ左の「水の道」を、読んだところまで描く
   動きを減らす設定（prefers-reduced-motion: reduce）では ①③④ を止め、最初から全部見せる */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ① 入る動き */
  if (!reduce && 'IntersectionObserver' in window) {
    root.classList.add('rv');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });
    document.querySelectorAll('[data-r]').forEach(function (el) {
      var d = el.getAttribute('data-d');
      if (d) { el.style.setProperty('--d', (Number(d) * 0.08) + 's'); }
      io.observe(el);
    });
  }

  /* ② 横スクロールのボタン */
  document.querySelectorAll('[data-hs]').forEach(function (box) {
    var track = box.querySelector('[data-hs-track]');
    var btns = box.querySelectorAll('[data-hs-btn]');
    if (!track) { return; }
    var sync = function () {
      var max = track.scrollWidth - track.clientWidth - 2;
      btns.forEach(function (b) {
        var dir = Number(b.getAttribute('data-hs-btn'));
        b.disabled = dir < 0 ? track.scrollLeft <= 2 : track.scrollLeft >= max;
      });
    };
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var item = track.firstElementChild;
        var step = item ? item.getBoundingClientRect().width : track.clientWidth * 0.8;
        track.scrollBy({ left: step * Number(b.getAttribute('data-hs-btn')), behavior: reduce ? 'auto' : 'smooth' });
      });
    });
    track.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    sync();
  });

  /* ③ 縦スクロールで横に送る（sticky＋translateX。GSAP の pin の代わり） */
  var pins = Array.prototype.slice.call(document.querySelectorAll('[data-pin]'));
  var wide = window.matchMedia('(min-width: 1024px)');
  function setupPins() {
    pins.forEach(function (sec) {
      var track = sec.querySelector('[data-pin-track]');
      if (!track) { return; }
      var on = wide.matches && !reduce;
      sec.classList.toggle('is-pinned', on);
      if (!on) { sec.style.height = ''; track.style.transform = ''; return; }
      var dist = Math.max(0, track.scrollWidth - window.innerWidth);
      sec.dataset.dist = dist;
      sec.style.height = (dist + window.innerHeight) + 'px';
    });
    tickPins();
  }
  function tickPins() {
    pins.forEach(function (sec) {
      if (!sec.classList.contains('is-pinned')) { return; }
      var track = sec.querySelector('[data-pin-track]');
      var dist = Number(sec.dataset.dist || 0);
      var r = sec.getBoundingClientRect();
      var p = dist > 0 ? Math.min(1, Math.max(0, -r.top / dist)) : 0;
      track.style.transform = 'translate3d(' + (-p * dist) + 'px,0,0)';
      sec.style.setProperty('--p', p.toFixed(4));
    });
  }

  /* ④ 水の道（案B） */
  var flow = document.querySelector('[data-flow]');
  var flowFrom = document.querySelector('[data-flow-from]');
  function tickFlow() {
    if (!flow || reduce) { return; }
    var start = flowFrom ? flowFrom.getBoundingClientRect().top + window.scrollY : 0;
    var end = document.documentElement.scrollHeight - window.innerHeight;
    var p = (window.scrollY + window.innerHeight * 0.6 - start) / Math.max(1, end - start + window.innerHeight * 0.6);
    flow.style.setProperty('--flow', Math.min(1, Math.max(0, p)).toFixed(4));
  }

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) { return; }
    ticking = true;
    window.requestAnimationFrame(function () { ticking = false; tickPins(); tickFlow(); });
  }, { passive: true });
  window.addEventListener('resize', setupPins);
  if (wide.addEventListener) { wide.addEventListener('change', setupPins); }
  window.addEventListener('load', setupPins);
  setupPins();
  tickFlow();
})();
