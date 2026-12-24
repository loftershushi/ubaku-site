/* AI のコーナーの読みもの8ページの動き（2026-12-24）。ページにある部品だけが動く。入口でも、段落の最後を整えるために読み込む */
(function () {
  'use strict';
  var CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (q, r) { return (r || document).querySelector(q); }, all = function (q, r) { return [].slice.call((r || document).querySelectorAll(q)); };
  document.body.classList.add('js');

  /* 画面に入ったら下から現れる */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.add('on'); } });
  }, { rootMargin: '0px 0px -12% 0px' });
  all('.fl li,.ff article,.ru li,.ba>div,.st>div,.rv').forEach(function (e) { e.classList.add('rv'); io.observe(e); });

  /* 段落の最後が1〜2文字だけにならないようにする。字の間をほんの少しだけ変えて、前の行に収めるか、もう少し次の行へ送る
     （両端そろえの行を無理に折ると、字の間が開きすぎるため） */
  function tail(p) {
    var r = document.createRange(), L = [], f = parseFloat(getComputedStyle(p).fontSize); r.selectNodeContents(p);
    [].forEach.call(r.getClientRects(), function (q) {
      if (q.width < 1) { return; } var l = L[L.length - 1];
      if (l && Math.abs(l.y - q.bottom) < f * .6) { l.a = Math.min(l.a, q.left); l.b = Math.max(l.b, q.right); } else { L.push({ y: q.bottom, a: q.left, b: q.right }); }
    });
    return L.length < 2 ? 99 : (L[L.length - 1].b - L[L.length - 1].a) / f;
  }
  function tidy() {
    all('main p:not(.phrase),.pg-lead,.pg-say p,.hh-lead').forEach(function (p) {
      if (!p.offsetHeight || p.closest('.ak-a,.ask-f,.time,.hito,.jl')) { return; } p.style.letterSpacing = '';
      if (tail(p) >= 3) { return; }
      var ok = [-.01, -.02, -.03, -.04, .01, .02, .03, .04, -.05, .05, .06].some(function (v) { p.style.letterSpacing = v + 'em'; return tail(p) >= 3; });
      if (!ok) { p.style.letterSpacing = ''; }
    });
  }
  var wide = 0, fit = function () { if (innerWidth !== wide) { wide = innerWidth; tidy(); } };
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { wide = 0; fit(); }); } else { fit(); }
  addEventListener('load', function () { wide = 0; fit(); }); addEventListener('resize', fit);

  /* まねする文のコピー */
  all('.st .copy').forEach(function (b) {
    b.addEventListener('click', function () {
      var say = function (s) { b.textContent = s; setTimeout(function () { b.textContent = 'この文をコピー'; }, 2500); };
      if (!navigator.clipboard) { say('長押しで選んでください'); return; }
      navigator.clipboard.writeText($('.q', b.parentNode).textContent).then(function () { say('コピーしました'); }, function () { say('長押しで選んでください'); });
    });
  });

  /* 切りかえて見る（町のニュース） */
  all('.tb').forEach(function (box) {
    var bs = all('.tb-b button', box), ps = all('.tb-p', box);
    var show = function (k) { bs.forEach(function (b, i) { b.setAttribute('aria-pressed', i === k); }); ps.forEach(function (p, i) { p.hidden = i !== k; }); tidy(); };
    bs.forEach(function (b, i) { b.addEventListener('click', function () { show(i); }); }); show(0);
  });

  /* 押すと、人が確かめる所が光る（お客様への返事） */
  all('.mk-b').forEach(function (b) {
    b.addEventListener('click', function () {
      var box = b.closest('.dm'), on = box.classList.toggle('mk-on');
      b.textContent = on ? '元に戻す' : '人が確かめる所を見る'; $('.dm-r', box).textContent = on ? b.dataset.say : '';
    });
  });

  /* さがす：正しい所を押すと見つかる（帳簿の間違い・宿の空いた1日・消す所） */
  all('.fd').forEach(function (box) {
    var need = all('[data-hit]', box).length, got = 0, r = $('.dm-r', box);
    all('.fd-i', box).forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.hasAttribute('data-hit')) {
          if (b.classList.contains('hit')) { return; }
          b.classList.add('hit'); got += 1; r.textContent = got >= need ? box.dataset.ok : box.dataset.more.replace('N', need - got);
        } else { b.classList.remove('miss'); void b.offsetWidth; b.classList.add('miss'); r.textContent = b.dataset.no || box.dataset.no; }
      });
    });
  });

  /* しぼる：押すたびに1つ消えて、理由が出る（アイデアを練る） */
  all('.cx').forEach(function (box) {
    var it = all('li', box), b = $('.cx-b', box), r = $('.dm-r', box), k = 0, cut = it.filter(function (x) { return !x.hasAttribute('data-win'); });
    b.addEventListener('click', function () {
      if (k < cut.length) { cut[k].classList.add('out'); r.textContent = cut[k].dataset.why; k += 1; if (k === cut.length) { b.textContent = '残った1つを見る'; } return; }
      if (k === cut.length) { var w = $('[data-win]', box); w.classList.add('win'); r.textContent = w.dataset.why; k += 1; b.textContent = 'もう一度しぼる'; return; }
      it.forEach(function (x) { x.classList.remove('out', 'win'); }); k = 0; b.textContent = '1つ消す'; r.textContent = '';
    });
  });

  /* 全体図：仕事ごとの、AI と人の境目 */
  all('.mp').forEach(function (box) {
    var rows = all('li', box), n = rows.length, to = rows.map(function (r) { return +r.dataset.to / 5 * 100; }), area = $('.a', box), line = $('.l', box);
    function draw(x) {
      var d = '', i, y, a, b;
      for (i = 0; i < n; i++) { y = i * 100; a = i ? y + 16 : 0; b = i < n - 1 ? y + 84 : n * 100; d += (i ? 'L' : 'M') + x[i] + ' ' + a + 'L' + x[i] + ' ' + b; }
      line.setAttribute('d', d); area.setAttribute('d', d + 'L0 ' + n * 100 + 'L0 0Z');
    }
    if (CALM) { draw(to); rows.forEach(function (r) { r.classList.add('on'); }); return; }
    draw(to.map(function () { return 0; }));
    new IntersectionObserver(function (es, me) {
      if (!es[es.length - 1].isIntersecting) { return; } me.disconnect(); var t0 = null;
      requestAnimationFrame(function step(t) {
        if (t0 === null) { t0 = t; } var s = (t - t0) / 1000, done = true;
        draw(to.map(function (v, i) {
          var p = Math.max(0, Math.min(1, (s - i * .12) / 1.1)), q = p - 1; if (p < 1) { done = false; } if (p > .6) { rows[i].classList.add('on'); }
          return Math.min(100, v * (1 + 2.2 * q * q * q + 1.2 * q * q));
        }));
        if (!done) { requestAnimationFrame(step); }
      });
    }, { rootMargin: '0px 0px -25% 0px' }).observe(box);
  });
})();
