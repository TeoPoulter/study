const PREFIX='vellum-cache-';const CACHE=PREFIX+"af068042c3b1-pages1";const BASE="/vellum/";const ASSETS=["/vellum/pages-route.js","/vellum/assets/Account-BdvEw3xg.js","/vellum/assets/Admin-BKGul1xZ.js","/vellum/assets/Editor-surnhnpK.js","/vellum/assets/Import-BTiRFDVZ.js","/vellum/assets/Settings-BIFE1PoY.js","/vellum/assets/import-draft-D_YdOZCB.js","/vellum/assets/index-BqOfp9uA.js","/vellum/assets/index-YDuyqTZp.css","/vellum/data/AMAR-Level-1-Sets.json","/vellum/data/AQA-French-7652-Curriculum.json","/vellum/data/AQA-Topic-Sets.json","/vellum/data/French-906-Terms.json","/vellum/data/French-Level-Sets.json","/vellum/data/Names-of-Allah-99.json","/vellum/data/Seerah-Key-Dates-40.json","/vellum/favicon.svg","/vellum/fonts/Inter-LICENSE.txt","/vellum/fonts/Noto-Naskh-LICENSE.txt","/vellum/fonts/SOURCES.txt","/vellum/fonts/inter.woff2","/vellum/fonts/noto-naskh-arabic.ttf","/vellum/icons/vellum-192.png","/vellum/icons/vellum-512-maskable.png","/vellum/icons/vellum-512.png","/vellum/index.html","/vellum/manifest.webmanifest"];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith(BASE)||u.pathname.endsWith('/config.json')||u.pathname.includes('/api/')||u.pathname.startsWith(BASE+'workbooks/'))return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).then(response => {
  const dynamicRoute = /^\/vellum\/(?:collection|set|edit|session|share|test)\/[^/]+\/?$/.test(u.pathname);
  if (response.status === 404 && dynamicRoute) return caches.match(BASE+'index.html').then(shell => shell || response);
  return response;
}).catch(()=>caches.match(BASE+'index.html')));return;}if(ASSETS.includes(u.pathname))e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request)));});
self.addEventListener('message',event=>{
 if(event.data?.type!=='cache-study-app'||!event.ports[0])return;
 const port=event.ports[0];
 event.waitUntil((async()=>{
  try{
   const cache=await caches.open(CACHE);
   const missing=await Promise.all(ASSETS.map(async path=>await cache.match(path)?null:path));
   const needed=missing.filter(Boolean);
   if(needed.length)await cache.addAll(needed);
   port.postMessage({ready:true,count:ASSETS.length});
  }catch{port.postMessage({ready:false});}
 })());
});
