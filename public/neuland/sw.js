// Merkt sich die Spieldaten im Browser: beim zweiten Besuch lädt nur noch, was sich geändert hat.
// Alle Datenadressen tragen eine Fassung (?v=…), deshalb kann nie Altes zu neuem Programm geraten.
const LAGER = 'neuland-daten';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.includes('/neuland/daten/') || !u.searchParams.has('v')) return;
  e.respondWith((async () => {
    let c; try { c = await caches.open(LAGER); const da = await c.match(e.request.url); if (da) return da; } catch { return fetch(e.request); }
    const r = await fetch(e.request); if (r.status === 200) { const k = r.clone(); e.waitUntil((async () => { try { for (const q of await c.keys()) { const w = new URL(q.url); if (w.pathname === u.pathname && w.search !== u.search) await c.delete(q); } await c.put(e.request.url, k); } catch { /* kein Platz */ } })()); } return r;
  })());
});
