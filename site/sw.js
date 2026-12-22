// Nexus service worker: the world works offline once visited.
// The build fills in the precache list and a version hash.
const VERSION = "nexus-@VERSION@";
const PRECACHE = /*@PRECACHE@*/[];
const RUNTIME = "nexus-runtime";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== RUNTIME).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const fresh = async (req) => {
  // network first, so new papers and fixes arrive; the cache answers when offline
  try {
    const res = await fetch(req);
    if (res.ok) (await caches.open(VERSION)).put(req, res.clone());
    return res;
  } catch (err) {
    return (await caches.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? caches.match("./") : Response.error());
  }
};

const stale = async (req) => {
  // cache first, refreshed in the background (fonts and other files from elsewhere)
  const cache = await caches.open(RUNTIME);
  const hit = await cache.match(req);
  const net = fetch(req).then((res) => { if (res.ok || res.type === "opaque") cache.put(req, res.clone()); return res; }).catch(() => hit);
  return hit || net;
};

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.pathname.includes("/api/")) return; // the tutor is always live
  if (url.origin !== location.origin) {
    if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(stale(req));
    // Python for the playground and the coding judge: a versioned build, so once fetched it works offline
    else if (url.hostname === "cdn.jsdelivr.net" && url.pathname.startsWith("/pyodide/")) e.respondWith(stale(req));
    return;
  }
  if (req.mode === "navigate" || url.pathname.endsWith(".json") || url.pathname.endsWith("/index.html")) { e.respondWith(fresh(req)); return; }
  e.respondWith(caches.match(req).then((hit) => hit || fresh(req)));
});
