// The sound of the music lines when you touch them: a plucked string, worked out on the phone (a string model after
// Karplus and Strong), so there is nothing to download. SOLFA also gives every note of the scale its color.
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
