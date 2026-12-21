const VERSION='erc-v13';
const SHELL=`${VERSION}-shell`, RUNTIME=`${VERSION}-runtime`, TILES='btl-v11-map-tiles';
const SHELL_URLS=['./','./index.html','./manifest.webmanifest','./assets/icon-192.png','./assets/icon-512.png'];
const EXTERNAL_PRECACHE=[
 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
 'https://raw.githubusercontent.com/stefanodantas/er-optimizer/main/db_full.json',
 'https://raw.githubusercontent.com/stefanodantas/er-optimizer/main/index.html',
 'https://raw.githubusercontent.com/franccesco/eldenmap/main/data/data.js',
 'https://raw.githubusercontent.com/franccesco/eldenmap/main/data/pin-facts.json',
 'https://raw.githubusercontent.com/jw-ofs/elden-ring-map/main/questlines.json'
];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const shell=await caches.open(SHELL);await shell.addAll(SHELL_URLS);
 const runtime=await caches.open(RUNTIME);
 await Promise.all(EXTERNAL_PRECACHE.map(async url=>{try{const req=new Request(url,{mode:'cors'});const res=await fetch(req);if(res.ok||res.type==='opaque')await runtime.put(req,res);}catch(e){/* optional online bootstrap; runtime fetch retries later */}}));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('btl-v10-')||(k.startsWith('btl-v11-')&&k!=='btl-v11-map-tiles')).map(k=>caches.delete(k)));await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const url=new URL(req.url);
 const isTile=url.hostname==='raw.githubusercontent.com'&&url.pathname.includes('/map-tiles/');
 if(isTile){event.respondWith((async()=>{const cache=await caches.open(TILES);const hit=await cache.match(req);if(hit)return hit;try{const res=await fetch(req);if(res.ok||res.type==='opaque')cache.put(req,res.clone());return res;}catch(e){return hit||new Response('',{status:503,statusText:'Offline tile not cached'});}})());return;}
 if(url.origin!==self.location.origin){event.respondWith((async()=>{const cache=await caches.open(RUNTIME);try{const res=await fetch(req);if(res.ok||res.type==='opaque')cache.put(req,res.clone());return res;}catch(e){const hit=await cache.match(req);if(hit)return hit;return new Response('This resource has not been cached yet. Connect once to download it for offline use.',{status:503,headers:{'Content-Type':'text/plain'}});}})());return;}
 event.respondWith((async()=>{const hit=await caches.match(req);if(hit)return hit;try{return await fetch(req);}catch(e){return new Response('Offline resource unavailable.',{status:503});}})());
});
