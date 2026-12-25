// Keeps Himno on the device, so it opens without internet. The page and the hymns are stored first, photos and piano sounds after that.
const CORE_NAME='himno-core-%HASH%', MEDIA_NAME='himno-media-%MEDIAHASH%', CORE=%CORE%, MEDIA=%MEDIA%;
self.addEventListener('install',e=>e.waitUntil(caches.open(CORE_NAME).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('himno-')&&k!==CORE_NAME&&k!==MEDIA_NAME)await caches.delete(k);
  await clients.claim();
})()));
let busy=null;
async function media(){
  const c=await caches.open(MEDIA_NAME);let n=0;
  const say=async()=>{for(const w of await clients.matchAll())w.postMessage({media:n,of:MEDIA.length})};
  for(const u of MEDIA){
    if(!await c.match(u)){try{const r=await fetch(u);if(r.ok)await c.put(u,r);else continue}catch{continue}}
    n++;if(n%4===0||n===MEDIA.length)await say();
  }
  await say();busy=null;
}
self.addEventListener('message',e=>{if(e.data==='media')e.waitUntil(busy??=media());if(e.data==='go')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith((async()=>{
    const hit=await caches.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true});if(hit)return hit;
    const r=await fetch(e.request);
    if(r.ok&&/\/(photos|piano)\//.test(u.pathname)){const c=await caches.open(MEDIA_NAME);c.put(e.request,r.clone()).catch(()=>{})}
    return r;
  })());
});
