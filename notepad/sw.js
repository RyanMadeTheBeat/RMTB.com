// Lets the notepad open without internet. It only touches the notepad's own files, never the store or the songs.
const BOX='notepad-1',FILES=['./','manifest.webmanifest','icon-192.png','icon-512.png','icon-mask.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(BOX).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('notepad-')&&x!==BOX).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const mine=new Set(FILES.map(f=>new URL(f,self.registration.scope).pathname));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!mine.has(u.pathname))return;
 // Newest version first. After 4 seconds without an answer, or with no internet, the saved one opens.
 e.respondWith((async()=>{const box=await caches.open(BOX),key=u.pathname,old=await box.match(key),net=fetch(e.request).then(r=>{if(r.ok)box.put(key,r.clone());return r});
  if(!old)return net;return Promise.race([net.catch(()=>old),new Promise(r=>setTimeout(()=>r(old),4000))]).then(r=>r.ok?r:old)})())});
