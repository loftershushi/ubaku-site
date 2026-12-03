/* =========================================================
   ubaku.jp の動き
   1. ヒーローの3枚スライド（6秒ごとに自動切替＋ボタンで手動切替）
   2. お問い合わせフォーム（Web3Formsへ送り、ページ内に「送信しました」を表示）／メールアドレスの表示
   3. スクロールで文字や写真がふわっと現れる動き
   4. Journal：noteの記事を2段で流す
   0. オープニング（大雪山の稜線のイントロ）
   ========================================================= */

/* ---------- 0. オープニング（大雪山の稜線のイントロ） ----------
   同じタブで一度だけ流す（2回目以降と「動きを減らす」設定では出ない。判定は index.html の head）
   クリック・キー操作でいつでも飛ばせる */
(function () {
  var root = document.documentElement;
  var op = document.getElementById('opening');
  if (!op) return;
  if (!root.classList.contains('is-opening')) { op.remove(); return; }
  op.hidden = false;

  // 右上の天気：大雪山のふもと（東川町）のいまの気温と天気を、無料の天気サービス Open-Meteo から読む（2026-10-31）
  // イントロは数秒で終わるので、2.5秒で届かなければあきらめる（何も出さない）
  (function () {
    var box = op.querySelector('.op-weather');
    if (!box || !window.fetch) return;
    // 天気の番号（WMO の天気コード）→ 英語の短い言葉
    function word(c) {
      if (c === 0) return 'Clear';
      if (c <= 2) return 'Partly cloudy';
      if (c === 3) return 'Cloudy';
      if (c <= 48) return 'Fog';
      if (c <= 67 || (c >= 80 && c <= 82)) return 'Rain';
      if (c <= 77 || c === 85 || c === 86) return 'Snow';
      return 'Thunder';
    }
    var ctl = window.AbortController ? new AbortController() : null;
    if (ctl) setTimeout(function () { ctl.abort(); }, 2500);
    fetch('https://api.open-meteo.com/v1/forecast?latitude=43.70&longitude=142.51&current=temperature_2m,weather_code&timezone=Asia%2FTokyo', ctl ? { signal: ctl.signal } : {})
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var c = j && j.current;
        if (!c || typeof c.temperature_2m !== 'number') return;
        box.innerHTML = 'Higashikawa, Hokkaido<br>' + Math.round(c.temperature_2m) + '°C　' + word(c.weather_code);
        box.classList.add('is-in');
      })
      .catch(function () {});
  })();

  var DUR = 3800;               // 000→100 までの時間（ミリ秒。元は4700）
  var STEPS = [0.06, 0.36, 0.64]; // Find → Build → Live に切り替わるタイミング（全体の何割の時点か。2026-10-17 元の動きに戻した）
  // 動詞（Find・Build・Live）を1文字ずつの部品に分ける（1文字ずつ下から入って上へ抜ける動きのため。試作 B）
  op.querySelectorAll('.op-verb i').forEach(function (w) {
    w.innerHTML = w.textContent.split('').map(function (ch, i) { return '<span style="--i:' + i + '">' + ch + '</span>'; }).join('');
  });
  var HOLD = 1200;              // 100になってから消え始めるまでの待ち時間（元は1900）

  var count = op.querySelector('.op-count');
  var line = op.querySelector('.op-line');
  var shade = op.querySelector('.op-shade');
  line.style.strokeDasharray = '1 1';
  line.style.strokeDashoffset = 1;
  // 線の太さを、画面の幅に関係なく「0.8px」に見えるようにする
  // （稜線の図は幅1000で描いてあり、画面幅に合わせて拡大されるため、その分だけ細くしておく）
  var ridgeSvg = op.querySelector('.op-ridge');
  function fitStroke() { line.style.strokeWidth = (0.8 * 1000 / (ridgeSvg.clientWidth || 1000)).toFixed(3); }
  fitStroke();
  window.addEventListener('resize', fitStroke);

  // 稜線のいちばん高いところ（旭岳の山頂）を探し、名前の位置と、出すタイミングを決める
  var peakAt = 0.6;
  try {
    var total = line.getTotalLength(), best = null;
    for (var k = 0; k <= 400; k++) {
      var pt = line.getPointAtLength(total * k / 400);
      if (!best || pt.y < best.y) best = { x: pt.x, y: pt.y, at: k / 400 };
    }
    peakAt = best.at;
    op.style.setProperty('--peak-x', (best.x / 10).toFixed(2));  // 1000幅の中の位置 → ％
    op.style.setProperty('--peak-y', best.y.toFixed(1));
  } catch (e) {}

  var t0 = null, raf = null, timer = null, ended = false;
  // ゆっくり始まって、ゆっくり終わる進み方
  function ease(x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

  function frame(t) {
    if (t0 === null) t0 = t;
    var raw = Math.min(1, (t - t0) / DUR);
    var p = ease(raw);
    count.textContent = String(Math.round(p * 100)).padStart(3, '0');
    var drawn = Math.min(1, p / 0.92);
    line.style.strokeDashoffset = 1 - drawn;                          // 稜線を左から描く
    if (drawn >= peakAt) op.classList.add('peak');                    // 線が山頂を通ったら、旭岳の名前を出す
    shade.style.opacity = Math.max(0, Math.min(1, (p - 0.55) / 0.4)); // 稜線の下をうっすら塗る
    if (raw > STEPS[0]) op.classList.add('s1');
    if (raw > STEPS[1]) op.classList.add('s2');
    if (raw > STEPS[2]) op.classList.add('s3');
    if (raw < 1) { raf = requestAnimationFrame(frame); return; }
    op.classList.add('done');
    timer = setTimeout(exit, HOLD);
  }

  // 消え方：①文字と稜線がふわっと消える（0.7秒）→ ②生成りの白紙だけになったら、
  //         サイト（同じ生成りの地色）に切り替え、トップの文字が上から順に現れる
  function exit() {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    op.classList.add('exit');
    setTimeout(function () {
      root.classList.remove('is-opening');   // スクロールとヒーローの登場の動きを再開
      document.dispatchEvent(new Event('ubaku:opening-end'));
      op.classList.add('gone');
    }, 700);
    setTimeout(function () { op.remove(); }, 1300);
  }

  op.addEventListener('click', exit);
  window.addEventListener('keydown', exit, { once: true });

  // フォントが届いてから動き始める
  // （届く前に始めると、最初は代わりのフォントで大きめに表示され、届いた瞬間に小さく切り替わって見えるため）
  // 回線が遅いときは、1.5秒待っても届かなければそのまま始める
  var fontsReady = (document.fonts && document.fonts.load) ? Promise.all([
    document.fonts.load('italic 300 40px "Jost"', 'Find Build Live your place.'),
    document.fonts.load('300 14px "Jost"', 'Asahidake 2,291m')
  ]) : Promise.resolve();
  var started = false;
  function start() {
    if (started || ended) return;
    started = true;
    op.classList.add('ready');
    raf = requestAnimationFrame(frame);
  }
  fontsReady.then(start, start);
  setTimeout(start, 1500);
})();

