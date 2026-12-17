/* допълнителни анимации само за началната страница */
(()=>{
const root=document.documentElement;
const $=(q,r=document)=>r.querySelector(q), $$=(q,r=document)=>[...r.querySelectorAll(q)];
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* въртележка: работи и при намалено движение, но тогава само на ръка */
const view=$('.ring-view'), ring=$('.ring'), cards=$$('a',ring), step=360/cards.length;
let swing=0, angle=0, vel=0, drag=null, moved=0, radius=0, spinSeen=false, held=false;
function size(){
  const w=cards[0].offsetWidth;
  radius=w/2/Math.tan(Math.PI/cards.length)+(innerWidth<700?14:36);
  ring.style.setProperty('--R',radius+'px');
  place();
}
function place(){
  ring.style.transform='translateZ('+-radius+'px) rotateY('+angle.toFixed(2)+'deg)';
  cards.forEach((c,i)=>{const facing=Math.cos((i*step+angle)*Math.PI/180);
    c.style.transform='rotateY('+i*step+'deg) translateZ('+radius+'px) rotate('+swing.toFixed(2)+'deg)';
    c.style.filter='brightness('+(.35+.65*Math.max(0,facing)).toFixed(2)+')';
    c.style.pointerEvents=facing>.5?'':'none'});
}
view.addEventListener('pointerdown',e=>{if(e.button)return;drag=e.clientX;moved=0;vel=0});
addEventListener('pointermove',e=>{if(drag===null)return;const d=e.clientX-drag;drag=e.clientX;moved+=Math.abs(d);vel=d*.22;angle+=vel;place()});
const drop=()=>drag=null;
addEventListener('pointerup',drop);addEventListener('pointercancel',drop);
view.addEventListener('click',e=>{if(moved>8)e.preventDefault()},true);
view.addEventListener('dragstart',e=>e.preventDefault());
ring.addEventListener('focusin',e=>{const i=cards.indexOf(e.target);if(i<0||!e.target.matches(':focus-visible'))return;held=true;vel=0;angle=-i*step;view.scrollLeft=0;place()});
ring.addEventListener('focusout',()=>held=false);
addEventListener('resize',size);size();
if(calm)return;

/* един бутон спира всички движения */
const pause=$('.fx-pause');
pause.addEventListener('click',()=>{const on=root.classList.toggle('paused');pause.setAttribute('aria-pressed',on);
  pause.textContent=on?'Пусни анимациите':'Спри анимациите'});

new IntersectionObserver(([e])=>spinSeen=e.isIntersecting).observe(view);

/* заглавието на 3D сцената и заглавията по страницата влизат дума по дума */
$$('.cap3d h1,.cap3d h2,.shows h2,.orbit h2,.rail h2,.lab h2,.picks h2,.visit h2').forEach(h=>{
  const out=[];let n=0;
  h.childNodes.forEach(node=>{
    if(node.nodeType===3) node.textContent.split(/(\s+)/).forEach(t=>out.push(t.trim()?'<span class="rise" style="--i:'+n+++'">'+t+'</span>':t));
    else out.push('<span class="rise" style="--i:'+n+++'">'+node.outerHTML+'</span>');
  });
  h.innerHTML=out.join('');
});
const once=(els,fn,margin='0px 0px -12% 0px')=>{const io=new IntersectionObserver(l=>l.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);fn(e.target)}}),{rootMargin:margin});els.forEach(el=>io.observe(el))};
root.classList.add('more-fx');
once($$('.shows h2,.orbit h2,.rail h2,.lab h2,.picks h2,.visit h2,.stats,.picks .media'),el=>el.classList.add('seen'));

/* числата се навиват нагоре */
once($$('[data-count]'),el=>{const to=+el.dataset.count,t0=performance.now();
  const tick=t=>{const p=Math.min(1,(t-t0)/1400);el.textContent=Math.round(to*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(tick)};
  requestAnimationFrame(tick)});

/* 3D наклон с отблясък */
if(matchMedia('(hover:hover) and (pointer:fine)').matches)$$('.cat,.p-card .media,.show .frame,.ring a img').forEach(el=>{
  if(el.matches('.ring a img'))return;
  el.classList.add('tilt');
  el.addEventListener('pointermove',e=>{if(root.classList.contains('paused'))return;const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    el.style.setProperty('--rx',((.5-y)*9).toFixed(2)+'deg');el.style.setProperty('--ry',((x-.5)*11).toFixed(2)+'deg');
    el.style.setProperty('--gx',(x*100).toFixed(0)+'%');el.style.setProperty('--gy',(y*100).toFixed(0)+'%')});
  el.addEventListener('pointerleave',()=>{el.style.removeProperty('--rx');el.style.removeProperty('--ry')});
});

/* изборът на цвят разлива новия цвят по фона */
const lab=$('.lab');
$$('.sw').forEach(s=>s.addEventListener('click',()=>{
  const r=s.getBoundingClientRect(),b=lab.getBoundingClientRect();
  lab.style.setProperty('--wx',r.left+r.width/2-b.left+'px');lab.style.setProperty('--wy',r.top+r.height/2-b.top+'px');
  lab.style.setProperty('--pick',s.style.getPropertyValue('--c'));
  lab.classList.remove('wash');void lab.offsetWidth;lab.classList.add('wash');
}));

/* движещи се ленти и ципът за прогрес */
const rows=$$('.kin-row>div'), kin=$('.kin'), bar=$('.zipbar');
let kinSeen=false, lastY=scrollY, speed=0, offset=0, dir=1, last=performance.now();
new IntersectionObserver(([e])=>kinSeen=e.isIntersecting).observe(kin);

(function loop(now){
  requestAnimationFrame(loop);
  const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
  const dy=scrollY-lastY;lastY=scrollY;
  speed+=(dy-speed)*.1;
  bar.style.setProperty('--p',(scrollY/Math.max(1,root.scrollHeight-innerHeight)).toFixed(4));
  if(root.classList.contains('paused'))return;

  if(spinSeen){
    if(drag===null){angle+=vel+(held?0:dt*7+dy*.12);vel*=.94}
    swing+=(Math.max(-9,Math.min(9,-(vel*1.5+dy*.12)))+Math.sin(now/900)*1.1-swing)*.07;
    place();
  }
  if(kinSeen){
    if(Math.abs(dy)>1)dir=dy>0?1:-1;
    offset+=dir*dt*60+speed*.9;
    rows.forEach((r,i)=>{const third=r.scrollWidth/3,o=((offset*(i?-1:1))%third+third)%third;
      r.style.transform='translate3d('+-o+'px,0,0) skewX('+Math.max(-12,Math.min(12,speed*(i?.4:-.4))).toFixed(2)+'deg)'});
  }
})(last);
})();
