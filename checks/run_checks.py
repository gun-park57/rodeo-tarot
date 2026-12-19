# -*- coding: utf-8 -*-
"""타로앱 출시 전 자동 검사 — 헤드리스 엣지로 미리보기(또는 본앱)를 열어 checks/selftest.js 를 돌린다.
예전 matrix.py · biz.py · nx.py 를 대신한다(2026-12-04 재작성). 설치 필요 없음(엣지 + websocket-client).

  python checks/run_checks.py            # 미리보기 검사
  python checks/run_checks.py --main     # 본앱 검사
  python checks/run_checks.py --dev      # 새 작업(dev/) 검사 — 통과 후 미리보기로 옮긴다
하나라도 실패하면 종료 코드 1 → 올리지 않는다.
"""
import argparse, json, os, shutil, socket, subprocess, sys, tempfile, threading, time, urllib.request
import http.server, functools
import websocket

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
def _free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); n = s.getsockname()[1]; s.close(); return n
# 실행마다 빈 포트를 골라, 앞 검사가 중간에 끊겨 남은 엣지와 부딪히지 않게 함(12/6)
SITE_PORT, CDP_PORT = _free_port(), _free_port()
MAIN_SKIP = {'ny'}  # 신년운세(12/19)는 대표 확인 전까지 dev에서만 — 추천 질문(rq)은 12/11 본앱 승격


