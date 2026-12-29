// Keeps a copy of the page on the phone, so the app opens with no signal. The page itself keeps the last forecast and the lists.
// The map: its program is kept the first time it's used. Streets are kept as you look at them, the newest 700 pieces.
const PAGE = self.registration.scope, HOME = new URL(PAGE).pathname, TILES = "https://tiles.openfreemap.org/", MOST = 700;
const newest = async () => {
  const reply = await fetch(PAGE, { cache: "no-cache" });
  if (!reply.ok) throw new Error("HTTP " + reply.status);
  await (await caches.open("page")).put(PAGE, reply.clone());
  return reply;
};
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(newest()); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

let puts = 0;
async function keep(box, request, reply) {
  try {
    await box.put(request, reply);
    if (++puts % 50 === 1) { const all = await box.keys(); for (const old of all.slice(0, Math.max(0, all.length - MOST))) await box.delete(old); }
  } catch { /* no room: the map still works with signal */ }
}
// Files that never change under their name come from the phone. The list of the newest streets (/planet) comes from the web when there is signal.
async function mapFile(e, name) {
  const box = await caches.open(name), kept = await box.match(e.request), changes = /\/planet$/.test(new URL(e.request.url).pathname);
  if (kept && !changes) return kept;
  try {
    const reply = await fetch(e.request);
    if (reply.status === 200) e.waitUntil(keep(box, e.request, reply.clone()));
    return reply;
  } catch (x) { if (kept) return kept; throw x; }
}
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method === "GET" && url.href.startsWith(PAGE + "map/")) return e.respondWith(mapFile(e, "map"));
  if (e.request.method === "GET" && url.href.startsWith(TILES)) return e.respondWith(mapFile(e, "streets"));
  if (e.request.mode !== "navigate" || ![HOME, HOME + "index.html"].includes(url.pathname)) return;
  e.respondWith((async () => {
    const kept = await caches.match(PAGE), online = newest();
    if (!kept) return online;
    e.waitUntil(online.catch(() => {}));   // a late answer still counts for the next time
    const tooSlow = new Promise(done => setTimeout(done, 1500));
    return (await Promise.race([online.catch(() => null), tooSlow])) || kept;
  })());
});
