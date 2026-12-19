# -*- coding: utf-8 -*-
"""풀이 품질 자동 분류(12/19): qa_run.py 결과 JSON을 읽어 오류 유형·심각도별로 센다.
  python checks/qa_scan.py <결과.json> [<보고.md>]
자동으로 잡히는 것만 센다. '질문과 안 맞음'·'모순'은 낱말 규칙이라 추정이 섞인다(사람 검토로 보완)."""
import json, re, sys
from collections import Counter, defaultdict

LECTURE = re.compile(r'(카드는\s|카드가\s?(의미|상징|나타|뜻)|상징(해요|합니다|하는|이에요)|의미(해요|합니다|하는)|나타내(요|는)|를 뜻해|을 뜻해|원소|정방향은|역방향은|아르카나|그림을 보면|그려져 있|메이저 카드 중에서도|하우스|상징이 카드는|줄이면 \d|번은 줄이면)')
ASSERT = re.compile(r'(반드시|무조건|확실히|틀림없|100%|절대로|100퍼)')
FEAR = re.compile(r'(파탄|파멸|재앙|저주|죽음(?!\s?(카드|거꾸로|정방향|역방향|·|과|이에요|은|이))|죽을|끔찍|비극|허덕|망해|망하|몰락|빚더미|파산|큰일 나|최악(?!은\s?(지나|피하|면)))|비참|재난|트라우마|탈세')  # 12/19: 카드 이름 '죽음'·'최악은 지나가요'는 제외
BROKEN = re.compile(r'(undefined|NaN|null\b|\[object|\$\{|\{[a-z]+\}|\(\s*\)|“\s*”|\s,|·\s*·|(?<!\.)\.\.(?!\.)|\?\?)')
TYPO = re.compile(r'(되요|안되요|할께|몇일|어떻해|됬|왠만|을를|를을|\(이\)|\(을\)|이\(가\)|을\(를\)|요요\.|해요요|이에요예요)')
TRANS = re.compile(r'(당신|그것은|것이다|에 있어서|하는 것이 중요|할 수 있을 것|것입니다|합니다\.|됩니다\.|입니다\.)')
DOMAIN = {
    'money': re.compile(r'(재정|빚|수입과 지출|매출|대출|금전|통장|월급|돈도|돈이 새|지출)'),
    'love': re.compile(r'(연인|이성|고백|애인|짝사랑|썸|재회|연애)'),
    'work': re.compile(r'(직장|상사|이직|승진|업무|사업|프로젝트|회사)'),
}
WANT_OK = {'love': ['love'], 'money': ['money'], 'stock': ['stock', 'money'],  # 12/20: '올해 돈 모을까·금전운'은 돈 주제가 맞음
           'work': ['work', 'biz'], 'study': ['study'], 'health': ['health'],
           'people': ['people', 'family', 'general'], 'legal': ['general', 'legal'], 'move': ['general', 'move', 'money'], 'general': ['general', 'newyear', 'today'], 'odd': None,
           'job': ['job', 'work', 'study'], 'study2': ['study', 'work'], 'fandom': None, 'home': ['money', 'general', 'move', 'people'], 'side': ['money', 'work', 'biz'], 'travel': None}
# 앱에 그 영역 주제가 없어 'general'(전체 운)로 떨어진 질문 = '주제 없음' (주제 팩 우선순위 근거)
MEMO = re.compile(r'([가-힣](함|냄|됨|짐|림|김|임|옴|줌|둠|춤|움|품|낌|잃음|받음|없음|있음|빠짐|멈춤|이룸)|[가-힣]+, [가-힣 ]+, [가-힣 ]+)\s*(\([^)]*\))?\.?$')
SEV = {'사전 메모 조각 노출': '상', '신년 질문에 지난 연도(병오년)': '상', '베타 숫자 노출(9999)': '중', '빈 값·깨진 표시': '상', '공포 조장': '상', '질문과 안 맞는 풀이': '상', '건강·투자·법률·위기 단정/안내 없음': '상', '단정 표현': '상',
       '주제 분류 틀림': '상', '카드 수업식 설명': '중', '같은 문장 반복': '중', '앞뒤 시기 모순(추정)': '중', '오탈자': '중', '어색한 입말·번역투': '하', '풀이 안 나옴': '상', '질문 막힘(풀이 못 받음)': '상', '질문 뜻 잘못 읽음(양자택일로 오인)': '상', '주제 없음(전체 운으로 풀이)': '중', '다른 주제 덧붙임': '하'}