def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Q, directory=ROOT)
    s = http.server.ThreadingHTTPServer(('127.0.0.1', SITE_PORT), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


class CDP:
    def __init__(self, ws_url):
        self.ws = websocket.create_connection(ws_url, timeout=120, suppress_origin=True)
        self.i = 0

    def call(self, method, **params):
        self.i += 1; mid = self.i
        self.ws.send(json.dumps({'id': mid, 'method': method, 'params': params}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get('id') == mid:
                if 'error' in m: raise RuntimeError(f"{method}: {m['error']}")
                return m.get('result', {})

    def eval(self, expr, timeout=120):
        r = self.call('Runtime.evaluate', expression=expr, awaitPromise=True, returnByValue=True, timeout=timeout * 1000)
        if r.get('exceptionDetails'): raise RuntimeError(r['exceptionDetails'].get('exception', {}).get('description') or str(r['exceptionDetails']))
        return r.get('result', {}).get('value')


def boot_script(cfg, quota_used):
    return """
window.__ERRS = [];
addEventListener('error', e => window.__ERRS.push(String(e.message)));
addEventListener('unhandledrejection', e => window.__ERRS.push('약속 거부: ' + String(e.reason)));
(function (o) { let v; Object.defineProperty(window, 'RODEO_CONFIG', { configurable: true, get() { return v; }, set(x) { v = Object.assign({}, x, o); } }); })(%s);
try { const d = new Date(); if (%d >= 0) localStorage.setItem('rodeo_quota_v1', JSON.stringify({ d: d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(), n: %d })); } catch (e) {}
""" % (json.dumps(cfg), quota_used, quota_used)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--main', action='store_true'); ap.add_argument('--dev', action='store_true'); ap.add_argument('--only'); ap.add_argument('--debug', action='store_true'); ap.add_argument('--break-hold', action='store_true', help='검사기 자체 점검: 읽기 고정을 일부러 끔(실패해야 정상)')
    a = ap.parse_args()
    page = '' if a.main else 'dev/' if a.dev else 'preview/'
    srv = serve()
    prof = tempfile.mkdtemp(prefix='taro_chk_')
    edge = subprocess.Popen([EDGE, '--headless=new', f'--remote-debugging-port={CDP_PORT}', f'--user-data-dir={prof}',
                             '--no-first-run', '--mute-audio', '--disable-extensions', '--window-size=390,844', 'about:blank'],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    results = []
    try:
        tabs = None
        for _ in range(150):  # 엣지가 늦게 뜰 때가 있어 30초까지 기다림
            try: tabs = json.load(urllib.request.urlopen(f'http://127.0.0.1:{CDP_PORT}/json/list')); break
            except Exception: time.sleep(0.2)
        if tabs is None: raise SystemExit('엣지 검사 브라우저가 뜨지 않음(다시 실행)')
        ws = [t for t in tabs if t.get('type') == 'page'][0]['webSocketDebuggerUrl']
        c = CDP(ws)
        c.call('Page.enable'); c.call('Runtime.enable')
        c.call('Emulation.setDeviceMetricsOverride', width=375, height=812, deviceScaleFactor=2, mobile=True)
        js = open(os.path.join(ROOT, 'checks', 'selftest.js'), encoding='utf-8').read()
        origin = f'http://127.0.0.1:{SITE_PORT}'
        base = f'{origin}/{page}'
        free = {'GA_ID': '', 'FEEDBACK_URL': ''}
        stage2 = dict(free, BETA_STAGE=2, FREE_Q=3)
        plan = [
            ('matrix', {'label': '3장·무료 남음', 'spread': 'three', 'q': '이직해도 괜찮을까?', 'n': 3}, free, -1),
            ('matrix', {'label': '5장(일반)·무료 남음', 'spread': 'five', 'q': '이직해도 괜찮을까?', 'n': 5}, free, -1),
            ('matrix', {'label': '5장(재회)·무료 남음', 'spread': 'five', 'q': '그 사람이랑 재회할 수 있을까?', 'n': 5}, free, -1),
            ('matrix', {'label': '3장·무료 소진', 'spread': 'three', 'q': '이직해도 괜찮을까?', 'n': 3}, stage2, 3),
            ('matrix', {'label': '5장(재회)·무료 소진', 'spread': 'five', 'q': '그 사람이랑 재회할 수 있을까?', 'n': 5}, stage2, 3),
            ('biz', None, free, -1),
            ('nx', None, free, -1),
            ('deeplink', None, free, -1),
            ('pwa', None, free, -1),
            ('stock', None, free, -1),
            ('rq', None, free, -1),
            ('ny', None, free, -1),
            ('tone', None, free, -1),
            ('invite', None, free, -1),
        ]
        boot_id = None
        for name, opt, cfg, used in plan:
            if a.only and name != a.only: continue
            if a.main and name in MAIN_SKIP: continue
            if name == 'ny' and not a.dev: continue  # 미리보기 승격 때 이 줄을 지운다
            # rq: 12/12 본앱 승격 후 dev·미리보기·본앱 모두에서 돈다
            c.call('Storage.clearDataForOrigin', origin=origin, storageTypes='all')
            if boot_id: c.call('Page.removeScriptToEvaluateOnNewDocument', identifier=boot_id)
            boot_id = c.call('Page.addScriptToEvaluateOnNewDocument', source=boot_script(cfg, used))['identifier']
            q = '&q=contact&utm_source=yt&utm_content=528hz_test' if name == 'deeplink' else ''
            c.call('Page.navigate', url=base + '?v=chk' + str(int(time.time())) + q)
            t0 = time.time()
            while time.time() - t0 < 20:
                try:
                    if c.eval("document.readyState === 'complete' && !!document.getElementById('mb-input')", 5): break
                except Exception: pass
                time.sleep(0.3)
            time.sleep(1.0)
            c.eval(js)
            if a.debug: c.eval('window.__DEBUG = true')
            if a.break_hold: c.eval('readFrom = function () { READ_HOLD = false; }; true')
            arg = json.dumps(opt) if opt is not None else ''
            try:
                r = c.eval(f'window.__T.{name}({arg})', 120)
            except Exception as e:
                r = {'name': name, 'ok': False, 'notes': [], 'errs': [str(e)[:300]]}
            results.append(r)
            print(('✅ ' if r.get('ok') else '❌ ') + r.get('name', name))
            for n in r.get('notes', []): print('   · ' + str(n))
            for e in r.get('errs', []): print('   ⚠ 오류: ' + str(e))
    finally:
        edge.terminate()
        try: edge.wait(5)
        except Exception: edge.kill()
        srv.shutdown()
        shutil.rmtree(prof, ignore_errors=True)
    bad = [r for r in results if not r.get('ok')]
    print(f"\n결과: {len(results) - len(bad)}/{len(results)} 통과" + ('' if not bad else ' — 실패가 있어 올리지 않음'))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
