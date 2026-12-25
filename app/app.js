{
const $=i=>document.getElementById(i), esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const LANG={English:'en',Tagalog:'tl',Cebuano:'ceb'}, SECT=['hymns','fav','set','own'];
const HEART='<svg viewBox="0 0 24 24"><path d="M12 20S4 15 4 9a4 4 0 0 1 8-1.500A4 4 0 0 1 20 9c0 6-8 11-8 11z"/></svg>';
const X='<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>', UP='<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';

// ---- Saving: this browser first, then the signed-in person's private store when there is one.
const ls={get(k,d){try{return JSON.parse(localStorage.getItem('himno.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('himno.'+k,JSON.stringify(v))}catch{}}};
const S={fav:ls.get('fav',[]),set:ls.get('set',[]),own:ls.get('own',{}),rec:ls.get('rec',[]),lang:ls.get('lang','en'),fs:ls.get('fs',21),ed:ls.get('ed','us')};
let dirty=ls.get('dirty',{}), col=null, busy=false;
const mark=k=>{dirty[k]=Date.now();ls.set('dirty',dirty);push()};
const valOf=k=>k==='fav'||k==='set'?S[k]:(S.own[k.slice(4)]??null);
async function push(){
  if(!col||busy)return; busy=true;
  for(const k of Object.keys(dirty)){const at=dirty[k];
    try{await col.doc(k).set({v:valOf(k),at});if(dirty[k]===at){delete dirty[k];ls.set('dirty',dirty)}}
    catch{col=null;where();break}}
  busy=false; if(col&&Object.keys(dirty).length)push();
}
const save=k=>{ls.set(k,S[k]);mark(k)};
const saveOwn=id=>{ls.set('own',S.own);mark('own-'+id)};
async function cloud(){
  try{
    const c=window.claude; if(!c?.use)return;
    const [db,user]=await Promise.all([c.use('db'),c.use('user')]); if(!db||!user)return;
    const id=await user.id(); if(!id)return;
    const ref=db.collection('data/users/'+id); let first=true;
    ref.onSnapshot(q=>{
      if(q.metadata?.fromCache)return;
      for(const d of q.docs){const k=d.id,v=d.data().v; if(dirty[k])continue;
        if(k==='fav'||k==='set'){if(Array.isArray(v)){S[k]=[...v];ls.set(k,S[k])}}
        else if(k.startsWith('own-')){if(v)S.own[k.slice(4)]={...v};else delete S.own[k.slice(4)];ls.set('own',S.own)}}
      if(first){first=false;col=ref;where();push()}
      draw();
    },()=>{col=null;where()});
  }catch{}
}

// ---- Data helpers
let H=[],P=[],shown=60,digits='',cur=null,ver=0,queue=null,qi=0,opener=null,list='hymns';
const ph=()=>S.ed==='ph';
const t=(k,n)=>(TXT[S.lang][k]??TXT.en[k]).replace('{max}',ph()?474:695).replace('{ed}',()=>TXT[S.lang][ph()?'phe':'us']).replace('{n}',n??'{n}'), cx=()=>({en:1,tl:2,ceb:3})[S.lang];
const catOf=n=>{let i=0;while(i<CATS.length-1&&CATS[i+1][0]<=n)i++;return i};
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/['’]/g,'').replace(/[^a-z0-9ñ]+/g,' ').trim();
const ownFor=n=>Object.entries(S.own).filter(([,o])=>o.n===n);
// Two books share the hymns: the 1985 SDA Hymnal (H, 1 to 695) and its Philippine Edition (P, 1 to 474),
// where every hymn has an English number and a Tagalog number.
// An id is a 1985 number, 'p:<English number>' for a hymn only in the Philippine Edition,
// 't:<Tagalog number>' for a Tagalog entry, or 'o:<key>' for a hymn the person added.
const pE={},pT={},p85={}, kind=id=>typeof id==='number'?'':id[0], idv=s=>/^[opt]:/.test(s)?s:+s;
const rowOf=id=>kind(id)==='p'?pE[id.slice(2)]:kind(id)==='t'?pT[id.slice(2)]:kind(id)?null:p85[id];
const phId=n=>{const r=pE[n];return r?r.s[0]??'p:'+n:pT[n]?'t:'+n:null};
const idOf=n=>ph()?phId(+n):H[n-1]?+n:null;                                   // number in the chosen book -> id
const base=id=>{if(kind(id)!=='t')return id;const r=rowOf(id);return r?r.s[0]??'p:'+r.e:id};   // the hymn behind a Tagalog entry
const tuneOf=id=>TUNES[kind(id)==='o'?S.own[id.slice(2)]?.n:base(id)];
function no(id,tl){                                                           // id -> number in the chosen book, or null
  const r=rowOf(id);if(ph())return r?kind(id)==='t'||tl?r.t:r.e:null;
  return kind(id)?r?.s[0]??null:id;
}
const linked=o=>o.n==null?null:no(o.n,o.l==='Tagalog');
function get(id){
  if(kind(id)==='o'){const o=S.own[id.slice(2)];return o?{id,n:linked(o)??'+',t:o.t,vs:[{l:o.l,...parse(o.w)}]}:null}
  const b=base(id),r=rowOf(id),h=kind(b)?pE[b.slice(2)]:H[b-1]; if(!h)return null;
  const tl=kind(id)==='t',vs=h.v?[{l:'English',v:h.v,r:h.r,old:kind(b)?1:h.o||0}]:[];
  for(const [,o] of ownFor(b)){const x={l:o.l,...parse(o.w)};tl&&o.l==='Tagalog'?vs.unshift(x):vs.push(x)}
  return{id,n:no(id)??'–',t:tl?r.tl:(ph()&&r||kind(b)?r.en:h.t),c:kind(b)?h.c:catOf(b),vs,tl};
}
// The same hymn's number in the other book.
function also(id,short){
  const r=rowOf(id);if(kind(id)==='o')return'';
  if(!ph())return!r?'':!short?`${t('phe')} ${r.e}, Tagalog ${r.t}`:no(id)==null?`${t('phe')} ${kind(id)==='t'?r.t:r.e}`:'';
  const a=r?r.s:[id],e=a.length?`${t('b85')} ${a.join(` ${t('or')} `)}`:short?'':t('onlyPh');
  return short||!r?e:`${e}. ${kind(id)==='t'?`English ${r.e}`:`Tagalog ${r.t}`}`;
}
function parse(w){const v=[];let r;for(let s of w.replace(/\r/g,'').split(/\n\s*\n/)){s=s.trim();if(!s)continue;const m=s.match(/^(refrain|chorus|koro)\s*:?\s*\n?/i);if(m&&!r)r=s.slice(m[0].length);else v.push(s)}return{v,r}}

// ---- Lists
const row=(id,extra='')=>{const h=get(id);if(!h)return'';const sub=h.c!=null?[CATS[h.c][cx()],also(id,1)].filter(Boolean).join('. '):h.vs[0].l;return`<li><button class="row" data-open="${esc(id)}"><b>${esc(h.n)}</b><span>${esc(h.t)}<small>${esc(sub)}</small></span></button>${extra}</li>`};
const favBtn=id=>`<button class="ic" data-fav="${esc(id)}" aria-pressed="${S.fav.includes(id)}" aria-label="${esc(t('fav'))}: ${esc(get(id)?.t)}">${HEART}</button>`;
const fill=(el,ids,msg,extra)=>{$(el).innerHTML=ids.map((id,i)=>row(id,extra?extra(id,i):favBtn(id))).join('')||`<li class="empty">${esc(msg)}</li>`};
const books={};                 // one list for each book: id, number, words to search in, topic
function index(){
  books.us=H.map(h=>({id:h.n,b:h.n,n:h.n,kt:h.kt,kx:'',kw:h.kw,c:catOf(h.n)}));
  books.ph=P.flatMap(r=>{const b=r.s[0]??'p:'+r.e,h=H[b-1]||r,c=r.c??catOf(b);
    return[{id:b,b,s:r.s,n:r.e,kt:norm(r.en),kx:norm(r.tl+' '+(H[b-1]?.t||'')),kw:h.kw,c},{id:'t:'+r.t,b,s:r.s,n:r.t,kt:norm(r.tl),kx:norm(r.en),kw:'',c}]}).sort((a,b)=>a.n-b.n);
}
const hasWords=x=>kind(x.id)==='t'?ownFor(x.b).some(([,o])=>o.l==='Tagalog'):!!x.kw||ownFor(x.b).length;
let hits=[];
function filter(){
  if(!books.us)return;
  const q=norm($('q').value),c=$('cat').value,f=$('full').checked,ws=q.split(' ');
  hits=books[S.ed].filter(x=>(c===''||x.c==c)&&(!f||hasWords(x))&&(!$('tuned').checked||TUNES[x.b]));
  if(q){const num=/^\d+$/.test(q);
    hits=hits.map(x=>{let s=0;if(num)s=String(x.n)===q?9:x.s?.includes(+q)?7:String(x.n).startsWith(q)?5:0;else if(x.kt.startsWith(q))s=8;else if(x.kt.includes(q))s=6;else if(ws.every(w=>x.kt.includes(w)))s=4;else if(x.kx.includes(q))s=3.5;else if(x.kw.includes(q))s=3;return[s,x]}).filter(x=>x[0]).sort((a,b)=>b[0]-a[0]||a[1].n-b[1].n).map(x=>x[1])}
  $('count').textContent=t('found',hits.length);
  fill('l-hymns',hits.slice(0,shown).map(x=>x.id),t('nofind'));
  $('more').hidden=hits.length<=shown;
}
function draw(){
  if(!H.length)return;
  filter(); fill('l-fav',S.fav,t('favEmpty')); fill('l-rec',S.rec,t('recEmpty'));
  fill('l-set',S.set,t('setEmpty'),(id,i)=>`<button class="ic" data-up="${i}" ${i?'':'disabled style="opacity:.25"'} aria-label="${esc(t('up'))}">${UP}</button><button class="ic" data-rm="${i}" aria-label="${esc(t('del'))}">${X}</button>`);
  $('setbar').hidden=!S.set.length;
  $('l-own').innerHTML=Object.keys(S.own).map(k=>row('o:'+k,`<button class="plain" data-edit="${esc(k)}">${esc(t('edit'))}</button><button class="ic" data-del="${esc(k)}" aria-label="${esc(t('del'))}">${X}</button>`)).join('');
}
const where=()=>$('where').textContent=t(col?'cloud':window.HimnoApp?'locp':'loc');

// ---- Interactive strings behind the blue areas (strings.js)
const box=(host,e)=>{const a=host.getBoundingClientRect(),b=e.getBoundingClientRect();return{l:b.left-a.left,r:b.right-a.left,t:b.top-a.top,h:b.height}};
const home=new Strings($('board'),(w,h)=>{
  const d=box($('board'),$('digits')),keys=[...$('pad').children].map(k=>box($('board'),k)),gap=clamp(11,d.h/7.6,16.5),cy=d.t+d.h/2;
  const staff=(i,x)=>cy+(i-2)*gap+Math.sin(x/w*5+.6)*gap*.35, rows=[0,3,6,9,12].map(k=>(keys[k]?.t??0)-4), x0=d.r+gap*1.7;
  if(keys.length&&keys[0].l>d.r){const a=mix(d.r,keys[0].l,.5),b=keys[0].l-4;return{gap,x0,x1:b,sets:[(i,x)=>mix(staff(i,x),rows[i],ease(a,b,x))]}}  // the staff fans out into the keypad
  return{gap,x0,x1:w+gap,sets:[staff,i=>rows[i]]};
});
const bands=Object.fromEntries(['fav','set','own'].map(k=>{const b=$('p-'+k).querySelector('.band');return[k,new Strings(b,(w,h)=>{const r=box(b,b.querySelector('h2')).r;return{gap:Math.max(11,h/7),sets:[(i,x)=>mix(h-30+i*5,h/2+(i-2)*h/5.4,ease(r*.5,w*1.05,x))]}})]}));
const reader=new Strings($('rh'),(w,h)=>{const s=box($('rh'),$('stage')),b=box($('rh'),$('rtune')),gap=clamp(5.5,s.h/7.8,13),cy=s.t+s.h/2;return{gap,x0:b.r+gap*2.2,x1:w+gap,sets:[(i,x)=>cy+(i-2)*gap+Math.sin(x/w*4+1)*gap*.25]}});
const wall=new Strings($('proj'),(w,h)=>({gap:h/12,alpha:.13,sets:[(i,x)=>mix(h-120+i*9,h*.4+i*h*.125,ease(w*.02,w*1.15,x))]}));

// ---- Hymn board
function board(){
  const p=digits.padStart(3,' ');[...$('digits').children].forEach((e,i)=>e.textContent=p[i].trim());
  const id=digits?idOf(digits):null; $('dt').textContent=!digits?'':id!=null?get(id).t:H.length?t('none'):t('loading');
  home.show(id!=null?tuneOf(id):null,true);
}
function dial(k){
  if(k==='go'){const id=digits?idOf(digits):null;if(id!=null){queue=null;open(id)}else{$('dt').textContent=t(H.length?'none':'loading')}return}
  if(k==='c')digits='';else if(k==='b')digits=digits.slice(0,-1);else if(!(k==='0'&&!digits))digits=digits.length>2?k:digits+k;
  if(digits==='0')digits='';board();
}

// ---- Switching between the two books keeps the hymn on the board
function edition(e){
  if(S.ed===e)return;const id=digits?idOf(digits):null,link=$('on').value.trim()?typed():null;
  S.ed=e;ls.set('ed',e);digits=String((id!=null?no(id):null)??(ph()?31:108));shown=60;
  if(link!=null)relink({n:link,l:$('ol').value});$('setmsg').textContent=$('omsg').textContent='';lang();
}

// ---- Language
function lang(){
  document.documentElement.lang=S.lang;$('lang').value=S.lang;
  document.querySelectorAll('[data-i]').forEach(e=>e.textContent=t(e.dataset.i));
  $('pd').ariaLabel=t('slow');$('pu').ariaLabel=t('fast');$('ed').ariaLabel=t('book');document.querySelectorAll('[data-ed]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.ed===S.ed));
  const a=(u,x)=>`<a href="${u}" target="_blank" rel="noopener">${x}</a>`;
  $('credit').innerHTML=esc(t('credit')+' '+t('photos')).replace('{1}',a('https://github.com/sfzinstruments/SalamanderGrandPiano','Salamander Grand Piano')).replace('{2}',a('https://creativecommons.org/licenses/by/3.0/','CC BY 3.0'));
  $('qr').alt=t('cofQ');
  $('q').placeholder=t('search');$('q').ariaLabel=t('search');$('setn').placeholder=t('numPh');$('setn').ariaLabel=t('numPh');
  for(const[i,k]of[['rback','back'],['fm','sml'],['fp','big'],['rset','add'],['rfav','fav'],['pp','prev'],['pn','next']])$(i).ariaLabel=t(k);
  const c=$('cat').value;$('cat').ariaLabel=t('all');$('cat').innerHTML=`<option value="">${t('all')}</option>`+CATS.map((x,i)=>`<option value="${i}">${esc(x[cx()])}</option>`).join('');$('cat').value=c;
  $('tabs').innerHTML=SECT.map(s=>`<button data-tab="${s}">${esc(t(s))}</button>`).join('');
  $('pad').innerHTML=[1,2,3,4,5,6,7,8,9].map(n=>`<button data-k="${n}">${n}</button>`).join('')+`<button class="sm" data-k="c">${esc(t('clr'))}</button><button data-k="0">0</button><button data-k="b" aria-label="${esc(t('del'))}">⌫</button><button class="go" data-k="go">${esc(t('open'))}</button>`;
  board();where();draw();route();if(cur!=null)show();
}

// ---- Reader
const hash=id=>({'':'hymn-'+id,o:'own-',p:'ph-',t:'ph-'})[kind(id)]+(kind(id)?id.slice(2):'');
function open(id){location.hash=hash(id)}
function route(){
  const h=location.hash.slice(1),m=h.match(/^(hymn|ph)-(\d+)$/),o=h.match(/^own-(.+)$/);
  const id=m?m[1]==='ph'?phId(+m[2]):+m[2]:o?'o:'+o[1]:null;
  if(id!=null&&H.length&&get(id)){if(cur!==id){if(cur!=null&&!$('proj').hidden)unproj();if($('reader').hidden)opener=document.activeElement;cur=id;ver=0;stop();S.rec=[id,...S.rec.filter(x=>x!==id)].slice(0,12);ls.set('rec',S.rec);show();$('rb').scrollTop=0;setTimeout(()=>reader.strum(.3),80);$('rtl').focus({preventScroll:true})}return}
  if((m||o)&&!H.length)return;
  if(cur!=null){cur=null;stop();unproj();$('reader').hidden=true;draw();opener?.isConnected&&opener.focus({preventScroll:true})}
  const s=list=SECT.includes(h)?h:'hymns';
  const was=$('p-'+s).hidden;SECT.forEach(x=>$('p-'+x).hidden=x!==s);
  if(was&&bands[s])setTimeout(()=>bands[s].strum(),60);
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===s));
}
function step(d){
  if(queue){const i=qi+d;return queue[i]==null?null:{id:queue[i],i}}
  if(kind(cur)==='o')return null;const n=no(cur),id=n==null?null:idOf(n+d);return id!=null?{id}:null;
}
function show(){
  const h=get(cur);if(!h){location.hash='own';return}
  $('reader').hidden=false;$('rn').textContent=h.n;$('rtl').textContent=h.t;
  const u=tuneOf(cur);
  $('rc').textContent=(queue?`${qi+1} / ${queue.length}  `:'')+[h.c!=null?CATS[h.c][cx()]:h.vs[0].l,also(cur),u&&`${t('tn')}: ${u.name}`].filter(Boolean).join('. ')+(u&&TUNE_FITS.has(String(kind(cur)==='o'?S.own[cur.slice(2)].n:base(cur)))?'. '+t('fits'):'');
  if(ver>=h.vs.length)ver=0;const x=h.vs[ver];
  $('rfav').setAttribute('aria-pressed',S.fav.includes(cur));
  $('rtune').hidden=!u;$('stage').classList.toggle('bare',!u);label();$('rproj').hidden=!x;reader.show(u,true);
  $('rver').innerHTML=h.vs.length>1?h.vs.map((v,i)=>`<button class="${i===ver?'main':'plain'}" data-ver="${i}">${esc(v.l)}</button>`).join(''):'';
  const miss=x&&h.tl&&!h.vs.some(v=>v.l==='Tagalog'),addw=`<button class="main" style="margin-top:16px;font-size:17px" data-addw="1">${esc(t('addw'))}</button>`;
  $('rnote').hidden=!miss&&!x?.old;$('rnote').innerHTML=[miss?esc(t('tlMiss')):'',x?.old?esc(t(x.old===2?'oldt':'oldw')):''].filter(Boolean).join(' ')+(miss?`<br><button class="plain" style="margin-top:8px" data-addw="1">${esc(t('addw'))}</button>`:'');
  const ref=x?.r?`<div class="ref"><p><small>${esc(t('refrain'))}</small>${esc(x.r)}</p></div>`:'';
  $('ly').innerHTML=x?x.v.map((s,i)=>`<div><b>${i+1}</b><p>${esc(s)}</p></div>${i===0?ref:''}`).join('')||ref:`<p style="font-size:18px;max-width:52ch">${esc(t('nowords'))}</p>${addw}`;
  $('ly').lang=LANG[x?.l]||'';
  $('ly').style.setProperty('--fs',S.fs+'px');
  for(const[b,d,k]of[['rprev',-1,'prev'],['rnext',1,'next']]){const s=step(d);$(b).disabled=!s;$(b).style.opacity=s?1:.35;$(b).textContent=s?`${t(k)} ${get(s.id)?.n??''}`:t(k)}
}
function go(d){const s=step(d);if(!s)return false;if(queue)qi=s.i;open(s.id);if(s.id===cur)show();return true}

// ---- Projector: title, then each verse with the refrain after it, each on its own photo (photos.js)
let slides=[],si=0,pics=[],face=0,quiet=false,qt;
const pj={piano:true,photo:true,speed:1,...ls.get('pj',{})}, SPEEDS=[.6,.7,.8,.9,1,1.1,1.2,1.35,1.5];
function project(){
  const h=get(cur),x=h.vs[ver];
  slides=[[`${h.n}\n${h.t}`,'']];
  if(x){x.v.forEach((v,i)=>{slides.push([v,`${i+1} / ${x.v.length}`]);if(x.r)slides.push([x.r,t('refrain')])});
    if(!x.v.length&&x.r)slides.push([x.r,t('refrain')])}
  pics=choosePhotos(h.t,slides.map(s=>s[0]));
  si=0;$('proj').hidden=false;awake();bar();measure();slide();stir();$('pn').focus();
  if(!document.fullscreenElement)try{$('proj').requestFullscreen?.()?.catch(()=>{})}catch{}
}
const put=i=>{$('pt').firstElementChild.innerHTML=slides[i][0].split('\n').map(l=>`<span>${esc(l)}</span>`).join('');$('pt').classList.toggle('ti',!i)};
function slide(){
  put(si);const e=$('pt').firstElementChild,[how,size]=fits[si];e.className=how;e.style.fontSize=size+'px';
  $('pc').textContent=`${get(cur).n} ${get(cur).t}${slides[si][1]?', '+slides[si][1]:''}`;$('pp').style.opacity=si?1:.35;wall.strum(.1);photo();
}
// The biggest letters that fit each slide. Lines stay whole when that keeps the letters big enough, otherwise long lines wrap.
// Slides of one hymn stay close in size, so a short refrain does not jump to giant letters.
let fits=[];
function measure(){
  const b=$('pt'),e=b.firstElementChild,W=b.clientWidth*.92,Ht=b.clientHeight*.94,top=Math.max(140,b.clientHeight*.22|0),ok=b.clientWidth>b.clientHeight?.72:.9;
  const best=how=>{let lo=14,hi=top;e.className=how;while(hi-lo>1){const m=(lo+hi)>>1;e.style.fontSize=m+'px';e.scrollWidth<=W+1&&e.offsetWidth<=W+1&&e.offsetHeight<=Ht?lo=m:hi=m}return lo};
  const all=slides.map((_,i)=>{put(i);return[best('one'),best('many')]}),pick=([one,many],cap)=>one>=Math.min(many,cap)*ok?['one',Math.min(one,cap)]:['many',Math.min(many,cap)];
  const cap=1.35*Math.min(...all.slice(1).map(f=>pick(f,top)[1]));fits=all.map((f,i)=>pick(f,i?cap:top));
}
// Two pictures lie on top of each other: the new one fades in over the old one once it has loaded.
const src=p=>`photos/${p[0]}.jpg`;
function photo(){
  const on=pj.photo&&pics.length>0;$('proj').classList.toggle('pic',on);if(!on)return;
  const p=pics[si],im=$('ph').children,now=im[face];
  if(now.dataset.p!==p[0]){
    const nx=im[1-face];nx.dataset.want=p[0];nx.src=src(p);
    nx.decode().then(()=>{if(nx.dataset.want!==p[0]||pics[si]!==p)return;nx.dataset.p=p[0];now.className='';nx.className='on';face=1-face;$('proj').style.setProperty('--dim',p[1])}).catch(()=>{});
  }
  if(pics[si+1])new Image().src=src(pics[si+1]);
}
function turn(d){
  const n=si+d;if(n<0)return;
  if(n<slides.length){si=n;slide();if(run)roll(L=>L.on[n])}
  else if(queue&&step(1)){const go=!!run;halt();following();if(go)roll(()=>0)}
}
function following(){const s=step(1);qi=s.i;cur=null;history.replaceState(null,'','#'+hash(s.id));route();project()}
function unproj(){halt();if($('proj').hidden)return;$('proj').hidden=true;awake();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});$('rproj').focus()}

// ---- Automatic slides. They follow the piano, or keep the same time without it. A hymn with no tune gets a calm reading pace.
let run=null,later=0;
const sung=s=>(s.toLowerCase().match(/[aeiouy]+/g)||[]).length||1;                    // roughly how many syllables
function timeline(){
  const x=get(cur).vs[ver],u=tuneOf(cur),n=x?Math.max(1,x.v.length):0,on=[0],at=[0];   // on = beat where a slide's words begin, at = when it is shown
  if(u){
    const w=whole(u,Piano.parts?.[u.id],n||1),k=kind(cur)==='o'?S.own[cur.slice(2)].n:base(cur);
    const cut=x?.r&&x.v.length?REFRAIN_AT[k]??w.len*sung(x.v[0])/(sung(x.v[0])+sung(x.r)):null;
    for(let i=0;i<n;i++){const s=w.starts[i];on.push(s);at.push(s-w.gap*.85);if(cut!=null){on.push(s+cut);at.push(s+cut-.6)}}
    return{N:w.N,end:w.N.end,bpm:u.b,on,at};
  }
  let b=4;slides.slice(1).forEach(([s])=>{on.push(b);at.push(b);b+=2.5+sung(s)*.5});return{end:b,bpm:60,on,at};
}
async function roll(start){                                                            // start(timeline) gives the beat to begin at
  halt(true);stop();const my=run={},u=tuneOf(cur),loud=!!u&&pj.piano&&Piano.wake();
  if(loud&&!Piano.ready){my.pc=0;bar();await Piano.load(n=>{my.pc=n;if(run===my)bar()});if(run!==my)return;my.pc=null}
  const L=my.L=timeline(),bpm=L.bpm*pj.speed,T=tempo(L.end,bpm),from=start(L),z=T.at(from),t0=performance.now();
  if(loud)my.h=Piano.play(u,null,{N:L.N,bpm,from});
  my.beat=my.h?my.h.beat:()=>T.beat((performance.now()-t0)/1000+z);
  my.id=setInterval(()=>{const b=my.beat();let i=0;while(L.at[i+1]<=b)i++;if(i!==si&&slides[i]){si=i;slide()}if(b>=L.end+bpm/60)over()},100);
  bar();stir();
}
function halt(keep){clearTimeout(later);later=0;const r=run;run=null;if(r){r.h?.stop();clearInterval(r.id)}if(!keep&&cur!=null)bar()}
function over(){halt(true);if(queue&&step(1))later=setTimeout(()=>{following();roll(()=>0)},1500);bar();stir()}   // the song service goes on by itself
const auto=()=>run||later?halt():roll(L=>si===slides.length-1&&si?0:L.on[si]);
const same=()=>{if(run?.beat){const b=run.beat();roll(L=>Math.min(L.end-1,Math.ceil(b)))}};
function bar(){
  const g=!!(run||later),pc=run?.pc;
  $('pa').innerHTML=(g?'<svg viewBox="0 0 20 20"><path d="M4 3h4v14H4zM12 3h4v14h-4z"/></svg>':'<svg viewBox="0 0 20 20"><path d="M5 2.500v15l12-7.500z"/></svg>')+esc(pc!=null?t('loadp',pc):t(g?'pause':'auto'));
  $('pa').setAttribute('aria-pressed',g);$('pm').hidden=!tuneOf(cur);
  $('pm').setAttribute('aria-pressed',pj.piano);$('pf').setAttribute('aria-pressed',pj.photo);$('pv').textContent=Math.round(pj.speed*100)+'%';
  $('pd').disabled=pj.speed<=SPEEDS[0];$('pu').disabled=pj.speed>=SPEEDS.at(-1);if(!g)stir();
}
// While slides run by themselves the controls fade out. Moving, tapping or a key brings them back.
function stir(){clearTimeout(qt);quiet=false;$('proj').classList.remove('quiet');if(run||later)qt=setTimeout(()=>{if(run||later){quiet=true;$('proj').classList.add('quiet')}},3200)}

// ---- The screen stays on while the projector is open or the piano plays
let lock=null,held=false;
function awake(){
  const need=!$('proj').hidden||!!playing;if(need===held)return;held=need;
  if(need)navigator.wakeLock?.request('screen').then(l=>{held?lock=l:l.release()}).catch(()=>{});else{lock?.release().catch(()=>{});lock=null}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&held){held=false;awake()}});

// ---- Tune player: piano.js plays it, and the notes on the reader's strings follow the sound
let playing=null;
const label=()=>{const p=playing;$('rtune').innerHTML=(p?'<svg viewBox="0 0 20 20"><path d="M4 4h12v12H4z"/></svg>':'<svg viewBox="0 0 20 20"><path d="M5 2.500v15l12-7.500z"/></svg>')+esc(!p?t('tune'):p.pc==null?t('stop'):t('loadp',p.pc))};
function stop(){if(!playing)return;const p=playing;playing=null;p.h?.stop();reader.halt();label();awake()}
async function play(){
  if(playing){stop();return}
  if(!Piano.wake())return;
  const p=playing={pc:Piano.ready?null:0},u=tuneOf(cur);label();awake();
  await Piano.load(n=>{p.pc=n;if(playing===p)label()});
  if(playing!==p)return;
  p.pc=null;p.h=Piano.play(u,()=>{if(playing===p)stop()});label();reader.start(p.h.beat);
}

// ---- Small actions
let tt,undo=null;
function toast(m,u){undo=u||null;$('toast').innerHTML=esc(m)+(u?` <button id="undo" style="text-decoration:underline;font-weight:800">${esc(t('undo'))}</button>`:'');$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,u?6000:2200)}
const fav=id=>{S.fav=S.fav.includes(id)?S.fav.filter(x=>x!==id):[...S.fav,id];save('fav');draw();if(cur!=null)show()};
let editing=null,link={n:null,s:''};      // link: the hymn an added hymn belongs to, and its number as shown
const relink=o=>{link={n:o.n??null,s:String(linked(o)??'')};$('on').value=link.s};
function typed(){const r=$('on').value.trim();if(r===link.s)return link.n;const id=idOf(r);return id==null?null:base(id)}
function edit(o,k=null){editing=k;$('ot').value=o.t||'';$('ol').value=o.l||'Tagalog';relink({n:o.n,l:$('ol').value});$('ow').value=o.w||'';$('op').checked=!!k;$('ocancel').hidden=!k;$('omsg').textContent=''}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.tab)location.hash=d.tab;
  else if(d.ed)edition(d.ed);
  else if(d.k)dial(d.k);
  else if(d.open){const id=idv(d.open);if(b.closest('#l-set')){queue=[...S.set];qi=[...b.closest('ul').children].indexOf(b.closest('li'))}else queue=null;open(id)}
  else if(d.fav)fav(idv(d.fav));
  else if(d.up){const i=+d.up;[S.set[i-1],S.set[i]]=[S.set[i],S.set[i-1]];save('set');draw()}
  else if(d.rm){const old=[...S.set];S.set.splice(+d.rm,1);save('set');draw();toast(t('removed'),()=>{S.set=old;save('set')})}
  else if(d.ver){ver=+d.ver;show()}
  else if(d.addw){edit({t:get(cur).t,n:base(cur)});location.hash='own'}
  else if(d.edit){edit(S.own[d.edit],d.edit);$('ot').focus()}
  else if(d.del){const k=d.del,o=S.own[k],f=[...S.fav],q=[...S.set];delete S.own[k];S.fav=f.filter(x=>x!=='o:'+k);S.set=q.filter(x=>x!=='o:'+k);saveOwn(k);save('fav');save('set');if(editing===k)edit({});draw();toast(t('removed'),()=>{S.own[k]=o;S.fav=f;S.set=q;saveOwn(k);save('fav');save('set')})}
  else if(b.id==='undo'){undo?.();$('toast').hidden=true;draw()}
});
$('lang').onchange=e=>{S.lang=e.target.value;ls.set('lang',S.lang);lang()};
const again=()=>{shown=60;filter()};$('q').oninput=again;$('cat').onchange=again;$('full').onchange=again;$('tuned').onchange=again;
$('more').onclick=()=>{shown+=100;filter()};
$('addset').onsubmit=e=>{e.preventDefault();const id=idOf($('setn').value);if(id==null){$('setmsg').textContent=t('none');return}S.set.push(id);save('set');$('setn').value='';$('setmsg').textContent='';draw();$('setn').focus()};
$('startset').onclick=()=>{queue=[...S.set];qi=0;open(queue[0])};
$('clearset').onclick=()=>{const old=S.set;S.set=[];save('set');draw();toast(t('removed'),()=>{S.set=old;save('set')})};
$('ownf').onsubmit=e=>{e.preventDefault();const r=$('on').value.trim(),n=typed();if(r&&n==null){$('omsg').textContent=t('badNum');$('on').focus();return}
  const k=editing||Date.now().toString(36)+Math.random().toString(36).slice(2,6);S.own[k]={t:$('ot').value.trim(),n,l:$('ol').value,w:$('ow').value.trim()};saveOwn(k);edit({});draw();toast(t('saved'))};
