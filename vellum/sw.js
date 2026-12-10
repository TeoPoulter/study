const PREFIX='vellum-cache-';const CACHE=PREFIX+"e6c0187fc6e6-pages2";const BASE="/vellum/";const ASSETS=["/vellum/pages-route.js","/vellum/assets/Account-BXV0qVLN.js","/vellum/assets/Admin-D3gl9Qs5.js","/vellum/assets/Editor-Dd3-1p8p.js","/vellum/assets/Import-BDJGXf-R.js","/vellum/assets/Settings-CYi-OZ6u.js","/vellum/assets/import-draft-eiEBsBVu.js","/vellum/assets/index-CY9ZhaZ-.js","/vellum/assets/index-YDuyqTZp.css","/vellum/data/AMAR-Level-1-Sets.json","/vellum/data/AQA-French-7652-Curriculum.json","/vellum/data/AQA-Topic-Sets.json","/vellum/data/French-906-Terms.json","/vellum/data/French-Level-Sets.json","/vellum/data/Names-of-Allah-99.json","/vellum/data/Seerah-Key-Dates-40.json","/vellum/favicon.svg","/vellum/fonts/Inter-LICENSE.txt","/vellum/fonts/Noto-Naskh-LICENSE.txt","/vellum/fonts/SOURCES.txt","/vellum/fonts/inter.woff2","/vellum/fonts/noto-naskh-arabic.ttf","/vellum/icons/vellum-192.png","/vellum/icons/vellum-512-maskable.png","/vellum/icons/vellum-512.png","/vellum/index.html","/vellum/manifest.webmanifest"];
// Keep the app shell and its hashed bundles together across Pages releases.
const SHELL=BASE+'index.html';
const ENTRY=ASSETS.find(path=>/\/assets\/index-[\w-]+\.js$/.test(path));
const STYLE=ASSETS.find(path=>/\/assets\/index-[\w-]+\.css$/.test(path));
const screen=/^(?:|index\.html|home|admin|archive|arabic(?:\/level-1)?|browse|create|curriculum|french|help|import|my-sets|privacy|settings|trash|auth\/(?:callback|email|recover|reset|signin|signup)|(?:collection|set|edit|session|share|test)\/[^/]+)\/?$/;
async function matchesBuild(response){
 if(!response?.ok||!ENTRY||!STYLE)return false;
 const html=await response.clone().text();
 return html.includes('"'+ENTRY+'"')&&html.includes('"'+STYLE+'"');
}
async function ensureShell(cache){
 if(await matchesBuild(await cache.match(SHELL)))return;
 const url=new URL(SHELL,self.location.origin);
 url.searchParams.set('vellum-build',CACHE);
 const response=await fetch(url,{cache:'reload',credentials:'omit'});
 if(!await matchesBuild(response))throw new Error('Matching app entry is not published yet.');
 await cache.put(SHELL,response);
}
async function prepare(){
 const cache=await caches.open(CACHE);
 const missing=await Promise.all(ASSETS.filter(path=>path!==SHELL).map(async path=>await cache.match(path)?null:path));
 const needed=missing.filter(Boolean);
 if(needed.length)await cache.addAll(needed.map(path=>new Request(new URL(path,self.location.origin),{cache:'reload',credentials:'omit'})));
 await ensureShell(cache);
 return cache;
}
self.addEventListener('install',event=>event.waitUntil(prepare().then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',event=>{
 if(event.data?.type!=='cache-study-app'||!event.ports[0])return;
 event.waitUntil(prepare().then(()=>event.ports[0].postMessage({ready:true,count:ASSETS.length}),()=>event.ports[0].postMessage({ready:false})));
});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(BASE))return;
 if(request.mode==='navigate'&&screen.test(url.pathname.slice(BASE.length))){
  event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(SHELL))||fetch(request)));
 }else if(ASSETS.includes(url.pathname)){
  event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(url.pathname))||fetch(request)));
 }
});
