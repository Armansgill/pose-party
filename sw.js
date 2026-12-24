// Offline support: everything is cached on first visit, then served from the cache.
const VERSION = 'pose-party-v3';
importScripts('./art/art.js');
const FILES = [
  "./",
  "index.html",
  "css/style.css",
  "css/figure.css",
  "js/poses.js",
  "js/tips.js",
  "js/figure.js",
  "js/app.js",
  "art/art.js",
  ...POSE_ART.ids.map(id => 'art/' + id + '.' + POSE_ART.ext),
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "audio/music-cozy.mp3",
  "audio/voice/airplane.mp3",
  "audio/voice/arabesque.mp3",
  "audio/voice/bridge.mp3",
  "audio/voice/bridgeleg.mp3",
  "audio/voice/butterfly.mp3",
  "audio/voice/candle.mp3",
  "audio/voice/cartwheel.mp3",
  "audio/voice/circles.mp3",
  "audio/voice/crab.mp3",
  "audio/voice/forearm.mp3",
  "audio/voice/frog.mp3",
  "audio/voice/gold.mp3",
  "audio/voice/handstand.mp3",
  "audio/voice/hold.mp3",
  "audio/voice/hollow.mp3",
  "audio/voice/hsplits.mp3",
  "audio/voice/jacks.mp3",
  "audio/voice/learned.mp3",
  "audio/voice/lsit.mp3",
  "audio/voice/lunge.mp3",
  "audio/voice/march.mp3",
  "audio/voice/middlesplits.mp3",
  "audio/voice/next.mp3",
  "audio/voice/pike.mp3",
  "audio/voice/plank.mp3",
  "audio/voice/ready.mp3",
  "audio/voice/routine.mp3",
  "audio/voice/scorpion.mp3",
  "audio/voice/sideplank.mp3",
  "audio/voice/splits.mp3",
  "audio/voice/standsplit.mp3",
  "audio/voice/star.mp3",
  "audio/voice/sticker.mp3",
  "audio/voice/straddle.mp3",
  "audio/voice/strhand.mp3",
  "audio/voice/superman.mp3",
  "audio/voice/toes.mp3",
  "audio/voice/tree.mp3",
  "audio/voice/tuck.mp3",
  "audio/voice/turn.mp3",
  "audio/voice/vsit.mp3",
  "audio/voice/warmup.mp3",
  "audio/voice/win1.mp3",
  "audio/voice/win2.mp3",
  "audio/voice/win3.mp3",
  "audio/voice/winner.mp3",
  "audio/voice/ybalance.mp3"
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => {
      // Audio elements ask for byte ranges; a full cached response works for them too.
      const fresh = fetch(e.request).then(res => {
        if (res.ok && res.status === 200 && new URL(e.request.url).origin === location.origin) {
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put(e.request, copy));
        }
        return res;
      });
      if (hit) { fresh.catch(() => {}); return hit; }
      return fresh;
    }).catch(() => caches.match('index.html'))
  );
});