$('ocancel').onclick=()=>edit({});
$('rback').onclick=()=>{location.hash=list};
// ---- Buy me a coffee. The code is saved with the phone's photos, because GCash can read it from there.
{
  const F='gcash-100.jpg',NAME='Himno-coffee-GCash-100.jpg',iphone=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);let pic=null;
  new IntersectionObserver((e,o)=>{if(e.some(x=>x.isIntersecting)){o.disconnect();fetch(F).then(r=>r.ok?r.blob():0).then(b=>{if(b)pic=new File([b],NAME,{type:'image/jpeg'})}).catch(()=>{})}}).observe($('coffee'));
  $('cofs').onclick=async()=>{
    const A=window.HimnoApp;
    if(A?.save){A.save(F,NAME)?toast(t('cofD')):A.open('https://ajcajandab-png.github.io/himno/app/'+F);return}
    if(!pic||/FBAN|FBAV|FB_IAB|Instagram/.test(navigator.userAgent)){toast(t('cofX'));return}      // these browsers cannot save files
    if(iphone&&navigator.canShare?.({files:[pic]})){try{await navigator.share({files:[pic]})}catch{}return}
    const u=URL.createObjectURL(pic),l=document.createElement('a');l.href=u;l.download=NAME;l.click();setTimeout(()=>URL.revokeObjectURL(u),30000);toast(t('cofD'));
  };
  $('toabout').onclick=()=>$('about').scrollIntoView({behavior:CALM.matches?'auto':'smooth'});
}
$('rfav').onclick=()=>fav(cur);$('rset').onclick=()=>{S.set.push(cur);save('set');toast(t('added'))};
const size=d=>{S.fs=Math.min(44,Math.max(15,S.fs+d));ls.set('fs',S.fs);show()};$('fm').onclick=()=>size(-3);$('fp').onclick=()=>size(3);
$('rprev').onclick=()=>go(-1);$('rnext').onclick=()=>go(1);$('rproj').onclick=project;$('rtune').onclick=play;
$('px').onclick=unproj;$('pp').onclick=()=>turn(-1);$('pn').onclick=()=>turn(1);$('pa').onclick=auto;
$('pm').onclick=()=>{pj.piano=!pj.piano;ls.set('pj',pj);bar();same()};$('pf').onclick=()=>{pj.photo=!pj.photo;ls.set('pj',pj);bar();slide()};
const pace=d=>{pj.speed=SPEEDS[clamp(0,SPEEDS.indexOf(pj.speed)+d,SPEEDS.length-1)]??1;ls.set('pj',pj);bar();same()};$('pd').onclick=()=>pace(-1);$('pu').onclick=()=>pace(1);
let woke=false;$('proj').addEventListener('pointerdown',()=>{woke=quiet;stir()},true);$('proj').addEventListener('pointermove',e=>{if(e.pointerType==='mouse')stir()});
$('pb').addEventListener('click',e=>{if(woke){e.stopPropagation();woke=false}},true);      // the first tap only brings the controls back
$('pt').onclick=e=>{if(woke){woke=false;return}turn(e.clientX<innerWidth/3?-1:1)};
addEventListener('resize',()=>{if(!$('proj').hidden){measure();slide()}});
let sx=null;$('reader').addEventListener('touchstart',e=>{sx=[e.touches[0].clientX,e.touches[0].clientY]},{passive:true});
$('reader').addEventListener('touchend',e=>{if(!sx)return;const x=e.changedTouches[0].clientX-sx[0],y=e.changedTouches[0].clientY-sx[1];sx=null;if(Math.abs(x)>90&&Math.abs(y)<50)go(x<0?1:-1)},{passive:true});
addEventListener('keydown',e=>{
  if(!$('proj').hidden){stir();if(e.key===' '&&document.activeElement?.closest('#pb')){return}if(e.key==='a'||e.key==='A')auto();else if(['ArrowRight','ArrowDown','PageDown',' '].includes(e.key)){e.preventDefault();turn(1)}else if(['ArrowLeft','ArrowUp','PageUp'].includes(e.key)){e.preventDefault();turn(-1)}else if(e.key==='Escape')unproj();return}
  if(!$('reader').hidden){if(e.key==='ArrowRight')go(1);else if(e.key==='ArrowLeft')go(-1);else if(e.key==='Escape')$('rback').click();return}
  if($('p-hymns').hidden||/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)||e.ctrlKey||e.metaKey)return;
  if(/^\d$/.test(e.key)){dial(e.key);const k=box($('board'),$('pad').querySelector(`[data-k="${e.key}"]`));home.tap((k.l+k.r)/2,k.t+k.h/2)}else if(e.key==='Backspace')dial('b');else if(e.key==='Enter'&&document.activeElement===document.body)dial('go');
});
addEventListener('hashchange',route);
addEventListener('himno:stop',()=>{stop();if(run||later)halt()});      // the phone app sends this when you leave it

