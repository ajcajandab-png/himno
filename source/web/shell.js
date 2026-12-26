// The installed app around Himno: Android, iPhone and computer. The hymnal itself is in app.js.
{
const SITE='https://himnobyjc.web.app/', NEWS='https://ajcajandab-png.github.io/himno/version.json', VERSION='%VERSION%';
const A=window.HimnoApp, html=document.documentElement, $=i=>document.getElementById(i);
html.classList.add('app');
const WORDS={
en:{share:'Share Himno',inst:'Install Himno',ios:'Put Himno on your Home Screen',i1:'Open this page in Safari.',i2:'Tap Share {s}. On newer iPhones it is behind the three dots.',i3:'Scroll down and tap “Add to Home Screen”, then Add.',ok:'Close',msg:'Himno - SDA Hymnal by JC. A free hymnal with words, piano and church slides:',copied:'Link copied',
  save:'Saving Himno for use without internet: {n}%',off:'Ready to use without internet.',upd:'Himno {n} is ready.',updw:'A newer Himno is ready.',get:'Download',now:'Update now',ver:'Version {n}'},
tl:{share:'Ibahagi ang Himno',inst:'I-install ang Himno',ios:'Ilagay ang Himno sa Home Screen mo',i1:'Buksan ang page na ito sa Safari.',i2:'Pindutin ang Share {s}. Sa mas bagong iPhone, nasa loob ito ng tatlong tuldok.',i3:'Mag-scroll pababa at pindutin ang “Add to Home Screen”, saka Add.',ok:'Isara',msg:'Himno - SDA Hymnal by JC. Libreng himnaryo na may mga titik, piano at slide para sa simbahan:',copied:'Nakopya ang link',
  save:'Sine-save ang Himno para magamit kahit walang internet: {n}%',off:'Magagamit na kahit walang internet.',upd:'Handa na ang Himno {n}.',updw:'May mas bagong Himno.',get:'I-download',now:'I-update ngayon',ver:'Bersyon {n}'},
ceb:{share:'Ipaambit ang Himno',inst:'I-install ang Himno',ios:'Ibutang ang Himno sa imong Home Screen',i1:'Ablihi kining page sa Safari.',i2:'Pinduta ang Share {s}. Sa mas bag-ong iPhone, naa kini sulod sa tulo ka tuldok.',i3:'I-scroll paubos ug pinduta ang “Add to Home Screen”, dayon Add.',ok:'Isira',msg:'Himno - SDA Hymnal by JC. Libre nga himnaryo nga adunay mga pulong, piano ug slide para sa simbahan:',copied:'Nakopya ang link',
  save:'Gina-save ang Himno aron magamit bisan walay internet: {n}%',off:'Magamit na bisan walay internet.',upd:'Andam na ang Himno {n}.',updw:'Adunay mas bag-ong Himno.',get:'I-download',now:'I-update karon',ver:'Bersyon {n}'}};
const tx=(k,n)=>(WORDS[html.lang]||WORDS.en)[k].replace('{n}',n);

// ---- Phone apps: edges, full screen, a screen that stays on, and the Back button
if(A){
  window.himnoEdges=(t,r,b,l)=>{for(const[k,v]of[['--st',t],['--sr',r],['--sb',b],['--sl',l]])html.style.setProperty(k,v+'px')};
  if(!A.ios)try{himnoEdges(...A.edges().split(',').map(Number))}catch{}
  let big=null,holds=0;
  Object.defineProperty(document,'fullscreenElement',{configurable:true,get:()=>big});
  Element.prototype.requestFullscreen=function(){big=this;A.full(true);return Promise.resolve()};
  document.exitFullscreen=()=>{big=null;A.full(false);return Promise.resolve()};
  Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request(){let on=true;A.awake(++holds>0);return Promise.resolve({release(){if(on){on=false;A.awake(--holds>0)}return Promise.resolve()}})}}});
}
// true = Himno handled it, false = leave the app
window.himnoBack=()=>{
  if(!$('kar').hidden){$('kclose').click();return true}
  if(!$('proj').hidden){$('px').click();return true}
  if(!$('reader').hidden){$('rback').click();return true}
  const h=location.hash.slice(1);if(h&&h!=='hymns'){location.hash='hymns';return true}
  if(scrollY>innerHeight&&$('about').getBoundingClientRect().top<innerHeight*.8){scrollTo({top:0,behavior:'smooth'});return true}
  return false;
};

