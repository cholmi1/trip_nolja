// 인터넷이 없어도 앱과 저장한 일정이 열리게 한다. 일정 자체는 브라우저 저장 공간에 있고, 여기서는 앱 파일·본 사진·본 지도를 보관한다.
const V = '%VERSION%', APP = 'app-' + V, PIC = 'pic-1', MAP = 'map-1', CORE = "%CORE%";
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => ![APP, PIC, MAP].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const trim = async (c, max) => { const k = await c.keys(); if (k.length > max + 20) await Promise.all(k.slice(0, k.length - max).map(x => c.delete(x))); };
async function first(e, name, max) { // 보관한 것을 먼저 쓴다
  const c = await caches.open(name), hit = await c.match(e.request); if (hit) return hit;
  const r = await fetch(e.request); if (r.ok || (r.type === 'opaque' && name === PIC)) e.waitUntil(c.put(e.request, r.clone()).then(() => max && trim(c, max)).catch(() => {})); return r;
}
async function fresh(e, name, key = e.request, ms = 5000) { // 새것을 먼저 받고, 안 되면 보관한 것을 쓴다
  const c = await caches.open(name), net = fetch(e.request).then(r => { if (r.ok) e.waitUntil(c.put(key, r.clone()).catch(() => {})); return r; });
  const hit = await c.match(key); if (!hit) return net;
  return Promise.race([net.catch(() => hit), new Promise(r => setTimeout(() => r(hit), ms))]);
}
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return;
  if (u.origin === location.origin) {
    if (u.pathname.startsWith('/api/')) return;
    if (q.mode === 'navigate') { if (u.pathname === '/' || u.pathname === '/index.html') e.respondWith(fresh(e, APP, './', 3500)); return; }
    if (/^\/(a|f|img)\//.test(u.pathname) || /\.(png|webmanifest)$/.test(u.pathname)) e.respondWith(first(e, APP)); return;
  }
  if (u.hostname === 'commons.wikimedia.org' && u.pathname.includes('/Special:FilePath/')) return e.respondWith(first(e, PIC, 60));
  if (u.hostname === 'tiles.openfreemap.org') return e.respondWith(/^\/(planet|natural_earth|fonts|sprites)\//.test(u.pathname) && /\.(pbf|png|json)$/.test(u.pathname) ? first(e, MAP, 700) : fresh(e, MAP));
});
