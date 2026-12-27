// Versioned service worker. Network first (a new deploy always wins), cache as offline fallback.
// Only deletes its OWN old caches (cap-*), never another game's on the same github.io origin.
// The music streams with Range requests: it is not precached (offline = no music).
// Camille's voice clips (v1.3.0, ~200 KB; v1.3.2 Essai 1 Camille Jeune QC) are precached and served from the cache when offline.
const VERSION = 'cap-1.3.2';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'src/app.css', 'src/main.js', 'src/config.js', 'src/i18n.js', 'src/strings/en.js', 'src/strings/fr.js',
  'src/save.js', 'src/ghost.js', 'src/levels.js', 'src/view.js', 'src/fx.js', 'src/background.js', 'src/chunks.js', 'src/zoom.js', 'src/quality.js', 'src/textures.js', 'src/input.js', 'src/audio.js', 'src/ui.js', 'src/game.js',
  'src/world/player.js', 'src/world/enemies.js', 'src/world/props.js', 'src/world/sweep.js',
  'assets/voices/title_parc.mp3', 'assets/voices/jump1.mp3', 'assets/voices/jump2.mp3', 'assets/voices/jump3.mp3', 'assets/voices/collect1.mp3', 'assets/voices/collect2.mp3', 'assets/voices/pet.mp3', 'assets/voices/powerup.mp3', 'assets/voices/hurt1.mp3', 'assets/voices/hurt2.mp3', 'assets/voices/win1.mp3', 'assets/voices/win2.mp3',
  'vendor/phaser.min.js', 'vendor/touch-controls/touch-controls.js', 'vendor/touch-controls/touch-controls.css',
  'fonts/nunito-latin-wght-normal.woff2', 'assets/img/atlas.webp', 'assets/img/atlas.json', 'assets/img/camille-hero.webp', 'assets/img/melon-hero.webp',
  'assets/img/slice-ui.webp', 'assets/img/icon-192.png', 'assets/img/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('cap-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin || req.headers.has('range')) return;
  const voice = new URL(req.url).pathname.includes('/assets/voices/');
  if (req.url.endsWith('.mp3') && !voice) return;
  if (voice) { // voice clips: cache first (they never change within a version), network if missing
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok && r.status === 200) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return r;
    })));
    return;
  }
  e.respondWith(fetch(req).then((r) => {
    if (r.ok && r.status === 200) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return r;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
});
