(function () {
  'use strict';
  var $app = document.getElementById('app');
  var S, C, D, K, BY = {};
  var blank = function () { return { name: '', worry: '', love: '', free: '', picks: [] }; };
  var state = blank();
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fill(t, o) { return String(t).replace(/\{(\w+)\}/g, function (_, k) { return o[k] != null ? o[k] : ''; }); }
  function slot(k) { return D.slots[k] || ''; }
  function cardSrc(c) { return D.cardDir + c.id + D.cardExt; }
  function pic(src, alt, cls) { return '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + esc(src) + '" alt="' + esc(alt || '') + '">'; }
  function cutHtml(k, text) { return '<div class="cut fade">' + pic(slot(k), '') + '<div class="bubble">' + esc(text) + '</div></div>'; }
  function pvLink() { return '<p class="note pvl"><a href="privacy.html" target="_blank" rel="noopener">' + esc(S.privacy.link) + '</a></p>'; }
  function split(t) { var m = /^([\s\S]*?[.?!])\s+([\s\S]+)$/.exec(String(t)); return m ? [m[1], m[2]] : [String(t), '']; }
  function toast(t) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3800); }
  function iga(w) { var d = String(w).slice(-1); if (/\d/.test(d)) return '013678'.indexOf(d) >= 0 ? '이' : '가'; var c = String(w).charCodeAt(String(w).length - 1) - 0xAC00; return (c >= 0 && c < 11172 && c % 28) ? '이' : '가'; }
  function dropNotice() { var d = document.getElementById('notice'); if (d) d.remove(); }
  function notice(t, url) { dropNotice(); var d = document.createElement('div'); d.className = 'toast keep'; d.id = 'notice'; d.setAttribute('role', 'alert'); d.innerHTML = '<p>' + esc(t) + '</p>' + (url ? '<label class="nl">' + esc(S.labels.copy) + '<textarea id="noticeurl" rows="2" readonly></textarea></label>' : '') + '<button class="block" id="noticex">' + esc(S.labels.close) + '</button>'; document.body.appendChild(d); document.getElementById('noticex').onclick = dropNotice; if (url) { var u = document.getElementById('noticeurl'); u.value = url; u.onfocus = u.onclick = function () { u.setSelectionRange(0, u.value.length); }; } }
  function b64e(s) { var b = new TextEncoder().encode(s), bin = ''; b.forEach(function (x) { bin += String.fromCharCode(x); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64d(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var bin = atob(s), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new TextDecoder().decode(a); }
  function makeHash(st) { return '#t1=' + b64e(JSON.stringify({ v: 1, n: st.name, w: st.worry, l: st.love, c: st.picks.map(function (p) { return K.indexOf(p.card) * 2 + (p.rev ? 1 : 0); }) })); }
  function readHash() {
    var m = /^#t1=([\w-]+)$/.exec(location.hash); if (!m) return null;
    try {
      var o = JSON.parse(b64d(m[1])), n = S.positions.length;
      if (!o || !Array.isArray(o.c) || o.c.length !== n) return null;
      var seen = {}, picks = o.c.map(function (x) { var i = Math.floor(Number(x) / 2); if (!K[i] || seen[i]) throw 0; seen[i] = 1; return { card: K[i], rev: Number(x) % 2 === 1 }; });
      var st = blank(); st.name = String(o.n || '나').slice(0, 12); st.worry = S.labels[o.w] && hasOpt('worry', o.w) ? o.w : 'mind'; st.love = hasOpt('love', o.l) ? o.l : ''; st.picks = picks; return st;
    } catch (e) { return null; }
  }
  function hasOpt(k, v) { return S.chat[k].options.some(function (o) { return o[0] === v; }); }
  function landing() {
    var L = S.landing; dropNotice();
    $app.innerHTML = '<div class="landing fade">' + pic(slot(L.slot), '') + '<div class="lt"><h1>' + esc(L.title) + '</h1><p>' + esc(L.sub) + '</p></div></div><div class="lm fade"><label class="age"><input type="checkbox" id="age"> ' + esc(S.privacy.age) + '</label><p class="pvn free">' + esc(S.labels.free) + '</p><button class="block" id="go" disabled>' + esc(L.start) + '</button><p class="pvn">' + esc(S.privacy.about) + '</p><p class="pvn">' + esc(S.privacy.notice) + '</p>' + '<p class="note">' + esc(S.privacy.intro) + '</p>' + pvLink() + '</div>';
    document.getElementById('age').onchange = function () { document.getElementById('go').disabled = !this.checked; };
    document.getElementById('go').onclick = function () { prologue(0); };
  }
  function prologue(i) {
    var p = S.prologue[i], last = i === S.prologue.length - 1;
    $app.innerHTML = '<div class="story fade">' + cutHtml(p.slot, p.text) + '<button class="block" id="nx">' + esc(S.labels.next) + '</button><button class="ghost block mt" id="sk">' + esc(S.prologueSkip) + '</button></div>';
    document.getElementById('nx').onclick = function () { last ? chat() : prologue(i + 1); };
    document.getElementById('sk').onclick = chat;
    window.scrollTo(0, 0);
  }
  function chat() {
    var steps = ['name', 'worry', 'love', 'free'], idx = 0, sp = S.speaker.name, L = S.labels;
    $app.innerHTML = '<div class="fade"><div class="chat" id="log"></div><div class="ask" id="ask"></div></div>';
    var $log = document.getElementById('log'), $ask = document.getElementById('ask');
    function say(t, me) { var d = document.createElement('div'); d.className = 'msg' + (me ? ' me' : ''); d.innerHTML = (me ? '' : pic(slot('avatar'), '', 'av')) + '<div class="t">' + esc(t) + '</div>'; $log.appendChild(d); setTimeout(function () { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }, 30); }
    function next() { idx++; if (idx < steps.length) ask(); else ritual(); }
    function opts(q, key, withSkip) {
      $ask.innerHTML = '<div class="opts wrap">' + q.options.map(function (o) { return '<button data-v="' + o[0] + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>' + (withSkip ? '<button class="ghost block" id="skp">' + esc(q.skip) + '</button>' : '');
      $ask.querySelectorAll('[data-v]').forEach(function (b) { b.onclick = function () { state[key] = b.dataset.v; say(q.echo ? fill(q.echo, { v: b.textContent }) : b.textContent, true); next(); }; });
      if (withSkip) document.getElementById('skp').onclick = function () { state[key] = ''; say(q.skip, true); next(); };
    }
    function ask() {
      var k = steps[idx], q = S.chat[k];
      say(fill(q.ask, { speaker: sp, ya: iga(sp) === '이' ? '이야' : '야', name: state.name }));
      if (k === 'name') {
        $ask.innerHTML = '<input id="in" maxlength="12" placeholder="' + esc(q.placeholder) + '" autocomplete="off"><p class="note">' + esc(S.privacy.nameHint) + '</p><button class="block" id="ok">' + esc(L.confirm) + '</button>';
        var go = function () { var v = document.getElementById('in').value.trim(); if (!v) { document.getElementById('in').focus(); return; } state.name = v; say(v, true); next(); };
        document.getElementById('ok').onclick = go; document.getElementById('in').onkeydown = function (e) { if (e.key === 'Enter') go(); };
      } else if (k === 'worry') { opts(q, 'worry', false);
      } else if (k === 'love') { opts(q, 'love', true);
      } else {
        $ask.innerHTML = '<textarea id="in" rows="3" maxlength="200" placeholder="' + esc(q.placeholder) + '"></textarea><div class="opts"><button class="ghost" id="skp">' + esc(q.skip) + '</button><button id="ok">' + esc(q.ok) + '</button></div>';
        var fin = function (v) { state.free = v; say(v || q.skip, true); say(q.react); $ask.innerHTML = ''; setTimeout(next, 700); };
        document.getElementById('ok').onclick = function () { fin(document.getElementById('in').value.trim()); };
        document.getElementById('skp').onclick = function () { fin(''); };
      }
    }
    window.scrollTo(0, 0); ask();
  }
  function ritual() {
    var R = Object.assign({}, S.ritual); R.confirm = fill(R.confirm, { speaker: S.speaker.name });
    $app.innerHTML = '<div class="fade"><div id="rit"></div></div>';
    window.scrollTo(0, 0);
    window.TarotRitual.start(document.getElementById('rit'), {
      deck: K, count: S.positions.length, positions: S.positions, text: R, cardSrc: cardSrc,
      onDone: function (picks) { state.picks = picks; var h = makeHash(state); try { sessionStorage.setItem('tarot-free:' + h, state.free || ''); } catch (e) {} location.hash = h; result(state, true); }
    });
  }
  function result(st, fresh) {
    var L = S.labels, P = st.picks, w = st.worry || 'mind', topic = L[w];
    var key = location.hash, k60 = (function (t) { var h = 5381, i; for (i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return t.length + '-' + h.toString(36); })(key), free = ''; try { free = st.free || sessionStorage.getItem('tarot-free:' + key) || ''; } catch (e) {}
    var unlocked = false; try { unlocked = localStorage.getItem('tarot-open:' + k60) === '1'; } catch (e) {}
    var vars = { name: st.name, topic: topic, c0: P[0].card.name, c1: P[1].card.name, c2: P[2].card.name };
    var LG = (C.long && C.long.cards) || {};
    function lg(p, k) { var o = LG[p.card.id] && LG[p.card.id][p.rev ? 'rv' : 'up']; return o && o[k] && o[k].length ? o[k] : null; }
    function tp(p, k) { var c = p.card; return (C.tpl[k] || []).map(function (t) { return fill(t, { scene: c.scene, iga: iga(c.scene), sym: c.sym, up: c.up, rv: c.rv, mech: c.mech }); }); }
    var src = {}, usedTmp = false;
    P.forEach(function (p, i) {
      var pos = S.positions[i].key;
      src['scene' + i] = lg(p, 'scene') || (usedTmp = true, tp(p, 'scene'));
      if (p.rev && C.revBridge) src['scene' + i] = src['scene' + i].concat([C.revBridge]);
      src['mean' + i] = lg(p, 'mean') || tp(p, p.rev ? 'meanRv' : 'meanUp');
      src['topic' + i] = [fill(C.topic[pos], vars)].concat(i === 0 && w === 'love' && st.love && C.loveLead[st.love] ? [C.loveLead[st.love]] : [], lg(p, w) || []);
      src['rev' + i] = p.rev ? (lg(p, 'rev') || tp(p, 'rev')) : [];
    });
    var nRev = P.filter(function (p) { return p.rev; }).length, nMaj = P.filter(function (p) { return p.card.type === 'major'; }).length;
    var a = P[0].rev, z = P[2].rev, suits = {}; P.forEach(function (p) { if (p.card.suit) suits[p.card.suit] = (suits[p.card.suit] || 0) + 1; });
    src.verdict = [C.verdict[nRev]];
    src.hello = [fill(C.hello.hi, vars) + ' ' + fill(C.hello.topic, vars)].concat(free ? [fill(C.hello.free, { q: free })] : []);
    src.glance = P.map(function (p, i) { return fill(p.rev ? L.glanceRv : L.glanceUp, { pos: S.positions[i].short, card: p.card.name, iga: iga(p.card.name), mean: '' }) + ' ' + ((lg(p, 'mean') || [''])[0].split(/(?<=[.?!])\s+/)[0] || ''); });
    src.guide = [fill(L.guide, vars)];
    src.asked = free ? ['“' + free + '”'] : [];
    src.trend = [a && !z ? C.trend.up : !a && z ? C.trend.down : z ? C.trend.flatRv : C.trend.flatUp];
    src.pattern = [nMaj ? fill(C.pattern.major, { n: nMaj }) : C.pattern.noMajor].concat(Object.keys(suits).filter(function (s) { return suits[s] >= 2; }).map(function (s) { return C.pattern.suit[s]; }));
    function first(p) { return ((lg(p, 'mean') || [''])[0].split(/(?<=[.?!])\s+/)[0] || ''); }
    src.story = C.story ? P.map(function (p, i) { return fill(C.story[i], { card: p.card.name, rev: p.rev ? ' ' + S.ritual.reversed : '' }) + ' ' + first(p); }) : [];
    var EN = (C.long && C.long.end) || {};
    function en(p) { var o = EN[p.card.id] && EN[p.card.id][p.rev ? 'rv' : 'up']; return (o && o[w]) || null; }
    function one(t) { return t.split(/(?<=[.?!])\s+/)[0]; }
    var e0 = en(P[0]), e1 = en(P[1]), e2 = en(P[2]);
    if (C.end && e0 && e1 && e2) {
      src.answer = [free ? fill(C.end.asked, { q: free, topic: topic }) : fill(C.end.askedTopic, vars),
        fill(C.end.now, { card: P[1].card.name, rev: P[1].rev ? ' ' + S.ritual.reversed : '' }) + ' ' + e1.ans,
        fill(C.end.next, { card: P[2].card.name, rev: P[2].rev ? ' ' + S.ritual.reversed : '' }) + ' ' + e2.ans]
        .concat(C.end.sum ? [fill(C.end.sum, { a: one(e1.ans), b: one(e2.ans) })] : []);
      src.todo = ['✅ ' + e1.do, '✅ ' + e2.do];
      src.buddy = [fill(C.end.buddy, { a: one(e1.ans), b: one(e2.ans) })];
      src.stop = ['⛔ ' + e1.dont, '⛔ ' + e0.dont];
    } else {
      usedTmp = true;
      src.answer = [fill(C.answer, { now: P[1].card.name, iga: iga(P[1].card.name) })];
      src.todo = [(z ? C.act.rv : C.act.up)[0]]; src.stop = [(z ? C.act.rv : C.act.up)[1]];
    }
    var TZ = (C.long && C.long.tease) || {}, tz = TZ[P[1].card.id] && TZ[P[1].card.id][P[1].rev ? 'rv' : 'up']; tz = tz && tz[w];
    var PZ = (C.long && C.long.punch) || {}, pzo = PZ[P[1].card.id] && PZ[P[1].card.id][P[1].rev ? 'rv' : 'up'], pz = pzo && pzo[w];
    function teaseHtml() {
      var Z = C.lock, blur = function (t) { return '<span class="hid" aria-hidden="true">' + esc(t) + '</span>'; };
      var say = function (t) { return '<div class="msg lockmsg">' + pic(slot('avatar'), '', 'av') + '<div class="t">' + esc(fill(t, vars)) + '</div></div>'; };
      var more = function (a) { return '<div class="lockbox"><b>🔒 ' + esc(Z.moreTitle) + '</b><ul>' + a.map(function (t) { return '<li>' + esc(fill(t, vars)) + '</li>'; }).join('') + '</ul></div>'; };
      var row = function (k, v) { return '<div class="lrow"><span>' + esc(k) + '</span>' + blur(v) + '</div>'; };
      var cut = function (t) { var n = t.indexOf(' ', 4); n = n < 0 ? 6 : n; return esc(t.slice(0, n)) + ' ' + blur(t.slice(n + 1)); };
      var m1 = (lg(P[1], 'mean') || [''])[0], m0 = (lg(P[0], 'mean') || [''])[0];
      var h = ['<div class="chead"><div class="lab">' + esc(Z.lab) + '</div><h2>' + esc(fill(Z.title, vars)) + '</h2></div>'];
      h.push('<section class="card lk">' + cardBox(P[1], 1, true) + '<div class="lk-lab">' + esc(Z.kwLab) + '</div><div class="lk-kw">' + esc(pzo && pzo.kw || P[1].card.name) + '</div><p class="punch">' + esc(pz ? pz.punch : tz.hit) + '</p><p>' + blur(m1) + '</p>' + more(Z.more1) + '</section>');
      h.push(say(Z.say1));
      h.push('<section class="card lk"><div class="lk-lab">' + esc(fill(Z.whyLab, { card: P[0].card.name })) + '</div><p class="punch sm">' + esc(pz ? pz.why : tz.hook) + '</p><p>' + blur(m0) + '</p>' + more(Z.more2) + '</section>');
      h.push(say(Z.say2));
      h.push('<section class="card lk"><div class="lk-lab">' + esc(Z.ansLab) + '</div><p class="q">' + esc(free ? '「' + free + '」' : fill(Z.askTopic, vars)) + '</p><p class="punch sm">' + cut(e1.ans) + '</p>' + row(fill(Z.rowNow, { card: P[1].card.name }), one(e1.ans)) + row(fill(Z.rowNext, { card: P[2].card.name }), one(e2.ans)) + row(Z.rowSum, one(e2.ans)) + '</section>');
      h.push('<section class="card lk"><div class="lk-lab">' + esc(Z.rxLab) + '</div>' + row(Z.rxDo + ' 1', e1.do) + row(Z.rxDo + ' 2', e2.do) + row(Z.rxStop + ' 1', e1.dont) + row(Z.rxStop + ' 2', e0.dont) + (pz ? '<p class="punch sm warnl">' + esc(pz.warn) + '</p>' : '') + '</section>');
      h.push(say(Z.say3));
      h.push('<section class="card open-list"><b>' + esc(Z.listTitle) + '</b><ol>' + chapters.map(function (ch) { return '<li>' + esc(fill(ch.title, vars)) + '</li>'; }).join('') + '</ol><p class="note">' + esc(fill(Z.listNote, vars)) + '</p></section>');
      return h.join('');
    }
    function cardBox(p, i, big) { return '<div class="tc' + (big ? ' big' : '') + '"><div class="tcimg">' + (p.rev ? '<b class="rt-rev">' + esc(S.ritual.reversed) + '</b>' : '') + pic(cardSrc(p.card), p.card.name, p.rev ? 'rev' : '') + '</div><em>' + esc(S.positions[i].short) + '</em><strong>' + esc(p.card.name) + (p.rev ? '<span class="tc-rv"><i> · </i>' + esc(S.ritual.reversed) + '</span>' : '') + '</strong></div>'; }
    var covers = { three: '<section class="card"><div class="three">' + P.map(function (p, i) { return cardBox(p, i, false); }).join('') + '</div></section>' };
    P.forEach(function (p, i) { covers['card' + i] = '<section class="card hero">' + cardBox(p, i, true) + '</section>'; });
    var chapters = S.chapters.filter(function (ch) { return ch.sections.some(function (x) { return (src[x.src] || []).length; }); });
    var cur = 0, ck = 'tarot-ch:' + k60; try { cur = Math.min(chapters.length - 1, Number(localStorage.getItem(ck)) || 0); } catch (e) {}
    if (fresh) cur = 0;
    function chapterHtml(i) {
      if (i === 0 && tz && e1 && $res.classList.contains('locked')) return teaseHtml();
      var ch = chapters[i], h = ['<div class="chead"><div class="lab">' + (i + 1) + '장</div><h2>' + esc(fill(ch.title, vars)) + '</h2></div>'], n = 0;
      if (ch.cover && covers[ch.cover]) h.push(covers[ch.cover]);
      ch.sections.forEach(function (x) {
        var ps = src[x.src] || []; if (!ps.length) return; n++;
        h.push('<section class="sec"><h3>' + n + ') ' + esc(fill(x.h, vars)) + '</h3>' + ps.map(function (p, j) { var s2 = split(p); return j === 0 ? '<p><span class="open">' + esc(s2[0]) + '</span>' + (s2[1] ? ' <span class="rest">' + esc(s2[1]) + '</span>' : '') + '</p>' : '<p class="rest">' + esc(p) + '</p>'; }).join('') + '</section>');
      });
      if (i === chapters.length - 1) h.push(cutHtml(S.ending.slot, S.ending.text) + '<button class="block" id="friend">' + esc(L.friend) + '</button>' + (usedTmp ? '<p class="note">' + esc(L.tmp) + '</p>' : '') + '<p class="note">' + esc(L.note) + '</p><button class="ghost block" id="again">' + esc(L.again) + '</button>');
      return h.join('');
    }
    $app.innerHTML = '<div class="fade res' + (unlocked ? '' : ' locked') + '" id="res"><div class="toc" id="toc"></div><div id="chap"></div><p class="note">' + esc(S.privacy.about) + '</p>' + pvLink() + '</div><div class="sticky"><div class="in" id="bar"></div></div>';
    var $res = document.getElementById('res');
    function show(i, keep) {
      cur = Math.max(0, Math.min(chapters.length - 1, i)); try { localStorage.setItem(ck, cur); } catch (e) {}
      var $toc = document.getElementById('toc'); $toc.classList.remove('open');
      $toc.innerHTML = '<div class="tochead"><b>' + esc(L.toc || '목차') + '</b><button class="ghost" id="tocx">' + esc(L.close || '닫기') + '</button></div>' + chapters.map(function (ch, n) { return '<a href="#" data-i="' + n + '"' + (n === cur ? ' class="on"' : '') + '>' + (n + 1) + '장. ' + esc(fill(ch.title, vars)) + '</a>'; }).join('');
      document.getElementById('tocx').onclick = function () { $toc.classList.remove('open'); };
      document.querySelectorAll('#toc a').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); show(Number(a.dataset.i)); }; });
      document.getElementById('chap').innerHTML = '<div class="fade"><div class="topbar"><div class="tb-l"><b class="tb-logo">' + esc(S.landing.title) + '</b><span class="tb-ch">' + (cur + 1) + '장. ' + esc(fill(cur === 0 && tz && e1 && $res.classList.contains('locked') ? C.lock.title : chapters[cur].title, vars)) + '</span><span class="tb-prod">' + esc(L.product || '') + ' · ' + (cur + 1) + '/' + chapters.length + '</span></div><button class="ghost" id="share">' + esc(L.share || '공유') + '</button></div>' + chapterHtml(cur) + '</div>';
      document.getElementById('share').onclick = copyLink;
      var fr = document.getElementById('friend'); if (fr) fr.onclick = friendLink;
      var ag = document.getElementById('again'); if (ag) ag.onclick = function () { try { sessionStorage.removeItem('tarot-free:' + location.hash); } catch (e) {} history.replaceState(null, '', location.pathname); state = blank(); landing(); window.scrollTo(0, 0); };
      bar(); if (!keep) window.scrollTo(0, 0);
    }
    function friendLink() { var url = location.origin + location.pathname.replace(/index\.html$/, ''), copy = function () { var ok = function () { toast(L.friendCopied); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, function () { prompt(L.friend, url); }); else prompt(L.friend, url); }; if (navigator.share) navigator.share({ text: L.friendText, url: url }).catch(function (e) { if (!e || e.name !== 'AbortError') copy(); }); else copy(); }
    function copyLink() { var url = location.origin + location.pathname + location.hash, done = function () { notice(L.copied); }, byHand = function () { notice(L.copyByHand, url); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, byHand); else byHand(); }
    function bar() {
      var locked = $res.classList.contains('locked'), last = cur >= chapters.length - 1, $b = document.getElementById('bar');
      if (locked && cur === 0 && tz && e1) { $b.innerHTML = '<button id="main" class="cta">' + esc(L.unlock) + '</button>'; document.getElementById('main').onclick = function () { $res.classList.remove('locked'); try { localStorage.setItem('tarot-open:' + k60, '1'); } catch (e) {} show(cur); }; return; }
      $b.innerHTML = '<button class="ghost tocbtn" id="tb">☰ ' + esc(L.toc || '목차') + '</button><button class="ghost" id="pv"' + (cur ? '' : ' disabled') + '>‹ ' + esc(L.prev || '이전') + '</button>'
        + (locked ? '<button id="main">' + esc(L.unlock) + '</button>' : '<button id="nx"' + (last ? ' disabled' : '') + '>' + esc(L.next || '다음') + ' ›</button>');
      document.getElementById('tb').onclick = function () { document.getElementById('toc').classList.add('open'); };
      document.getElementById('pv').onclick = function () { show(cur - 1); };
      if (locked) document.getElementById('main').onclick = function () { $res.classList.remove('locked'); try { localStorage.setItem('tarot-open:' + k60, '1'); } catch (e) {} show(cur); };
      else document.getElementById('nx').onclick = function () { show(cur + 1); };
    }
    show(cur); if (!fresh && cur > 0) toast(fill(L.resume, { n: cur + 1 }));
  }
  function boot() { var st = readHash(); if (st) { state = st; result(st, false); } else landing(); }
  window.addEventListener('hashchange', function () {
    var st = readHash(); if (st) { if (makeHash(st) !== makeHash(state) || !document.getElementById('res')) { state = st; result(st, false); } }
    else if (!location.hash && document.getElementById('res')) { state = blank(); landing(); window.scrollTo(0, 0); }
  });
  var get = function (f) { return fetch(f, { cache: 'no-cache' }).then(function (r) { return r.json(); }); };
  Promise.all([get('data/story.json'), get('data/copy.json'), get('data/design.json'), get('data/cards.json')]).then(function (a) {
    S = a[0]; if (S.landing && S.landing.title) document.title = S.landing.title; C = a[1]; D = a[2]; K = a[3].cards;
    document.documentElement.style.setProperty('--card-back', 'url("' + new URL(D.slots.cardBack, location.href).href + '")');
    boot();
  }).catch(function (e) { $app.innerHTML = '<p>불러오지 못했어요. 서버 주소로 열어 주세요. (' + esc(e.message) + ')</p>'; });
})();
