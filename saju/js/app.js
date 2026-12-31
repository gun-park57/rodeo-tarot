(function () {
  'use strict';
  var E = window.SajuEngine, $app = document.getElementById('app');
  var S, C, D;
  var blank = function () { return { name: '', gender: '', date: '', time: '', unknownTime: false, worry: '', job: '', love: '', flag: '', free: '' }; };
  var state = blank();
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fill(t, o) { return String(t).replace(/\{(\w+)\}/g, function (_, k) { return o[k] != null ? o[k] : ''; }); }
  function slot(k) { return D.slots[k] || ''; }
  function pic(src, alt, cls) { return '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + esc(src) + '" alt="' + esc(alt || '') + '">'; }
  function cutHtml(k, text) { return '<div class="cut fade">' + pic(slot(k), '') + '<div class="bubble">' + esc(text) + '</div></div>'; }
  function pvLink() { return '<p class="note pvl"><a href="privacy.html" target="_blank" rel="noopener">' + esc(S.privacy.link) + '</a></p>'; }
  function split(t) { var m = /^([\s\S]*?[.?!])\s+([\s\S]+)$/.exec(String(t)); return m ? [m[1], m[2]] : [String(t), '']; }
  function body(t) { var a = split(t); return '<p><span class="open">' + esc(a[0]) + '</span>' + (a[1] ? ' <span class="rest">' + esc(a[1]) + '</span>' : '') + '</p>'; }
  function toast(t, fn) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = t; if (fn) { d.style.cursor = 'pointer'; d.onclick = function () { fn(); d.remove(); }; } document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3800); }
  function dropNotice() { var d = document.getElementById('notice'); if (d) d.remove(); }
  function notice(t, url) { dropNotice(); var d = document.createElement('div'); d.className = 'toast keep'; d.id = 'notice'; d.setAttribute('role', 'alert'); d.innerHTML = '<p>' + esc(t) + '</p>' + (url ? '<label class="nl">' + esc(S.labels.copy) + '<textarea id="noticeurl" rows="2" readonly></textarea></label>' : '') + '<button class="block" id="noticex">' + esc(S.labels.close) + '</button>'; document.body.appendChild(d); document.getElementById('noticex').onclick = dropNotice; if (url) { var u = document.getElementById('noticeurl'); u.value = url; u.onfocus = u.onclick = function () { u.setSelectionRange(0, u.value.length); }; } }
  function b64e(s) { var b = new TextEncoder().encode(s), bin = ''; b.forEach(function (x) { bin += String.fromCharCode(x); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64d(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var bin = atob(s), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new TextDecoder().decode(a); }
  function makeHash(st) { return '#r1=' + b64e(JSON.stringify({ v: 1, n: st.name, g: st.gender, d: st.date, t: st.unknownTime ? '' : st.time, w: st.worry, j: st.job, l: st.love, f: st.flag })); }
  function okDate(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); if (!m) return false; var t = new Date(+m[1], m[2] - 1, +m[3]); return t.getFullYear() === +m[1] && t.getMonth() === m[2] - 1 && t.getDate() === +m[3] && +m[1] >= 1900 && t <= new Date(); }
  function adult(d) { var t = new Date(), p = d.split('-').map(Number); return new Date(p[0] + 14, p[1] - 1, p[2]) <= new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
  function readHash() {
    var m = /^#r1=([\w-]+)$/.exec(location.hash); if (!m) return null;
    try {
      var o = JSON.parse(b64d(m[1]));
      if (o && o.g && okDate(o.d) && adult(o.d)) { var st = blank(); st.name = o.n || '나'; st.gender = o.g === 'm' ? 'm' : 'f'; st.date = o.d; st.time = /^([01]\d|2[0-3]):[0-5]\d$/.test(o.t || '') ? o.t : ''; st.unknownTime = !st.time; st.worry = C.worry[o.w] ? o.w : ''; st.job = C.job[o.j] ? o.j : ''; st.love = C.lovestate[o.l] ? o.l : ''; st.flag = C.flags[o.f] && C.flags[o.f].name ? o.f : ''; return st; }
    } catch (e) {}
    return null;
  }
  var AREA = { 비견: 'people', 겁재: 'people', 식신: 'work', 상관: 'work', 편재: 'money', 정재: 'money', 편관: 'work', 정관: 'work', 편인: 'mind', 정인: 'mind' };
  function analyse(d, t) { return E.withZone('seoul', d, t, function () { return E.sajuAnalysis({ dateStr: d, timeStr: t, ziMode: 'next' }); }); }
  function compute(st) {
    var now = new Date(), Y = now.getFullYear();
    var r = analyse(st.date, st.time);
    var du = E.withZone('seoul', st.date, st.time, function () { return E.daeun({ dateStr: st.date, timeStr: st.time, gender: st.gender }); });
    var ds = r.pillars.day.stem, cnt = {};
    Object.keys(r.gods).forEach(function (k) { var g = r.gods[k]; [g.stem, g.branch].forEach(function (x) { if (E.SAJU.tenGods[x]) cnt[x] = (cnt[x] || 0) + 1; }); });
    var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; });
    var godOf = function (y) { var p = E.pillarName(((y - 4) % 60 + 60) % 60); return E.tenGod(ds, p.stem); };
    var age = Y - Number(st.date.slice(0, 4)) + 1;
    var cur = du.list.filter(function (x) { return x.startAge <= age; }).pop() || du.list[0];
    var months = [1, 2, 3].map(function (k) { var dt = new Date(Y, now.getMonth() + k, 15), ds2 = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-15'; return { m: dt.getMonth() + 1, god: E.tenGod(ds, analyse(ds2, '12:00').pillars.month.stem) }; });
    var yg = godOf(Y), lit = {};
    [yg, cur.stemGod].forEach(function (g) { if (AREA[g]) lit[AREA[g]] = true; if ((st.gender === 'm' && /재$/.test(g)) || (st.gender === 'f' && /관$/.test(g))) lit.love = true; });
    return { r: r, du: du, ds: ds, top: top, Y: Y, years: [yg, godOf(Y + 1), godOf(Y + 2)], cur: cur, months: months, lit: lit };
  }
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
    var steps = ['name', 'gender', 'date', 'time', 'worry', 'job', 'love', 'free'], idx = 0, sp = S.speaker.name, L = S.labels;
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
      var k = steps[idx], q = S.chat[k], y = state.date.slice(0, 4);
      var lc = sp.charCodeAt(sp.length - 1) - 0xAC00, ya = (lc >= 0 && lc < 11172 && lc % 28) ? '이야' : '야';
      say(fill(q.ask, { speaker: sp, ya: ya, name: state.name, year: y }));
      if (k === 'name') {
        $ask.innerHTML = '<input id="in" maxlength="12" placeholder="' + esc(q.placeholder) + '" autocomplete="off"><p class="note">' + esc(S.privacy.nameHint) + '</p><button class="block" id="ok">' + esc(L.confirm) + '</button>';
        var go = function () { var v = document.getElementById('in').value.trim(); if (!v) { document.getElementById('in').focus(); return; } state.name = v; say(v, true); next(); };
        document.getElementById('ok').onclick = go; document.getElementById('in').onkeydown = function (e) { if (e.key === 'Enter') go(); };
      } else if (k === 'gender') { opts(q, 'gender', false);
      } else if (k === 'date') {
        $ask.innerHTML = '<div class="opts">' + q.cal.map(function (c, i) { return '<button class="ghost' + (i ? '' : ' on') + '" data-cal="' + c[0] + '">' + esc(c[1]) + '</button>'; }).join('') + '</div><input id="in" type="date" min="1900-01-01" max="' + new Date().toISOString().slice(0, 10) + '"><label class="check" id="lp" hidden><input type="checkbox" id="leap"> ' + esc(q.leap) + '</label><button class="block" id="ok">' + esc(L.confirm) + '</button><div class="note" id="er"></div>';
        var cal = 'solar';
        $ask.querySelectorAll('[data-cal]').forEach(function (b) { b.onclick = function () { cal = b.dataset.cal; $ask.querySelectorAll('[data-cal]').forEach(function (x) { x.classList.toggle('on', x === b); }); document.getElementById('lp').hidden = cal !== 'lunar'; }; });
        document.getElementById('ok').onclick = function () {
          var v = document.getElementById('in').value, shown = v; if (!v) { document.getElementById('er').textContent = q.bad; return; }
          if (cal === 'lunar') {
            try { var kc = new window.KoreanLunarCalendar(), a = v.split('-').map(Number); if (!kc.setLunarDate(a[0], a[1], a[2], document.getElementById('leap').checked)) throw 0; var so = kc.getSolarCalendar(); v = so.year + '-' + String(so.month).padStart(2, '0') + '-' + String(so.day).padStart(2, '0'); }
            catch (e) { document.getElementById('er').textContent = q.bad; return; }
          }
          if (!okDate(v)) { document.getElementById('er').textContent = q.bad; return; }
          if (!adult(v)) { state = blank(); $ask.innerHTML = '<p class="warn">' + esc(S.privacy.under) + '</p><button class="block" id="home">' + esc(S.privacy.back) + '</button>'; document.getElementById('home').onclick = function () { landing(); window.scrollTo(0, 0); }; return; }
          state.date = v; say((cal === 'lunar' ? q.cal[1][1] + ' ' : '') + shown.replace(/-/g, '.'), true); next();
        };
      } else if (k === 'time') {
        $ask.innerHTML = '<input id="in" type="time"><label class="check"><input type="checkbox" id="un"> ' + esc(q.unknown) + '</label><button class="block" id="ok">' + esc(L.confirm) + '</button><div class="note" id="er"></div>';
        document.getElementById('ok').onclick = function () { var un = document.getElementById('un').checked, v = document.getElementById('in').value; if (!un && !v) { document.getElementById('er').textContent = q.empty; return; } state.unknownTime = un; state.time = un ? '' : v; say(un ? q.unknown : v, true); next(); };
      } else if (k === 'worry') { opts(q, 'worry', false);
      } else if (k === 'job' || k === 'love') { opts(q, k, true);
      } else {
        $ask.innerHTML = '<textarea id="in" rows="3" maxlength="200" placeholder="' + esc(q.placeholder) + '"></textarea><div class="opts"><button class="ghost" id="skp">' + esc(q.skip) + '</button><button id="ok">' + esc(q.ok) + '</button></div>';
        var fin = function (v) { state.free = v; say(v || q.skip, true); say(v ? q.react : q.reactNone); $ask.innerHTML = ''; setTimeout(next, 700); };
        document.getElementById('ok').onclick = function () { fin(document.getElementById('in').value.trim()); };
        document.getElementById('skp').onclick = function () { fin(''); };
      }
    }
    window.scrollTo(0, 0); ask();
  }
  function ritual() {
    var R = S.ritual, sp = S.speaker.name, els = Object.keys(D.flags);
    $app.innerHTML = '<div class="story fade">' + cutHtml(R.slot, R.ask) + '<p class="warn">' + esc(R.warn) + '</p><div class="sticks">' + els.map(function (_, i) { return '<button class="stick" data-i="' + i + '" aria-label="' + (i + 1) + '">' + pic(slot('stick'), '') + '</button>'; }).join('') + '</div><div id="pk"></div></div>';
    window.scrollTo(0, 0);
    document.querySelectorAll('.stick').forEach(function (b) {
      b.onclick = function () {
        if (state.flag) return;
        var rnd = new Uint32Array(1); if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(rnd); else rnd[0] = Math.floor(Math.random() * 1e9);
        state.flag = els[rnd[0] % els.length];
        document.querySelectorAll('.stick').forEach(function (x) { x.disabled = true; x.classList.toggle('picked', x === b); });
        b.innerHTML = pic(D.flags[state.flag], C.flags[state.flag].name);
        document.getElementById('pk').innerHTML = '<p class="warn fade">' + esc(R.picked) + '</p><button class="block fade" id="see">' + esc(fill(R.confirm, { speaker: sp })) + '</button>';
        document.getElementById('see').onclick = function () { var h = makeHash(state); try { sessionStorage.setItem('saju-free:' + h, state.free || ''); } catch (e) {} location.hash = h; result(state, true); };
      };
    });
  }
  function result(st, fresh) {
    var c = compute(st), r = c.r, L = S.labels, ig = C.ilgan[c.ds], G = function (g) { return C.gods[g] || C.gods['비견']; };
    var key = location.hash, k60 = (function (t) { var h = 5381, i; for (i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return t.length + '-' + h.toString(36); })(key), free = ''; try { free = st.free || sessionStorage.getItem('saju-free:' + key) || ''; } catch (e) {}
    var unlocked = false; try { unlocked = localStorage.getItem('saju-open:' + k60) === '1'; } catch (e) {}
    var top1 = c.top[0] || '비견', top2 = c.top[1] || top1, yg = G(c.years[0]), w = st.worry || 'mind', le = r.lack[0];
    var elLine = (r.excess.length || r.lack.length) ? r.excess.map(function (e) { return e + ' 기운이 많아. ' + (C.element.excess[e] || '') + '.'; }).concat(r.lack.map(function (e) { return e + ' 기운은 모자라. ' + (C.element.lack[e] || '') + '.'; })).join(' ') : C.element.balanced;
    var fl = st.flag && C.flags[st.flag], rel = !fl ? '' : r.lack.indexOf(st.flag) >= 0 ? C.flags.lack : r.excess.indexOf(st.flag) >= 0 ? C.flags.excess : C.flags.even;
    var yb = r.pillars.year.branch, mb = r.pillars.month.branch, hb = r.pillars.hour ? r.pillars.hour.branch : 12, ex = r.excess[0];
    var vars = { name: st.name, year: c.Y, el: st.flag, title: ig.title, zodiac: E.ANIMALS[yb], season: (S.seasonNames || [])[mb] || '' };
    var LG = C.long || {}, lg = function (grp, idx, k) { var o = LG[grp] && LG[grp][idx]; return o && o[k] && o[k].length ? o[k] : null; };
    var EC = LG.echo || {}, ecJ = (EC.job || {})[st.job] || {}, ecL = (EC.love || {})[st.love] || {}, pre = function (t, ps) { return t && ps && ps.length ? [t + ' ' + ps[0]].concat(ps.slice(1)) : ps; };
    var bodies = {
      love: [(st.love ? C.lovestate[st.love] + ' ' : '') + C.love[c.ds]], work: [(st.job ? C.job[st.job] + ' ' : '') + G(top2).work],
      money: [G(top1).money], people: [C.people[c.ds]], mind: [elLine]
    };
    var src = {
      base: lg('ilgan', c.ds, 'base') || [ig.line, elLine], shine: lg('ilgan', c.ds, 'shine') || [ig.tags.join(', ') + '. 이 셋이 네 무기야.', G(top1).work],
      seen: lg('ilgan', c.ds, 'seen') || [C.people[c.ds]], inner: lg('ilgan', c.ds, 'inner') || [C.love[c.ds]],
      blocked: [C.worry[w], C.lights.on + ' ' + C.lights.off], flag: fl ? [fl.base + ' ' + fill(rel, vars)].concat((LG.flags && LG.flags[st.flag]) || []) : [],
      work: pre(ecJ.work, lg('gods', top2, 'work')) || bodies.work, money: pre(ecJ.money, lg('gods', top1, 'money')) || bodies.money,
      love: pre(ecL.love, lg('ilgan', c.ds, 'love')) || bodies.love, match: lg('ilgan', c.ds, 'match') || [C.match.lines[c.ds]], people: pre(ecL.people, lg('ilgan', c.ds, 'people')) || bodies.people,
      body: pre(ecJ.mind, lg('element', le || 'even', 'body')) || [elLine], place: lg('element', le || 'even', 'place') || [le ? fill(C.direction.line, { el: le, dir: C.direction.dirs[le] }) : C.direction.even],
      months: [].concat.apply([], c.months.map(function (m) { var ml = lg('gods', m.god, 'monthLong'); return ml ? [m.m + '월. ' + ml[0]].concat(ml.slice(1)) : [m.m + '월. ' + G(m.god).mon]; })),
      years: [0, 1, 2].map(function (i) { return (c.Y + i) + '년. ' + G(c.years[i]).year; }).concat(['지금 10년. ' + G(c.cur.stemGod).era + ' ' + G(c.cur.branchGod).era]),
      cause: lg('worry', w, 'cause') || [], sign: lg('gods', top2, 'sign') || [], stay: lg('gods', top2, 'stay') || [], grow: lg('gods', top1, 'grow') || [],
      attract: lg('ilgan', c.ds, 'attract') || [], helper: lg('ilgan', c.ds, 'helper') || [], drain: lg('ilgan', c.ds, 'drain') || [],
      warn: lg('element', le || 'even', 'warn') || [], recover: lg('element', le || 'even', 'recover') || [], habit: lg('element', le || 'even', 'habit') || [], daily: lg('element', le || 'even', 'daily') || [],
      space: lg('element', le || 'even', 'space') || [], avoid: lg('element', le || 'even', 'avoid') || [], tidy: lg('element', le || 'even', 'tidy') || [], keep: lg('element', le || 'even', 'keep') || [],
      yearLong: lg('gods', c.years[0], 'yearLong') || [], eraLong: lg('gods', c.cur.stemGod, 'eraLong') || [],
      zface: lg('zodiac', yb, 'face') || [], zluck: lg('zodiac', yb, 'luck') || [], zfit: lg('zodiac', yb, 'fit') || [],
      born: lg('season', mb, 'born') || [], temper: lg('season', mb, 'temper') || [], hourIn: lg('hour', hb, 'inner') || [],
      exTemper: lg('excess', ex, 'temper') || [], exWork: lg('excess', ex, 'work') || [], exLove: lg('excess', ex, 'love') || [], exMoney: lg('excess', ex, 'money') || [], exRest: lg('excess', ex, 'rest') || [], exCalm: lg('excess', ex, 'calm') || [],
      act: ['✅ ' + yg.act[0], '⛔ ' + yg.act[1]], answer: [C.worry[w]].concat(lg('worry', w, 'answer') || bodies[w]), closing: (EC.worry && EC.worry[w] ? [EC.worry[w]] : []).concat([ig.do])
    };
    if (src.zface.length && /^\d{4}-0[12]-/.test(st.date) && L.zodiacNote) src.zface = src.zface.concat([fill(L.zodiacNote, vars)]);
    var lamps = C.lights.areas.map(function (a) { var on = !!c.lit[a[0]]; return '<div class="lamp' + (on ? ' on' : '') + '">' + pic(slot(on ? 'lampOn' : 'lampOff'), '') + '<span>' + esc(a[1]) + '</span></div>'; }).join('');
    var total = r.counts.reduce(function (x, y) { return x + y; }, 0) || 1;
    var cell = function (k, lb) { var p = r.pillars[k]; return '<div><div class="note">' + lb + '</div><div class="han">' + (p ? p.han[0] + '<br>' + p.han[1] : '?<br>?') + '</div><div class="god">' + (p ? esc(r.gods[k].stem) + '<br>' + esc(r.gods[k].branch) : '시간 모름') + '</div></div>'; };
    var covers = {
      char: '<section class="card hero"><div class="lab">' + esc(L.charLine && vars.season ? fill(L.charLine, vars) : st.name) + '</div><div class="charimg">' + pic(D.chars[c.ds], ig.title) + '</div><div class="ctitle">' + esc(L.char) + ' ' + esc(ig.title) + '</div><div class="big">' + esc(ig.line) + '</div><div class="tags">' + ig.tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div></section>',
      lights: '<section class="card"><div class="lab">' + esc(C.lights.title) + '</div><div class="lamps">' + lamps + '</div>' + (fl ? '<div class="flagrow">' + pic(D.flags[st.flag], fl.name) + '<div><div class="lab">' + esc(L.flag) + '</div><div class="ctitle left">' + esc(fl.name) + '</div><p>' + esc(fl.base) + '</p></div></div>' : '') + '</section>',
      shout: '<div class="shout">' + esc(fill(S.shout, vars)) + '</div>',
      place: '<section class="card"><div class="lab">' + esc(C.direction.title) + '</div><div class="bigdir">' + esc(le ? C.direction.dirs[le] : '·') + '</div></section>',
      months: '<section class="card"><div class="lab">' + esc(C.months.title) + '</div><div class="yr">' + c.months.map(function (m) { return '<b>' + m.m + '월</b><span>' + esc(split(G(m.god).mon)[0]) + '</span>'; }).join('') + '</div></section>',
      asked: '<section class="card asked"><div class="lab">' + esc(L.asked) + ' · ' + esc(L[w]) + '</div>' + (free ? '<p class="quote">“' + esc(free) + '”</p>' : '') + '</section>'
    };
    var chapters = S.chapters.filter(function (ch) { return ch.sections.some(function (x) { return (src[x.src] || []).length; }); });
    var cur = 0, ck = 'saju-ch:' + k60; try { cur = Math.min(chapters.length - 1, Number(localStorage.getItem(ck)) || 0); } catch (e) {}
    if (fresh) cur = 0;
    function chapterHtml(i) {
      var ch = chapters[i], h = ['<div class="chead"><div class="lab">' + (i + 1) + '장</div><h2>' + esc(fill(ch.title, vars)) + '</h2></div>'];
      if (ch.cut) h.push(cutHtml(ch.cut.slot, ch.cut.text));
      if (ch.cover && covers[ch.cover]) h.push(covers[ch.cover]);
      ch.sections.forEach(function (x, n) {
        var ps = src[x.src] || []; if (!ps.length) return;
        h.push('<section class="sec"><h3>' + (n + 1) + ') ' + esc(fill(x.h, vars)) + '</h3>' + ps.map(function (p, j) { var a = split(p); return j === 0 ? '<p><span class="open">' + esc(a[0]) + '</span>' + (a[1] ? ' <span class="rest">' + esc(a[1]) + '</span>' : '') + '</p>' : '<p class="rest">' + esc(p) + '</p>'; }).join('') + '</section>');
      });
      if (i === chapters.length - 1) h.push(cutHtml(S.ending.slot, S.ending.text) + '<button class="block" id="friend">' + esc(L.friend) + '</button>' + '<details id="basis"><summary>' + esc(L.basis) + '</summary><div class="pillars">' + cell('hour', '시') + cell('day', '일(나)') + cell('month', '월') + cell('year', '연') + '</div>' + r.counts.map(function (n, k) { return '<div class="bar"><span>' + E.EL[k] + '(' + E.EL_H[k] + ')</span><span><i style="width:' + Math.round(n / total * 100) + '%"></i></span><span>' + n + '</span></div>'; }).join('') + '<p class="note">대운: ' + c.du.list.map(function (x) { return x.startAge + '세 ' + x.ko; }).join(' · ') + '</p></details><p class="note">' + esc(L.note) + '</p><button class="ghost block" id="again">' + esc(L.again) + '</button>');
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
      document.getElementById('chap').innerHTML = '<div class="fade"><div class="topbar"><span>' + (cur + 1) + ' / ' + chapters.length + '장</span><button class="ghost" id="share">' + esc(L.share || '공유') + '</button></div>' + chapterHtml(cur) + '</div>';
      document.getElementById('share').onclick = copyLink;
      var fr = document.getElementById('friend'); if (fr) fr.onclick = friendLink;
      var ag = document.getElementById('again'); if (ag) ag.onclick = function () { try { sessionStorage.removeItem('saju-free:' + location.hash); } catch (e) {} history.replaceState(null, '', location.pathname); state = blank(); landing(); window.scrollTo(0, 0); };
      bar(); if (!keep) window.scrollTo(0, 0);
    }
    function friendLink() { var url = location.origin + location.pathname.replace(/index\.html$/, ''), copy = function () { var ok = function () { toast(L.friendCopied); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, function () { prompt(L.friend, url); }); else prompt(L.friend, url); }; if (navigator.share) navigator.share({ text: L.friendText, url: url }).catch(function (e) { if (!e || e.name !== 'AbortError') copy(); }); else copy(); }
    function copyLink() { var url = location.origin + location.pathname + location.hash, done = function () { notice(L.copied); }, byHand = function () { notice(L.copyByHand, url); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, byHand); else byHand(); }
    function bar() {
      var locked = $res.classList.contains('locked'), last = cur >= chapters.length - 1, $b = document.getElementById('bar');
      $b.innerHTML = '<button class="ghost tocbtn" id="tb">☰ ' + esc(L.toc || '목차') + '</button><button class="ghost" id="pv"' + (cur ? '' : ' disabled') + '>‹ ' + esc(L.prev || '이전') + '</button>'
        + (locked ? '<button id="main">' + esc(L.unlock) + '</button>' : '<button id="nx"' + (last ? ' disabled' : '') + '>' + esc(L.next || '다음') + ' ›</button>');
      document.getElementById('tb').onclick = function () { document.getElementById('toc').classList.add('open'); };
      document.getElementById('pv').onclick = function () { show(cur - 1); };
      if (locked) document.getElementById('main').onclick = function () { $res.classList.remove('locked'); try { localStorage.setItem('saju-open:' + k60, '1'); } catch (e) {} bar(); };
      else document.getElementById('nx').onclick = function () { show(cur + 1); };
    }
    show(cur); if (!fresh && cur > 0) toast((cur + 1) + '장부터 이어서 보여줄게');
  }
  function boot() { var st = readHash(); if (st) { state = st; result(st, false); } else landing(); }
  window.addEventListener('hashchange', function () {
    var st = readHash(); if (st) { if (makeHash(st) !== makeHash(state) || !document.getElementById('res')) { state = st; result(st, false); } }
    else if (!location.hash && document.getElementById('res')) { state = blank(); landing(); window.scrollTo(0, 0); }
  });
  var get = function (f) { return fetch(f, { cache: 'no-cache' }).then(function (r) { return r.json(); }); };
  Promise.all([get('data/story.json'), get('data/copy.json'), get('data/design.json')]).then(function (a) { S = a[0]; if (S.landing && S.landing.title) document.title = S.landing.title; C = a[1]; D = a[2]; boot(); })
    .catch(function (e) { $app.innerHTML = '<p>불러오지 못했어요. 서버 주소로 열어 주세요. (' + esc(e.message) + ')</p>'; });
})();
