/* Re:af corporate site — main.js
   ①ヘッダーのスクロール時背景切替 ②スマホのハンバーガー ③社名横スクロールの停止（タップ）
   ④スクロールでふわっと入る ⑤固定ボタン ⑥横スクロールの前へ／次へ ⑦お問い合わせの種別（?type=）
   ④〜⑦は 2026/12/12（原稿 v5）で追加。依存ライブラリなし。Hero（#hv）には触れない。 */
(function () {
  'use strict';

  var header = document.getElementById('header');
  var toggle = document.querySelector('.header__toggle');
  var nav = document.getElementById('nav');

  /* ① スクロール後に白背景＋下線 */
  function onScroll() {
    if (!header) { return; }
    if (window.scrollY > 8) {
      header.classList.add('is-scrolled');
    } else {
      header.classList.remove('is-scrolled');
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ② ハンバーガー */
  function setOpen(open) {
    if (!header || !toggle) { return; }
    header.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
  }
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      setOpen(!header.classList.contains('is-open'));
    });
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { setOpen(false); }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 768) { setOpen(false); }
    });
  }

  /* ③ 社名の横スクロール：タップで停止／再開（hover は CSS） */
  document.querySelectorAll('.marquee').forEach(function (m) {
    m.addEventListener('click', function () {
      m.classList.toggle('is-paused');
    });
  });
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ④ スクロールでふわっと入る（動きを減らす設定では何もしない＝最初から表示） */
  if (!reduce && 'IntersectionObserver' in window) {
    var SEL = [
      '.sec-head', '.concept__lead', '.concept__line', '.concept__note', '.concept__hub', '.lead',
      '.block__sub', '.block__title', '.block__lead', '.point', '.steps li', '.cards > .card',
      '.hscroll', '.case-cat', '.notes', '.message', '.contact-box', '.photo', '.prose > p',
      '.dl', '.table-wrap', '.case-article', '.toc', '.form-notice', '.form', '.ceo-role', '.sign'
    ].join(',');
    var targets = [];
    document.querySelectorAll('main').forEach(function (m) {
      m.querySelectorAll(SEL).forEach(function (el) {
        if (el.closest('#hv') || el.closest('.hscroll__track') || el.closest('[data-reveal]')) { return; }
        targets.push(el);
      });
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    targets.forEach(function (el) {
      /* 同じ親の中で並ぶものは少しずつ遅らせる（最大 0.32 秒） */
      var i = 0, p = el.previousElementSibling;
      while (p && i < 4) { if (targets.indexOf(p) >= 0) { i++; } p = p.previousElementSibling; }
      el.style.setProperty('--reveal-delay', (i * 0.08) + 's');
      el.setAttribute('data-reveal', '');
      io.observe(el);
    });
  }

  /* ⑤ 固定ボタン：トップは Hero を過ぎてから出す。お問い合わせ欄・フッターが見えている間は隠す */
  var fcta = document.getElementById('fcta');
  if (fcta) {
    document.body.classList.add('has-fcta');
    var hero = document.getElementById('hv');
    var ends = document.querySelectorAll('#contact, .footer');
    var ticking = false;
    var update = function () {
      ticking = false;
      var vh = window.innerHeight;
      var past = hero ? hero.getBoundingClientRect().bottom <= vh * 0.35 : true;
      var atEnd = false;
      ends.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) { atEnd = true; }
      });
      var show = past && !atEnd;
      fcta.classList.toggle('is-shown', show);
      if (show) { fcta.removeAttribute('inert'); fcta.removeAttribute('aria-hidden'); }
      else { fcta.setAttribute('inert', ''); fcta.setAttribute('aria-hidden', 'true'); }
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ⑥ 横スクロールの前へ／次へ（端ではボタンを無効に） */
  document.querySelectorAll('[data-hscroll]').forEach(function (box) {
    var track = box.querySelector('.hscroll__track');
    var btns = box.querySelectorAll('.hscroll__btn');
    if (!track) { return; }
    var sync = function () {
      var max = track.scrollWidth - track.clientWidth - 2;
      btns.forEach(function (b) {
        var dir = Number(b.getAttribute('data-dir'));
        b.disabled = dir < 0 ? track.scrollLeft <= 2 : track.scrollLeft >= max;
      });
      box.classList.toggle('is-static', max <= 0);
    };
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var item = track.querySelector('.hscroll__item');
        var step = item ? item.getBoundingClientRect().width + 16 : track.clientWidth * 0.8;
        track.scrollBy({ left: step * Number(b.getAttribute('data-dir')), behavior: reduce ? 'auto' : 'smooth' });
      });
    });
    track.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    sync();
  });

  /* ⑦ お問い合わせ：?type=koho / ai / web / other で種別を選んだ状態にする（web は 2026/12/29 追加） */
  var form = document.getElementById('contact-form');
  if (form) {
    var m = /[?&]type=(koho|ai|web|other)\b/.exec(window.location.search);
    if (m) {
      var r = form.querySelector('input[name="type"][value="' + m[1] + '"]');
      if (r) { r.checked = true; }
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); });
  }
})();
