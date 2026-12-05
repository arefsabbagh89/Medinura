/* MEDINURA Service Worker
   - Offline: App-Seite (mit allen Tipps und Quizfragen), Manifest und Icons werden zwischengespeichert.
   - Aktualisierung: Bei Internetverbindung wird immer zuerst die neueste Seite geladen (Netzwerk zuerst),
     der Zwischenspeicher dient nur als Rückfall. Neue Version des Service Workers übernimmt sofort. */
var VERSION = "medinura-v3";
var CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function networkFirst(req, fallbackKey) {
  return fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(fallbackKey || req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(fallbackKey || req).then(function (hit) { return hit || caches.match("./index.html"); });
  });
}

function staleWhileRevalidate(req) {
  return caches.open(VERSION).then(function (c) {
    return c.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) { if (res && (res.ok || res.type === "opaque")) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
      return hit || net;
    });
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === "navigate") { e.respondWith(networkFirst(req, "./index.html")); return; }
    e.respondWith(networkFirst(req));
    return;
  }
  /* Schriften von Google: einmal laden, danach offline verfügbar */
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(staleWhileRevalidate(req));
  }
});

self.addEventListener("message", function (e) { if (e.data === "skipWaiting") self.skipWaiting(); });
