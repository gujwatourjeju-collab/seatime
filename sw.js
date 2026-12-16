const CACHE = 'badangttae-v116-coast-wave-candidate1';
const SHELL = '/seatime/index.html';
const SHELL_MARKER = 'data-app-shell="coastal-modern"';
const API_CACHE = 'badangttae-api-v2';
const ASSETS = [
  '/seatime/assets/marine/marine.js?v=wave-motion1',
  '/seatime/assets/marine/buoys.json',
  '/seatime/assets/brand/loader-dcb19861.png',
  '/seatime/assets/coastal/hydro/east-sand.js?v=coastfix20261216b',
  '/seatime/assets/coastal/hydro/east/sandy-shore.webp',
  '/seatime/assets/coastal/hydro/coastal-wave.js?v=shorelight1',
  '/seatime/assets/coastal/hydro/coastal-foam-motion.js?v=hydro1',
  '/seatime/assets/coastal/hydro/west-water.js?v=wave-motion1',
  '/seatime/assets/coastal/hydro/west-water-soft.js?v=wave-motion1',
  '/seatime/assets/coastal/hydro/west-flat.js?v=coastfix20261216b',
  '/seatime/assets/coastal/hydro/south-shelf.js?v=coastfix20261216b',
  '/seatime/assets/coastal/hydro/jeju-basalt.js?v=coastfix20261216b',
  '/seatime/assets/coastal/hydro/weather-lab.js?v=wave-motion1',
  '/seatime/assets/coastal/hydro/live-coast.js?v=tidecont1',
  '/seatime/assets/coastal/scene.js?v=shorelight1',
  '/seatime/assets/coastal/moon-depth.js?v=1',
  '/seatime/assets/coastal/tideglass.js?v=wave-motion1',
  '/seatime/assets/coastal/gim/cg-material-v1.webp',
  '/seatime/assets/coastal/hydro/west/marine-ripple-v5.webp',
  '/seatime/assets/coastal/hydro/west/mudflat-ebb-v5.webp',
  '/seatime/assets/coastal/hydro/south/rock-shelf.webp',
  '/seatime/assets/coastal/hydro/reference/18.webp',
  '/seatime/assets/coastal/hydro/reference/55.webp',
  '/seatime/assets/coastal/hydro/reference/235.webp',
  '/seatime/assets/coastal/tideglass.js',
  '/seatime/assets/coastal/gim/gim-basalt.webp',
  '/seatime/assets/coastal/gim/gim-stone.webp',
  '/seatime/assets/coastal/gim/lava.webp',
  '/seatime/assets/coastal/gim/relief.png',
  '/seatime/assets/coastal/gim/shore.webp',
  '/seatime/manifest.json',
  '/seatime/tide-backup.json',
  '/seatime/logo.png',
  '/seatime/icon-192.png',
  '/seatime/icon-512.png',
  '/seatime/icon-maskable.png',
  '/seatime/assets/coastal/fish.webp',
  '/seatime/assets/coastal/jeju-west.webp',
  '/seatime/assets/coastal/scene.js',
  '/seatime/assets/coastal/gimnyeong.js',
  '/seatime/assets/coastal/gim-water.webp',
  '/seatime/assets/coastal/gim-basalt.webp',
  '/seatime/assets/coastal/gim-stone.webp',
  '/seatime/assets/coastal/shore-life.webp',
  '/seatime/assets/coastal/south-east.webp',
  '/seatime/assets/coastal/west-croaker.webp',
];

// API 도메인 목록 (네트워크 우선, 실패 시 캐시)
const API_HOSTS = [
  'api.open-meteo.com',
  'supabase.co',
  'd5.co.kr',
  'dapi.kakao.com',
];

function isApiRequest(url) {
  return API_HOSTS.some(h => url.includes(h));
}

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE && k !== API_CACHE).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = e.request.url;
  const target = new URL(url);
  if(e.request.method !== 'GET') return;
  if(target.origin === self.location.origin && e.request.mode === 'navigate' &&
    (target.pathname === '/seatime/' || target.pathname === SHELL)) {
    e.respondWith(loadAppShell(e.request, target));
    return;
  }
  if (['api.open-meteo.com','marine-api.open-meteo.com'].includes(target.hostname)) return;
  // Never reuse an authenticated API response for a later viewer/session.
  if (target.hostname.endsWith('.supabase.co') || e.request.headers.has('Authorization')) return;

  // API 요청: 네트워크 우선, 실패 시 캐시 fallback
  if (isApiRequest(url)) {
    // POST 요청(supabase)은 캐시 불가 → 네트워크만
    if (e.request.method !== 'GET') return;

    e.respondWith(
      fetch(e.request)
        .then(res => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(API_CACHE).then(c => c.put(e.request, clone));
          }
          return res;
        })
        .catch(() => caches.open(API_CACHE).then(c=>c.match(e.request)).then(cached => cached || new Response('{}', { status: 503 })))
    );
    return;
  }

  // 정적 자산: 네트워크 우선, 실패 시 캐시 fallback (강제 업데이트 보장)
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() => caches.open(CACHE).then(c=>c.match(e.request)).then(cached => cached || new Response('Offline', { status: 503 })))
  );
});

async function loadAppShell(request,target) {
  const clean = !target.search;
  try {
    const response = await fetch(request,{cache:'no-store'});
    if(response.ok && (response.headers.get('Content-Type')||'').includes('text/html') &&
       (await response.clone().text()).includes(SHELL_MARKER)) {
      if(clean) try { await (await caches.open(CACHE)).put(SHELL,response.clone()); } catch(_) {}
      return response;
    }
  } catch (_) {}
  if(clean) try {
    const cached=await (await caches.open(CACHE)).match(SHELL);
    if(cached) return cached;
  } catch (_) {}
  return new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>바당때</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#10273b;color:#eef7fa;font:16px system-ui}main{text-align:center;padding:24px}a{color:#a8e8db}</style><main><h1>바당때</h1><p>연결을 확인하고 다시 열어 주세요.</p><a href="">다시 시도</a></main>',{
    status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}
  });
}

// ═══ Web Push 알림 수신 ═══
self.addEventListener('push', e => {
  let data = { title: '바당때', body: '알림이 도착했어요' };
  try { data = e.data.json(); } catch (_) {}
  const options = {
    body: data.body || '',
    icon: '/seatime/icon-192.png',
    badge: '/seatime/icon-192.png',
    tag: data.tag || 'badangttae-noti',
    data: { url: data.url || '/seatime/' },
    vibrate: [200, 100, 200],
    requireInteraction: true
  };
  e.waitUntil(self.registration.showNotification(data.title || '바당때', options));
});

// 알림 클릭 → 앱 열기
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/seatime/';
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if (c.url.includes('/seatime') && 'focus' in c) return c.focus();
      }
      return clients.openWindow(url);
    })
  );
});

// 새 버전 감지 → 클라이언트에 알림 + 강제 활성화
self.addEventListener('message', e => {
  if (e.data === 'CHECK_UPDATE') {
    e.source.postMessage({ type: 'SW_VERSION', version: CACHE });
  }
  if (e.data && e.data.action === 'skipWaiting') {
    self.skipWaiting();
  }
});

