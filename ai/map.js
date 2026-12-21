/* /ai/ のマップ（稜線）・ルール（動く言葉）・指示文のコピー（見本 2026-12-20） */
(function () {
  'use strict';
  var CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var all = function (r, q) { return [].slice.call(r.querySelectorAll(q)); };

  /* ---- マップ：各行の境目（data-to＝5つの手順のうち AI が受け持つ数）を稜線でつなぐ ---- */
  all(document, '.rg').forEach(function (box) {
    var rows = all(box, 'li'), N = rows.length, to = rows.map(function (r) { return +r.dataset.to / 5 * 100; });
    var area = box.querySelector('.a'), line = box.querySelector('.l');
    rows.forEach(function (r, i) { r.querySelector('.pt').style.left = Math.min(to[i], 97) + '%'; });
    function draw(x) {
      var d = '', i;
      // 行の真ん中は平ら、行と行のあいだだけ斜めにする（文字に線がかからない）
      for (i = 0; i < N; i++) {
        var y = i * 100, a = i ? y + 16 : 0, b = i < N - 1 ? y + 84 : N * 100;
        d += (i ? 'L' : 'M') + x[i] + ' ' + a + 'L' + x[i] + ' ' + b;
      }
      line.setAttribute('d', d); area.setAttribute('d', d + 'L0 ' + N * 100 + 'L0 0Z');
    }
    if (CALM) { draw(to); return; }
    box.classList.add('rg-live'); draw(to.map(function () { return 0; }));
    new IntersectionObserver(function (es, io) {
      if (!es[es.length - 1].isIntersecting) { return; } io.disconnect();
      var t0 = null;
      requestAnimationFrame(function step(t) {
        if (t0 === null) { t0 = t; }
        var s = (t - t0) / 1000, done = true;
        draw(to.map(function (v, i) {
          // 上の行から順に、少し行きすぎてから戻る
          var p = Math.max(0, Math.min(1, (s - i * .16) / 1.3)); if (p < 1) { done = false; }
          if (p > .7) { rows[i].classList.add('on'); }
          var c = 1.2, q = p - 1; return Math.min(100, v * (1 + (c + 1) * q * q * q + c * q * q));
        }));
        if (!done) { requestAnimationFrame(step); }
      });
    }, { rootMargin: '0px 0px -35% 0px' }).observe(box);
  });

  /* ---- ルールと「人に残した4つ」：見えた行から動く ---- */
  if (!CALM) {
    all(document, '.rl,.ar-four,.lg').forEach(function (ul) {
      ul.classList.add('rl-live');
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -22% 0px' });
      all(ul, 'li').forEach(function (li) { io.observe(li); });
    });
  }

  /* ---- 今日ためす1つ：押した仕事を指示文に入れる ---- */
  all(document, '.try').forEach(function (box) {
    var out = box.querySelector('.ask-t'), first = out.textContent, bs = all(box, '.try-c button');
    bs.forEach(function (b) {
      b.addEventListener('click', function () {
        b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
        var on = bs.filter(function (x) { return x.getAttribute('aria-pressed') === 'true'; }).map(function (x) { return '・' + x.textContent; });
        out.textContent = on.length ? on.join('\n') : first;
        out.classList.toggle('has', on.length > 0);
      });
    });
  });

  /* ---- 指示文のコピー ---- */
  all(document, '.ask-copy').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = document.querySelector('.ask').innerText, say = function (s) { b.textContent = s; setTimeout(function () { b.textContent = '指示文をコピー'; }, 2500); };
      if (!navigator.clipboard) { say('長押しで選んでください'); return; }
      navigator.clipboard.writeText(t).then(function () { say('コピーしました'); }, function () { say('長押しで選んでください'); });
    });
  });
})();
