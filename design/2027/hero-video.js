/* Re:af corporate site — hero-video.js（2026/12/11 新設・同日 v2 採用版に改訂）
   トップの Hero 映像：5カットを video 2枚の重ねでつなぎ、05 のあとにロゴの場面を挟んで 01 へ戻る。依存ライブラリなし。

   流れ（1周）
     01 → 02 → 03 → 04 → 05 … カットの終わりの絵＝次の頭の絵。つなぎは「長めのクロスフェード＋軽いズーム／ぼかし＋光のにじみ」
     05 → ホワイトアウト → ロゴが浮かぶ → マークが枯れ葉色に風化し、端から粒になって崩れる
        → 枯れ葉のように揺れながら落ちる → 地面に着く → 白がほどけて 01（霧の中の水滴）へ
   カットの差し替え
     assets/video/v2/hero-0N.mp4（PC）と hero-0N-sp.mp4（スマホ）を、同じ名前で上書きするだけで入れ替わる。
     長さは動画から読む。暗さが変わった場合だけ dark（白抜きにする区間・秒）を直す。darkSp はスマホだけ別の区間
   止める … 画面外・タブ非表示で停止／動きを減らす設定・データ節約モード・自動再生できない端末は静止画 */
(function () {
  'use strict';

  var DIR = '../../../assets/video/v2/'; /* design/2027 用の写し。元は assets/js/hero-video.js（変更しない） */
  /* join … 次のカットへのつなぎ。fade＝重ねる秒数／glow＝にじませる光の色（null でなし）／peak＝光の強さ */
  var CUTS = [
    { file: 'hero-01', dark: [[3.8, 99]], join: { fade: 1.1, glow: 'white', peak: 0.28 } },  /* 葉の先から落ちるしずくを追う → 着地 */
    { file: 'hero-02', dark: [[0, 99]],   join: { fade: 1.1, glow: 'green', peak: 0.16 } },  /* しぶき → 水面を抜けて土の中へ → 根 */
    { file: 'hero-03', dark: [[0, 99]],   join: { fade: 1.2, glow: 'green', peak: 0.3 } },   /* 根の中を上がる水 → 地上へ出て、葉の間の茎へ */
    { file: 'hero-04', dark: [[0, 2.1]],  join: { fade: 1.2, glow: 'white', peak: 0.32 } },  /* 茎を上がり、葉の裏へ。水蒸気が立ちのぼる */
    { file: 'hero-05', dark: [], darkSp: [[2.6, 99]], join: null }                          /* 水蒸気を追って上へ → すばやく引いて木の全景 */
  ];

  /* ロゴの場面は毎周入る（ループのつなぎ）。'short'＝2周目以降は短い版／'full'＝毎周同じ長さ */
  var LOGO_LOOP_MODE = 'short';
  var LOGO_TIME = {
    full:  { white: 1.8, rise: 1.4, hold: 1.4, weather: 1.9, fall: 2.8, rest: 0.8, back: 1.5 },
    short: { white: 1.5, rise: 1.0, hold: 0.6, weather: 1.3, fall: 2.2, rest: 0.5, back: 1.3 }
  };

  var hero = document.getElementById('hv');
  if (!hero) { return; }
  var root = document.documentElement;
  var vids = hero.querySelectorAll('.hv-media__box video');
  var still = hero.querySelector('.hv-still');
  var glowEl = hero.querySelector('.hv-glow');
  var logo = hero.querySelector('.hv-logo');
  var logoImg = logo ? logo.querySelector('.hv-logo__img') : null;
  var ground = logo ? logo.querySelector('.hv-logo__ground') : null;
  var fx = logo ? logo.querySelector('.hv-logo__fx') : null;
  var sp = window.matchMedia('(max-width: 767px)').matches;
  var conn = navigator.connection || {};
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || conn.saveData === true;

  function showStill() {
    if (!still.getAttribute('src')) { still.src = DIR + 'hero-still.jpg'; }
    still.classList.add('is-on');
    /* 静止画（木の全景）は見出しの下が土で暗いので、白抜き文字にする。ナビは通常のまま */
    hero.classList.add('is-playing', 'is-dark', 'is-still');
    root.classList.remove('hv-on-dark');
  }

  if (reduce || vids.length < 2 || !still || !logo || !fx || !fx.getContext) { if (still) { showStill(); } return; }

  var a = 0;             /* いま表に出ている video */
  var cur = -1;          /* いまのカット */
  var switching = false;
  var loop = 0;          /* 何周目か（0＝1周目） */
  var scene = null;      /* ロゴの場面の状態 */
  var visible = true;
  var stopped = false;
  var raf = 0;
  var lastTs = 0;

  function src(i) { return DIR + CUTS[i].file + (sp ? '-sp' : '') + '.mp4'; }

  function load(v, i, cb) {
    if (v.dataset.cut === String(i) && v.readyState >= 2) {
      v.currentTime = 0;
      if (cb) { cb(); }
      return;
    }
    v.dataset.cut = String(i);
    v.src = src(i);
    var done = false;
    var ready = function () {
      if (done) { return; }
      done = true;
      v.removeEventListener('loadeddata', ready);
      if (cb) { cb(); }
    };
    v.addEventListener('loadeddata', ready);
    v.load();
  }

  function giveUp() {
    stopped = true;
    vids[0].pause(); vids[1].pause();
    showStill();
  }

  function setStyle(el, s) { Object.keys(s).forEach(function (k) { el.style[k] = s[k]; }); }

  /* ---------- カットのつなぎ：長めのクロスフェード＋軽いズーム／ぼかし＋光のにじみ ---------- */
  function go(i, how) {
    switching = true;
    var nv = vids[1 - a], ov = vids[a];
    var fade = how ? how.fade : 0.7;
    var blur = sp ? 0 : 5;
    load(nv, i, function () {
      /* 入ってくる側：少し大きく・ぼかした状態から */
      setStyle(nv, { transition: 'none', opacity: '0', transform: 'scale(1.035)', filter: blur ? 'blur(' + blur + 'px)' : 'none' });
      void nv.offsetWidth;
      var p = nv.play();
      var start = function () {
        var tr = 'opacity ' + fade + 's cubic-bezier(.45,0,.55,1), transform ' + fade + 's cubic-bezier(.2,.6,.3,1), filter ' + fade + 's ease';
        setStyle(nv, { transition: tr, opacity: '1', transform: 'scale(1)', filter: 'none' });
        if (ov.classList.contains('is-on')) {
          setStyle(ov, { transition: tr, opacity: '0', transform: 'scale(1.03)', filter: blur ? 'blur(' + blur + 'px)' : 'none' });
        }
        nv.classList.add('is-on');
        ov.classList.remove('is-on');
        hero.classList.add('is-playing');
        if (how && how.glow && glowEl && glowEl.animate) {
          glowEl.className = 'hv-glow hv-glow--' + how.glow;
          glowEl.animate([{ opacity: 0 }, { opacity: how.peak, offset: 0.5 }, { opacity: 0 }],
            { duration: fade * 1000, easing: 'ease-in-out' });
        }
        a = 1 - a;
        cur = i;
        switching = false;
        setTimeout(function () {
          ov.pause();
          setStyle(ov, { transition: 'none', opacity: '', transform: '', filter: '' });
          if (cur !== CUTS.length - 1) { load(ov, i + 1); }   /* 次のカットを先読み（05 のあとはロゴ → 01） */
          else { load(ov, 0); }
        }, fade * 1000 + 80);
      };
      if (p && p.then) {
        p.then(start, function (e) {
          /* 低電力モードなどで自動再生できない端末は静止画 */
          if (e && e.name === 'NotAllowedError') { giveUp(); } else { start(); }
        });
      } else { start(); }
    });
  }

  function setDark(dark) {
    hero.classList.toggle('is-dark', dark);
    root.classList.toggle('hv-on-dark', dark);
  }

  /* ---------- ロゴの場面 ---------- */
  var ctx = fx.getContext('2d');
  var mark = null;     /* 風化させるマーク（画像のマーク部分を canvas に写したもの） */

  function T() { return LOGO_TIME[(LOGO_LOOP_MODE === 'short' && loop > 0) ? 'short' : 'full']; }

  function startScene() {
    var t = T();
    scene = { t: 0, phase: 'white', tm: t, parts: [], mark: null };
    setDark(false);
    root.classList.add('hv-on-logo');
    logo.classList.add('is-on');
    void logo.offsetWidth;
    setStyle(logo, { transition: 'opacity ' + t.white + 's cubic-bezier(.4,0,.6,1)', opacity: '1' });
    setStyle(logoImg, { transition: 'none', opacity: '0', transform: 'translateY(14px) scale(.98)', filter: 'blur(6px)', clipPath: 'none' });
    setStyle(ground, { transition: 'none', opacity: '0' });
    setStyle(fx, { transition: 'none', opacity: '1' });
    ctx.clearRect(0, 0, fx.width, fx.height);
  }

  function sizeCanvas() {
    var r = hero.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    fx.width = Math.round(r.width * dpr);
    fx.height = Math.round(r.height * dpr);
    return dpr;
  }

  /* マーク（ロゴ画像の左 165/480）を canvas に写し、枯れ葉色の版と、崩れる粒の候補をつくる */
  function buildMark() {
    var dpr = sizeCanvas();
    var hr = hero.getBoundingClientRect();
    var ir = logoImg.getBoundingClientRect();
    var MARK_W = 165 / 480;
    var w = Math.max(2, Math.round(ir.width * MARK_W * dpr));
    var h = Math.max(2, Math.round(ir.height * dpr));
    var c1 = document.createElement('canvas'); c1.width = w; c1.height = h;
    var g1 = c1.getContext('2d');
    g1.drawImage(logoImg, 0, 0, logoImg.naturalWidth * MARK_W, logoImg.naturalHeight, 0, 0, w, h);
    var data;
    try { data = g1.getImageData(0, 0, w, h); } catch (e) { data = null; }   /* file:// などで読めない場合は色替えと崩れを省く */
    var c2 = document.createElement('canvas'); c2.width = w; c2.height = h;
    var g2 = c2.getContext('2d');
    var cells = [];
    if (data) {
      var d2 = g2.createImageData(w, h);
      var px = data.data, out = d2.data;
      var sx = 0, sy = 0, n = 0;
      for (var y = 0; y < h; y++) {
        for (var x = 0; x < w; x++) {
          var k = (y * w + x) * 4;
          if (px[k + 3] < 16) { continue; }
          var l = (0.3 * px[k] + 0.59 * px[k + 1] + 0.11 * px[k + 2]) / 255;
          var m = 0.86 + 0.28 * Math.random();
          /* 濃い線は焦げ茶、緑の葉は黄土〜枯れ葉色 */
          var r = l < 0.3 ? 74 : 168, gg = l < 0.3 ? 52 : 116, b = l < 0.3 ? 34 : 62;
          out[k] = Math.min(255, r * m); out[k + 1] = Math.min(255, gg * m); out[k + 2] = Math.min(255, b * m); out[k + 3] = px[k + 3];
          sx += x; sy += y; n++;
        }
      }
      g2.putImageData(d2, 0, 0);
      var cx = sx / n, cy = sy / n, maxd = 1;
      var step = Math.max(2, Math.round(2 * dpr));
      for (var yy = 0; yy < h; yy += step) {
        for (var xx = 0; xx < w; xx += step) {
          var kk = (yy * w + xx) * 4;
          if (px[kk + 3] < 60) { continue; }
          var dd = Math.hypot(xx - cx, yy - cy);
          if (dd > maxd) { maxd = dd; }
          cells.push({ x: xx, y: yy, d: dd, s: step, c: 'rgb(' + out[kk] + ',' + out[kk + 1] + ',' + out[kk + 2] + ')' });
        }
      }
      /* 外側（葉先・線の端）から崩れる。中心から遠いほど早い＋ゆらぎ */
      cells.forEach(function (c) { c.at = 1 - (c.d / maxd) + Math.random() * 0.35; });
      cells.sort(function (p, q) { return p.at - q.at; });
      cells = cells.slice(0, Math.round(cells.length * 0.22));   /* 崩れるのは外側の2割ほど。残りは葉の形のまま落ちる */
    } else {
      g2.drawImage(c1, 0, 0);
    }
    mark = {
      c1: c1, c2: c2, w: w, h: h, dpr: dpr, cells: cells, next: 0,
      x0: (ir.left - hr.left) * dpr, y0: (ir.top - hr.top) * dpr,
      groundY: (hr.height * (sp ? 0.68 : 0.74)) * dpr
    };
    /* 画像は文字（Re:af）だけを見せ、マークは canvas が引き継ぐ（同じ位置・同じ大きさ） */
    logoImg.style.clipPath = 'inset(0 0 0 ' + (MARK_W * 100).toFixed(2) + '%)';
    ground.style.top = (mark.groundY / dpr) + 'px';
  }

  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function drawScene(dt) {
    var s = scene, t = s.tm, m = mark;
    ctx.clearRect(0, 0, fx.width, fx.height);
    if (!m) { return; }
    var wp = s.phase === 'weather' ? Math.min(1, s.t / t.weather) : (s.phase === 'white' || s.phase === 'rise' || s.phase === 'hold' ? 0 : 1);
    /* 崩れ：外側のセルを順に粒へ */
    if (s.phase === 'weather' || s.phase === 'fall') {
      var want = Math.round(m.cells.length * (s.phase === 'weather' ? wp * 0.75 : 0.75 + 0.25 * Math.min(1, s.ft / t.fall)));
      while (m.next < want) {
        var c = m.cells[m.next++];
        m.c1.getContext('2d').clearRect(c.x, c.y, c.s, c.s);
        m.c2.getContext('2d').clearRect(c.x, c.y, c.s, c.s);
        var pos = place(m, s, c.x, c.y);
        s.parts.push({ x: pos.x, y: pos.y, vx: (Math.random() * 0.6 + 0.15) * m.dpr * 30, vy: (Math.random() * 0.4 - 0.5) * m.dpr * 30, life: 1.4 + Math.random() * 1.2, age: 0, s: c.s * (0.7 + Math.random() * 0.6), c: c.c });
      }
    }
    /* 葉（マーク） */
    var pose = place(m, s, null, null);
    ctx.save();
    ctx.translate(pose.cx, pose.cy);
    ctx.rotate(pose.rot);
    ctx.scale(pose.sc, pose.sc);
    ctx.translate(-m.w / 2, -m.h / 2);
    ctx.globalAlpha = 1 - wp;
    ctx.drawImage(m.c1, 0, 0);
    ctx.globalAlpha = wp;
    ctx.drawImage(m.c2, 0, 0);
    ctx.restore();
    ctx.globalAlpha = 1;
    /* 着地の影 */
    if (s.phase === 'fall' || s.phase === 'rest' || s.phase === 'back') {
      var near = s.phase === 'fall' ? Math.max(0, (s.ft / t.fall - 0.5) * 2) : 1;
      ctx.save();
      ctx.globalAlpha = 0.18 * near;
      ctx.fillStyle = '#23292E';
      ctx.beginPath();
      ctx.ellipse(pose.cx, m.groundY + 2 * m.dpr, m.w * 0.42 * (0.6 + 0.4 * near), 4 * m.dpr, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    /* 粒 */
    for (var i = s.parts.length - 1; i >= 0; i--) {
      var q = s.parts[i];
      q.age += dt;
      if (q.age > q.life) { s.parts.splice(i, 1); continue; }
      q.vy += 40 * m.dpr * dt;            /* 重さ */
      q.vx += 6 * m.dpr * dt;             /* 右へ流れる風 */
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.y > m.groundY) { q.y = m.groundY; q.vy = 0; q.vx *= 0.9; }
      ctx.globalAlpha = Math.max(0, 1 - q.age / q.life);
      ctx.fillStyle = q.c;
      ctx.fillRect(q.x, q.y, q.s, q.s);
    }
    ctx.globalAlpha = 1;
  }

  /* マークの姿勢（落下中は揺れながら下へ）。px,py を渡すとそのセルの画面上の位置を返す */
  function place(m, s, px, py) {
    var t = s.tm;
    var cx0 = m.x0 + m.w / 2, cy0 = m.y0 + m.h / 2;
    var cx = cx0, cy = cy0, rot = 0, sc = 1;
    var landY = m.groundY - m.h * 0.24;
    if (s.phase === 'fall' || s.phase === 'rest' || s.phase === 'back') {
      var u = s.phase === 'fall' ? Math.min(1, s.ft / t.fall) : 1;
      var e = ease(u);
      /* 振り子のように左右へ揺れ、揺れの端でゆっくりになる */
      var sway = Math.sin(u * Math.PI * 3.2) * (1 - u * 0.75);
      cx = cx0 + sway * 46 * m.dpr + e * 30 * m.dpr;
      cy = cy0 + (landY - cy0) * e;
      rot = sway * 0.55 + e * (-0.32);
      sc = 1 - 0.12 * e;
      if (s.phase === 'rest' || s.phase === 'back') {
        var r = s.phase === 'rest' ? Math.min(1, s.t / t.rest) : 1;
        rot = -0.32 - 0.06 * Math.sin(r * Math.PI) ;
      }
    }
    if (px === null) { return { cx: cx, cy: cy, rot: rot, sc: sc }; }
    var dx = (px - m.w / 2) * sc, dy = (py - m.h / 2) * sc;
    return { x: cx + dx * Math.cos(rot) - dy * Math.sin(rot), y: cy + dx * Math.sin(rot) + dy * Math.cos(rot) };
  }

  function stepScene(dt) {
    var s = scene, t = s.tm;
    s.t += dt;
    if (s.phase === 'white' && s.t >= t.white) {
      s.phase = 'rise'; s.t = 0;
      setStyle(logoImg, { transition: 'opacity ' + t.rise + 's ease, transform ' + (t.rise + 0.6) + 's cubic-bezier(.2,.7,.2,1), filter ' + t.rise + 's ease', opacity: '1', transform: 'none', filter: 'none' });
      vids[a].pause();
    } else if (s.phase === 'rise' && s.t >= t.rise) {
      s.phase = 'hold'; s.t = 0;
    } else if (s.phase === 'hold' && s.t >= t.hold) {
      s.phase = 'weather'; s.t = 0;
      buildMark();
      /* 文字はゆっくり退く（形は変えない） */
      setStyle(logoImg, { transition: 'opacity ' + t.weather + 's ease, filter ' + t.weather + 's ease', opacity: '0', filter: 'blur(1.5px)' });
      setStyle(ground, { transition: 'opacity ' + t.weather + 's ease', opacity: '1' });
    } else if (s.phase === 'weather' && s.t >= t.weather) {
      s.phase = 'fall'; s.t = 0; s.ft = 0;
    } else if (s.phase === 'fall') {
      s.ft = s.t;
      if (s.t >= t.fall) { s.phase = 'rest'; s.t = 0; }
    } else if (s.phase === 'rest' && s.t >= t.rest) {
      s.phase = 'back'; s.t = 0;
      /* 01（霧の中の水滴）を頭から流し、白をほどく */
      go(0, null);
      setStyle(fx, { transition: 'opacity .6s ease', opacity: '0' });   /* 落ちた葉は先に消す（見出しと重ねない） */
      setStyle(logo, { transition: 'opacity ' + t.back + 's cubic-bezier(.4,0,.6,1)', opacity: '0' });
      root.classList.remove('hv-on-logo');
    } else if (s.phase === 'back' && s.t >= t.back) {
      logo.classList.remove('is-on');
      setStyle(logo, { transition: '', opacity: '' });
      setStyle(logoImg, { transition: 'none', opacity: '0', clipPath: 'none', filter: 'none' });
      ctx.clearRect(0, 0, fx.width, fx.height);
      scene = null; mark = null;
      loop++;
      return;
    }
    if (s.phase !== 'white' && s.phase !== 'rise' && s.phase !== 'hold') { drawScene(dt); }
  }

  function tick(ts) {
    raf = 0;
    if (stopped || !visible || document.hidden) { lastTs = 0; return; }
    var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    if (scene) { stepScene(dt); }
    var v = vids[a];
    if (!scene && cur >= 0 && !switching) {
      var t = v.currentTime;
      var len = v.duration || 5;
      var c = CUTS[cur];
      var ranges = (sp && c.darkSp) ? c.darkSp : c.dark;
      setDark(ranges.some(function (r) { return t >= r[0] && t < r[1]; }));
      if (cur === CUTS.length - 1) {
        if (t >= len - T().white || v.ended) { startScene(); }   /* 05 の終わりに重ねて、ゆっくり白へ */
      } else if (t >= len - c.join.fade || v.ended) {
        go(cur + 1, c.join);
      }
    }
    raf = requestAnimationFrame(tick);
  }

  function resume() {
    if (stopped) { return; }
    if (cur >= 0 && !(scene && scene.phase !== 'white' && scene.phase !== 'back')) { vids[a].play().catch(function () {}); }
    if (!raf) { raf = requestAnimationFrame(tick); }
  }
  function pause() {
    vids[0].pause(); vids[1].pause();
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    lastTs = 0;
  }

  /* 画面外・タブ非表示で止める */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) { resume(); } else { pause(); }
    }, { threshold: 0.05 }).observe(hero);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { pause(); } else if (visible) { resume(); }
  });

  go(0, null);
  resume();

  /* 確認用（読み取りのみ） */
  window.ReafHeroVideo = {
    get cut() { return cur; },
    get dark() { return hero.classList.contains('is-dark'); },
    get logo() { return scene ? scene.phase : ''; },
    get time() { return cur >= 0 ? vids[a].currentTime : 0; },
    get loop() { return loop; }
  };
})();