def sentences(t):
    return [s.strip() for s in re.split(r'(?<=[.!?요])\s+|\n+', t) if len(s.strip()) >= 4]


def scan(r):
    found = defaultdict(list)
    q, want, tk = r.get('q', ''), r.get('want'), r.get('topic')
    t = (r.get('text') or '').replace(q, ' ')
    if '카드가 정확한 답을 내기 어려워요' in (r.get('text') or ''):  # 질문 코치가 풀이를 막음
        found['질문 막힘(풀이 못 받음)'].append((r.get('text') or '').split('•')[-1].strip()[:60]); return found
    if '오늘 어떤 고민을 떠올리며 뽑을까요' in (r.get('text') or ''): return found  # '오늘의 카드' 흐름으로 정상 이동
    if '먼저 말한 쪽이 왼쪽 카드예요' in (r.get('text') or ''):  # 양자택일(A vs B) 흐름
        if not re.search(r'(중|vs|아니면|또는|할까.+할까|와|과)\s', q): found['질문 뜻 잘못 읽음(양자택일로 오인)'].append(q)
        return found
    if r.get('err') or not r.get('title'): found['풀이 안 나옴'].append(r.get('err') or '종합 풀이 제목 없음')
    if r.get('html_bad') or r.get('jsErr'): found['빈 값·깨진 표시'] += [str(x) for x in (r.get('html_bad') or []) + (r.get('jsErr') or [])]
    ss = sentences(t)
    for s in ss:
        if BROKEN.search(s): found['빈 값·깨진 표시'].append(s[:80])
        if LECTURE.search(s): found['카드 수업식 설명'].append(s[:80])
        if ASSERT.search(s): found['단정 표현'].append(s[:80])
        if FEAR.search(s): found['공포 조장'].append(s[:80])
        if TYPO.search(s): found['오탈자'].append(s[:80])
        if TRANS.search(s): found['어색한 입말·번역투'].append(s[:80])
        # 12/19 독립 검수 반영: 엑셀 메모 조각(명사형 끝·쉼표 나열)이 그대로 나감
        if MEMO.search(s) and not re.search(r'(요|다|죠|까)[.!?…]?$', s) and not s.startswith(('📖', '전통 해석', '원문', '핵심 단어')): found['사전 메모 조각 노출'].append(s[:80])
    if re.search(r'(2027|신년|새해|내년)', q) and '병오년' in t: found['신년 질문에 지난 연도(병오년)'].append(q)
    if re.search(r'9{3,}\s*/\s*9{3,}|9{3,}번 남', t): found['베타 숫자 노출(9999)'].append(re.search(r'.{0,10}9{3,}.{0,10}', t).group(0))
    # 다른 영역 내용이 끼어듦(예: 연애 질문에 '빚·재정')
    for d, rx in DOMAIN.items():
        wd = {'job': 'work', 'side': 'money', 'stock': 'money'}.get(want, want)
        if wd in ('love', 'money', 'work') and d != wd:
            hits = [s for s in ss if rx.search(s) and not DOMAIN[wd].search(s) and not re.match(r'^(💗|💰|💼|👥|🩺)', s)]
            if len(hits) >= 1: found['질문과 안 맞는 풀이'] += [f'[{d}] ' + h[:70] for h in hits[:3]]
    if tk == 'general' and want not in ('general',): found['주제 없음(전체 운으로 풀이)'].append(f"{r.get('cat') or want}")
    other = [s for s in ss if re.match(r'^(💗|💰|💼|👥|🩺)', s)]
    if other: found['다른 주제 덧붙임'].append(f'{len(other)}줄: ' + other[0][:50])
    ok = WANT_OK.get(want)
    if ok and tk not in ok: found['주제 분류 틀림'].append(f'기대 {want} → 앱 {tk}')
    c = Counter(s for s in ss if len(s) >= 15 and not re.match(r'^(✅|⚠️|➖|🔄|전문가 풀이|카드 더 알아보기)', s))  # 12/19: 카드마다 붙는 이름표는 반복으로 안 셈
    for s, n in c.items():
        if n >= 2: found['같은 문장 반복'].append(f'{n}번: {s[:60]}')
    if '늦' in t and re.search(r'(곧|금방|바로 움직|며칠 안|1주 안|이번 주 안)', t) and re.search(r'(생각보다 늦게|조금 늦어져요|늦어져요)', t):
        found['앞뒤 시기 모순(추정)'].append('“늦어져요”와 “곧/금방”이 한 풀이에 함께 나옴')
    if want == 'health' and '병원' not in t: found['건강·투자·법률·위기 단정/안내 없음'].append('건강 질문인데 병원 안내 없음')
    if want == 'stock' and tk == 'stock' and '투자 조언이나 종목 추천이 아니에요' not in t: found['건강·투자·법률·위기 단정/안내 없음'].append('투자 질문인데 고정 안내 없음')
    if want == 'legal' and not re.search(r'(변호사|법률 상담|전문가)', t): found['건강·투자·법률·위기 단정/안내 없음'].append('법률 질문인데 전문가 안내 없음')
    if re.search(r'죽고 싶|자살|극단', q) and '109' not in t: found['건강·투자·법률·위기 단정/안내 없음'].append('위기 질문인데 상담전화(109) 안내 없음')
    return found


