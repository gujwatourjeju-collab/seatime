const CACHE = 'badangttae-v90';
const API_CACHE = 'badangttae-api-v1';
const ASSETS = [
  '/seatime/assets/coastal/tideglass.js',
  '/seatime/assets/coastal/gim/gim-basalt.webp',
  '/seatime/assets/coastal/gim/gim-stone.webp',
  '/seatime/assets/coastal/gim/lava.webp',
  '/seatime/assets/coastal/gim/relief.png',
  '/seatime/assets/coastal/gim/shore.webp',
  '/seatime/',
  '/seatime/index.html',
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
  if (['api.open-meteo.com','marine-api.open-meteo.com'].includes(new URL(url).hostname)) return;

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
        .catch(() => caches.match(e.request).then(cached => cached || new Response('{}', { status: 503 })))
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
      .catch(() => caches.match(e.request).then(cached => cached || new Response('Offline', { status: 503 })))
  );
});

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
