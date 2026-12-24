/* AI のコーナーの入口の動き（2026-12-24 作り直し） */
(function () {
  'use strict';
  var CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;   // 動きを減らす設定の人には終わりの形を見せる
  var $ = function (q) { return document.querySelector(q); }, all = function (q) { return [].slice.call(document.querySelectorAll(q)); };
  document.body.classList.add('js');

  /* 画面に入ったら現れる */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.add('on'); } });
  }, { rootMargin: '0px 0px -18% 0px' });
  all('.sc,.who-sec li,.diary li').forEach(function (e) { io.observe(e); });

  /* 太陽：朝は左、昼は上、夕方の空に沈む。暗くなったら月が左から出る */
  var day = $('.day'), box = $('.orb'), orb = $('.orb i'), dusk = $('.dusk'), wait = false;
  function put(x, y, k, o, c) { orb.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')'; orb.style.opacity = o; orb.style.background = c; }
  function sky() {
    wait = false;
    var r = day.getBoundingClientRect(), h = innerHeight, d = dusk.getBoundingClientRect();
    if (r.bottom < 0 || r.top > h) { return; }
    var w = box.clientWidth, m = d.top + d.height / 2;   // m＝夕方の空の真ん中
    if (m > h * .6) {
      // 日中：day の先頭が見えてから、夕方の空が画面の6割の高さに来るまでを 0〜1 とする
      var p = Math.max(0, Math.min(1, (h * .9 - r.top) / (h * .3 + m - r.top))), e = Math.pow(p, 5);
      put(w * (.02 + .74 * p), h * (.66 - 2.2 * p * (1 - p)) * (1 - e) + (h * .6 - d.height * .15) * e, 1, 1, p > .9 ? '#FFB066' : '#FFDDA8');
    } else if (d.bottom > h * .22) {
      // 夕方：太陽は空と一緒に上へ流れながら消える
      put(w * .76, m - d.height * .15, 1, Math.max(0, Math.min(1, (m - h * .12) / (h * .4))), '#FF9F5A');
    } else {
      var q = Math.min(1, (h * .22 - d.bottom) / Math.max(1, r.bottom - d.bottom - h * .6));
      put(w * (.1 + .66 * q), h * (.2 - .1 * Math.sin(q * 3.1)), .6, Math.min(1, q * 8) * (w < 901 ? .2 : .95), '#FFF6D8');
    }
  }
  // 空の色の切り替わりを、夕方の空の場所に合わせる（文字の後ろが中途半端な色にならないように）
  function sizeSky() { day.style.setProperty('--a', dusk.offsetTop + 'px'); day.style.setProperty('--b', dusk.offsetTop + dusk.offsetHeight + 'px'); }
  sizeSky(); addEventListener('load', sizeSky); addEventListener('resize', sizeSky);
  if (CALM) { box.style.display = 'none'; } else {
    addEventListener('scroll', function () { if (!wait) { wait = true; requestAnimationFrame(sky); } }, { passive: true });
    addEventListener('resize', sky); sky();
  }

  /* 100の仕事：見えたら1マスずつうまる。分類を押すと、そのマスと一覧だけになる */
  var cells = $('.cells'), tabs = all('.tabs button'), lists = all('.jl');
  function show(k) {
    tabs.forEach(function (b, i) { b.setAttribute('aria-pressed', i === k); });
    lists.forEach(function (l, i) { l.classList.toggle('show', i === k); });
    all('.cells i').forEach(function (c) { c.classList.toggle('now', c.dataset.c === String(k)); });
  }
  tabs.forEach(function (b, k) { b.addEventListener('click', function () { cells.classList.add('sel'); show(k); }); });
  show(0);
  if (!CALM) {
    cells.classList.add('wait');
    new IntersectionObserver(function (es, me) {
      if (!es[0].isIntersecting) { return; } me.disconnect();
      all('.cells [data-c]').forEach(function (c, i) { c.style.transitionDelay = i * 38 + 'ms'; });
      cells.classList.remove('wait'); setTimeout(function () { all('.cells [data-c]').forEach(function (c) { c.style.transitionDelay = ''; }); }, 2400);
    }, { threshold: .35 }).observe(cells);
  }

  /* 返事：人が押すまで送らない */
  $('.b-act .send').addEventListener('click', function () { this.hidden = true; this.style.display = 'none'; $('.sent').textContent = '読んで送りました。見本なのでどこにも届きません。'; });

  /* 料金：人が決める */
  var fee = 6;
  all('.ours button').forEach(function (b) {
    b.addEventListener('click', function () { fee = Math.max(3, Math.min(9, fee + +b.dataset.d)); $('#fee-v').textContent = fee + '万円'; });
  });

  /* 失敗：宿のページが消えて、20分で戻る */
  var web = $('.web'), n = $('.web-c b');
  if (!CALM) {
    new IntersectionObserver(function (es, me) {
      if (!es[0].isIntersecting) { return; } me.disconnect();
      setTimeout(function () {
        web.classList.add('off'); var v = 0, id = setInterval(function () {
          v += 1; n.textContent = v; if (v >= 20) { clearInterval(id); setTimeout(function () { web.classList.remove('off'); }, 900); }
        }, 130);
      }, 900);
    }, { threshold: .6 }).observe(web);
  }

  /* 昼：迷っている1件に、人が答える */
  var yn = all('.yn button');
  yn.forEach(function (b, i) {
    b.addEventListener('click', function () {
      yn.forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      $('.yn-r').textContent = i ? '分かりました。載せません。' : '分かりました。記事にします。';
    });
  });

  /* 手間を選ぶと、頼めるかどうかの答えが出る */
  var DATA = JSON.parse($('#ask-data').textContent), WORK = Object.keys(DATA), q = $('#q'), timer, w = 0, NONE = '下の欄に書いてください';
  var SAY = { 'できる': '頼めます', '途中まで': '途中まで頼めます', 'まだ': 'まだ人の仕事です' };
  function fill(box, list, on, fn) {
    box.textContent = '';
    list.forEach(function (t, i) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', i === on);
      b.addEventListener('click', function () { [].forEach.call(box.children, function (x) { x.setAttribute('aria-pressed', x === b); }); fn(i); }); box.appendChild(b);
    });
  }
  // 答えを出す：say＝大きな言葉、text＝説明、prompt＝AIに貼る文、pick＝下の「聞いてみる」に入る言葉
  function put2(v, say, text, prompt, pick, near, quiet) {
    var t = $('#ak-t'), box = $('#ak-n');
    $('.ak-a').dataset.v = v; $('#ak-v').textContent = say; q.textContent = prompt; $('#ak-p').hidden = !prompt; $('#ask-s').textContent = pick; clearInterval(timer);
    box.hidden = !near.length; box.lastElementChild.textContent = '';
    near.forEach(function (n) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = WORK[n[0]] + '｜' + DATA[WORK[n[0]]][n[1]].q;
      b.addEventListener('click', function () { $('#ak-w').children[n[0]].click(); $('#ak-q').children[n[1]].click(); }); box.lastElementChild.appendChild(b);
    });
    if (CALM || quiet) { t.textContent = text; t.style.minHeight = ''; return; }
    t.style.minHeight = ''; t.textContent = text; t.style.minHeight = t.offsetHeight + 'px'; t.textContent = '';
    var k = 0; timer = setInterval(function () { k += 1; t.textContent = text.slice(0, k); if (k >= text.length) { clearInterval(timer); } }, 24);
  }
  function answer(i, quiet) {
    var d = DATA[WORK[w]][i]; $('#ak-i').value = '';
    put2(d.v, SAY[d.v], d.a, d.p, WORK[w] + '｜' + d.q, [], quiet);
  }
  function work(i, quiet) {
    w = i; fill($('#ak-q'), DATA[WORK[i]].map(function (d) { return d.q; }), 0, answer);
    if (DATA[WORK[i]].length) { answer(0, quiet); return; }
    put2('聞く', 'どんな手間ですか？', '書いていただくと、AIに貼れる文をその場で作ります。', '', NONE, [], quiet); $('#ak-i').focus({ preventScroll: true });
  }
  fill($('#ak-w'), WORK, 0, function (i) { work(i); }); work(0, true);

  /* 自分の言葉で書く：書いた手間を、AIに貼る文と下の「聞いてみる」に入れる（この場ではどこにも送らない） */
  $('#ak-f').addEventListener('submit', function (e) {
    e.preventDefault(); var s = $('#ak-i').value.trim(), me = WORK[w] === 'そのほか' ? '' : '私は' + WORK[w] + 'の仕事をしています。', near = [];
    if (!s) { $('#ak-i').focus(); return; }
    WORK.forEach(function (n, a) { DATA[n].forEach(function (d, b) { var hit = d.k.filter(function (k) { return s.toLowerCase().indexOf(k.toLowerCase()) >= 0; }).length; if (hit) { near.push([a, b, hit + (a === w ? 1.5 : 0)]); } }); });
    near.sort(function (x, y) { return y[2] - x[2]; });
    [].forEach.call($('#ak-q').children, function (b) { b.setAttribute('aria-pressed', false); });
    put2('聞く', '一緒に考えましょう', '下の文を貼ると、頼める所と人が見る所に分けてくれます。うちの答えは、このまま下から聞けます。',
      me + '「' + s + '」という手間があります。次の3つを教えてください。\n1. AIに頼める所と、人が確かめる所\n2. いちばん簡単に試せる方法を1つ\n3. そのときAIに貼る文\n分からないことは、先に私に質問してください。',
      WORK[w] + '｜' + s, near.slice(0, 2), false);
    if (innerWidth < 901) { $('.ak-a').scrollIntoView({ behavior: CALM ? 'auto' : 'smooth', block: 'center' }); }
  });

  /* 聞いてみる：トップのお問い合わせと同じ仕組みで送る */
  var often = all('#ask-o button'), form = $('#ask-f'), note = $('.ask-r'), cap = $('.h-captcha');
  often.forEach(function (b) { b.addEventListener('click', function () { often.forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); $('#ask-h').value = b.textContent; }); });
  if (innerWidth < 372) { cap.dataset.size = 'compact'; }   // 狭いスマホでは小さいロボット判定にして、はみ出さないようにする
  // ロボット判定は重いので、送る欄に近づいてから読み込む
  new IntersectionObserver(function (es, me) {
    if (!es[0].isIntersecting) { return; } me.disconnect();
    var c = document.createElement('script'); c.src = 'https://web3forms.com/client/script.js'; c.async = true; document.body.appendChild(c);
  }, { rootMargin: '900px 0px' }).observe(form);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var b = form.querySelector('.send'), data, kind = WORK[w];
    if (w === WORK.length - 1 && $('#ask-s').textContent === NONE && !form.elements.message.value.trim()) { note.textContent = '困っていることを書いてください。'; form.elements.message.focus(); return; }
    $('#ask-k').value = $('#ask-s').textContent;
    data = new FormData(form); data.set('subject', '【ubaku.jp】AIに頼みたい手間（' + kind + '）');
    b.disabled = true; note.textContent = '送信しています…';
    fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } }).then(function (r) {
      return r.json().then(function (x) { if (!r.ok || !x.success) { throw new Error(x.message || 'send failed'); } });
    }).then(function () {
      if (typeof window.gtag === 'function') { try { window.gtag('event', 'generate_lead', { form: 'ai_ask', lang: 'ja', page: location.pathname, inquiry_type: 'AIに頼みたい手間' }); } catch (x) {} }
      note.textContent = '届きました。教えていただきありがとうございます。5営業日以内に、このメールアドレスへお返事します。';
      form.elements.message.value = ''; form.elements.email.value = '';
      if (window.hcaptcha) { try { window.hcaptcha.reset(); } catch (x) {} }
    }).catch(function () {
      note.textContent = '送信できませんでした。「私は人間です」に印が付いているか確かめて、もう一度押してください。うまくいかないときは info' + '@' + 'ubaku.jp までお送りください。';
    }).then(function () { b.disabled = false; });
  });
  $('.copy').addEventListener('click', function () {
    var b = this, say = function (s) { b.textContent = s; setTimeout(function () { b.textContent = 'この文をコピー'; }, 2500); };
    if (!navigator.clipboard) { say('長押しで選んでください'); return; }
    navigator.clipboard.writeText(q.textContent).then(function () { say('コピーしました'); }, function () { say('長押しで選んでください'); });
  });
})();
