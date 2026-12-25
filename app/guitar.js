// The guitar. Every plucked note is worked out on the phone (a string model after Karplus and Strong), so there is nothing
// to download. Guitar.pluck plays one note, and Harp draws the eight strings from Do to Do that you can touch and strum.
const SOLFA=[['Do',0,'#ff7373'],['Re',2,'#ffa24d'],['Mi',4,'#ffdc52'],['Fa',5,'#86e07f'],['So',7,'#48dccb'],['La',9,'#86bfff'],['Ti',11,'#cba6ff'],['Do',12,'#ff93bd']];
const colourOf=s=>{s=((s%12)+12)%12;return(SOLFA.find(n=>n[1]===s)||SOLFA.findLast(n=>n[1]<s))[2]};

const Guitar={
  bank:{},live:{},wait:null,out:null,
  on:(()=>{try{return localStorage.getItem('himno.strings')!=='off'}catch{return true}})(),
  set(on){this.on=on;try{localStorage.setItem('himno.strings',on?'on':'off')}catch{}if(!on)Object.keys(this.live).forEach(m=>this.damp(m))},
  desk(ac){
    const sum=ac.createGain(),room=ac.createConvolver(),wet=ac.createGain(),lim=ac.createDynamicsCompressor(),n=Math.round(ac.sampleRate*.9),ir=ac.createBuffer(2,n,ac.sampleRate);
    for(let c=0;c<2;c++){const d=ir.getChannelData(c);let y=0;for(let i=300;i<n;i++){y+=(Math.random()*2-1-y)*.35;d[i]=y*(1-i/n)**4}}
    room.buffer=ir;wet.gain.value=.22;sum.gain.value=.9;lim.threshold.value=-12;lim.ratio.value=4;lim.attack.value=.003;lim.release.value=.2;
    sum.connect(lim);sum.connect(room).connect(wet).connect(lim);lim.connect(ac.destination);return sum;
  },
  // One note of a steel-string guitar: a burst of noise runs round and round a loop as long as the string and slowly softens,
  // then the wooden body adds its own low resonances.
  note(ac,m){
    const r=ac.sampleRate,f=440*2**((m-69)/12),len=Math.round(r*3.4),b=ac.createBuffer(1,len,r),d=b.getChannelData(0);
    const soft=.3,period=r/f-soft,N=Math.floor(period-.2),fr=period-N,ap=(1-fr)/(1+fr),keep=10**(-3/(f*Math.max(2.4,6.6-(m-48)*.12)));
    const pick=new Float32Array(N),loop=new Float32Array(N);let seed=m*7919+17,y=0,mean=0;
    for(let i=0;i<N;i++){seed=(seed*16807)%2147483647;y+=(seed/1073741823.5-1-y)*.62;pick[i]=y;mean+=y/N}
    const at=Math.max(1,Math.round(N*.17));                      // plucked near the sound hole
    for(let i=0;i<N;i++)loop[i]=pick[i]-mean-.85*(pick[(i-at+N)%N]-mean);
    let p=0,last=0,ax=0,ay=0;
    for(let i=0;i<len;i++){const x=loop[p],l=keep*((1-soft)*x+soft*last);last=x;const a=ap*l+ax-ap*ay;ax=l;ay=a;loop[p]=a;d[i]=x;if(++p===N)p=0}
    const dry=d.slice();
    for(const[hz,q,g]of[[104,7,.5],[208,9,.32],[395,10,.2]]){
      const w=2*Math.PI*hz/r,al=Math.sin(w)/(2*q),a0=1+al,b0=al/a0,a1=-2*Math.cos(w)/a0,a2=(1-al)/a0;let x1=0,x2=0,y1=0,y2=0;
      for(let i=0;i<len;i++){const v=b0*(dry[i]-x2)-a1*y1-a2*y2;x2=x1;x1=dry[i];y2=y1;y1=v;d[i]+=v*g*4}
    }
    let top=0;for(let i=0;i<len;i++)top=Math.max(top,Math.abs(d[i]));
    for(let i=0;i<len;i++)d[i]*=.8/top*Math.min(1,i/40)*Math.min(1,(len-i)/(r*.5));
    return b;
  },
  damp(m){const l=this.live[m];if(!l)return;delete this.live[m];const t=Piano.ac.currentTime;l.g.gain.setTargetAtTime(0,t,.018);l.s.stop(t+.12)},
  pluck(m,v=.7,pan=0){
    if(!this.on)return;
    const ac=Piano.ac;
    if(!ac||ac.state!=='running'){this.wait={m,v,pan,t:performance.now()};return}      // the finger has not lifted yet: see below
    this.out??=this.desk(ac);this.damp(m);
    const s=ac.createBufferSource(),g=ac.createGain(),tone=ac.createBiquadFilter(),t=ac.currentTime;
    s.buffer=this.bank[m]??=this.note(ac,m);tone.type='lowpass';tone.frequency.value=2200+5200*v;g.gain.value=v*.62;
    let end=s.connect(tone).connect(g);if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=pan;end=end.connect(p)}
    end.connect(this.out);s.start(t);const me=this.live[m]={s,g};s.onended=()=>{if(this.live[m]===me)delete this.live[m]};
  },
  // Phones start sound only from a tap. The very first touch sounds the moment the finger lifts, later ones at once.
  wake(){
    if(!this.on)return;if(!Piano.wake())return;const go=()=>{const w=this.wait;this.wait=null;if(w&&performance.now()-w.t<1200)this.pluck(w.m,w.v,w.pan)};
    Piano.ac.state==='running'?go():Piano.ac.resume().then(go).catch(()=>{});
  }
};
for(const e of['pointerdown','pointerup','touchend','keydown'])addEventListener(e,()=>{if(Guitar.wait||(e==='pointerdown'&&!Piano.ac))Guitar.wake()},{passive:true});

