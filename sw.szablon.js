// Atelier offline. Lekkie pliki od razu, ciezkie (silnik lustra) w tle, osobno, zeby aktualizacja nie pobierala ich od nowa.
const A = "atelier-__WERSJA__", C = "atelier-silnik-__CIEZKIE_W__", LEKKIE = __LEKKIE__, CIEZKIE = __CIEZKIE__;
self.addEventListener("install", (e) => e.waitUntil(caches.open(A).then((c) => c.addAll(LEKKIE.map((u) => new Request(u, { cache: "reload" }))))));
self.addEventListener("activate", (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith("atelier-") && k !== A && k !== C) await caches.delete(k); await self.clients.claim(); dociagnij(); })()));
async function dociagnij() { const c = await caches.open(C); for (const u of CIEZKIE) if (!(await c.match(u))) { try { await c.add(u); } catch { return; } } }
self.addEventListener("message", (e) => { if (e.data === "teraz") self.skipWaiting(); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  const p = u.href.slice(self.registration.scope.length).split(/[?#]/)[0], ciezki = CIEZKIE.includes(p);
  e.respondWith((async () => { const c = await caches.open(ciezki ? C : A), k = e.request.mode === "navigate" ? "./" : p || "./", m = await c.match(k); if (m) return m; const r = await fetch(e.request); if (r.ok && ciezki) c.put(p, r.clone()); return r; })().catch(() => caches.match("./")));
});
self.addEventListener("push", (e) => { const d = e.data ? e.data.json() : {}; e.waitUntil(self.registration.showNotification(d.tytul || "Atelier", { body: d.tresc || "", icon: "ikony/192.png", badge: "ikony/192.png", data: { adres: d.adres || "#/" } })); });
self.addEventListener("notificationclick", (e) => { e.notification.close(); const a = e.notification.data?.adres || "#/"; e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => { if (l[0]) { l[0].postMessage({ adres: a }); return l[0].focus(); } return self.clients.openWindow("./" + a); })); });
