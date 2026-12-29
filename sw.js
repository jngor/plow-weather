// Keeps a copy of the page on the phone, so the app opens with no signal. The page itself keeps the last forecast.
const PAGE = self.registration.scope, HOME = new URL(PAGE).pathname;
const newest = async () => {
  const reply = await fetch(PAGE, { cache: "no-cache" });
  if (!reply.ok) throw new Error("HTTP " + reply.status);
  await (await caches.open("page")).put(PAGE, reply.clone());
  return reply;
};
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(newest()); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate" || ![HOME, HOME + "index.html"].includes(new URL(e.request.url).pathname)) return;
  e.respondWith((async () => {
    const kept = await caches.match(PAGE), online = newest();
    if (!kept) return online;
    e.waitUntil(online.catch(() => {}));   // a late answer still counts for the next time
    const tooSlow = new Promise(done => setTimeout(done, 1500));
    return (await Promise.race([online.catch(() => null), tooSlow])) || kept;
  })());
});
