/* 풀이 품질 QA(12/19): 질문 하나를 실제로 3장/5장 뽑아 풀이 전체 글·카드·주제를 돌려준다. checks/qa_run.py 가 넣어 돌린다. */
(function () {
  const W = ms => new Promise(r => setTimeout(r, ms));
  async function until(fn, ms = 8000, step = 100) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const v = fn(); if (v) return v; } catch (e) { /* 기다림 */ } await W(step); } return null; }
  const $ = s => document.querySelector(s);
  window.__QA = async function (o) {
    const out = { q: o.q, spread: o.spread, tone: o.tone || 'basic', err: '' };
    try {
      if (o.tone && o.tone !== 'basic' && typeof TONE !== 'undefined') await TONE.set(o.tone, false);
      out.topic = typeof topicKey === 'function' ? (topicKey(o.q) || 'general') : '?';
      const inp = await until(() => $('#mb-input')); inp.value = o.q; inp.dispatchEvent(new Event('input'));
      $(`#sp-pick [data-sp="${o.spread}"]`).click();
      const sh = await until(() => $('#btn-shuffle')); if (!sh) throw new Error('섞기 화면 없음');
      sh.click();
      if (!await until(() => !$('#btn-spread').disabled, 9000)) throw new Error('섞기 안 끝남');
      $('#btn-spread').click();
      const pile = await until(() => $('[data-pile="1"]')); pile.click();
      const fan = await until(() => document.querySelectorAll('#fan [data-card]').length >= 70 && document.querySelectorAll('#fan [data-card]'));
      const n = o.spread === 'five' ? 5 : 3;
      const picks = o.picks.slice(0, n);
      for (const i of picks) { fan[i].click(); await W(500); }
      const gate = await until(() => $('#btn-freeq') || $('#btn-coin') || $('.rp-title'), 20000);
      if (gate && gate.id) gate.click();
      const done = await until(() => $('.rp-title'), 25000);
      await W(1200);
      if (!done) out.err = '종합 풀이 안 나옴';
      out.cards = (typeof chosen !== 'undefined' ? chosen : []).map(c => c.id + (c.isReversed ? '(역)' : ''));
      out.cardKo = (typeof chosen !== 'undefined' ? chosen : []).map(c => (c.ko || c.name || c.id) + (c.isReversed ? ' 역방향' : ''));
      out.title = done ? done.textContent : '';
      out.text = document.getElementById('chat-stream').innerText;
      out.html_bad = (document.getElementById('chat-stream').innerHTML.match(/undefined|NaN|\[object|\$\{|\{[a-z]\}/g) || []).slice(0, 5);
    } catch (e) { out.err = String(e.message || e); try { out.text = document.getElementById('chat-stream').innerText.slice(-1500); } catch (e2) {} }
    out.jsErr = (window.__ERRS || []).slice(0, 5);
    return out;
  };
})();