class Harp{
  constructor(host,root=48){
    Object.assign(this,{host,root,s:SOLFA.map(()=>({a:0,t:0,dir:1,at:.5})),on:false,seen:true,hands:new Map()});
    this.c=document.createElement('canvas');this.c.setAttribute('aria-hidden','true');host.prepend(this.c);this.g=this.c.getContext('2d');
    this.keys=SOLFA.map(([n,,col],i)=>{const b=document.createElement('button');b.type='button';b.textContent=n;b.style.color=col;b.onclick=e=>{if(!e.detail)this.pluck(i)};host.append(b);return b});
    new ResizeObserver(()=>this.fit()).observe(host);
    new IntersectionObserver(e=>{this.seen=e.at(-1).isIntersecting;if(this.seen)this.go()}).observe(host);
    const at=e=>{const r=this.c.getBoundingClientRect();return[e.clientX-r.left,(e.clientY-r.top)/r.height]};
    host.addEventListener('pointerdown',e=>{const[x,y]=at(e),i=clamp(0,Math.floor(x/this.w*8),7);this.hands.set(e.pointerId,[x,e.timeStamp]);this.pluck(i,.75,y)});
    host.addEventListener('pointermove',e=>{
      const l=this.hands.get(e.pointerId);if(!l)return;const[x,y]=at(e);if(x===l[0])return;
      const v=clamp(.45,.45+Math.abs(x-l[0])/Math.max(4,e.timeStamp-l[1])*.28,1),d=Math.sign(x-l[0]),hit=[];
      for(let i=0;i<8;i++){const q=this.x(i);if((q-l[0])*(q-x)<0||q===x)hit.push(i)}
      (d<0?hit.reverse():hit).forEach((i,k)=>k?setTimeout(()=>this.pluck(i,v,y,d),k*14):this.pluck(i,v,y,d));this.hands.set(e.pointerId,[x,e.timeStamp]);
    });
    for(const k of['pointerup','pointercancel','pointerleave'])host.addEventListener(k,e=>this.hands.delete(e.pointerId));
  }
  x(i){return(i+.5)*this.w/8}
  pluck(i,v=.7,y=.5,dir=1){
    Guitar.pluck(this.root+SOLFA[i][1],v,(i-3.5)/8);
    this.s[i]={a:CALM.matches?0:5+v*6,t:performance.now(),dir,at:clamp(.2,y,.8)};const b=this.keys[i];b.classList.remove('hit');void b.offsetWidth;b.classList.add('hit');this.go();
  }
  fit(){const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;const d=Math.min(devicePixelRatio||1,2);Object.assign(this,{w,h,d,bridge:Math.round(clamp(42,h*.2,58))});this.c.width=w*d;this.c.height=h*d;this.wood=null;this.draw(performance.now())}
  go(){if(this.on||!this.w)return;this.on=true;requestAnimationFrame(t=>this.frame(t))}
  frame(t){const live=this.draw(t);if(live&&this.seen)requestAnimationFrame(t=>this.frame(t));else this.on=false}
  // The guitar behind the strings: dark wood with its grain, the round sound hole and the ring of inlay around it.
  body(){
    const{w,h,d}=this,c=document.createElement('canvas');c.width=w*d;c.height=h*d;const g=c.getContext('2d');g.scale(d,d);
    const base=g.createLinearGradient(0,0,w,0);[[0,'#5b2a16'],[.5,'#93502a'],[1,'#54250f']].forEach(s=>base.addColorStop(...s));g.fillStyle=base;g.fillRect(0,0,w,h);
    let s=5;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
    for(let y=-6;y<h+6;y+=2+rnd()*5){g.globalAlpha=.05+rnd()*.13;g.strokeStyle=rnd()<.6?'#2b0f05':'#d58a4f';g.lineWidth=.6+rnd()*1.5;const a=rnd()*7,k=2+rnd()*3;g.beginPath();for(let x=0;x<=w;x+=w/24)g.lineTo(x,y+Math.sin(x/w*k+a)*4);g.stroke()}
    g.globalAlpha=1;const X=w/2,B=this.bridge,Y=(h-B)/2,R=Math.min((h-B)*.38,w*.3);
    for(const[r,l,col]of[[1.27,2,'#2a0f08'],[1.2,h*.035,'#f3c987'],[1.2,h*.018,'#6d1f4d'],[1.12,2,'#2a0f08'],[1.06,1.5,'#f3c987']]){g.beginPath();g.arc(X,Y,R*r,0,7);g.strokeStyle=col;g.lineWidth=l;g.stroke()}
    const hole=g.createRadialGradient(X,Y-R*.2,R*.1,X,Y,R);hole.addColorStop(0,'#2a0d22');hole.addColorStop(1,'#0c0309');g.fillStyle=hole;g.beginPath();g.arc(X,Y,R,0,7);g.fill();
    const sh=g.createLinearGradient(0,0,0,h);sh.addColorStop(0,'rgb(20 4 14/.5)');sh.addColorStop(.18,'rgb(20 4 14/0)');sh.addColorStop(1,'rgb(20 4 14/0)');g.fillStyle=sh;g.fillRect(0,0,w,h);
    const br=g.createLinearGradient(0,h-B,0,h);br.addColorStop(0,'#3a1512');br.addColorStop(1,'#1f0a10');g.shadowColor='#14040c';g.shadowBlur=14;g.fillStyle=br;g.fillRect(-20,h-B,w+40,B+20);g.shadowBlur=0;   // the bridge, with its bone saddle
    g.fillStyle='#f4e6cb';g.fillRect(0,h-B,w,4);g.fillStyle='#b99d72';g.fillRect(0,h-B+4,w,1.5);
    return c;
  }
  draw(now){
    const{g,w,h,d}=this;if(!w)return false;this.wood??=this.body();g.setTransform(1,0,0,1,0,0);g.drawImage(this.wood,0,0);g.setTransform(d,0,0,d,0,0);let live=false;
    this.s.forEach((s,i)=>{
      const x=this.x(i),t=(now-s.t)/1000,e=s.a*Math.exp(-t*(1.5+i*.12)),move=e>.15,col=SOLFA[i][2],thick=3.4-i*.25,end=h-this.bridge+2;if(move)live=true;
      const u=q=>move?s.dir*e*(Math.sin(Math.PI*q)*Math.cos(t*(62+i*7))+.4*Math.sin(2*Math.PI*q)*Math.cos(t*(124+i*14))*Math.exp(-t*3)):0;
      if(move){g.globalAlpha=Math.min(.34,e/14);g.fillStyle=col;g.beginPath();for(let k=0;k<=20;k++)g.lineTo(x-e*Math.sin(Math.PI*k/20),k/20*end);for(let k=20;k>=0;k--)g.lineTo(x+e*Math.sin(Math.PI*k/20),k/20*end);g.fill()}
      const line=(o,c,l,a)=>{g.globalAlpha=a;g.strokeStyle=c;g.lineWidth=l;g.beginPath();for(let k=0;k<=28;k++)g.lineTo(x+o+u(k/28),k/28*end);g.stroke()};
      line(3,'#14040c',thick+1,.4);line(0,col,thick,1);line(-thick*.18,'#fff',thick*.32,.6);
    });
    g.globalAlpha=1;return live;
  }
}
