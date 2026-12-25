// Interactive background. Five strings run behind the blue areas like a music staff.
// They bend and ring when you swipe, tap or press a key, and they carry the hymn's notes.
const LETTER=[0,1,1,2,2,3,4,4,5,5,6,6];
// Turns a tune line into notes: time and length in beats, pitch, place on the staff (0 = bottom line), spacing.
function readTune(u){
  if(u.list)return u.list;
  const a=[],home=LETTER[u.k%12]+7*(Math.floor(u.k/12)-5); let t=0,x=0;
  for(const w of u.s.split(' ')){
    const m=w.match(/^([0-7])([#b]?)([',]*)(?:\*([\d.]+))?$/),d=+(m[4]||1),deg=+m[1];
    if(deg){const o=m[3]?(m[3][0]==="'"?1:-1)*m[3].length:0;
      a.push({t,d,x,st:home+deg-3+7*o,midi:u.k+[0,2,4,5,7,9,11][deg-1]+12*o+(m[2]==='#'?1:m[2]==='b'?-1:0)})}
    t+=d; x+=Math.max(.74,Math.min(2.3,d**.6));
  }
  a.beats=t; a.end=x; return u.list=a;
}
const FIVE=[9,7,4,2,0];
const CALM=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(a,x,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,x)=>{x=clamp(0,(x-a)/(b-a),1);return x*x*(3-2*x)};

class Strings{
  // plan(width,height) gives {gap, x0, x1, alpha, sets}: each set is a function (string 0-4, x) => y at rest.
  // Lines from top to bottom are La So Mi Re Do. With `sound` they play when touched, in the key of the hymn on show.
  constructor(host,plan,sound=true){
    Object.assign(this,{host,plan,sound,down:false,str:[],w:0,h:0,t0:0,acc:0,on:false,seen:true,last:null,tune:null,clock:null,born:-1e9,hit:-1});
    const c=this.c=document.createElement('canvas');c.className='strings';c.setAttribute('aria-hidden','true');host.prepend(c);this.g=c.getContext('2d');
    this.size=new ResizeObserver(()=>this.fit());this.size.observe(host);
    this.view=new IntersectionObserver(e=>{this.seen=e.at(-1).isIntersecting;if(this.seen)this.wake()});this.view.observe(host);
    const at=e=>{const r=host.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
    host.addEventListener('pointerdown',e=>{this.last=at(e);this.down=!e.target.closest('button,a,input,select');this.tap(...this.last,this.down)});
    for(const k of['pointerup','pointercancel'])host.addEventListener(k,()=>this.down=false);      // cancelled = the page is scrolling, so stay quiet
    host.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')this.move(...at(e))});
    host.addEventListener('touchmove',e=>this.move(...at(e.touches[0])),{passive:true});
    for(const k of['pointerleave','touchend','touchcancel'])host.addEventListener(k,()=>{this.last=null;this.str.forEach(s=>s.held=0);this.wake()});
  }
  fit(){
    const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;
    const d=Math.min(devicePixelRatio||1,2);this.w=w;this.h=h;this.d=d;this.c.width=w*d;this.c.height=h*d;
    const p=this.p=this.plan(w,h),n=this.n=84;
    this.str=p.sets.flatMap((y,s)=>[0,1,2,3,4].map(i=>{const old=this.str[s*5+i];
      return{r:Float32Array.from({length:n+1},(_,j)=>y(i,j/n*w)),u:old?.u||new Float32Array(n+1),v:old?.v||new Float32Array(n+1),held:0,e:0}}));
    this.draw(performance.now());
  }
  y(s,x,moving){const f=clamp(0,x/this.w*this.n,this.n-.001),j=f|0,t=f-j;return mix(s.r[j],s.r[j+1],t)+(moving?mix(s.u[j],s.u[j+1],t):0)}
  // Pull one string by `a` pixels at x; it rings once nothing holds it.
  bend(s,x,a,hold){
    const f=x/this.w*this.n,R=Math.max(2.6,52/this.w*this.n);
    for(let j=1;j<this.n;j++){const k=a*Math.exp(-Math.abs(j-f)/R);if(hold||Math.abs(k)>Math.abs(s.u[j])){s.u[j]=k;s.v[j]=0}}
    this.wake();
  }
  play(s,x,v){
    if(!this.sound)return;const i=this.str.indexOf(s)%5,k=this.tune?.k??48;
    Guitar.pluck((k%12<8?48:36)+k%12+FIVE[i],v,x/this.w-.5);
  }
  move(x,y){
    const l=this.last;this.last=[x,y];if(!l||!this.p)return;
    if(this.down)for(const s of this.str)if((l[1]-this.y(s,l[0]))*(y-this.y(s,x))<0)this.play(s,x,.6);
    if(CALM.matches)return;
    const max=clamp(11,this.p.gap*.95,20);
    for(const s of this.str){
      const a=l[1]-this.y(s,l[0]),b=y-this.y(s,x);
      if(!s.held&&a*b<=0&&a!==b)s.held=Math.sign(b-a);
      if(!s.held)continue;
      if(b*s.held<0)s.held=0;
      else if(Math.abs(b)>max){this.bend(s,x,s.held*max);s.held=0}
      else this.bend(s,x,b,true);
    }
  }
  tap(x,y,play){
    if(!this.p)return;const g=this.p.gap;
    if(play){let best=null,q=Math.max(g*.8,16);for(const s of this.str){const a=Math.abs(this.y(s,x)-y);if(a<q){q=a;best=s}}if(best)this.play(best,x,.7)}
    if(CALM.matches)return;
    for(const s of this.str){const q=this.y(s,x)-y,a=(q<0?-1:1)*18*Math.exp(-Math.abs(q)/Math.max(g*2.4,44));if(Math.abs(a)>.8)this.bend(s,x,a)}
  }
  strum(from=.16){
    if(CALM.matches||!this.p)return;
    this.str.forEach((s,i)=>setTimeout(()=>this.bend(s,this.w*(from+.07*(i%5)),i%2?-13:13),i*55));
  }
  show(u,drop){if(this.tune===u)return;this.tune=u||null;this.hit=-1;this.born=drop&&!CALM.matches?performance.now():-1e9;this.wake();if(!this.on)this.draw(performance.now())}
  start(clock){this.clock=clock;this.hit=-1;this.wake()}
  halt(){this.clock=null;this.wake()}
  wake(){if(this.on||!this.seen||!this.w)return;this.on=true;this.t0=performance.now();requestAnimationFrame(t=>this.frame(t))}
  frame(now){
    const DT=1/120,C=4900,K=850,D=Math.exp(-2.7*DT);
    this.acc+=clamp(0,(now-this.t0)/1000,.05);this.t0=now;
    while(this.acc>=DT){this.acc-=DT;
      for(const s of this.str){if(s.held)continue;const{u,v}=s;
        for(let j=1;j<this.n;j++)v[j]=(v[j]+(C*(u[j-1]-2*u[j]+u[j+1])-K*u[j])*DT)*D;
        for(let j=1;j<this.n;j++)u[j]+=v[j]*DT}}
    let live=0;
    for(const s of this.str){let m=0;for(const q of s.u)m=Math.max(m,Math.abs(q));s.e=m;if(m<.12&&!s.held){s.u.fill(0);s.v.fill(0);s.e=0}else live=1}
    this.draw(now);
    if(this.seen&&(live||this.clock||now-this.born<1400))requestAnimationFrame(t=>this.frame(t));else this.on=false;
  }
  draw(now){
    const{g,w,h,d,p,n}=this;if(!p)return;
    g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);g.lineCap=g.lineJoin='round';
    this.str.forEach((s,i)=>{g.strokeStyle=this.sound?colourOf(FIVE[i%5]):'#fff';
      const X=j=>j/n*w,Y=j=>s.r[j]+s.u[j];
      g.beginPath();g.moveTo(0,Y(0));for(let j=1;j<n;j++)g.quadraticCurveTo(X(j),Y(j),(X(j)+X(j+1))/2,(Y(j)+Y(j+1))/2);g.lineTo(w,Y(n));
      const e=Math.min(1,s.e/12),a=p.alpha||.6;
      if(e>.04){g.globalAlpha=e*.16;g.lineWidth=6;g.stroke()}
      g.globalAlpha=a+(1-a)*e*.75;g.lineWidth=1.5+(this.sound?e:0);g.stroke();
    });
    g.globalAlpha=1;if(this.tune&&p.x1>p.x0)this.notes(now);
  }
  notes(now){
    const{g,p}=this,L=readTune(this.tune),G=p.gap,unit=G*2.15,S=this.str;let beat=this.clock?this.clock():-1,off=0,cur=-1;
    if(beat>=0){
      while(cur+1<L.length&&L[cur+1].t<=beat)cur++;
      if(cur>=0){const a=L[cur],b=L[cur+1]||{t:L.beats,x:L.end};off=mix(a.x,b.x,clamp(0,(beat-a.t)/(b.t-a.t),1));
        if(CALM.matches){let q=0;const room=(p.x1-p.x0)/unit*.8;for(let i=0;i<=cur;i++)if(L[i].x-L[q].x>room)q=i;off=L[q].x}}
      if(cur!==this.hit){this.hit=cur;if(cur>=0&&!CALM.matches)this.bend(S[clamp(0,Math.round((8-L[cur].st)/2),4)],p.x0+(L[cur].x-off)*unit,-Math.min(13,G))}
    }
    for(let i=0;i<L.length;i++){
      const o=L[i],x=p.x0+(o.x-off)*unit;if(x>p.x1+G)break;if(x<p.x0-unit*2.4)continue;
      let al=clamp(0,(p.x1-x)/(G*2.4),1);if(i<cur)al*=clamp(0,.6*(1-(p.x0-x)/(unit*2.4)),1);
      const age=(now-this.born-i*45)/300,q=age>=1?1:clamp(0,age,1),k=1-(1-q)**3;al*=k;if(al<.02)continue;
      const pos=(8-o.st)/2,a=clamp(0,Math.floor(pos),3),ya=this.y(S[a],x,1),yb=this.y(S[a+1],x,1),y=ya+(yb-ya)*(pos-a)-(1-k)*G*2.2,on=i===cur&&beat<o.t+o.d;
      g.globalAlpha=al;g.fillStyle=g.strokeStyle=on?colourOf(o.midi-this.tune.k):'#fff';
      if(on){g.globalAlpha=al*.28;g.beginPath();g.arc(x,y,G*1.35,0,7);g.fill();g.globalAlpha=al}
      g.lineWidth=1.5;                                     // short extra lines above or below the staff
      for(let s=-2;s>=o.st;s-=2){const r=y+(o.st-s)/2*(yb-ya);g.beginPath();g.moveTo(x-G,r);g.lineTo(x+G,r);g.stroke()}
      for(let s=10;s<=o.st;s+=2){const r=y+(o.st-s)/2*(yb-ya);g.beginPath();g.moveTo(x-G,r);g.lineTo(x+G,r);g.stroke()}
      const up=o.st<4,z=up?1:-1,sx=x+z*G*.56;
      if(o.d<4){g.lineWidth=Math.max(1.5,G*.13);g.beginPath();g.moveTo(sx,y-z*G*.15);g.lineTo(sx,y-z*G*3.1);if(o.d<1)g.quadraticCurveTo(sx+G*.2,y-z*G*2.3,sx+G*.85,y-z*G*1.7);g.stroke()}
      g.save();g.translate(x,y);g.rotate(-.35);g.beginPath();
      if(o.d>=2){g.lineWidth=G*.19;g.ellipse(0,0,G*.58,G*.38,0,0,7);g.stroke()}else{g.ellipse(0,0,G*.64,G*.45,0,0,7);g.fill()}
      g.restore();
      if([.75,1.5,3,6].includes(o.d)){g.beginPath();g.arc(x+G*1.05,y-(o.st%2?0:G*.25),G*.15,0,7);g.fill()}
    }
    g.globalAlpha=1;
  }
}
