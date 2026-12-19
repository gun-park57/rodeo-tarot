/* 타로앱 자동 검사 (페이지 안에서 실행) — checks/run_checks.py 가 헤드리스 엣지로 넣어 돌린다.
 * 2026-12-04 타로앱 사업부: 예전 claude.ai 환경의 matrix.py · biz.py · nx.py 를 인수인계 설명대로 다시 만듦.
 *  matrix: 3장·5장(일반·재회) × 무료 질문 남음·소진 → 풀이까지 오류 없이 가고, 결과가 나올 때 화면이 맨 아래로 튀지 않는지
 *  biz   : 모든 카드 × 정/역 × 8주제(+말투)의 풀이 문장에 '카드 수업식' 문장·{s} 남음·카드 이름 끼어듦이 없는지
 *  nx    : 사주 → 별자리 → 궁합 → 처음으로, 결과 끝 '다음엔 뭘 볼까요?' 버튼 이동
 *  tone  : 말투 3종 전환이 풀이 문장을 바꾸고, 뜻(칸)은 그대로인지
 *  invite: 초대 링크(ref)·공유 코인 하루 1회
 * 결과는 { ok, name, notes[], errs[] } */
(function () {
  const TONE_ = () => (typeof TONE !== 'undefined' ? TONE : null), INVITE_ = () => (typeof INVITE !== 'undefined' ? INVITE : null);
  const W = ms => new Promise(r => setTimeout(r, ms));
  async function until(fn, ms = 8000, step = 100) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const v = fn(); if (v) return v; } catch (e) { /* 기다림 */ } await W(step); } return null; }
  const $ = s => document.querySelector(s);
  const errs = () => (window.__ERRS || []).slice();
  const visible = el => !!(el && el.offsetParent !== null && !el.hidden);

  async function reading(spread, q, n) {
    const notes = [];
    const inp = await until(() => $('#mb-input')); if (!inp) return { ok: false, notes: ['질문창 없음'] };
    inp.value = q; inp.dispatchEvent(new Event('input'));
    const sp = $(`#sp-pick [data-sp="${spread}"]`); if (!sp) return { ok: false, notes: ['3장/5장 버튼 없음'] };
    sp.click();
    const sh = await until(() => $('#btn-shuffle')); if (!sh) return { ok: false, notes: ['섞기 화면 안 나옴'] };
    sh.click();
    if (!await until(() => !$('#btn-spread').disabled, 9000)) return { ok: false, notes: ['섞기 끝나지 않음'] };
    $('#btn-spread').click();
    const pile = await until(() => $('[data-pile="1"]')); if (!pile) return { ok: false, notes: ['더미 안 나옴'] };
    pile.click();
    const fan = await until(() => document.querySelectorAll('#fan [data-card]').length >= 70 && document.querySelectorAll('#fan [data-card]'));
    if (!fan) return { ok: false, notes: ['카드 부채 안 나옴'] };
    const picks = [3, 17, 31, 45, 60].slice(0, n);
    for (const i of picks) { fan[i].click(); await W(650); }
    // 앞 카드 무료 풀이 → 결제창(무료 질문 또는 코인) → 심층 풀이
    const st = document.getElementById('chat-stream'), app = document.getElementById('app-screen');
    const gate = await until(() => $('#btn-freeq') || $('#btn-coin') || $('.rp-title'), 20000);
    if (!gate) return { ok: false, notes: ['무료 풀이 뒤 결제창·종합 풀이가 안 나옴'] };
    notes.push('결제창: ' + (gate.id || '종합 바로'));
    if (gate.id) gate.click();
    const head = await until(() => [...st.children].find(x => /\[심층 리딩\]|\[무료 질문/.test(x.textContent)), 8000);
    await W(1600);
    // 읽는 중: 제목(앵커)이 화면 위쪽에 붙어 있고 맨 아래로 튀지 않아야 함
    const anc = (typeof READ_ANCHOR !== 'undefined' && READ_ANCHOR) || head;
    const midTop = anc ? Math.round(anc.getBoundingClientRect().top) : null;
    const midBottom = app.scrollHeight > app.clientHeight + 40 && app.scrollTop + app.clientHeight >= app.scrollHeight - 8;
    notes.push(`읽는 중: 제목 위치=${midTop}px 맨아래=${midBottom}`);
    const done = await until(() => $('.rp-title'), 20000);
    await W(1500);
    notes.push(`종합 풀이=${done ? '나옴' : '없음'}`);
    // 실패 = 읽는 중 제목이 화면 밖(위로 밀려남·아래로 사라짐)으로 나감. 화면 안에 보이면 통과
    const atBottom = midTop === null || midTop < -20 || midTop > app.clientHeight - 40;
    return { ok: !!done && !atBottom, notes };
  }

  async function matrix(opt) {
    const r = await reading(opt.spread, opt.q, opt.n);
    const e = errs();
    return { name: `matrix ${opt.label}`, ok: r.ok && !e.length, notes: r.notes, errs: e };
  }

  /* 카드 수업식(상징 해설) 표현 */
  const LECTURE = /(카드는\s|카드가\s?(의미|상징|나타|뜻)|상징(해요|합니다|하는|이에요)|의미(해요|합니다|하는)|나타내(요|는)|를 뜻해|을 뜻해|원소|정방향은|역방향은|아르카나)/;
  async function allLines(tone) {
    const out = [];
    const deck = typeof FULL_TAROT_DECK !== 'undefined' ? FULL_TAROT_DECK : [];
    const topics = Object.keys(MAJOR_TOPIC[0]);
    const T = TONE_(), prev = T && T.current();
    if (T && tone) await T.set(tone, false);
    for (const t of topics) for (const c0 of deck) for (const rev of [false, true]) {
      const c = Object.assign({}, c0, { isReversed: rev, lucky: false });
      let s = ''; try { s = topicLine(c, t); } catch (e) { s = '!오류 ' + e.message; }
      out.push({ t, id: c.id, rev, s });
    }
    if (T && tone) await T.set(prev || 'basic', false);
    return out;
  }
  async function biz() {
    const notes = [], bad = [];
    const names = (typeof FULL_TAROT_DECK !== 'undefined' ? FULL_TAROT_DECK : []).filter(c => c.type === 'major').map(c => c.ko).filter(x => x && x.length >= 2);
    const tones = TONE_() ? TONE_().list().map(x => x.key) : ['basic'];
    for (const tone of tones) {
      const lines = await allLines(tone);
      for (const x of lines) {
        const why = !x.s ? '빈 문장' : /^!오류/.test(x.s) ? x.s : x.s.includes('{s}') ? '{s} 남음' : LECTURE.test(x.s) ? '수업식 표현' : names.some(nm => x.s.includes(nm + ' 카드')) ? '카드 이름 끼어듦' : '';
        if (why) bad.push(`${tone}/${x.t}/${x.id}${x.rev ? '역' : ''}: ${why} — ${String(x.s).slice(0, 40)}`);
      }
      notes.push(`${tone}: ${lines.length}문장 검사`);
    }
    if (typeof bizStory === 'function') {
      let k = 0; for (const c0 of FULL_TAROT_DECK) for (const rev of [false, true]) { const s = bizStory(Object.assign({}, c0, { isReversed: rev, lucky: false })); k++; if (s && LECTURE.test(s)) bad.push(`사업이야기/${c0.id}: 수업식 — ${s.slice(0, 40)}`); }
      notes.push(`사업 이야기 ${k}문장 검사`);
    }
    return { name: 'biz', ok: bad.length === 0 && !errs().length, notes: notes.concat(bad.slice(0, 30), bad.length > 30 ? [`…외 ${bad.length - 30}건`] : []), errs: errs() };
  }

  async function nx() {
    const notes = [];
    try { localStorage.setItem('rodeo_profile_v1', JSON.stringify({ name: '검사', date: '1995-05-05', time: '10:30', city: 'seoul', gender: 'f' })); } catch (e) { /* 무시 */ }
    const step = async (btnSel, resultId, label) => {
      const b = await until(() => [...document.querySelectorAll(btnSel)].find(visible)); if (!b) { notes.push(`${label}: 버튼 없음`); return false; }
      b.click();
      const ok = await until(() => { const r = document.getElementById(resultId); return r && r.style.display !== 'none' && r.textContent.trim().length > 50 && r.querySelector(':scope > .nx-card'); }, 8000);
      notes.push(`${label}: ${ok ? '결과+다음 카드 OK' : '실패'}`); return !!ok;
    };
    const a = await step('[data-quick="saju"]', 'sj-result', '사주');
    if (!a) { const go = $('#sj-go'); if (go) { go.click(); await W(1500); } }
    const b = await step('#sj-result .nx-card [data-quick="astro"]', 'as-result', '사주→별자리');
    if (!b) { const go = $('#as-go'); if (go) { go.click(); await W(1500); } }
    // 별자리 결과 끝 '처음으로' → 홈
    let home = false;
    const h = [...document.querySelectorAll('#as-result .nx-card [data-go="home"]')].pop();
    if (h) { h.click(); home = !!await until(() => visible($('#mb-input')), 4000); }
    notes.push(`별자리→처음으로: ${home ? 'OK' : '실패'}`);
    // 사주 결과 끝 '궁합 보기' → 궁합 화면이 열리는지(상대 정보가 없으니 화면 전환만 확인)
    await step('[data-quick="saju"]', 'sj-result', '다시 사주');
    const cb = [...document.querySelectorAll('#sj-result .nx-card [data-quick="compat"]')].pop();
    let comp = false;
    if (cb) { cb.click(); comp = !!await until(() => visible(document.getElementById('tab-compat')) || visible(document.getElementById('cp-a')), 4000); }
    notes.push(`사주→궁합 화면: ${comp ? 'OK' : '실패'}`);
    const c = comp;
    return { name: 'nx', ok: a && b && home && c && !errs().length, notes, errs: errs() };
  }

  async function tone() {
    if (!TONE_()) return { name: 'tone', ok: false, notes: ['말투 기능 없음'], errs: errs() };
    const notes = [];
    const c = Object.assign({}, FULL_TAROT_DECK.find(x => x.id === 'maj_20'), { isReversed: false, lucky: false });
    const base = topicLine(c, 'love');
    let changed = 0, ok = true;
    for (const t of TONE.list()) {
      await TONE.set(t.key);
      const s = topicLine(c, 'love');
      notes.push(`${t.label}: ${s}`);
      if (t.key !== 'basic' && s !== base) changed++;
      if (!s) ok = false;
    }
    await TONE.set('basic');
    const btn = $('#tone-btn');
    notes.push(`말투 버튼: ${btn ? '있음' : '없음'}`);
    return { name: 'tone', ok: ok && changed === TONE.list().length - 1 && !!btn && !errs().length, notes, errs: errs() };
  }

  async function invite() {
    if (!INVITE_()) return { name: 'invite', ok: false, notes: ['초대 기능 없음'], errs: errs() };
    const notes = [];
    const url = INVITE.link();
    notes.push('링크: ' + url);
    const b0 = COIN.bal();
    const g1 = INVITE.reward(), g2 = INVITE.reward();
    const b1 = COIN.bal();
    notes.push(`보상 첫번째=${g1} 두번째=${g2} 코인 ${b0}→${b1}`);
    const okLink = /[?&]ref=[a-z0-9]{6,}/.test(url) && /utm_source=invite/.test(url);
    return { name: 'invite', ok: okLink && g1 > 0 && g2 === 0 && b1 === b0 + g1 && !errs().length, notes, errs: errs() };
  }

  async function deeplink() {
    // ?q=contact&utm_content=528hz_test 로 열렸을 때: 질문이 채워지고 섞기 화면으로 바로 가고, 주소에서 q 가 지워져야 함
    const sh = await until(() => $('#btn-shuffle'), 8000);
    const inp = $('#mb-input');
    const noQ = !new URLSearchParams(location.search).has('q');
    const notes = [`섞기 화면=${!!sh} 질문="${inp ? inp.value : ''}" 주소 q 지움=${noQ}`];
    return { name: 'deeplink', ok: !!sh && inp && inp.value === '3개월 안에 그 사람에게 연락이 올까?' && noQ && !errs().length, notes, errs: errs() };
  }

  async function pwa() {
    if (typeof PWA === 'undefined') return { name: 'pwa', ok: false, notes: ['홈 화면 기능 없음'], errs: errs() };
    const notes = [];
    const ml = $('link[rel="manifest"]');
    let man = null; try { man = await (await fetch(ml.href)).json(); } catch (e) { /* 아래에서 실패 */ }
    const icons = man ? await Promise.all(man.icons.map(async i => (await fetch(new URL(i.src, ml.href))).ok)) : [];
    notes.push(`매니페스트: ${man ? man.name + ' / ' + man.display : '없음'} · 아이콘 ${icons.filter(Boolean).length}/${icons.length}`);
    const touch = $('link[rel="apple-touch-icon"]'); const tOk = touch ? (await fetch(touch.href)).ok : false;
    const sw = (await fetch(new URL('sw.js', location.href))).ok;
    notes.push(`아이폰 아이콘=${tOk} 서비스워커 파일=${sw}`);
    const visit = JSON.parse(localStorage.getItem('rodeo_visit_v1') || 'null');
    notes.push('방문 기록: ' + JSON.stringify(visit));
    const row = await until(() => $('#pwa-row'), 4000);
    PWA.showBar('test');
    const bar = await until(() => $('#pwa-bar'), 2000);
    if (bar) bar.querySelector('.pb-go').click();
    const sh = await until(() => $('#pwa-sheet'), 2000);
    const steps = sh ? sh.querySelectorAll('li').length : 0;
    notes.push(`더보기 메뉴=${!!row} 안내 바=${!!bar} 안내 그림 단계=${steps}`);
    if (sh) sh.querySelector('.ps-ok').click();
    const closed = !$('#pwa-sheet');
    // 한 번 보여 준 뒤 닫기(✕) → 3일 쉼
    localStorage.setItem('rodeo_pwa_v1', JSON.stringify({ shown: 1 })); PWA.showBar('test2');
    const b2 = await until(() => $('#pwa-bar'), 1500); if (b2) b2.querySelector('.pb-x').click();
    PWA.showBar('test3'); await W(300);
    const snoozed = !$('#pwa-bar');
    notes.push(`알겠어요로 닫힘=${closed} 닫은 뒤 다시 안 뜸=${snoozed}`);
    const ok = man && man.name === '달빛 타로' && man.display === 'standalone' && icons.length && icons.every(Boolean) && tOk && sw && visit && visit.n >= 1 && row && bar && steps === 3 && closed && snoozed;
    return { name: 'pwa', ok: !!ok && !errs().length, notes, errs: errs() };
  }

  /* 투자 마음가짐(옛 종목) 주제: 법무검토_1208 §10 — 가격 방향·매매 시점·종목 평가·수익률 금지 */
  const STOCK_BAN = /(오르|올라|오를|내리는|내릴|떨어|상승|하락|급등|폭등|반등|주가|시세|매수|매도|사세요|파세요|손절|익절|물타기|타이밍|수익|대박|호재|악재|차익|반드시|확실히|무조건)/;
  async function stock() {
    const notes = [], bad = [];
    const T = TONE_(), tones = T ? T.list().map(x => x.key) : ['basic'];
    for (const tn of tones) {
      if (T) await T.set(tn, false);
      for (const c0 of FULL_TAROT_DECK) for (const rev of [false, true]) {
        const s = topicLine(Object.assign({}, c0, { isReversed: rev, lucky: false }), 'stock');
        if (!s || STOCK_BAN.test(s)) bad.push(`${tn}/${c0.id}${rev ? '역' : ''}: ${s}`);
      }
    }
    if (T) await T.set('basic', false);
    notes.push(`카드 문장 ${tones.length}말투 × 156 검사`);
    const q = '삼성전자 3개월 안에 오를까?';
    notes.push('주제 분류: ' + topicKey(q));
    // 법무 §10: 주식·코인·로또·부동산·투자 질문은 모두 투자 마음가짐으로 가야 함(돈 주제로 새면 안 됨)
    for (const x of ['주식 오를까?', '코인 지금 살까?', '로또 당첨될까?', '지금 생각하는 투자, 해도 될까?', '부동산 지금 사도 될까?', '비트코인 언제 팔까?']) if (topicKey(x) !== 'stock') bad.push(`분류 ${x} → ${topicKey(x)}`);
    const r = await reading('three', q, 3);
    // 카드 백과(더 알아보기 · 이런 사람 · 키워드)는 카드 일반 뜻이라 제외하고, 답·풀이·조언만 본다
    const cl = document.getElementById('chat-stream').cloneNode(true);
    cl.querySelectorAll('.st-more, [class^="dd-"], [class*=" dd-"], details').forEach(x => x.remove());
    document.body.appendChild(cl); cl.style.cssText = 'position:absolute;left:-9999px;width:375px';
    const txt = cl.innerText.split(q).join(''); cl.remove();
    const m = txt.match(new RegExp(STOCK_BAN.source, 'g')) || [];
    const ctx = m.length ? [...new Set(m)].map(w => { const i = txt.indexOf(w); return txt.slice(Math.max(0, i - 20), i + 15).replace(/\s+/g, ' '); }) : [];
    notes.push(`풀이 화면 금지어 ${m.length}개` + (ctx.length ? ' — ' + ctx.join(' / ') : ''));
    notes.push('고정 문구: ' + (txt.includes('투자 조언이나 종목 추천이 아니에요') ? '있음' : '없음'));
    const tq = txt.match(/첫 변화는|안에 충분히 가능|안에 가능성은|안에 바뀔 여지|안엔 빠듯/g) || [];
    notes.push(`시기 답 ${tq.length}개`);
    return { name: 'stock', ok: r.ok && bad.length === 0 && !m.length && !tq.length && topicKey(q) === 'stock' && txt.includes('투자 조언이나 종목 추천이 아니에요') && !errs().length, notes: notes.concat(bad.slice(0, 20)), errs: errs() };
  }

  /* 추천 질문 리스트: 30개 주제 분류·문구 금지어·탭·누르면 시작·공유 링크 */
  async function rq() {
    const notes = [], bad = [];
    const all = window.RQ || [];
    const OK_ALT = { pass: ['work', 'study', 'job'] }; // 12/19 취업·면접 주제(job) 추가
    for (const r of all) {
      if (r.go) continue;
      const got = topicKey(r.q) || 'general', want = OK_ALT[r.k] || [r.t];
      if (!want.includes(got)) bad.push(`주제 ${r.k}: "${r.q}" → ${got} (기대 ${want.join('/')})`);
    }
    for (const r of all) {
      if (/(반드시|확실히|무조건|100%|틀림없)/.test(r.d + r.q)) bad.push(`단정 ${r.k}`);
      if (r.t === 'stock' && STOCK_BAN.test(r.d + r.q)) bad.push(`투자 금지어 ${r.k}: ${r.d}`);
    }
    notes.push(`질문 ${all.length}개 · 주제·문구 문제 ${bad.length}건`);
    const box = await until(() => $('#rq-box'), 6000);
    const tabs = box ? box.querySelectorAll('.rq-tabs button').length : 0;
    let perTab = [];
    if (box) for (const b of box.querySelectorAll('.rq-tabs button')) { b.click(); await W(60); perTab.push(b.textContent.replace(/^\S+\s/, '') + ' ' + box.querySelectorAll('.rq-card').length); }
    notes.push(`탭 ${tabs}개: ${perTab.join(' / ')}`);
    // 공유 링크
    let link = '';
    try { userContext.customQuery = all[0].q; link = window.__shareLink ? window.__shareLink() : ''; } catch (e) { link = '오류 ' + e.message; }
    notes.push('공유 링크: ' + link);
    const linkOk = /[?&]q=contact/.test(link) && /utm_source=share/.test(link);
    // 연락운 첫 카드 누르면 바로 시작
    box && box.querySelector('[data-tab="contact"]').click(); await W(80);
    const card = box && box.querySelector('.rq-card .rq-go'); if (card) card.click();
    const sh = await until(() => $('#btn-shuffle'), 8000);
    const inp = $('#mb-input');
    notes.push(`누르면 섞기 화면=${!!sh} 질문="${inp ? inp.value : ''}"`);
    return { name: 'rq', ok: all.length === 30 && bad.length === 0 && tabs === 7 && linkOk && !!sh && !errs().length, notes: notes.concat(bad.slice(0, 20)), errs: errs() };
  }

  /* 2027 신년운세: 배너→시트→입력→리포트(12달·분야 4·토정비결)·삼재·충·200명 계산·타로 3장 이어 보기 */
  async function ny() {
    const notes = [], bad = [];
    if (!window.NY) return { name: 'ny', ok: false, notes: ['NY 없음'], errs: errs() };
    NY.mount(true);
    const bn = await until(() => $('#ny-banner'), 6000);
    notes.push('배너=' + !!bn + ' 시즌=' + NY.inSeason(new Date(2026, 11, 20)) + '/' + NY.inSeason(new Date(2027, 2, 2)));
    bn && bn.click(); await W(120);
    const f = $('[data-ny-form]');
    notes.push('생일 없을 때 입력창=' + !!f);
    if (f) { f.date.value = '1990-05-15'; f.time.value = '14:30'; f.gender.value = 'f'; f.querySelector('.ny-go').click(); }
    await W(200);
    const body = $('#ny-body'), txt = body ? body.innerText : '';
    const mons = body ? body.querySelectorAll('.ny-months li').length : 0, areas = body ? body.querySelectorAll('.ny-area').length : 0;
    notes.push(`리포트: 달 ${mons} · 분야 ${areas} · 토정비결=${/토정비결/.test(txt)} · 등급=${(body && body.querySelector('.ny-badge') || {}).textContent}`);
    if (/(반드시|확실히|무조건|100%|틀림없)/.test(txt)) bad.push('단정 표현');
    let saved = null; try { saved = JSON.parse(localStorage.getItem('rodeo_profile_v1')); } catch (e) { /* 무시 */ }
    notes.push('내 정보에 저장=' + !!(saved && saved.date === '1990-05-15'));
    // 삼재·충 확인: 1991-06-01(양띠, 입춘 뒤) → 날삼재 / 일지 축(丑)이면 충
    const s1 = NY.calc({ date: '1991-06-01', notime: true, gender: 'm' });
    if (s1.si !== 2) bad.push('양띠 날삼재 아님: ' + s1.si);
    let fails = 0, chungOk = true;
    for (let i = 0; i < 200; i++) {
      const d = new Date(1950 + (i * 37) % 56, (i * 5) % 12, 1 + (i * 7) % 28), ds = d.toISOString().slice(0, 10);
      try { const r = NY.calc({ date: ds, notime: i % 2 === 0, time: '09:10', gender: i % 3 ? 'f' : 'm' }); if (r.months.length !== 12) fails++; if (r.P.day.branch === 1 && !r.rel.some(x => x[0] === 'chung' && x[1] === '일지')) chungOk = false; NY.report({ date: ds, notime: true, gender: 'f' }); } catch (e) { fails++; if (fails < 3) bad.push(ds + ' ' + e.message); }
    }
    notes.push(`200명 계산 실패 ${fails} · 축 일지 충=${chungOk}`);
    // 타로 3장 이어 보기
    const tb = $('[data-ny-tarot]'); tb && tb.click();
    const sh = await until(() => $('#btn-shuffle'), 8000);
    const inp = $('#mb-input');
    notes.push(`타로 이어 보기: 섞기=${!!sh} 질문="${inp ? inp.value : ''}" 시트 닫힘=${$('#ny-ov') ? $('#ny-ov').hidden : '?'}`);
    const ok = !!bn && !!f && mons === 12 && areas === 4 && /토정비결/.test(txt) && /2027/.test(txt) && saved && saved.date === '1990-05-15' && !fails && chungOk && !!sh && !bad.length;
    return { name: 'ny', ok: !!ok && !errs().length, notes: notes.concat(bad), errs: errs() };
  }

  window.__T = { matrix, biz, nx, tone, invite, deeplink, pwa, stock, rq, ny };
})();
