const CACHE_NAME = 'nexora-crystal-v13.2.0';

const APP_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/icons.js',
  './js/utils.js',
  './js/storage.js',
  './js/nativeBridge.js',
  './js/theme-manifest.js',
  './js/engines.js',
  './js/motion.js',
  './js/cinema.js',
  './js/themes.js',
  './js/notification.js',
  './js/firebaseconfig.js',
  './js/sync.js',
  './js/navigation.js',
  './js/timetable.js',
  './js/study.js',
  './js/studytracker.js',
  './js/fitness.js',
  './js/habits.js',
  './js/stylestudio.js',
  './js/analytics.js',
  './js/ai-worker.js',
  './js/voiceassistant.js',
  './js/eyetracker.js',
  './js/cockpit.js',
  './js/cinematrailer.js',
  './js/setupwizard.js',
  './js/guide.js',
  './js/settings.js',
  './js/app.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png'
];

const BYPASS_PREFIXES = [
  '/assets/themes/',
  '/assets/exercises/',
  '/assets/ai-bg/',
  '/assets/ocr/',
  '/assets/pdf/',
  '/assets/mediapipe/',
  '/assets/vendor/'
];

const BYPASS_EXTS = ['.mp4', '.webm', '.m4v', '.onnx', '.wasm', '.task', '.lottie'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(APP_ASSETS.map((asset) => cache.add(asset)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((old) => caches.delete(old)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Never intercept byte-range requests (prevents 206 partial-response errors)
  if (req.headers.has('range')) return;

  const url = new URL(req.url);
  const lowerPath = url.pathname.toLowerCase();

  // Never intercept videos, ML models, WASM, or large bundled local folders
  if (
    BYPASS_EXTS.some((ext) => lowerPath.endsWith(ext)) ||
    BYPASS_PREFIXES.some((prefix) => lowerPath.includes(prefix))
  ) {
    return;
  }

  // Only handle same-origin shell files & Google Fonts fallback
  if (url.origin !== self.location.origin) {
    const cacheableFont =
      url.hostname.includes('fonts.googleapis.com') ||
      url.hostname.includes('fonts.gstatic.com');
    if (cacheableFont) {
      event.respondWith(
        caches.match(req).then((cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
            }
            return res;
          }).catch(() => new Response('', { status: 200 }))
        )
      );
    }
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) {
        fetch(req).then((fresh) => {
          if (fresh && fresh.status === 200) {
            caches.open(CACHE_NAME).then((cache) => cache.put(req, fresh.clone()));
          }
        }).catch(() => {});
        return cached;
      }
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      });
    })
  );
});