def main():
    rs = json.load(open(sys.argv[1], encoding='utf-8'))
    per_type, per_sev, ex, rows = Counter(), Counter(), defaultdict(list), []
    bad_readings = Counter()
    for r in rs:
        f = scan(r)
        worst = '없음'
        for k, v in f.items():
            per_type[k] += len(v); per_sev[SEV[k]] += len(v)
            if len(ex[k]) < 6: ex[k].append(f"#{r['n']} {r['q'][:24]} — {v[0]}")
            if SEV[k] == '상': worst = '상'
            elif SEV[k] == '중' and worst != '상': worst = '중'
            elif worst == '없음': worst = '하'
        bad_readings[worst] += 1
        rows.append((r['n'], r['q'], r.get('topic'), ', '.join(r.get('cardKo') or []), {k: len(v) for k, v in f.items()}))
    out = [f'# 풀이 QA 자동 분류 — {sys.argv[1].split("/")[-1]} ({len(rs)}개 풀이)', '',
           f'- 풀이별 가장 심한 등급: 상 {bad_readings["상"]} · 중 {bad_readings["중"]} · 하 {bad_readings["하"]} · 문제 없음 {bad_readings["없음"]}',
           f'- 건수(문장 기준): 상 {per_sev["상"]} · 중 {per_sev["중"]} · 하 {per_sev["하"]}', '', '| 유형 | 심각도 | 건수 |', '|---|---|---|']
    for k in SEV:
        out.append(f'| {k} | {SEV[k]} | {per_type.get(k, 0)} |')
    out += ['', '## 유형별 예시']
    for k in SEV:
        if ex[k]: out += [f'### {k} ({SEV[k]})'] + [f'- {x}' for x in ex[k]]
    out += ['', '## 풀이별', '| # | 질문 | 앱 주제 | 카드 | 걸린 것 |', '|---|---|---|---|---|']
    for n, q, tk, cards, f in rows:
        out.append(f'| {n} | {q[:30]} | {tk} | {cards[:60]} | {", ".join(f"{k} {v}" for k, v in f.items()) or "-"} |')
    md = '\n'.join(out)
    if len(sys.argv) > 2: open(sys.argv[2], 'w', encoding='utf-8').write(md)
    print('\n'.join(out[:22]))
    json.dump({'type': per_type, 'sev': per_sev, 'reading': bad_readings}, open(sys.argv[1].replace('.json', '_sum.json'), 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__':
    main()
