const C='wain-v29';
const FILES=['./','index.html','manifest.json','icon-192.png','icon-512.png','config.js','data/places-iraq.json','i18n.js','lib/qrcode.js','privacy.html','app.js','app.css',
 'lib/maplibre-gl.css','lib/maplibre-gl.js','lib/mapbox-gl-rtl-text.js','lib/firebase-app-compat.js','lib/firebase-auth-compat.js','lib/firebase-firestore-compat.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=e.request.url;
  if(e.request.method!=='GET')return;
  const tiles=u.startsWith('https://tiles.openfreemap.org/');
  if(!u.startsWith(self.location.origin)&&!tiles)return;
  e.respondWith(fetch(e.request).then(r=>{
    if(r.ok)caches.open(C).then(c=>c.put(e.request,r.clone()));
    return r;
  }).catch(()=>caches.match(e.request)));
});
