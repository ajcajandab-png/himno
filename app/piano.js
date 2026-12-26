// The piano. Real recorded notes of a concert grand (piano/*.mp3, one every three keys) play each
// hymn in four parts: melody, alto, tenor and bass, with pedal, soft and loud notes, and a room echo.
// The melody comes from tunes.js and the other three parts from harmony.json.
const KEYS=[30,36,42,45,48,51,54,57,60,63,66,69,72,75,78];

// Turns the four parts into piano notes: t and d in beats, m = key (60 is middle C), v = how hard it is struck,
// r = place in the chord from the bottom, lead = belongs to the melody.
function arrange(u,h={}){
  const S=readTune(u),[A,T,B]=['a','t','b'].map(k=>h[k]?readTune({k:u.k,s:h[k]}):[]),end=S.beats,q=60/u.b,N=[];
  // Phrases end at a rest or on a note clearly longer than the ones around it. Each phrase swells, then relaxes.
  const mid=[...S].map(n=>n.d).sort((a,b)=>a-b)[S.length>>1],cuts=[0];
  S.forEach((n,i)=>{const x=S[i+1];if(x&&(x.t-n.t>n.d+.2||(n.d>=mid*2&&n.t-cuts.at(-1)>=4)))cuts.push(x.t)});cuts.push(end);
  const swell=t=>{let i=0;while(cuts[i+1]<=t)i++;return .9+.15*Math.sin(Math.PI*Math.min(1,.12+(t-cuts[i])/(cuts[i+1]-cuts[i])*.95))};
  const avg=S.reduce((a,n)=>a+n.midi,0)/S.length, starts=new Map();
  const at=(L,t)=>L.find(n=>n.t<=t+.001&&n.t+n.d>t+.001);
  const put=(t,d,m,v,lead)=>{
    const k=Math.round(t*96),c=starts.get(k)||[];if(!starts.has(k))starts.set(k,c);
    const same=c.find(n=>n.m===m);if(same){same.d=Math.max(same.d,d);same.v=Math.max(same.v,v);same.lead||=lead;return}
    const n={t,d,m,v,lead};c.push(n);N.push(n);
  };
  for(const n of S)put(n.t,n.d,n.midi,(.86+(n.midi-avg)*.011-(n.d<mid?.05:0))*swell(n.t),true);
  for(const[L,v]of[[A,.47],[T,.45]])L.forEach((n,i)=>{
    const again=i&&L[i-1].midi===n.midi&&L[i-1].t+L[i-1].d>n.t-.01, alone=!S.some(s=>Math.abs(s.t-n.t)<.01);
    put(n.t,n.d,n.midi,v*swell(n.t)*(again?.84:1)*(alone?1.1:1));
  });
  B.forEach((n,i)=>{
    const p=B[i-1],again=p&&p.midi===n.midi;put(n.t,n.d,n.midi,.6*swell(n.t)*(again?.86:1));
    if(n.midi>=41&&n.d>=1&&(!again||cuts.includes(n.t)||n.t+n.d>end-.1))put(n.t,n.d,n.midi-12,.37*swell(n.t));   // left hand in octaves
  });
  // While a chord is held, the left hand keeps moving gently through its notes.
  const on=[...starts.keys()].sort((a,b)=>a-b).map(k=>k/96);on.push(end);
  for(let i=0;i<on.length-1;i++){
    const a=on[i],gap=on[i+1]-a,last=i===on.length-2;if(gap*q<1.05||gap<1.5)continue;
    const s=at(S,a),low=at(B,a)||at(T,a);if(!s||!low)continue;
    const pc=new Set([s,at(A,a),at(T,a),at(B,a)].filter(Boolean).map(n=>n.midi%12)),pool=[];
    for(let m=Math.max(low.midi+5,43);m<=Math.min(s.midi-1,72)&&pool.length<6;m++)if(pc.has(m%12))pool.push(m);
    if(pool.length<2)continue;
    const st=q>=.55?.5:1,way=[...pool,...pool.slice(1,-1).reverse()];
    for(let j=1;j*st<gap-(last?.9:.05);j++){const t=a+j*st;N.push({t,d:on[i+1]-t,m:way[(j-1)%way.length],v:.33+.03*Math.sin(j)})}
  }
  for(const c of starts.values())c.sort((a,b)=>a.m-b.m).forEach((n,i)=>n.r=i);
  N.forEach(n=>{n.r??=0;n.last=n.t+n.d>end-.05&&n.t>=S.at(-1).t-.01});
  N.sort((a,b)=>a.t-b.t);N.end=end;N.cuts=cuts;return N;
}