/* ---------- ヒーローの写真の高さ：開いた画面の一番下に 01・02・03 が来るように合わせる（その下は .hero の padding-bottom＝約5px） ----------
   CSS の --hero-max-h（画面の高さ − 決まった数）だと、画面ごとに文字の大きさが違ってずれるため、実際の高さを測って決める（2026-10-17）
   スマホ（640px以下）は正方形の写真のままなので何もしない。横幅が狭めの画面では写真の縦横の比率が先に効く */
(function () {
  var hero = document.querySelector('.hero');
  var pano = hero && hero.querySelector('.panorama');
  if (!pano) return;
  function fit() {
    if (window.innerWidth <= 640) { pano.style.maxHeight = ''; pano.style.height = ''; pano.style.aspectRatio = ''; return; }
    pano.style.maxHeight = 'none';                          // いったん上限を外して、写真以外の部分の高さを測る
    var others = hero.offsetHeight - pano.offsetHeight;     // ロゴ・文字・01〜03・下の余白
    // 写真の縦横比（2.8：1）にしばられず、画面の一番下まで縦に伸ばす（2026-10-25。左右は写真が少し切れる）
    // ただし伸ばしすぎて縦長に見えないよう、横：縦＝1.6：1 より縦長にはしない
    var h = Math.min(window.innerHeight - others, pano.offsetWidth / 1.6);
    pano.style.aspectRatio = 'auto';
    pano.style.height = Math.max(380, h) + 'px';
  }
  fit();
  window.addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();

/* ---------- ページの一番上へ戻る矢印（2026-10-25） ----------
   画面の高さの1枚分より下にスクロールしたら出す。右下の UBAKU Letter の札（.lt-fab）が出ているときは、その上に重ならないよう高さを合わせる */
// ※ 矢印の部品はページの一番下（このプログラムより後ろ）にあるので、ページを読み終えてから探す（2026-10-25 修正）
function initToTop() {
  var btn = document.querySelector('.to-top');
  if (!btn) return;
  btn.addEventListener('click', function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  function update() {
    btn.classList.toggle('is-shown', window.scrollY > window.innerHeight * 0.9);
    var fab = document.querySelector('.lt-fab');
    var h = (fab && fab.classList.contains('is-shown')) ? fab.offsetHeight : 0;
    document.documentElement.style.setProperty('--lt-fab-h', h + 'px');
    /* ページの一番下まで来て、札が出ていないときは、矢印を下げる */
    var left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    btn.classList.toggle('is-end', left < 40 && h === 0);
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  setInterval(update, 1500);   // 札が開いた・たたまれたときにも位置を合わせる
  update();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initToTop); else initToTop();

/* ---------- ヒーローのメニュー（スマホ）：一覧をたたんで「Menu」ボタンにする（2026-10-26） ---------- */
(function () {
  document.querySelectorAll('.hero .nav').forEach(function (nav) {
    var ul = nav.querySelector('ul');
    if (!ul) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nav-menu';
    btn.textContent = 'Menu';
    btn.setAttribute('aria-expanded', 'false');
    nav.insertBefore(btn, ul);
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    ul.addEventListener('click', function (e) { if (e.target.closest('a')) { nav.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); } });
  });
})();

/* ---------- 1. ヒーローのスライド ---------- */
(function () {
  var tabs = document.querySelectorAll('.slide-tabs [role="tab"]');
  var slides = document.querySelectorAll('.panorama .slide');
  if (!tabs.length || tabs.length !== slides.length) return;

  var INTERVAL = 6000;   // 自動切替の間隔（ミリ秒）
  var current = 0;
  var timer = null;
  // 「動きを減らす」設定の人には自動再生しない
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // i番目のスライドを表示する
  function show(i) {
    current = i;
    tabs.forEach(function (tab, n) {
      var on = n === i;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      slides[n].classList.toggle('is-active', on);
      slides[n].setAttribute('aria-hidden', on ? 'false' : 'true');
    });
  }

  // 自動切替をやり直す（手動で切り替えたときも6秒数え直す）
  function restart() {
    clearInterval(timer);
    if (reduceMotion.matches) return;
    if (location.search.indexOf('noslide') >= 0) return;   // ?noslide：自動で切り替えない（実績用のスクリーンショットを撮るとき）
    timer = setInterval(function () { show((current + 1) % tabs.length); }, INTERVAL);
  }

  tabs.forEach(function (tab, n) {
    // クリックで切り替え
    tab.addEventListener('click', function () { show(n); restart(); });
    // キーボードの左右キーで切り替え
    tab.addEventListener('keydown', function (e) {
      var next = null;
      if (e.key === 'ArrowRight') next = (n + 1) % tabs.length;
      if (e.key === 'ArrowLeft') next = (n - 1 + tabs.length) % tabs.length;
      if (next === null) return;
      e.preventDefault();
      show(next);
      tabs[next].focus();
      restart();
    });
  });

  // 設定が途中で変わったときにも対応
  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', restart);

  show(0);
  if (document.documentElement.classList.contains('is-opening')) {
    document.addEventListener('ubaku:opening-end', function () { show(0); restart(); }, { once: true });
  } else {
    restart();
  }
})();

/* ---------- 4. Journal：noteの記事を2段で流す ----------
   記事一覧は notes.js（window.UBAKU_NOTES）から読み込む
   ※ スクロールの動き（3）より先に動かす（カードができてから、動きの対象を集めるため） */
(function () {
  var flow = document.getElementById('journal-flow');
  if (!flow) return;
  var notes = window.UBAKU_NOTES || [];
  // 記事が読み込めなかったときは、流れる欄ごと隠す（下のnoteへのリンクは残る）
  if (!notes.length) { flow.hidden = true; return; }

  // 記事カード1枚を作る
  function card(n) {
    var a = document.createElement('a');
    a.className = 'note-card';
    a.href = n.url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.innerHTML =
      '<span class="photo zoom"><img src="" alt="" loading="lazy" width="600" height="314"></span>' +
      '<span class="meta"><span class="date"></span><span class="source"></span></span>' +
      '<span class="title"></span>';
    // 文字や画像のアドレスは、そのまま文字として入れる（安全のため）
    a.querySelector('img').src = n.image;
    a.querySelector('.date').textContent = n.date;
    a.querySelector('.source').textContent = n.source;
    a.querySelector('.title').textContent = n.title;
    return a;
  }

  var rows = flow.querySelectorAll('.flow-track');

  // 2段に振り分けて並べる
  // groups：同じ表紙の記事に同じ番号が入った一覧（まだ調べていないときは null）
  function build(groups) {
    var split = [[], []];
    var used = [{}, {}];   // それぞれの段に、どの表紙がもう入っているか
    notes.forEach(function (n, i) {
      var k = split[0].length <= split[1].length ? 0 : 1;   // 基本は少ない方の段へ（＝交互）
      var g = groups ? groups[i] : i;
      if (used[k][g] && !used[1 - k][g]) k = 1 - k;          // 同じ表紙がすでにある段は避ける
      used[k][g] = true;
      split[k].push(n);
    });
    split.forEach(function (list, k) {
      var track = rows[k];
      track.textContent = '';
      track.style.setProperty('--count', list.length);
      // 切れ目なく流すため、同じ並びを2回つなげる（2回目は読み上げ・キーボード操作の対象外）
      [0, 1].forEach(function (copy) {
        list.forEach(function (n) {
          var c = card(n);
          if (copy) { c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; }
          track.appendChild(c);
        });
      });
    });
  }
  build(null);

  // 最新の記事を真ん中に（2026-10-25）：Journal が画面に入るまで流れを止めておき、
  // 入ったときに、それぞれの段の1枚目（上の段＝いちばん新しい記事）が横の真ん中に来る位置から流し始める
  function centerFirst() {
    rows.forEach(function (track) {
      var row = track.parentElement, first = track.children[0];
      var dur = parseFloat(getComputedStyle(track).animationDuration);
      if (!first || !dur) return;                                  // 動きを減らす設定のときは何もしない
      var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      var P = track.offsetWidth / 2 + gap / 2;                     // 1周で動く距離（CSS の flow と同じ）
      var d = row.clientWidth / 2 - first.offsetWidth / 2;          // 1枚目を真ん中に置くための右へのずれ
      var f = row.classList.contains('reverse') ? d / P : (P - d) / P;
      f = ((f % 1) + 1) % 1;
      track.style.animationDelay = (-f * dur) + 's';
    });
  }
  rows.forEach(function (t) { t.classList.add('is-waiting'); });
  centerFirst();
  if ('IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      centerFirst();
      rows.forEach(function (t) { t.classList.remove('is-waiting'); });
      seen.disconnect();
    }, { threshold: 0.35 });
    seen.observe(flow);
  } else rows.forEach(function (t) { t.classList.remove('is-waiting'); });

  // 表紙の見た目を小さく縮めて比べ、同じ写真の表紙を見つける
  // （noteでは同じ写真でも画像のアドレスが毎回変わるため、見た目で比べる）
  function fingerprint(url) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          var c = document.createElement('canvas');
          c.width = c.height = 8;
          var x = c.getContext('2d');
          x.drawImage(img, 0, 0, 8, 8);
          var d = x.getImageData(0, 0, 8, 8).data, g = [], sum = 0;
          for (var i = 0; i < 64; i++) { g.push(d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11); sum += g[i]; }
          resolve(g.map(function (v) { return v > sum / 64 ? 1 : 0; }));   // 明るい／暗いの64マスの模様
        } catch (e) { resolve(null); }
      };
      img.onerror = function () { resolve(null); };
      img.src = url.replace(/width=\d+/, 'width=64');
    });
  }
  Promise.all(notes.map(function (n) { return fingerprint(n.image); })).then(function (prints) {
    var groups = prints.map(function (p, i) { return i; });
    var found = false;
    prints.forEach(function (p, i) {
      if (!p) return;
      for (var j = 0; j < i; j++) {
        if (!prints[j]) continue;
        var diff = 0;
        for (var k = 0; k < 64; k++) if (p[k] !== prints[j][k]) diff++;
        if (diff <= 4) { groups[i] = groups[j]; found = true; break; }   // ほぼ同じ模様 ＝ 同じ写真
      }
    });
    if (found) { build(groups); centerFirst(); }
  });
})();

