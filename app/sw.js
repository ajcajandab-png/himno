// Keeps Himno on the device, so it opens without internet. The page and the hymns are stored first, photos and piano sounds after that.
const CORE_NAME='himno-core-1c72bc32ea', MEDIA_NAME='himno-media-db14259756', CORE=["./", "app.js", "fonts/font.css", "fonts/latin-ext.woff2", "fonts/latin.woff2", "guitar.js", "harmony.json", "hymns.json", "i18n.js", "icons/apple-touch-icon.png", "icons/favicon-48.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon.svg", "icons/maskable-512.png", "karaoke.js", "manifest.webmanifest", "ph.json", "photos.js", "piano.js", "shell.css", "shell.js", "special.json", "strings.js", "tunes.js", "tunes.json"], MEDIA=["photos/beacon.jpg", "photos/bible.jpg", "photos/bird.jpg", "photos/blossom.jpg", "photos/buttes.jpg", "photos/calmsea.jpg", "photos/canyon.jpg", "photos/church.jpg", "photos/cleft.jpg", "photos/crag.jpg", "photos/cross.jpg", "photos/dahlia.jpg", "photos/dunes.jpg", "photos/earth.jpg", "photos/farm.jpg", "photos/fern.jpg", "photos/flowers.jpg", "photos/footprints.jpg", "photos/frost.jpg", "photos/glory.jpg", "photos/meadow.jpg", "photos/milkyway.jpg", "photos/moon.jpg", "photos/morning.jpg", "photos/nebula.jpg", "photos/nightpeak.jpg", "photos/pasture.jpg", "photos/path.jpg", "photos/peaks.jpg", "photos/petals.jpg", "photos/pier.jpg", "photos/pilgrims.jpg", "photos/rays.jpg", "photos/sheep.jpg", "photos/shore.jpg", "photos/startrails.jpg", "photos/stillwater.jpg", "photos/valley.jpg", "photos/waterfall.jpg", "photos/waves.jpg", "photos/wheat.jpg", "photos/woods.jpg", "piano/30.mp3", "piano/36.mp3", "piano/42.mp3", "piano/45.mp3", "piano/48.mp3", "piano/51.mp3", "piano/54.mp3", "piano/57.mp3", "piano/60.mp3", "piano/63.mp3", "piano/66.mp3", "piano/69.mp3", "piano/72.mp3", "piano/75.mp3", "piano/78.mp3"];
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
