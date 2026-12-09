/* Service worker for abdelrahmanhamed800.github.io
   Pages are network-first, so a fresh course-files refresh is never hidden by the cache.
   Only same-origin static files are cached. Quran audio lives on other hosts and is never touched. */
var CACHE = 'ah-site-v12';
var SHELL = ['/pwa.js', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];

self.addEventListener('install', function (e) {
    e.waitUntil(
        caches.open(CACHE).then(function (c) {
            return Promise.all(SHELL.map(function (u) {
                return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
            }));
        }).then(function () { return self.skipWaiting(); })
    );
});

self.addEventListener('activate', function (e) {
    e.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
        }).then(function () { return self.clients.claim(); })
    );
});

self.addEventListener('fetch', function (e) {
    var req = e.request;
    if (req.method !== 'GET') return;

    var url;
    try { url = new URL(req.url); } catch (err) { return; }
    if (url.origin !== self.location.origin) return;            // audio and fonts: straight to the network
    if (url.pathname.indexOf('/sw.js') === 0) return;

    var isPage = req.mode === 'navigate' || req.destination === 'document';

    if (isPage) {
        e.respondWith(
            fetch(req, { cache: 'no-store' }).then(function (res) {
                if (res && res.ok) {
                    var copy = res.clone();
                    caches.open(CACHE).then(function (c) { c.put(req, copy); });
                }
                return res;
            }).catch(function () {
                return caches.match(req).then(function (hit) {
                    return hit || caches.match('/');
                });
            })
        );
        return;
    }

    e.respondWith(
        caches.match(req).then(function (hit) {
            var fresh = fetch(req).then(function (res) {
                if (res && res.ok) {
                    var copy = res.clone();
                    caches.open(CACHE).then(function (c) { c.put(req, copy); });
                }
                return res;
            }).catch(function () { return hit; });
            return hit || fresh;
        })
    );
});
