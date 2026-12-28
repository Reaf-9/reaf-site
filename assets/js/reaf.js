/* Re:af サイト共通の動き（2026/12/29 creative。design/design.js の ①② を正式版にしたもの）。依存ライブラリなし。
   Hero（#hv）には触れない。ヘッダー・ハンバーガー・固定ボタン・お問い合わせの種別は assets/js/main.js が担当する。
   ① [data-r]  … スクロールで 1 回だけ入る（IntersectionObserver）
   ② [data-hs] … 横スクロール（scroll-snap）の前へ／次へボタン
   動きを減らす設定（prefers-reduced-motion: reduce）では ① を止め、最初から全部見せる */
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

})();
