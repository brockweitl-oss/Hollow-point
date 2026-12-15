'use strict';
// A complete shell is a condition for activation. Optional offline packs
// are downloaded with bounded concurrency and verified before upgrade.
importScripts('./offline-list.js');
const {version,assets,shell,bytes}=self.HP_PACK;
const scope=self.registration.scope;
const key=path=>new URL(path,scope).href;
const seal=key('offline-complete');
const owned=name=>/^hp-v[0-9]+(?:-[0-9a-f]+)?$/.test(name);
async function fill(cache,files,status){
  let cursor=0, done=0;
  async function fetchFile(){
    while(cursor<files.length){
      const path=files[cursor++],url=key(path);
      if(!await cache.match(url)){
        const response=await fetch(url,{cache:'reload'});
        if(!response.ok || response.redirected || (path!=='index.html' && response.headers.get('Content-Type')?.startsWith('text/html'))) throw Error(path);
        await cache.put(url,response);
      }
      done++;
      if(status && (done%8===0 || done===files.length)) status(done);
    }
  }
  await Promise.all(Array.from({length:5},()=>fetchFile()));
}
async function verified(c){
  const entries=new Set((await c.keys()).map(x=>x.url));
  return [...shell,...assets].every(file=>entries.has(key(file)));
}
let downloading;
function packageGame(cache,progress){
  if(!downloading) downloading=(async()=>{
    await fill(cache,assets,progress);
    if(!await verified(cache)) throw Error('Incomplete package');
    await cache.put(seal,new Response(version));
  })().finally(()=>{downloading=null;});
  return downloading;
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(version);
  await fill(cache,shell);
  // If offline was enabled before, fully stage the replacement first.
  for(const old of (await caches.keys()).filter(n=>owned(n)&&n!==version)){
    if(await (await caches.open(old)).match(seal)){await packageGame(cache);break;}
  }
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const old of await caches.keys()) if(owned(old)&&old!==version)await caches.delete(old);
  await self.clients.claim();
})()));
self.addEventListener('message',e=>{
  if(!['prepare','verify'].includes(e.data?.op)||!e.ports[0]) return;
  const send=v=>e.ports[0].postMessage({...v,bytes,version});
  e.waitUntil((async()=>{
    const cache=await caches.open(version);
    if(e.data.op==='prepare')await packageGame(cache,n=>send({progress:n/assets.length}));
    send({ready:await verified(cache)});
  })().catch(()=>send({error:true})));
});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET'||!req.url.startsWith(scope)||req.headers.has('range'))return;
  const path=req.url.slice(scope.length).split('?')[0]||'index.html';
  if(!assets.includes(path)&&!shell.includes(path)) return;
  e.respondWith((async()=>{
    const cache=await caches.open(version),url=key(path);
    const hit=await cache.match(url);
    if(hit)return hit;
    const r=await fetch(req);
    if(r.ok&&!r.redirected)try{await cache.put(url,r.clone());}catch{}
    return r;
  })());
});
