// Prima la rete, cosi' la pagina e' sempre l'ultima; se non risponde entro un secondo e mezzo
// (nessuna rete, o un wifi senza internet) si apre la copia tenuta qui.
const NAME='l6-orbite',FILES=['./','manifest.webmanifest','icon.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES)))});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const kept=()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./'):undefined));
  const net=fetch(e.request).then(async r=>{if(r.ok){const c=r.clone();await (await caches.open(NAME)).put(e.request,c)}return r});
  e.waitUntil(net.catch(()=>{}));
  const late=new Promise(ok=>setTimeout(ok,1500)).then(kept).then(r=>r||net);
  e.respondWith(Promise.race([net.catch(async()=>await kept()||Response.error()),late]));
});
