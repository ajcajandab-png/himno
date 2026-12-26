// Karaoke for a YouTube video that a person linked: the video on top, their words below, one line lit at a time.
// The first time, they tap once as each line begins. Himno keeps those moments and lights the lines by itself from then on.
// The sound stays inside YouTube's own player, which this only asks for the time.
const Karaoke={
  now:null,
  api(){return this.job??=new Promise((ok,no)=>{
    if(window.YT?.Player)return ok();
    const was=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{was?.();ok()};
    const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=()=>{this.job=null;no()};document.head.append(s);
  })},
  // o: title, video, parts [[line, ...], ...], times (seconds or null), save(times), say(key,n) gives a text, done() runs on closing
  open(o){
    const $=i=>document.getElementById(i),lines=o.parts.flat(),me=this.now={o,i:-1,set:!(o.times?.length===lines.length),t:o.times?.length===lines.length?[...o.times]:[]};
    $('kar').hidden=false;$('kt').textContent=o.title;$('kmsg').textContent='';
    $('kv').innerHTML=`<iframe id="kf" src="https://www.youtube-nocookie.com/embed/${o.video}?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;$('kf').title=o.title;
    let n=0;$('kw').replaceChildren(...o.parts.map(p=>{const d=document.createElement('div');for(const l of p){const b=document.createElement('button');b.dataset.n=n++;b.textContent=l;d.append(b)}return d}));
    me.el=[...$('kw').querySelectorAll('button')];$('kw').scrollTop=0;
    const lit=(i,far)=>{if(i===me.i)return;me.i=i;me.el.forEach((e,k)=>{e.className=k===i?'on':k<i?'past':''});const e=me.el[Math.max(0,i)];e&&$('kw').scrollTo({top:e.offsetTop-$('kw').clientHeight*.36,behavior:far||matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
    const bar=()=>{$('khelp').textContent=o.say(me.set?'kHelp':'kPlay');$('ktap').hidden=!me.set;$('kback').hidden=!me.set||!me.t.length;$('kagain').hidden=me.set;$('ktap').textContent=o.say(me.t.length?'kNext':'kFirst')};
    const time=()=>{try{return me.p?.getCurrentTime?.()}catch{}return null}, go=s=>{try{me.p?.seekTo(Math.max(0,s),true);me.p?.playVideo?.()}catch{}};
    me.tap=()=>{const s=time();if(s==null||!me.ready){$('kmsg').textContent=o.say('kWait');return}
      if(s<=(me.t.at(-1)??-1)){$('kmsg').textContent=o.say('kRuns');return}       // the video has not moved on
      $('kmsg').textContent='';me.t.push(Math.round(s*100)/100);lit(me.t.length-1);
      if(me.t.length===lines.length){me.set=false;o.save(me.t);$('kmsg').textContent=o.say('kSaved')}bar()};
    me.back=()=>{me.t.pop();lit(me.t.length-1);go((me.t.at(-1)??0)-.5);bar()};
    me.again=()=>{me.set=true;me.t=[];lit(-1,true);go(0);bar()};
    me.jump=n=>{if(!me.set&&me.t[n]!=null)go(me.t[n])};
    me.id=setInterval(()=>{if(me.set)return;const s=time();if(s==null)return;let i=-1;while(me.t[i+1]<=s+.15)i++;lit(i)},100);
    bar();(me.set?$('ktap'):$('kclose')).focus({preventScroll:true});
    this.api().then(()=>{if(this.now!==me)return;me.p=new YT.Player('kf',{events:{onReady:()=>{me.ready=true;$('kmsg').textContent=''},onError:e=>{$('kmsg').textContent=o.say('kErr',e.data)}}})}).catch(()=>{if(this.now===me)$('kmsg').textContent=o.say('kNet')});
  },
  close(){const me=this.now;if(!me)return;this.now=null;clearInterval(me.id);const $=i=>document.getElementById(i);try{me.p?.destroy?.()}catch{}$('kv').innerHTML='';$('kar').hidden=true;me.o.done?.()}
};
