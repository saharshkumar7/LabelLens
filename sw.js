/* LabelLens service worker — caches the app + OCR engine files so it keeps working
   on showcase day even if the Wi-Fi drops (after it has been opened once online). */
const CACHE = 'labellens-v1.0.0';
const SHELL = ['./', 'index.html', 'css/style.css', 'assets/logo.svg', 'manifest.webmanifest',
  'js/data-medicines.js', 'js/data-ingredients.js', 'js/analyzer.js', 'js/i18n.js', 'js/ocr.js', 'js/samples.js', 'js/app.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.includes('openfoodfacts')) return; // always live
  const put = res => { if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
  if (url.origin === self.location.origin) { // own files: network first, so edits show up immediately
    e.respondWith(fetch(req).then(put).catch(() => caches.match(req)));
    return;
  }
  e.respondWith( // CDN files (OCR engine, fonts): cache first

    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