// ---- Share, install and "ready without internet", under the hymn list
const box=document.createElement('div');box.id='shell';
box.innerHTML='<p class="bar"><button class="main" id="sshare"></button><button class="plain" id="sinst" hidden></button></p><p id="sstate" role="status"></p><p id="sver"></p>';
document.querySelector('#about [data-i=about]').before(box);
const own=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;   // already on the home screen
const iphone=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const safari=!/CriOS|FxiOS|EdgiOS|OPT\/|GSA|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\//.test(navigator.userAgent);
const SHARE='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m-4 4 4-4 4 4M8 10H6v11h12V10h-2"/></svg>';
let state=null,ask=null,news=null,card=null;
// iPhones have no install button, so Himno shows the steps: above the list until closed, and always under About
if(iphone&&!A&&!own){
  const come=location.search==='?install';      // from the iPhone button on the download page
  let seen=false;try{seen=!come&&!!localStorage.getItem('himno.steps')}catch{}
  if(come)addEventListener('himno:ready',()=>setTimeout(()=>card.scrollIntoView({block:'center'}),60),{once:true});
  card=document.createElement('div');card.className='steps';const low=()=>$('sstate').after(card);
  if(seen)low();else document.querySelector('#p-hymns .find').before(card);
  card.classList.toggle('low',seen);card.onclick=e=>{if(!e.target.closest('button'))return;try{localStorage.setItem('himno.steps','1')}catch{}low();card.classList.add('low')};
}
function words(){
  $('sshare').textContent=tx('share');$('sinst').textContent=tx('inst');if(card)card.innerHTML=`<b>${tx('ios')}</b><ol>${safari?'':`<li>${tx('i1')}</li>`}<li>${tx('i2').replace('{s}',SHARE)}</li><li>${tx('i3')}</li></ol><button class="plain">${tx('ok')}</button>`;
  $('sver').textContent=tx('ver',VERSION);$('sstate').textContent=A?tx('off'):state==null?'':state<100?tx('save',state):tx('off');
  if(news){news.el.firstChild.textContent=news.v?tx('upd',news.v):tx('updw');news.el.lastChild.textContent=tx(news.k)}
}
new MutationObserver(words).observe(html,{attributes:true,attributeFilter:['lang']});words();
$('sshare').onclick=async()=>{
  const text=tx('msg');
  if(A){A.share(text+' '+SITE);return}
  if(navigator.share){try{await navigator.share({title:'Himno - SDA Hymnal by JC',text,url:SITE})}catch{}return}
  try{await navigator.clipboard.writeText(text+' '+SITE);$('sshare').textContent=tx('copied');setTimeout(words,1800)}catch{}
};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;$('sinst').hidden=false});
addEventListener('appinstalled',()=>{$('sinst').hidden=true});
$('sinst').onclick=async()=>{if(!ask)return;ask.prompt();await ask.userChoice.catch(()=>{});ask=null;$('sinst').hidden=true};

// ---- Newer versions
function tell(v,k,go){
  if(news)return;const el=document.createElement('div');el.className='news';el.setAttribute('role','status');el.innerHTML='<span></span><button class="main"></button>';
  el.lastChild.onclick=go;news={el,v,k};document.querySelector('#p-hymns .find').before(el);words();
}
const later=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if((x[i]||0)!==(y[i]||0))return(x[i]||0)>(y[i]||0);return false};
if(A)addEventListener('himno:ready',()=>{
  A.ready();
  if(!A.ios)setTimeout(()=>fetch(NEWS,{cache:'no-store'}).then(r=>r.json()).then(v=>{if(later(v.version,VERSION))tell(v.version,'get',()=>A.open(SITE))}).catch(()=>{}),2500);
},{once:true});

// ---- Browsers: keep a copy of everything, so Himno opens without internet
if(!A&&'serviceWorker'in navigator&&isSecureContext){
  const sw=navigator.serviceWorker;let fresh=false;
  sw.addEventListener('message',e=>{if(e.data?.of){state=Math.floor(e.data.media/e.data.of*100);words()}});
  sw.addEventListener('controllerchange',()=>{if(fresh)location.reload()});
  sw.register('sw.js').then(reg=>{
    sw.ready.then(r=>r.active.postMessage('media'));
    const ready=w=>tell('','now',()=>{fresh=true;w.postMessage('go')});
    if(reg.waiting&&sw.controller)ready(reg.waiting);
    reg.addEventListener('updatefound',()=>{const w=reg.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed'&&sw.controller)ready(w)})});
  }).catch(()=>{});
}
}
