(()=>{
const root=document.documentElement;
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const wide=matchMedia('(min-width:901px) and (min-height:560px)');
const $=(q,r=document)=>r.querySelector(q), $$=(q,r=document)=>[...r.querySelectorAll(q)];

const film=$('.film'), canvas=$('#scene'), stage=$('.stage3d'), caps=$$('.cap3d'), dots=$$('.dots i'), hint=$('.hint'), chips=$$('.sizes b');
const scene=window.ZaniScene?window.ZaniScene(canvas):null;
if(!scene)root.classList.add('no3d');
const fx=!!scene&&!calm.matches;
root.classList.toggle('fx',fx);
if(!fx)root.classList.add('still');

/* изречението се разделя на думи */
const words=$('.words');
words.innerHTML=words.textContent.trim().split(' ').map(w=>'<span>'+w+'</span>').join(' ');
const spans=$$('span',words);

/* цвят на 3D екипа */
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const looks=$$('.look');
let pick=looks[0], onPick=()=>{};
const state={stage:0,intro:1,zipY:2.38,yaw:.35,tiltY:0,size:0,jacket:rgb(pick.dataset.j),pants:rgb(pick.dataset.p)};
looks.forEach(b=>b.addEventListener('click',()=>{looks.forEach(x=>x.setAttribute('aria-pressed',x===b));pick=b;onPick()}));

/* избор на цвят от снимките */
const sws=$$('.sw');
sws.forEach(s=>s.addEventListener('click',()=>{sws.forEach(x=>x.setAttribute('aria-pressed',x===s));
  $$('.layer').forEach(l=>l.classList.toggle('on',l.classList.contains(s.dataset.k)));
  $('#pick-name').textContent=s.getAttribute('aria-label')}));

canvas.addEventListener('webglcontextlost',()=>{root.classList.add('no3d','still');root.classList.remove('fx','wide')});
calm.addEventListener('change',()=>location.reload());

if(!fx){
  if(scene){const still=()=>{state.jacket=rgb(pick.dataset.j);state.pants=rgb(pick.dataset.p);scene.draw(2.4,{...state,still:true})};
    onPick=still;still();canvas.addEventListener('built',still);addEventListener('resize',still)}
  return;
}

/* появяване веднъж */
if('IntersectionObserver' in window){
  const io=new IntersectionObserver(list=>list.filter(e=>e.isIntersecting).forEach((e,i)=>{const el=e.target;io.unobserve(el);
    el.style.transitionDelay=i*70+'ms';el.classList.add('showing');el.classList.remove('pre');
    setTimeout(()=>{el.classList.remove('showing');el.style.transitionDelay=''},700+i*70)}),{rootMargin:'0px 0px -10% 0px'});
  $$('[data-reveal]').forEach(el=>{if(el.getBoundingClientRect().top>innerHeight){el.classList.add('pre');io.observe(el)}});
}

const clamp=v=>Math.min(1,Math.max(0,v));
const ease=v=>v*v*(3-2*v);
const rail=$('.rail'), track=$('.rail-track'), shows=$$('.show'), say=$('.say');
let target=0, cur=null, visible=true, time=2.4, born=0, sizeClock=0, last=performance.now(), mx=0, my=0, tx=0, ty=0, raf=0;
let turn=0, spin=0, drag=null;

function onScroll(){
  const vh=innerHeight;
  root.classList.toggle('wide',wide.matches);
  const f=film.getBoundingClientRect();
  target=clamp((64-f.top)/(f.height-(vh-64)))*3;
  hint.style.opacity=target>.08?0:1;

  const s=say.getBoundingClientRect();
  const lit=Math.round(clamp((vh*.85-s.top)/(s.height*.8))*spans.length);
  spans.forEach((w,i)=>w.classList.toggle('lit',i<lit));

  shows.forEach(el=>{const r=el.getBoundingClientRect();
    el.style.setProperty('--p',clamp((vh-r.top)/(vh+r.height)).toFixed(3));
    el.style.setProperty('--in',ease(clamp((vh-r.top)/(vh*.8))).toFixed(3))});

  if(wide.matches){
    const r=rail.getBoundingClientRect();
    const p=clamp(((64-r.top)/(r.height-(vh-64))-.08)/.84);
    const max=Math.max(0,track.scrollWidth-document.documentElement.clientWidth);
    track.style.setProperty('--x',(-p*max).toFixed(1)+'px');
  }else track.style.removeProperty('--x');
}

/* при фокус с клавиатура лентата и филмът се превъртат до елемента */
track.addEventListener('focusin',e=>{if(!wide.matches)return;
  const cards=$$('.cat',track), i=cards.indexOf(e.target.closest('.cat')); if(i<0)return;
  const top=rail.getBoundingClientRect().top+scrollY-64;
  scrollTo({top:top+(rail.offsetHeight-(innerHeight-64))*(.08+.84*i/(cards.length-1))})});

/* екипът се върти с мишка или пръст */
stage.addEventListener('pointerdown',e=>{if(e.button||e.target.closest('a,button'))return;drag=e.clientX;spin=0});
addEventListener('pointermove',e=>{if(drag===null)return;spin=(e.clientX-drag)*.011;drag=e.clientX;turn+=spin});
['pointerup','pointercancel'].forEach(n=>addEventListener(n,()=>drag=null));

function captions(){
  const active=Math.round(cur);
  caps.forEach((c,i)=>{const d=Math.abs(cur-i), o=clamp((.5-d)/.24);
    c.style.opacity=o.toFixed(3);
    c.style.transform='translateY('+((i-cur)*60).toFixed(1)+'px)';
    c.classList.toggle('on',o>.01);
    c.inert=i!==active});
  dots.forEach((d,i)=>d.classList.toggle('on',i===active));
}

function frame(now){
  const real=Math.max(0,(now-last)/1000), dt=Math.min(.05,real);last=now;
  const k=1-Math.pow(.001,dt), paused=root.classList.contains('paused');
  if(cur===null){cur=target;if(target>.2)born=9}
  cur+=(target-cur)*k; if(Math.abs(target-cur)<.001)cur=target;
  captions();
  if(!paused){time+=dt;if(scene.ready)born+=Math.min(.25,real)}
  tx+=(mx-tx)*k*.6; ty+=(my-ty)*k*.6;
  /* всяка форма се задържа, докато текстът ѝ се чете */
  const i=Math.floor(Math.min(cur,2.999)), t=ease(clamp((cur-i-.18)/.64));
  state.stage=i+t;
  /* първо кройките се събират, после ципът се затваря; от време на време пак се отваря */
  state.intro=clamp((born-.1)/1.7);
  const peek=born>6?Math.pow(Math.max(0,Math.sin((born-6)*.75)),8):0;
  state.zipY=2.38-1.05*Math.max(1-ease(clamp((born-1.8)/1.3)),peek);
  if(drag===null){turn+=spin;spin*=.93;turn*=Math.pow(.6,dt)}
  state.yaw=Math.sin(time*.5)*.42+turn+tx; state.tiltY=ty;
  /* размерите растат, докато тази сцена е на екран */
  sizeClock=Math.abs(state.stage-2)<.4?sizeClock+(paused?0:dt):0;
  const size=Math.floor(sizeClock*1.5)%chips.length;
  state.size+=(size-state.size)*k;
  chips.forEach((c,n)=>c.classList.toggle('on',n===size));
  state.jacket=state.jacket.map((v,n)=>v+(rgb(pick.dataset.j)[n]-v)*k);
  state.pants=state.pants.map((v,n)=>v+(rgb(pick.dataset.p)[n]-v)*k);
  scene.draw(time,state);
  raf=visible?requestAnimationFrame(frame):0;
}
const start=()=>{if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}};

new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)start()}).observe(film);
addEventListener('scroll',onScroll,{passive:true});
addEventListener('resize',onScroll);
addEventListener('pointermove',e=>{if(root.classList.contains('paused')||e.pointerType!=='mouse'||drag!==null)return;mx=(e.clientX/innerWidth-.5)*.5;my=(e.clientY/innerHeight-.5)*.22},{passive:true});
onScroll();start();
})();