/* ---------- 3. スクロールで、文字や写真がふわっと現れる ---------- */
(function () {
  // 「動きを減らす」設定の人や、古いブラウザでは何もしない（最初から全部見える）
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window)) return;

  // 動かす対象（見出し・各ブロック・写真）
  var targets = document.querySelectorAll([
    '.sec-head', '.value', '.work-item',
    '.villa .photo', '.villa-text', '.media', '.two article',
    '.biz3 article', '.work-wide',   // What We Do（2026-10-16 に Business をまとめた）
    '.concept .kicker', '.concept-title', '.concept-catch', '.tomoe',
    '.numbers-grid li', '.member', '.journal-flow', '.note-links',
    '.contact-lead', '.contact-grid > div', '.form',   // '.links-row'（フッターのメール・SNS）は一番下で現れないことがあるので外した（2026-10-17）
    '.reach-line',   // Design の「建物 → … → Web」の線（画面に入ると左から右へ伸びる）
    '.sub-diagram',   // 下層ページの考え方の図（画面に入ると線が描かれる。2026-10-25）
    '.js-reveal'   // 下層ページ（/consulting・/design）で動かしたいもの
  ].join(','));

  targets.forEach(function (el) { el.classList.add('reveal'); });

  // 画面の下から15%ほど入ったら表示（一度出たら、もう隠さない）
  // 同時に画面に入ったものは、ページ上の並び順（1→2→3→4…）に少しずつ遅らせて出す
  var io = new IntersectionObserver(function (entries) {
    var shown = entries
      .filter(function (entry) { return entry.isIntersecting; })
      .map(function (entry) { return entry.target; })
      .sort(function (a, b) {
        // ページ上で前にあるものを先に
        return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });

    shown.forEach(function (el, i) {
      var delay = i * 0.15;   // 1つごとに0.15秒ずつ遅らせる
      el.style.transitionDelay = delay + 's';
      el.classList.add('is-visible');
      io.unobserve(el);
      // 現れ終わったら、遅らせ設定を外して「マウスを乗せると浮く」動きに切り替える
      setTimeout(function () {
        el.style.transitionDelay = '';
        el.classList.add('revealed');
      }, 1200 + delay * 1000);
    });
  }, { rootMargin: '0px 0px -15% 0px' });

  targets.forEach(function (el) { io.observe(el); });
})();

