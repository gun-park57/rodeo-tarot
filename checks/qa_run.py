# -*- coding: utf-8 -*-
"""풀이 품질 QA 실행기(12/19) — --part 0/4 처럼 나눠 동시에 돌릴 수 있다: 질문 목록을 헤드리스 엣지로 하나씩 실제 풀이까지 돌려 JSON으로 저장한다.
  python checks/qa_run.py <질문.txt> <결과.json> [--page dev/] [--seed 1]
질문.txt 한 줄 = '주제|질문'. 생일·성별·말투·3장/5장·뽑는 자리를 질문마다 돌려 가며 바꾼다(seed 고정이면 같은 조합)."""
import json, os, random, shutil, subprocess, sys, tempfile, time, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import run_checks as RC

PROFILES = [None,
            {'name': '', 'date': '1990-05-15', 'time': '14:30', 'notime': False, 'gender': 'f', 'city': 'seoul'},
            {'name': '민수', 'date': '1985-11-02', 'time': '', 'notime': True, 'gender': 'm', 'city': 'busan'},
            {'name': '', 'date': '1972-02-20', 'time': '07:10', 'notime': False, 'gender': 'f', 'city': 'seoul'},
            {'name': '지훈', 'date': '2001-08-30', 'time': '', 'notime': True, 'gender': 'm', 'city': 'seoul'}]
TONES = ['basic', 'basic', 'basic', 'easy', 'mystic']

def main():
    qfile, ofile = sys.argv[1], sys.argv[2]
    page = 'dev/'
    if '--page' in sys.argv: page = sys.argv[sys.argv.index('--page') + 1]
    seed = int(sys.argv[sys.argv.index('--seed') + 1]) if '--seed' in sys.argv else 1
    part = sys.argv[sys.argv.index('--part') + 1] if '--part' in sys.argv else '0/1'
    pk, pn = map(int, part.split('/'))
    only = set(int(x) for x in sys.argv[sys.argv.index('--only') + 1].split(',')) if '--only' in sys.argv else None  # 다시 돌릴 문항 번호
    qs = [(l.strip().split('|') + [''])[:3] for l in open(qfile, encoding='utf-8') if '|' in l]  # 주제코드|질문|카테고리
    srv = RC.serve(); prof = tempfile.mkdtemp(prefix='taro_qa_')
    edge = subprocess.Popen([RC.EDGE, '--headless=new', f'--remote-debugging-port={RC.CDP_PORT}', f'--user-data-dir={prof}', '--no-first-run', '--mute-audio', '--disable-extensions', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    res = []
    try:
        for _ in range(150):
            try: tabs = json.load(urllib.request.urlopen(f'http://127.0.0.1:{RC.CDP_PORT}/json/list')); break
            except Exception: time.sleep(0.2)
        c = RC.CDP([t for t in tabs if t.get('type') == 'page'][0]['webSocketDebuggerUrl'])
        c.call('Page.enable'); c.call('Runtime.enable')
        c.call('Emulation.setDeviceMetricsOverride', width=375, height=812, deviceScaleFactor=2, mobile=True)
        js = open(os.path.join(RC.ROOT, 'checks', 'qa.js'), encoding='utf-8').read()
        origin = f'http://127.0.0.1:{RC.SITE_PORT}'
        boot = None
        for i, (want, q, cat) in enumerate(qs):
            if i * pn // len(qs) != pk or (only and i + 1 not in only): continue
            rnd = random.Random(seed * 1000 + i)
            pf = PROFILES[i % len(PROFILES)]
            o = {'q': q, 'spread': 'five' if i % 3 == 2 else 'three', 'tone': TONES[i % len(TONES)], 'picks': rnd.sample(range(70), 5)}
            for att in range(2):  # 12/19: 섞기 화면 늦게 뜨는 검사기 타이밍 오류는 한 번 다시
                c.call('Storage.clearDataForOrigin', origin=origin, storageTypes='all')
                if boot: c.call('Page.removeScriptToEvaluateOnNewDocument', identifier=boot)
                src = RC.boot_script({'GA_ID': '', 'FEEDBACK_URL': ''}, -1)
                if pf: src += "\ntry { localStorage.setItem('rodeo_profile_v1', %s); } catch (e) {}" % json.dumps(json.dumps(pf, ensure_ascii=False))
                boot = c.call('Page.addScriptToEvaluateOnNewDocument', source=src)['identifier']
                c.call('Page.navigate', url=f'{origin}/{page}?v=qa{int(time.time())}')
                t0 = time.time()
                while time.time() - t0 < 20:
                    try:
                        if c.eval("document.readyState === 'complete' && !!document.getElementById('mb-input')", 5): break
                    except Exception: pass
                    time.sleep(0.3)
                time.sleep(0.8); c.eval(js)
                try: r = c.eval('window.__QA(%s)' % json.dumps(o, ensure_ascii=False), 90)
                except Exception as e: r = dict(o, err=str(e)[:200])
                if not (r.get('err') and ('섞기' in r['err'] or 'timeout' in r['err'].lower())): break
            r.update({'n': i + 1, 'want': want, 'cat': cat, 'profile': (pf or {}).get('date', '없음') + ('/' + pf['gender'] if pf else '')})
            res.append(r)
            print(i + 1, want, r.get('topic'), r.get('err') or 'ok', flush=True)
            json.dump(res, open(ofile, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    finally:
        edge.terminate(); srv.shutdown(); shutil.rmtree(prof, ignore_errors=True)

if __name__ == '__main__':
    main()
