(function () {
  'use strict';
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SH_N = 14, REVERSE_RATE = 0.5;
  var FX = (function () {
    var ctx = null, on = true;
    try { on = localStorage.getItem('tarot-sound') !== '0'; } catch (e) {}
    function ac() { if (!on) return null; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } }
    function noise(dur, vol, f0, f1) {
      var c = ac(); if (!c) return;
      var n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
      s.buffer = buf; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); s.stop(t + dur);
    }
    function tone(freq, dur, vol) {
      var c = ac(); if (!c) return;
      var o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
      o.type = 'sine'; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur);
    }
    return {
      get on() { return on; },
      set: function (v) { on = !!v; try { localStorage.setItem('tarot-sound', on ? '1' : '0'); } catch (e) {} },
      whoosh: function (d, v) { noise(d || 1, v || 0.05, 500, 1800); },
      flick: function () { noise(0.07, 0.07, 2600, 1400); },
      thud: function () { noise(0.12, 0.09, 220, 90); },
      bell: function () { tone(880, 0.9, 0.05); tone(1320, 1.1, 0.03); },
      buzz: function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
    };
  })();
  function rnd() { var a = new Uint32Array(1); if (window.crypto && window.crypto.getRandomValues) { window.crypto.getRandomValues(a); return a[0] / 4294967296; } return Math.random(); }
  function shuffled(arr) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fill(t, o) { return String(t).replace(/\{(\w+)\}/g, function (_, k) { return o[k] != null ? o[k] : ''; }); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, RM ? 0 : ms); }); }
  function start(root, o) {
    var T = o.text, order = [], count = 0, energy = 0, busy = false, holding = false, orbit = null, timer = null, chosen = [];
    function newOrder() { order = shuffled(o.deck).map(function (c) { return { card: c, rev: rnd() < REVERSE_RATE }; }); }
    function msg(t) { var m = root.querySelector('.rt-msg'); if (m) m.textContent = t; }
    function stackTf(i) { return 'translate(' + ((i - SH_N) * 0.6) + 'px,' + (-i * 1.6) + 'px) rotate(' + (rnd() * 3 - 1.5).toFixed(1) + 'deg)'; }
    function renderShuffle() {
      newOrder();
      var stk = ''; for (var i = 0; i < SH_N; i++) stk += '<div class="rt-c cb" style="z-index:' + i + ';transform:' + stackTf(i) + '"></div>';
      root.innerHTML = '<div class="rt fade"><p class="rt-msg">' + esc(T.shuffleAsk) + '</p>' +
        '<div class="rt-stage" id="rt-stage" role="button" tabindex="0" aria-label="' + esc(T.btnShuffle) + '"><div class="rt-deck" id="rt-deck">' + stk + '</div><span class="rt-glow" aria-hidden="true"></span></div>' +
        '<p class="rt-hint">' + esc(T.hint) + '</p><div class="rt-meter" aria-hidden="true"><i id="rt-bar"></i></div>' +
        '<div class="opts"><button id="rt-sh">' + esc(T.btnShuffle) + '</button><button class="ghost" id="rt-cut" disabled>' + esc(T.btnCut) + '</button></div>' +
        '<button class="ghost rt-snd" id="rt-snd" aria-pressed="' + FX.on + '">' + (FX.on ? '🔊 ' + esc(T.soundOn) : '🔈 ' + esc(T.soundOff)) + '</button></div>';
      var stage = root.querySelector('#rt-stage');
      root.querySelector('#rt-sh').onclick = tapShuffle;
      root.querySelector('#rt-cut').onclick = renderCut;
      root.querySelector('#rt-snd').onclick = function (e) { FX.set(!FX.on); e.currentTarget.textContent = FX.on ? '🔊 ' + T.soundOn : '🔈 ' + T.soundOff; e.currentTarget.setAttribute('aria-pressed', FX.on); if (FX.on) FX.flick(); };
      bindHold(stage);
    }
    function cardsEl() { return Array.prototype.slice.call(root.querySelectorAll('#rt-deck .rt-c')); }
    function addEnergy(v) { energy = Math.min(1, energy + v); var b = root.querySelector('#rt-bar'); if (b) b.style.width = Math.round(energy * 100) + '%'; }
    function shuffleDone() {
      newOrder(); count++;
      var cut = root.querySelector('#rt-cut'); if (cut) cut.disabled = false;
      msg(energy >= 1 ? T.shuffleFull : fill(T.shuffleDone, { n: count }));
      var st = root.querySelector('#rt-stage'); if (st && !RM) { st.classList.remove('pulse'); void st.offsetWidth; st.classList.add('pulse'); }
    }
    function swirl(minMs) {
      return new Promise(function (resolve) {
        var stage = root.querySelector('#rt-stage'), deck = root.querySelector('#rt-deck');
        if (!stage || !deck) { resolve(); return; }
        var cards = cardsEl(), N = cards.length, W = stage.clientWidth, H = stage.clientHeight;
        var room = Math.max(6, H / 2 - 74 * 0.9 - 6), RX = Math.min(W / 2 - 46, 150), RY = Math.min(room * 0.55, 46), LIFT = Math.min(room * 0.35, 26);
        var seeds = cards.map(function (_, i) { return { a: (i / N) * Math.PI * 2 + rnd() * 0.3, r: 0.75 + rnd() * 0.3, bob: rnd() * Math.PI * 2 }; });
        var done = false, guard = null;
        function settle() {
          if (done) return; done = true; clearInterval(guard);
          stage.classList.remove('swirling');
          shuffled(cards).forEach(function (c) { deck.appendChild(c); });
          cardsEl().forEach(function (c, i) { c.style.filter = ''; c.style.zIndex = i; c.style.transform = stackTf(i); });
          FX.bell(); FX.buzz(12); orbit = null; resolve();
        }
        orbit = { speed: 1, dir: 1, stop: false };
        if (RM) { settle(); return; }
        stage.classList.add('swirling'); FX.whoosh(1.4, 0.05);
        var t0 = performance.now(), last = t0, rot = 0, rise = 0, phase = 'up', downAt = 0, chime = 0;
        function frame(now) {
          if (done) return;
          var dt = Math.min(50, now - last); last = now;
          var ob = orbit; rot += dt * 0.0011 * ob.speed * ob.dir;
          if (phase === 'up') { rise = Math.min(1, rise + dt / 700); if (rise >= 1) phase = 'spin'; }
          if (phase === 'spin' && now - t0 > minMs && ob.stop) { phase = 'down'; downAt = now; FX.whoosh(1.1, 0.04); }
          if (phase === 'down') rise = Math.max(0, 1 - (now - downAt) / 900);
          var e = rise < 0.5 ? 2 * rise * rise : 1 - Math.pow(-2 * rise + 2, 2) / 2;
          cards.forEach(function (c, i) {
            var sd = seeds[i], k = phase === 'down' ? Math.max(0, Math.min(1, e * 1.6 - (i / N) * 0.6)) : e;
            var ang = sd.a + rot * (0.85 + sd.r * 0.3);
            var x = Math.cos(ang) * RX * sd.r * k, y = Math.sin(ang) * RY * sd.r * k - LIFT * k + Math.sin(now / 600 + sd.bob) * 3 * k;
            var depth = (Math.sin(ang) + 1) / 2;
            c.style.transform = 'translate(' + ((i - SH_N) * 0.6 * (1 - k)) + 'px,' + (-i * 1.6 * (1 - k)) + 'px) translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + (Math.cos(ang) * -14 * k).toFixed(1) + 'deg) scale(' + (1 - 0.16 * k + depth * 0.2 * k).toFixed(3) + ')';
            c.style.zIndex = k > 0.05 ? Math.round(depth * 100) : i;
            c.style.filter = k > 0.05 ? 'brightness(' + (0.7 + depth * 0.4).toFixed(2) + ')' : '';
          });
          if (phase === 'spin' && now - chime > 900) { chime = now; FX.flick(); }
          if (phase === 'down' && rise <= 0) { settle(); return; }
          requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
        guard = setInterval(function () { if (performance.now() - last > 1500) settle(); }, 500);
      });
    }
    function bindHold(stage) {
      var lastX = 0;
      function down(e) {
        if (busy || holding) return;
        if (e.cancelable) e.preventDefault();
        try { stage.setPointerCapture(e.pointerId); } catch (er) {}
        holding = true; busy = true; lastX = e.clientX || 0; stage.classList.add('holding'); msg(T.shuffleHold);
        swirl(1600).then(function () { busy = false; addEnergy(0.6); shuffleDone(); });
        timer = setInterval(function () { if (holding) addEnergy(0.05); }, 250);
      }
      function move(e) { if (!holding || !orbit) return; var x = e.clientX || 0, dx = x - lastX; lastX = x; if (Math.abs(dx) > 1) { orbit.dir = dx > 0 ? 1 : -1; orbit.speed = Math.min(2.2, 1 + Math.abs(dx) / 14); } }
      function up() { if (!holding) return; holding = false; clearInterval(timer); stage.classList.remove('holding'); if (orbit) { orbit.stop = true; orbit.speed = 1; } }
      stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move);
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { stage.addEventListener(t, up); });
      stage.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tapShuffle(); } });
      stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    function tapShuffle() {
      if (busy || holding) return; busy = true;
      var p = swirl(2400); if (orbit) orbit.stop = true;
      p.then(function () { addEnergy(0.6); busy = false; shuffleDone(); });
    }
    function renderCut() {
      if (busy || !count) return;
      var piles = [0, 1, 2].map(function (p) { var s = ''; for (var k = 0; k < 5; k++) s += '<span class="cb" style="transform:translate(' + (k * 0.8) + 'px,' + (-k * 1.8) + 'px)"></span>'; return '<button class="rt-pile" data-p="' + p + '" aria-label="' + (p + 1) + '" style="--p:' + p + '">' + s + '</button>'; }).join('');
      root.innerHTML = '<div class="rt fade"><p class="rt-msg">' + esc(T.cutAsk) + '</p><div class="rt-piles">' + piles + '</div></div>';
      FX.whoosh(0.8, 0.04);
      root.querySelectorAll('.rt-pile').forEach(function (b) { b.onclick = function () { pickPile(Number(b.dataset.p)); }; });
    }
    function pickPile(p) {
      if (busy) return; busy = true;
      var n = order.length, a = Math.floor(n / 3), b = Math.floor(n * 2 / 3), parts = [order.slice(0, a), order.slice(a, b), order.slice(b)];
      order = parts[p].concat(parts.filter(function (_, i) { return i !== p; }).reduce(function (x, y) { return x.concat(y); }, []));
      root.querySelectorAll('.rt-pile').forEach(function (el, i) { el.disabled = true; el.classList.add(i === p ? 'chosen' : 'gone'); });
      FX.buzz(15); FX.thud(); msg(fill(T.cutDone, { n: p + 1 }));
      wait(620).then(function () { busy = false; renderFan(); });
    }
    function renderFan() {
      chosen = [];
      var slots = o.positions.map(function (p, i) { return '<div class="rt-slot" id="rt-slot-' + i + '"><span class="rt-slot-c"></span><em>' + esc(p.short) + '</em></div>'; }).join('');
      var cards = order.map(function (_, i) { return '<button class="rt-fc cb" data-i="' + i + '" aria-label="' + (i + 1) + '" style="transition-delay:' + (i * 12) + 'ms"></button>'; }).join('');
      root.innerHTML = '<div class="rt fade"><div class="rt-slots">' + slots + '</div><p class="rt-msg">' + esc(T.fanAsk) + ' <span id="rt-cnt">(0/' + o.count + ')</span></p><p class="warn">' + esc(T.warn) + '</p><div class="rt-fan" id="rt-fan">' + cards + '</div></div>';
      var fan = root.querySelector('#rt-fan');
      requestAnimationFrame(function () { requestAnimationFrame(function () { fan.classList.add('open'); }); });
      FX.whoosh(1.0, 0.045);
      setTimeout(function () { fan.querySelectorAll('.rt-fc').forEach(function (c) { c.style.transitionDelay = '0ms'; }); }, order.length * 12 + 400);
      fan.querySelectorAll('.rt-fc').forEach(function (b) { b.onclick = function () { pick(Number(b.dataset.i), b); }; });
    }
    function fly(btn, si) {
      FX.flick(); FX.buzz(10);
      var slot = root.querySelector('#rt-slot-' + si); if (!slot) return Promise.resolve();
      var tgt = slot.querySelector('.rt-slot-c'), a = btn.getBoundingClientRect(), b = tgt.getBoundingClientRect();
      function land() { slot.classList.add('on'); tgt.classList.add('cb'); FX.thud(); }
      if (RM || !document.body.animate) { land(); return Promise.resolve(); }
      var f = document.createElement('div'); f.className = 'rt-fly cb';
      f.style.left = a.left + 'px'; f.style.top = a.top + 'px'; f.style.width = a.width + 'px'; f.style.height = a.height + 'px';
      document.body.appendChild(f);
      var dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2), sc = b.height / a.height;
      var an = f.animate([{ transform: 'translate(0,0) rotate(0) scale(1)' }, { transform: 'translate(' + (dx * 0.5) + 'px,' + (dy * 0.5 - 40) + 'px) rotate(-14deg) scale(' + ((1 + sc) / 2 * 1.15) + ')', offset: 0.55 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(0) scale(' + sc + ')' }], { duration: 520, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' });
      var landed = false, fin = function () { if (landed) return; landed = true; f.remove(); land(); };
      return Promise.race([an.finished, new Promise(function (r) { setTimeout(r, 900); })]).then(fin, fin);
    }
    function pick(idx, btn) {
      if (busy || chosen.length >= o.count || btn.disabled) return;
      chosen.push(order[idx]); btn.disabled = true; btn.classList.add('picked'); btn.innerHTML = '<span class="rt-no">' + chosen.length + '</span>';
      var n = chosen.length, left = o.count - n, p = fly(btn, n - 1);
      if (left > 0) { msg(fill(T.fanPicked, { pos: o.positions[n - 1].short, left: left }) + ' (' + n + '/' + o.count + ')'); return; }
      busy = true; p.then(function () { return wait(350); }).then(function () { busy = false; renderFlip(); });
    }
    function renderFlip() {
      var opened = 0;
      var cards = chosen.map(function (c, i) {
        return '<div class="rt-fw"><button class="rt-flip" id="rt-flip-' + i + '" data-i="' + i + '" aria-label="' + esc(o.positions[i].short) + '"' + (i ? ' disabled' : '') + '><span class="rt-in"><span class="rt-face cb"></span><span class="rt-face rt-front">' + (c.rev ? '<b class="rt-rev">' + esc(T.reversed) + '</b>' : '') + '<img' + (c.rev ? ' class="rev"' : '') + ' src="' + esc(o.cardSrc(c.card)) + '" alt="' + esc(c.card.name) + '"></span></span></button><em>' + esc(o.positions[i].short) + '</em><strong id="rt-nm-' + i + '">&nbsp;</strong></div>';
      }).join('');
      root.innerHTML = '<div class="rt fade"><p class="rt-msg">' + esc(T.flipAsk) + '</p><div class="rt-flips">' + cards + '</div><div id="rt-end"></div></div>';
      root.querySelectorAll('.rt-flip').forEach(function (b) {
        b.onclick = function () {
          var i = Number(b.dataset.i); if (i !== opened || b.classList.contains('flipped')) return;
          b.classList.add('flipped'); FX.flick(); FX.buzz(12); setTimeout(FX.bell, RM ? 0 : 500);
          root.querySelector('#rt-nm-' + i).textContent = chosen[i].card.name + (chosen[i].rev ? ' · ' + T.reversed : '');
          opened++;
          var nx = root.querySelector('#rt-flip-' + opened); if (nx) { nx.disabled = false; msg(T.flipNext); return; }
          msg(T.flipDone);
          wait(700).then(function () {
            var end = root.querySelector('#rt-end'); end.innerHTML = '<button class="block fade" id="rt-go">' + esc(T.confirm) + '</button>';
            end.querySelector('#rt-go').onclick = function () { o.onDone(chosen.map(function (c) { return { card: c.card, rev: c.rev }; })); };
          });
        };
      });
    }
    renderShuffle();
  }
  window.TarotRitual = { start: start };
})();