/* ---------- 固定メニュー（細い帯） ----------
   ・写真の上端より下までスクロールしたら使えるようにする（それより上では出さない）
   ・下に読み進めているあいだは隠し、少しでも上に戻すと出す */
(function () {
  var bar = document.getElementById('topbar');
  if (!bar) return;
  var btn = bar.querySelector('.topbar-menu');
  var pano = document.querySelector('.panorama');
  var lastY = window.scrollY;

  function setOpen(open) {   // スマホの一覧を開く・閉じる
    bar.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function onScroll() {
    var y = window.scrollY;
    var start = pano ? pano.getBoundingClientRect().top + y : 400;   // 写真の上端の位置
    if (y < start) {
      bar.classList.remove('is-shown'); setOpen(false);
    } else if (y < lastY - 4) {
      bar.classList.add('is-shown');           // 上に戻した
    } else if (y > lastY + 4 && !bar.classList.contains('is-open')) {
      bar.classList.remove('is-shown');        // 下に読み進めている（一覧を開いているときは隠さない）
    }
    if (Math.abs(y - lastY) > 4) lastY = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  btn.addEventListener('click', function () { setOpen(!bar.classList.contains('is-open')); });
  // 一覧の項目やロゴを押したら、一覧を閉じる
  bar.querySelectorAll('a').forEach(function (a) {
    a.addEventListener('click', function () { setOpen(false); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
  // ロゴ：ページの一番上へ（下層ページでは href="../" なので、そのままトップページへ移る）
  /* トップの大きなロゴ・フッターのロゴも同じ（トップではオープニングを繰り返さず、一番上へ戻るだけ） */
  document.querySelectorAll('.topbar-logo, .hero-mark, .footer-logo').forEach(function (logo) {
    logo.addEventListener('click', function (e) {
      if (this.getAttribute('href') !== '#') return;
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
})();

/* ---------- Numbers：画面に入ったら、数字が速く回って最後に今の値で止まる ----------
   ・100以上（2026 など）：0 から数え上がる（東川ヴィレッジのページと同じ動き）
   ・100未満（1日1組・80・2 など）：数え上げだと動きが少ないので、各けたが 0〜9 をスロットのように
     縦に何周か回ってから止まる（2026-10-16）。後ろのけたほど多く回る
   data-from（始まりの数。なければ0）→ data-to（最後の数）。前後の文字は data-pre・data-suf */
(function () {
  var counts = document.querySelectorAll('.cnt');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!counts.length || reduce || !('IntersectionObserver' in window)) return;   // 動きを減らす設定では、最初から最後の値のまま
  // スロットのように回す（100未満の数）
  function roll(el) {
    var to = String(el.dataset.to), dur = 2600, t0 = null, strips = [];
    el.textContent = '';
    el.setAttribute('aria-label', to);
    to.split('').forEach(function (d, i) {
      var box = document.createElement('span'), strip = document.createElement('span');
      box.className = 'odo-digit';
      strip.className = 'odo-strip';
      var n = (5 + i) * 10 + (+d);              // 5周＋けたの位置の分だけ多く回ってから、その数字で止まる
      var html = '';
      for (var k = 0; k <= n; k++) html += '<span>' + (k % 10) + '</span>';
      strip.innerHTML = html;
      box.appendChild(strip);
      el.appendChild(box);
      strips.push({ el: strip, n: n });
    });
    function frame(t) {
      if (!t0) t0 = t;
      var k = Math.min((t - t0) / dur, 1);
      var e = 1 - Math.pow(1 - k, 5);            // 最初はとても速く、だんだんゆっくりになって止まる
      var blur = 2.5 * Math.pow(1 - k, 4);       // 速いあいだだけ、少しぼかして回っている感じを出す
      strips.forEach(function (s) {
        s.el.style.transform = 'translateY(' + (-s.n * e * 1.2) + 'em)';
        s.el.style.filter = blur > 0.1 ? 'blur(' + blur.toFixed(2) + 'px)' : '';
      });
      if (k < 1) requestAnimationFrame(frame);
      else el.textContent = to;                  // 止まったら、ふつうの文字に戻す
    }
    requestAnimationFrame(frame);
  }
  function run(el) {
    if (+el.dataset.to < 100) return roll(el);
    var from = +(el.dataset.from || 0), to = +el.dataset.to, pre = el.dataset.pre || '', suf = el.dataset.suf || '';
    var dur = 2600, t0 = null;   // スロットの数字と同じ長さで、同時に止まるように
    function frame(t) {
      if (!t0) t0 = t;
      var k = Math.min((t - t0) / dur, 1);
      var e = 1 - Math.pow(1 - k, 5);            // 最初はとても速く、だんだんゆっくりになって止まる（スロットと同じ）
      el.textContent = pre + Math.round(from + (to - from) * e) + suf;
      if (k < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } });
  }, { threshold: 0.6 });
  counts.forEach(function (el) { io.observe(el); });
})();

/* ---------- What We Do の大雪山の写真：幕が上がりきってから、マウスを乗せると拡大（01〜03 の写真と同じ動き） ---------- */
(function () {
  var wide = document.getElementById('work-wide');
  if (!wide) return;
  function done() { wide.classList.add('zoom'); }
  // 現れる動きがないとき（動きを減らす設定など）は、最初から拡大を付ける
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return done();
  wide.addEventListener('transitionend', function (e) {
    if (e.target === wide && e.propertyName === 'clip-path') done();
  });
})();

/* ---------- 「続きを読む」（スマホだけ。たたんである文章を開く・閉じる） ---------- */
document.querySelectorAll('.fold-btn').forEach(function (btn) {
  var target = document.getElementById(btn.getAttribute('aria-controls'));
  if (!target) return;
  btn.addEventListener('click', function () {
    var open = target.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.textContent = document.documentElement.lang === 'en' ? (open ? 'Close' : 'Read more') : (open ? '閉じる' : '続きを読む');
  });
  // Team の紹介文：3行に収まっているときは、ボタンを出さない
  if (target.classList.contains('fold-clamp')) {
    var check = function () {
      if (target.classList.contains('is-open')) return;
      btn.hidden = target.scrollHeight <= target.clientHeight + 1;
    };
    check();
    window.addEventListener('resize', check);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(check);
  }
});

/* ---------- 2. お問い合わせフォーム ---------- */
// メールアドレス：ページの文字には「info［at］ubaku.jp」とだけ書き、開いたあとに本当のアドレスとリンクに組み立てる
// （アドレスを集めて回るロボットは、ページの文字をそのまま読むため）
// メールのボタン（2026-10-17）：アドレスはページのどこにも書かず、押したときだけ組み立ててメールを開く
// （ページを読み取ってアドレスを集めるロボットに見つからないように）。メールが開けない環境では href のお問い合わせへ
// GA4 に「成果」を知らせる（2026-11-15）。GA4 が読み込めていないときは何もしない
function sendGA(name, params) { if (typeof window.gtag === 'function') { try { window.gtag('event', name, params || {}); } catch (e) {} } }
document.querySelectorAll('.js-mail-btn').forEach(function (a) {
  a.addEventListener('click', function (e) {
    e.preventDefault();
    sendGA('email_click', { place: 'button' });   // メールのボタンを押した
    window.location.href = 'mailto:' + a.dataset.user + '@' + a.dataset.domain;
  });
});
document.querySelectorAll('.js-mail').forEach(function (a) {
  var addr = a.dataset.user + '@' + a.dataset.domain;
  a.href = 'mailto:' + addr;
  a.textContent = addr;
  a.addEventListener('click', function () { sendGA('email_click', { place: 'link' }); });   // メールアドレスを押した
});

// 「Contact」「お問い合わせ」へのリンクが押されたら、どのページのどこから押されたかを記録する（2026-12-03）
document.querySelectorAll('a[href$="#contact"]:not(.js-mail-btn)').forEach(function (a) {
  a.addEventListener('click', function () {
    sendGA('contact_click', { page: location.pathname, link_text: (a.textContent || '').trim().slice(0, 40) });
  });
});

(function () {
  var form = document.getElementById('contact-form');
  var status = document.getElementById('form-status');
  if (!form || !status) return;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var button = form.querySelector('.submit');
    button.disabled = true;
    var EN = document.documentElement.lang === 'en';   // 英語版のページかどうか
    status.textContent = EN ? 'Sending…' : '送信しています…';

    // 件名に種別を入れる（メールソフトで振り分けやすくするため）
    var data = new FormData(form);
    data.set('subject', '【ubaku.jp】お問い合わせ' + (EN ? '・英語版' : '') + '（' + (data.get('type') || 'その他') + '）');
    var sentType = data.get('type') || 'その他';   // 記録用に、送る前の種別を覚えておく（送信後にフォームを空にするため）

    // Web3Formsに送る（JSONで結果を受け取る）
    fetch(form.action, {
      method: 'POST',
      body: data,
      headers: { 'Accept': 'application/json' }
    }).then(function (res) {
      return res.json().then(function (json) {
        if (!res.ok || !json.success) throw new Error(json.message || 'send failed');
      });
    }).then(function () {
      // 問い合わせの送信に成功した。どのページから・どの種別かも一緒に送る（2026-12-03。Design・Consulting の直しの効き目を毎週の振り返りで見るため）
      sendGA('generate_lead', { form: 'contact', lang: EN ? 'en' : 'ja', page: location.pathname, inquiry_type: sentType });
      form.reset();
      if (window.hcaptcha) { try { window.hcaptcha.reset(); } catch (err) {} }
      status.textContent = EN ? 'Thank you. Your message has been sent. We will reply to your email address within 5 business days.' : '送信しました。お問い合わせありがとうございます。内容を確認のうえ、5営業日以内にご入力のメールアドレスへご連絡します。';   // 自動返信はないので、いつ返事が来るかをここで伝える（2026-10-26）
    }).catch(function () {
      // メールアドレスは、ロボットに拾われないよう分けて書いておき、ここで組み立てる
      status.textContent = EN ? 'Your message could not be sent. Please email us directly at ' + 'info' + '@' + 'ubaku.jp' + '.' : '送信できませんでした。お手数ですが ' + 'info' + '@' + 'ubaku.jp' + ' へ直接メールでお送りください。';
    }).then(function () {
      button.disabled = false;
    });
  });
})();


/* ---------- 下層ページ（/consulting・/design）のヒーロー写真の高さ（2026-10-17） ----------
   開いた画面の一番下に、写真の下の 01・02・03（写真が1枚なら写真の下端）が来て、その下が約10pxになるように、
   写真の高さを画面に合わせる（トップは style.css の --hero-max-h で同じ見え方にしている）
   ・事業名と見出しの段の高さは画面の幅で変わるので、ここで毎回はかって決める
   ・スマホのアドレスバーの出入りで高さが揺れないよう、画面の幅が変わったときだけ計り直す */
(function () {
  if (!document.body.matches('.page-consulting, .page-design')) return;
  var pano = document.querySelector('.hero .panorama');
  if (!pano) return;
  var tabs = document.querySelector('.hero .slide-tabs');
  var GAP = 10;   // 一番下の余白（px）
  var lastW = 0;

  function fit() {
    var w = window.innerWidth;
    if (w === lastW) return;
    lastW = w;
    // スマホは計算せず、CSS の決まった形（縦4：横5）のまま（文字が届いたあとに測り直すと、写真が一瞬大きく見えたため。2026-10-26）
    if (w <= 640) { pano.style.height = ''; pano.style.aspectRatio = ''; pano.style.maxHeight = ''; return; }
    pano.style.height = '';
    pano.style.maxHeight = 'none';
    var top = pano.getBoundingClientRect().top + window.scrollY;
    var below = tabs ? tabs.offsetHeight : 0;
    var h = window.innerHeight - top - below - GAP;
    var min = w <= 640 ? 240 : 320;          // 画面がとても低いときでも、写真が小さくなりすぎないように
    var max = w <= 640 ? w * 1.5 : w * 0.62; // 縦に長い画面で、写真が大きくなりすぎないように
    pano.style.aspectRatio = 'auto';
    pano.style.height = Math.round(Math.min(max, Math.max(min, h))) + 'px';
  }
  fit();
  window.addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { lastW = 0; fit(); });
})();

/* ---------- Our Approach：スクロールの進み具合で稜線を描き、印を通るたびに文を切り替える ---------- */
(function () {
  var sec = document.querySelector('.ap-stage') && document.getElementById('approach');   // Design・Consulting にも同じ id があるので、部品があるページだけ動かす
  if (!sec) return;
  var path = sec.querySelector('.ap-ghost'), rect = sec.querySelector('.ap-rect'), dot = sec.querySelector('.ap-dot');
  var panels = sec.querySelectorAll('.ap-panel'), marks = sec.querySelectorAll('.ap-mk');
  var total = path.getTotalLength(), pts = [];
  for (var i = 0; i <= 800; i++) pts.push(path.getPointAtLength(total * i / 800));
  function yAt(x) { for (var i = 0; i < pts.length; i++) if (pts[i].x >= x) return pts[i].y; return pts[pts.length - 1].y; }
  /* 01 はふもとの肩、02 は峰と旭岳の間の谷、03 はいちばん高い旭岳（2026-11-07 02 を峰から谷へ） */
  var peaks = [140, 379, 572].map(function (x) { return { x: x, y: yAt(x) }; });
  marks.forEach(function (m, i) { m.style.left = peaks[i].x / 10 + '%'; m.style.top = peaks[i].y / 120 * 100 + '%'; });
  var last = peaks[2].x;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var words = sec.querySelectorAll('.ap-tag em');
  var BLUE = [92, 196, 240];   /* 白からこの青へ変える（CSS の --ap-blue と同じ色） */
  /* a〜b の間で 0→1 に進む値 */
  function part(t, a, b) { return Math.min(1, Math.max(0, (t - a) / (b - a))); }
  function tint(el, k) {
    el.style.color = 'rgb(' + BLUE.map(function (c) { return Math.round(255 + (c - 255) * k); }).join(',') + ')';
  }
  if (!calm) sec.classList.add('ap-js');
  function update() {
    var r = sec.getBoundingClientRect();
    /* セクションが画面の6割まで来たら、見出しと文を出す */
    if (r.top < window.innerHeight * .6) sec.classList.add('is-in');
    var t = calm ? 1 : Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight)));
    /* はじめの少しはリードを読む時間。山頂まで登ったら、線は画面の先へ抜ける */
    var x = t < .08 ? t / .08 * 60 : t < .8 ? 60 + (t - .08) / .72 * (last + 20 - 60) : last + 20 + (t - .8) / .2 * (1000 - last - 20);
    rect.setAttribute('width', x + 10);
    dot.style.left = x / 10 + '%'; dot.style.top = yAt(x) / 120 * 100 + '%';
    dot.style.opacity = t > .985 ? 0 : 1;
    /* 「想い」が先に、「動かす」があとから、白から青へ */
    tint(words[0], part(t, .08, .4));
    tint(words[1], part(t, .4, .76));
    var step = 0;
    peaks.forEach(function (p, i) { if (x >= p.x) step = i + 1; });
    panels.forEach(function (el, i) { el.classList.toggle('is-on', i === step); });
    marks.forEach(function (m, i) { m.classList.toggle('is-on', i + 1 === step); });
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

/* ---------- お問い合わせの種別を、リンクのアドレスで最初から選ぶ（2026-11-24 おかのはた公開）----------
   例：https://ubaku.jp/?type=野菜・食#contact を開くと、種別が「野菜・食」になる（一覧にない言葉なら何もしない） */
(function(){
  function pick(){
    var sel = document.getElementById('f-type');
    if (!sel || !window.URLSearchParams) return;
    var t = new URLSearchParams(location.search).get('type');
    if (!t) return;
    for (var i = 0; i < sel.options.length; i++){
      if (sel.options[i].value === t || sel.options[i].text === t){ sel.selectedIndex = i; break; }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pick); else pick();
})();