// A whole hymn for the projector: the last phrase as an introduction, then the tune once for every verse, with a breath
// between them. starts = the beat on which each verse begins, len = beats in one verse, gap = the breath.
function whole(u,h,times){
  const one=arrange(u,h),len=one.end,want=len-Math.min(16,Math.max(6,len/4)),gap=Math.max(1,Math.round(.75*u.b/60));
  const from=one.cuts.slice(1,-1).reduce((a,c)=>Math.abs(c-want)<Math.abs(a-want)?c:a,readTune(u).reduce((a,n)=>Math.abs(n.t-want)<Math.abs(a-want)?n.t:a,0));
  const N=one.filter(n=>n.t>from-.01).map(n=>({...n,t:n.t-from,last:false})),starts=[];let t=len-from+gap;
  for(let i=1;i<=times;i++){starts.push(t);for(const n of one)N.push({...n,t:n.t+t,last:n.last&&i===times});t+=len+gap}
  N.end=t-gap;return{N,starts,len,gap};
}

// Beats to seconds and back. The tempo is steady, then slows a little over the last beats.
function tempo(end,bpm){
  const q=60/bpm,R=Math.min(4,end*.12),b0=end-R,K=.42;
  return{
    at:b=>b<=b0?b*q:q*(b0+R*((b-b0)/R+K/2*((b-b0)/R)**2)),
    beat:s=>{const b=s/q;if(b<=b0)return b;const y=(b-b0)/R;return b0+R*(Math.sqrt(1+2*K*y)-1)/K}
  };
}

