/* Service worker for abdelrahmanhamed800.github.io
   Pages are network-first, so a fresh course-files refresh is never hidden by the cache.
   Same-origin static files are cached here.
   Quran audio lives on other hosts and stays untouched UNLESS the visitor downloaded it
   from the Quran page: those surahs sit in their own cache (AUDIO) and are served
   cache-first with byte ranges, so they play with no connection. */
var CACHE = 'ah-site-v16';
var AUDIO = 'ah-quran-audio-v1';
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
            /* Only site caches from older versions are dropped. Downloaded audio is
               never thrown away by an update: it can be more than a gigabyte. */
            return Promise.all(keys.filter(function (k) {
                return k.indexOf('ah-site-') === 0 && k !== CACHE;
            }).map(function (k) { return caches.delete(k); }));
        }).then(function () { return self.clients.claim(); })
    );
});

/* A downloaded surah, answered from the cache. Media elements ask for a byte range,
   so the cached blob is sliced and returned as a 206: that is what lets the player
   seek inside a file it never re-downloads. */
function fromCache(req, hit) {
    if (hit.type === 'opaque') return hit;          // stored without CORS: no readable size, play it whole
    return hit.blob().then(function (blob) {
        var size = blob.size;
        var type = hit.headers.get('content-type') || 'audio/mpeg';
        var m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
        if (!m) {
            return new Response(blob, {
                status: 200,
                headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes' }
            });
        }
        var start, end;
        if (m[1] === '') { start = Math.max(0, size - Number(m[2])); end = size - 1; }
        else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Number(m[2]); }
        if (!isFinite(start) || !isFinite(end) || start >= size || start < 0) {
            return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
        }
        if (end >= size) end = size - 1;
        return new Response(blob.slice(start, end + 1, type), {
            status: 206,
            headers: {
                'Content-Type': type,
                'Content-Length': String(end - start + 1),
                'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
                'Accept-Ranges': 'bytes'
            }
        });
    });
}

self.addEventListener('fetch', function (e) {
    var req = e.request;
    if (req.method !== 'GET') return;

    var url;
    try { url = new URL(req.url); } catch (err) { return; }

    var isAudio = req.destination === 'audio' || /\.mp3$/i.test(url.pathname);
    if (isAudio) {
        e.respondWith(
            caches.open(AUDIO).then(function (cache) {
                return cache.match(url.href, { ignoreVary: true });
            }).then(function (hit) {
                if (hit) return fromCache(req, hit);
                return fetch(req);              // not downloaded: stream it like before
            }).catch(function () { return fetch(req); })
        );
        return;
    }

    if (url.origin !== self.location.origin) return;            // fonts: straight to the network
    if (url.pathname.indexOf('/sw.js') === 0) return;

    /* The /preview/ pages are the design drafts: always fetched straight from the
       server, never stored here and never answered from a cache, so a draft can
       never be shown as an older copy. */
    if (url.pathname.indexOf('/preview/') === 0) {
        e.respondWith(fetch(req, { cache: 'reload' }).catch(function () { return fetch(req); }));
        return;
    }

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
