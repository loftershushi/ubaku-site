/* /ai/ 入口のページの動き（見本 2026-12-20）
   時刻は実際の定期実行の予定。変えたら JOBS を直す。day は 0=日〜6=土 */
(function () {
  'use strict';
  var clock = document.getElementById('lv-clock');   // 記事にも使う（秒読みと波は入口のページだけ）
  var CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;   // 動きを減らす設定の人には、終わりの形をすぐ見せる
  var ALL = [0, 1, 2, 3, 4, 5, 6], WD = '日月火水木金土';
  var JOBS = [
    { name: '問い合わせの返信', days: [2, 4], at: 19 },
    { name: 'まわりの宿の料金と空き', days: [0], at: 20 },
    { name: '1泊だけ空いた日', days: ALL, at: 9 },
    { name: '1泊だけ空いた日', days: ALL, at: 17 },
    { name: '発信の点検', days: [0], at: 18.5 },
    { name: 'サイトのアクセス', days: [3], at: 20 },
    { name: '検索の登録', days: ALL, at: 12.5 },
    { name: '仕組みの見張り', days: [1], at: 8 }
  ];
  var hm = function (h) { return Math.floor(h) + ':' + (h % 1 ? '30' : '00'); };
  // 月曜 0時を 0 とした「1週間の中の時刻」に直して並べる
  var EV = [];
  JOBS.forEach(function (j) { j.days.forEach(function (d) { EV.push({ name: j.name, t: ((d + 6) % 7) * 24 + j.at, label: WD[d] + '曜 ' + hm(j.at) + '　' + j.name }); }); });
  EV.sort(function (a, b) { return a.t - b.t; });
  // 見る人がどこにいても日本の時刻で数える
  function nowH() {
    var j = new Date(Date.now() + 9 * 3600e3);
    return ((j.getUTCDay() + 6) % 7) * 24 + j.getUTCHours() + j.getUTCMinutes() / 60 + j.getUTCSeconds() / 3600;
  }

  var soon = EV.filter(function (x) { return x.t > nowH(); })[0] || EV[0];
  document.querySelectorAll('.rg li').forEach(function (r) { if (r.dataset.job === soon.name) { r.classList.add('next'); } });

  if (clock) { (function () {
  /* ---- 秒読み ---- */
  var digits = clock.querySelectorAll('i'), nextName = document.getElementById('lv-next-name');
  function tick() {
    var n = nowH(), e = EV.filter(function (x) { return x.t > n; })[0];
    var w = e ? e.t - n : EV[0].t + 168 - n; e = e || EV[0];
    var s = Math.max(0, Math.round(w * 3600)), p = function (v) { return (v < 10 ? '0' : '') + v; };
    var str = p(Math.floor(s / 3600)) + p(Math.floor(s / 60) % 60) + p(s % 60);
    digits.forEach(function (d, i) { if (d.textContent !== str[i]) { d.textContent = str[i]; } });
    nextName.textContent = e.label;
  }
  tick(); setInterval(tick, 1000);

  /* ---- 1週間の線と波紋 ---- */
  var cv = document.getElementById('lv-canvas'), cx = cv.getContext('2d'), flag = document.getElementById('lv-flag');
  var W, H, dpr, rings = [], lastT = null, sweep = 0, seen = true;
  document.getElementById('lv-days').children[Math.floor(nowH() / 24)].className = 'is-today';
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; draw(0);
  }
  // 線の高さ：ゆるい波に、仕事の時刻だけ山を足す
  function yAt(h, t) {
    var y = Math.sin(h * .09 + t * .5) * 3 + Math.sin(h * .23 - t * .8) * 2, k = W < 700 ? 1.15 : .85;
    for (var i = 0; i < EV.length; i++) {
      var d = (h - EV[i].t) / k;
      if (d > -4 && d < 4) { y -= Math.exp(-d * d) * H * (.34 + (i * 7 % 5) * .035); }
    }
    return H * .72 + y;
  }
  function ring(x, y, r, a) {
    cx.beginPath(); cx.arc(x, y, Math.max(0, r), 0, 7);
    cx.strokeStyle = 'rgba(35,160,218,' + a * .8 + ')'; cx.lineWidth = 1.2; cx.stroke();
  }
  function dot(x, y, r, c) { cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fillStyle = c; cx.fill(); }
  function draw(t) {
    var n = nowH(), x = function (h) { return h / 168 * W; };
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
    [[168, '#B9C2BE', 1], [n, '#23A0DA', 1.6]].forEach(function (s) {
      cx.beginPath();
      for (var px = 0; px <= x(s[0]); px += 1) { cx.lineTo(px, yAt(px / W * 168, t)); }
      cx.strokeStyle = s[1]; cx.lineWidth = s[2]; cx.stroke();
    });
    // いまの場所：波紋がずっと広がる
    var nx = x(n), ny = yAt(n, t);
    for (var k = 0; k < 3; k++) { var p = CALM ? (k + 1) / 4 : (t / 3 + k / 3) % 1; ring(nx, ny, p * 46, 1 - p); }
    dot(nx, ny, 5, '#23A0DA');
    if (CALM) { return; }
    // 点が1週間をなぞり、仕事の山で波紋を出す
    rings = rings.filter(function (r) { return t - r.t < 2.4; });
    rings.forEach(function (r) { var a = (t - r.t) / 2.4; ring(r.x, r.y, 4 + a * 60, 1 - a); ring(r.x, r.y, a * 34, 1 - a); });
    dot(x(sweep), yAt(sweep, t), 3.5, '#29463D');
  }
  function say(e) {
    flag.textContent = e.label; var half = flag.offsetWidth / 2;
    flag.style.left = Math.max(half + 16, Math.min(W - half - 16, e.t / 168 * W)) - half + 'px';
  }
  function loop(ms) {
    var t = ms / 1000, dt = lastT === null ? 0 : Math.min(.1, t - lastT); lastT = t;
    if (seen) {
      var before = sweep; sweep += dt * 168 / 34;   // 34秒で1週間をなぞる
      EV.forEach(function (e) { if (e.t > before && e.t <= sweep) { rings.push({ x: e.t / 168 * W, y: yAt(e.t, t), t: t }); say(e); } });
      if (sweep >= 168) { sweep = 0; }
      draw(t);
    }
    requestAnimationFrame(loop);
  }
  addEventListener('resize', size); size(); say(EV[0]);
  if (!CALM) {
    new IntersectionObserver(function (s) { seen = s[s.length - 1].isIntersecting; }).observe(cv);
    requestAnimationFrame(loop);
  }

  })(); }

  /* ---- 実演 ---- */
  var all = function (r, q) { return [].slice.call(r.querySelectorAll(q)); };
  var you = 0, youEl = document.getElementById('lv-you');
  var sleep = function (ms) { return new Promise(function (ok) { setTimeout(ok, CALM ? 0 : ms); }); };
  async function each(list, ms, fn) {
    for (var i = 0; i < list.length; i++) {
      if (fn) { fn(list[i], i); } else { list[i].classList.add('on'); }
      if (!CALM) { await sleep(ms); }
    }
  }
  var add = function (box, text, cls) { var e = document.createElement('span'); e.textContent = text; if (cls) { e.className = cls; } box.appendChild(e); return e; };

  // 見本の部品を用意する（数字はすべて作り物）
  var ty = document.querySelector('.typed');
  if (ty) { var words = ty.textContent; ty.textContent = ''; words.split('').forEach(function (c) { add(ty, c); }); }
  var nums = document.querySelector('.a-nums'), i;
  for (i = 0; nums && i < 48; i++) { add(nums, (i * 7919 + 137) % (i % 3 ? 97 : 890) + 3); }
  var cal = document.querySelector('.g-cal'), FREE = [4, 5, 9, 12, 13], GAP = 9;
  for (i = 0; cal && i < 14; i++) { add(cal, i + 1, FREE.indexOf(i) < 0 ? 'full' : ''); }
  var field = document.querySelector('.p-field'), me = document.querySelector('.p-me'), pin = document.getElementById('p-in');
  var PRICE = [3.8, 4.4, 5.1, 5.3, 6.4, 7.0, 7.2, 8.3], LV = [0, 1, 0, 1, 0, 1, 0, 0];
  var SC = [[12, 60], [80, 8], [34, 10], [62, 66], [25, 28], [90, 55], [48, 45], [70, 35]];
  var dots = !field ? [] : PRICE.map(function (v) { return add(field, v.toFixed(1)); });
  var px = function (v) { return (v - 3) / 6 * 100 + '%'; };
  function price() {
    var v = +pin.value, r = PRICE.filter(function (p) { return p < v; }).length + 1;
    me.style.left = px(v);
    document.getElementById('p-val').textContent = v.toFixed(1) + '万円';
    document.getElementById('p-rank').textContent = '9軒のうち安いほうから' + r + '番目';
  }
  if (pin) { pin.addEventListener('input', price); price(); }

  // はじめの形に戻す
  var RESET = {
    access: function () { all(nums, 'span').forEach(function (e) { e.className = ''; }); },
    gap: function () { all(cal, 'span').forEach(function (e) { e.classList.remove('hit', 'look'); }); },
    price: function () { dots.forEach(function (d, i) { d.style.left = SC[i][0] + '%'; d.style.bottom = SC[i][1] + '%'; }); },
    book: function (sc) { sc.classList.remove('is-scan'); }
  };
  // AI の番の動き
  var PLAY = {
    watch: async function (sc) { await each(all(sc, '.w-list li'), 330); },
    reply: async function (sc) {
      sc.querySelector('.m-in').classList.add('on'); await sleep(1300);
      sc.querySelector('.m-out small').classList.add('on'); await each(all(sc, '.typed span'), 42);
      await sleep(300); sc.querySelector('.m-flag').classList.add('on'); await sleep(500);
    },
    access: async function () {
      var sp = all(nums, 'span'), hit = [10, 21, 36]; await sleep(700);
      await each(hit, 250, function (h) { sp[h].classList.add('hit'); }); await sleep(300);
      await each(sp.filter(function (e, i) { return hit.indexOf(i) < 0; }), 22, function (e) { e.classList.add('off'); });
      await sleep(500); sp.forEach(function (e) { e.classList.add('off'); }); await sleep(300);
    },
    gap: async function (sc) {
      var sp = all(cal, 'span'); await sleep(400);
      for (var i = 0; i <= GAP; i++) { sp[i].classList.add('look'); await sleep(150); sp[i].classList.remove('look'); }
      sp[GAP].classList.add('hit'); await sleep(600); sc.querySelector('.g-msg').classList.add('on'); await sleep(700);
    },
    price: async function () {
      await sleep(900);
      await each(dots, 160, function (d, i) { d.style.left = px(PRICE[i]); d.style.bottom = 4 + LV[i] * 32 + '%'; });
      await sleep(1200);
    },
    book: async function (sc) {
      await sleep(300); sc.classList.add('is-scan'); await sleep(1100);
      await each(all(sc, '.b-row div'), 380); await sleep(300);
    }
  };
  async function run(sc) {
    var k = sc.dataset.scene;
    sc.classList.remove('is-wait', 'is-done');
    all(sc, '.on').forEach(function (e) { e.classList.remove('on'); });
    all(sc, '.sel').forEach(function (e) { e.classList.remove('sel'); });
    all(sc, '.res,.again').forEach(function (e) { e.remove(); });
    all(sc, '.hand>button').forEach(function (b) { b.hidden = false; });
    if (RESET[k]) { RESET[k](sc); }
    await PLAY[k](sc); sc.classList.add('is-wait');
  }
  // 人の番：押したら結果を出し、回数を数える
  function press(sc, b) {
    if (!sc.classList.contains('is-wait')) { return; }
    var hand = sc.querySelector('.hand');
    sc.classList.remove('is-wait'); sc.classList.add('is-done');
    if (youEl && !sc.dataset.counted) { sc.dataset.counted = 1; you += 1; youEl.textContent = you; }
    var extra = sc.querySelector('.m-add'); if (extra) { extra.classList.add('on'); }
    if (b.parentNode === hand) { b.hidden = true; } else { b.classList.add('sel'); }
    var r = document.createElement('p'); r.className = 'res'; r.setAttribute('role', 'status'); r.textContent = b.dataset.done; hand.appendChild(r);
    var a = document.createElement('button'); a.type = 'button'; a.className = 'again'; a.textContent = 'もう一度見る';
    a.addEventListener('click', function () { run(sc); }); hand.appendChild(a);
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); run(e.target.parentNode); } });
  }, { threshold: .4 });
  all(document, '.scene').forEach(function (sc) {
    sc.classList.add('live'); if (RESET[sc.dataset.scene]) { RESET[sc.dataset.scene](sc); }
    all(sc, '[data-done]').forEach(function (b) { b.addEventListener('click', function () { press(sc, b); }); });
    io.observe(sc.querySelector('.stage'));
  });

  /* ---- 失敗の数字は 0 から 20 まで数える ---- */
  var fn = document.getElementById('lf-n');
  if (!CALM && fn) {
    var fo = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) { return; } fo.disconnect();
      var v = 0, id = setInterval(function () { v += 1; fn.textContent = v; if (v >= 20) { clearInterval(id); } }, 90);
    }, { threshold: .6 });
    fo.observe(fn);
  }
})();
