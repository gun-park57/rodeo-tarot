/* 달빛 타로 서비스워커 (2026-12-04 타로앱 사업부) — 홈 화면 앱이 바로 열리도록 첫 화면을 보관한다.
 * 원칙: 앱 화면·설정(html·js·json)은 항상 인터넷 먼저(최신 유지), 끊겼을 때만 보관본. 카드 그림(webp)만 보관본 먼저.
 * 외부(구글 분석·글꼴 등)는 건드리지 않는다. */
const CACHE = 'moon-tarot-v1';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith(new URL('saju/', self.registration.scope).pathname)) return; /* 압구정 사주는 따로 도는 앱이라 보관하지 않는다 */
  if (url.pathname.startsWith(new URL('tarot/', self.registration.scope).pathname)) return; /* 새 압구정 타로도 따로 도는 앱이라 보관하지 않는다 */
  if (/\.(webp|png|jpg)$/i.test(url.pathname)) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res;
    }));
    return;
  }
  if (req.mode === 'navigate' || /\.(js|json|html|webmanifest)$/i.test(url.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const res = await fetch(req);
        if (res.ok) c.put(req.mode === 'navigate' ? new Request(url.origin + url.pathname) : req, res.clone());
        return res;
      } catch (err) {
        return (await c.match(req.mode === 'navigate' ? url.origin + url.pathname : req, { ignoreSearch: true })) || Response.error();
      }
    })());
  }
});