// ---- Start
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({q:$('q').value,o:[$('ot').value,$('on').value,$('ol').value,$('ow').value],link,editing,digits,queue,qi}));
const boot=d=>{if(d?.o){edit({t:d.o[0],l:d.o[2],w:d.o[3]},d.editing);link=d.link||link;$('on').value=d.o[1]||'';$('q').value=d.q||'';digits=d.digits||'';queue=d.queue;qi=d.qi||0;if(H.length){board();draw()}}};
edit({});lang();$('count').textContent=t('loading');
hot?.ready?hot.ready(boot):boot(hot?.data);
const json=f=>fetch(f).then(r=>{if(!r.ok)throw 0;return r.json()});
Promise.all([json('hymns.json'),json('ph.json').catch(()=>[]),json('tunes.json').catch(()=>[])]).then(([d,p,m])=>{
  addTunes(m);
  d.forEach(h=>h.kt=norm(h.t));[...d,...p].forEach(h=>h.kw=norm([...(h.v||[]),h.r||''].join(' ')));
  P=p;p.forEach(r=>{pE[r.e]=pT[r.t]=r;r.s.forEach(n=>p85[n]=r)});H=d;index();
  if(!P.length){S.ed='us';$('ed').hidden=true}
  if(!digits)digits=ph()?'31':'108';lang();dispatchEvent(new Event('himno:ready'));
}).catch(()=>{$('count').textContent=t('fail');$('dt').textContent=t('fail')});
cloud();
document.fonts?.ready.then(()=>{[home,reader,wall,...Object.values(bands)].forEach(s=>s.fit());home.strum(.45)});
}