const Piano={
  ac:null,bank:{},parts:null,job:null,more:{},        // more = parts of the special songs, from special.json
  get ready(){return !!this.parts&&KEYS.every(k=>this.bank[k])},
  // Phones only allow sound that starts from a tap, so this runs inside the tap itself.
  wake(){try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}try{this.ac??=new(window.AudioContext||window.webkitAudioContext)();this.ac.resume();return true}catch{return false}},
  load(step){
    this.step=step;if(this.ready)return Promise.resolve();
    let got=0;const all=KEYS.length+1,tick=()=>this.step?.(Math.round(++got/all*100));
    return this.job??=Promise.all([
      this.parts?tick():fetch('harmony.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>this.parts=Object.assign(Object.fromEntries(d.map(h=>[h.n,h])),this.more)).catch(()=>{}).then(tick),
      ...KEYS.map(k=>this.bank[k]?tick():fetch(`piano/${k}.mp3`).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>this.ac.decodeAudioData(b)).then(b=>this.bank[k]=trim(b)).catch(()=>{}).then(tick))
    ]).then(()=>{this.job=null});
  },
  // The recording nearest to a key; a simple made-up piano tone stands in if none could be loaded.
  sample(m){
    const have=KEYS.filter(k=>this.bank[k]);
    if(have.length<4){const k=KEYS.reduce((a,b)=>Math.abs(b-m)<Math.abs(a-m)?b:a);return[k,this.spare?.[k]||((this.spare??={})[k]=tone(this.ac,k))]}
    const k=have.reduce((a,b)=>Math.abs(b-m)<Math.abs(a-m)?b:a);return[k,this.bank[k]];
  },
  desk(ac){
    const out=ac.createGain(),sum=ac.createGain(),lead=ac.createBiquadFilter(),soft=ac.createBiquadFilter(),wet=ac.createGain(),room=ac.createConvolver(),lim=ac.createDynamicsCompressor();
    lead.type='highshelf';lead.frequency.value=2600;lead.gain.value=2;
    soft.type='lowpass';soft.frequency.value=3000;soft.Q.value=.3;
    const n=Math.round(ac.sampleRate*2.1),ir=ac.createBuffer(2,n,ac.sampleRate);
    for(let c=0;c<2;c++){const d=ir.getChannelData(c);let y=0;for(let i=Math.round(ac.sampleRate*.014);i<n;i++){const f=i/n;y+=(Math.random()*2-1-y)*(.42-.3*f);d[i]=y*(1-f)**3.2}}
    room.buffer=ir;wet.gain.value=.3;
    lim.threshold.value=-13;lim.ratio.value=3;lim.knee.value=12;lim.attack.value=.004;lim.release.value=.22;
    lead.connect(sum);soft.connect(sum);sum.connect(lim);sum.connect(room).connect(wet).connect(lim);lim.connect(out);out.gain.value=1.25;out.connect(ac.destination);
    return{out,lead,soft};
  },
  strike(ac,desk,n,at,len){
    const[k,b]=this.sample(n.m),s=ac.createBufferSource(),g=ac.createGain(),v=n.v**1.35*.62;
    at+=n.last?n.r*.055:n.r*.006+Math.random()*.007;                       // the last chord is rolled from the bottom up
    s.buffer=b.b;s.playbackRate.value=2**((n.m-k)/12);
    g.gain.setValueAtTime(v,at);g.gain.linearRampToValueAtTime(v*1.95,at+1.5);  // the open pedal keeps long notes singing
    const off=at+Math.max(.12,len+.05);g.gain.setTargetAtTime(0,off,n.last?.7:n.m<48?.16:.11);
    s.connect(g).connect(n.lead?desk.lead:desk.soft);s.start(at,b.o);s.stop(off+(n.last?2.6:.9));return s;
  },
  // Plays a tune once, or the notes N given for it from beat `from` on. beat() tells the page which beat is sounding now.
  play(u,done,{N=arrange(u,this.parts?.[u.id]),bpm=u.b,from=0}={}){
    const ac=this.ac,T=tempo(N.end,bpm),desk=this.desk(ac),t0=ac.currentTime+.14-T.at(from),live=new Set(),stopAt=t0+T.at(N.end)+1.4;let i=0,id=0;
    while(i<N.length&&N[i].t<from-.01)i++;
    const stop=()=>{clearInterval(id);const now=ac.currentTime;desk.out.gain.setTargetAtTime(0,now,.07);setTimeout(()=>{live.forEach(s=>{try{s.stop()}catch{}});desk.out.disconnect()},500)};
    const run=()=>{
      while(i<N.length&&t0+T.at(N[i].t)<ac.currentTime+1.7){const n=N[i++],a=t0+T.at(n.t),s=this.strike(ac,desk,n,Math.max(a,ac.currentTime),T.at(n.t+n.d)-T.at(n.t));live.add(s);s.onended=()=>live.delete(s)}
      if(ac.currentTime>stopAt){stop();done?.()}
    };
    id=setInterval(run,180);run();
    return{stop,beat:()=>Math.max(0,T.beat(ac.currentTime-t0-(ac.outputLatency||0)))};
  }
};
// Skips the few silent milliseconds that MP3 files start with.
function trim(b){const d=b.getChannelData(0),e=b.numberOfChannels>1?b.getChannelData(1):d;let p=0,i=0;for(let j=0;j<d.length;j+=3)p=Math.max(p,Math.abs(d[j]));while(i<d.length&&Math.abs(d[i])<p*.03&&Math.abs(e[i])<p*.03)i++;return{b,o:Math.max(0,i/b.sampleRate-.003)}}
function tone(ac,k){
  const r=22050,n=r*4,b=ac.createBuffer(1,n,r),d=b.getChannelData(0),f=440*2**((k-69)/12);
  for(let h=1;h<=9&&h*f<9000;h++){const w=2*Math.PI*f*h*Math.sqrt(1+.0004*h*h)/r,a=.34/h**1.25,z=(1.1+h*.75)*(f/262)**.35;for(let i=0;i<n;i++)d[i]+=a*Math.sin(w*i)*Math.exp(-z*i/r)*Math.min(1,i/90)}
  return{b,o:0};
}
