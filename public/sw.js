/* Cache only audited local tools and the launch shell; never cache remote printing or AI requests. */
const CACHE='printlab-access-v50-finished-piece-view';
const FILES=['index.html','app.css','app.js','file-import.js','zip-core.js','zip-core-v44.js','print-jobs.js','print-jobs-v44.js','gcode-check.js','model-builder.js','local-projects.js','local-projects-v45.js','local-projects-v46.js','gcode-sim-core.js','gcode-sim-ui.js','gcode-sim-ui-v43.js','gcode-sim-ui-v44.js','gcode-sim-ui-v45.js','gcode-sim-ui-v46.js','product-preview-v46.js','product-preview-v46.css','gcode-sim-worker.js','gcode-sim-worker-v44.js','sim-studio-core.js','sim-studio-gl.js','sim-studio-worker.js','cad-core.js','vendor/earcut.js','cad-precision.js','cad-tools.js','cad-ui.js','cad-worker.js','view-ui.js','mesh-view-core.js','mesh-view.js','mesh-view-v46.js','mesh-software.js','mesh-view-worker.js','screen-ui.js','slice-core.js','slice-remote.js','slice-ui.js','slice-engine-v41.js','slice-engine-v43.js','slice-ui-v41.js','slice-worker.js','manifest.webmanifest','icons/source.webp','icons/k2-se-studio.webp','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable.png','obrir/index.html','obrir/launcher.js','obrir/local.html','obrir/manifest.webmanifest','obrir/icon-180.png','obrir/icon-192.png','obrir/icon-512.png'];
const SCOPE=new URL(self.registration.scope);
const URLS=FILES.map(path=>new URL(path,SCOPE).href);
const PATHS=new Map(URLS.map(url=>[new URL(url).pathname,url]));
PATHS.set(SCOPE.pathname,new URL('index.html',SCOPE).href);
PATHS.set(new URL('obrir/',SCOPE).pathname,new URL('obrir/index.html',SCOPE).href);
PATHS.set(new URL('obrir',SCOPE).pathname,new URL('obrir/index.html',SCOPE).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(URLS.map(url=>new Request(url,{cache:'reload'})));await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys()){if(key.startsWith('printlab-access-')&&key!==CACHE)await caches.delete(key);}await self.clients.claim();})()));
self.addEventListener('message',event=>{if(event.data?.type!=='PRINTLAB_OFFLINE_STATUS'||!event.ports?.[0])return;event.waitUntil((async()=>{let ready=false;try{const cache=await caches.open(CACHE);ready=(await Promise.all(URLS.map(url=>cache.match(url)))).every(Boolean);}catch{}event.ports[0].postMessage({version:CACHE,ready});})());});
self.addEventListener('fetch',event=>{const r=event.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==SCOPE.origin)return;
  if(u.pathname===new URL('online-check.json',SCOPE).pathname){event.respondWith(fetch(r,{cache:'no-store'}));return;}
  if(r.mode==='navigate'&&[new URL('obrir/',SCOPE).pathname,new URL('obrir',SCOPE).pathname,new URL('obrir/index.html',SCOPE).pathname].includes(u.pathname)){event.respondWith(Response.redirect(SCOPE.href,302));return;}
  const canonical=PATHS.get(u.pathname);if(!canonical)return;
  if(r.mode==='navigate'){event.respondWith((async()=>{try{const fresh=await fetch(r,{cache:'no-store'});if(fresh.ok)return fresh;}catch{}const cache=await caches.open(CACHE);return (await cache.match(canonical))||Response.error();})());return;}
  event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(canonical);if(cached)return cached;return fetch(r);})());
});
