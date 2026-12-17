
const $=(q,r=document)=>r.querySelector(q), $$=(q,r=document)=>[...r.querySelectorAll(q)];
const mobile=matchMedia('(max-width:900px)');
const store={get(){try{return JSON.parse(localStorage.getItem('zani-demo-cart'))||[]}catch{return []}},
  set(v){try{localStorage.setItem('zani-demo-cart',JSON.stringify(v))}catch{}}};
let cart=store.get();
const replay=(el,cls)=>{el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls)};
function count(bump){const c=$('.cart-count');c.textContent=cart.length;if(bump)replay(c,'bump')}
function add(size){cart.push({size});store.set(cart);count(true);render()}

/* layers: side menu and bottom sheets share a scrim, Escape and focus trap */
const scrim=$('.scrim');let layer=null,opener=null;
function close(){if(!layer)return;layer.classList.remove('open');scrim.classList.remove('on');$('header').classList.remove('nav-up');
  layer.removeAttribute('role');layer.removeAttribute('aria-modal');document.body.style.overflow='';
  if(opener){opener.setAttribute('aria-expanded','false');opener.focus()}layer=opener=null}
function open(el,from){close();layer=el;opener=from;el.classList.add('open');scrim.classList.add('on');document.body.style.overflow='hidden';
  if(el.tagName==='NAV')$('header').classList.add('nav-up');else{el.setAttribute('role','dialog');el.setAttribute('aria-modal','true')}
  from.setAttribute('aria-expanded','true');$('button',el).focus({preventScroll:true})}
scrim.addEventListener('click',close);
addEventListener('keydown',e=>{if(!layer)return;if(e.key==='Escape')return close();
  if(e.key==='Tab'){const f=$$('a[href],button,input,summary',layer).filter(x=>x.offsetParent);const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
mobile.addEventListener('change',()=>{close();const d=$('.filters');if(d)d.open=true});
const nav=$('header nav');
$('.menu').addEventListener('click',e=>open(nav,e.currentTarget));
$('.drawer-close').addEventListener('click',close);
$$('[data-sheet]').forEach(b=>b.addEventListener('click',e=>{
  if(!mobile.matches)return; e.preventDefault(); open(document.getElementById(b.dataset.sheet),b)}));
$$('.sheet-close').forEach(b=>b.addEventListener('click',close));

/* sliding underline */
const line=$('.line'),links=$$('a',nav),current=$('a[aria-current]',nav);
function slide(a){if(!a){line.style.opacity=0;return}line.style.opacity=1;line.style.transform='translateX('+a.offsetLeft+'px) scaleX('+a.offsetWidth/100+')'}
links.forEach(a=>{a.addEventListener('mouseenter',()=>slide(a));a.addEventListener('focus',()=>slide(a))});
nav.addEventListener('mouseleave',()=>slide(current));
nav.addEventListener('focusout',()=>slide(current));
addEventListener('resize',()=>slide(current));
document.fonts.ready.then(()=>slide(current));

/* hearts */
$$('.heart').forEach(h=>h.addEventListener('click',()=>{const on=h.getAttribute('aria-pressed')!=='true';
  h.setAttribute('aria-pressed',on);h.textContent=on?'♥':'♡';replay(h,'pulse')}));

/* quick size buttons on cards */
$$('.quick button').forEach(b=>b.addEventListener('click',()=>{add(b.textContent);
  $('#live').textContent='Размер '+b.textContent+' е добавен в количката (демо).'}));

/* add to cart: loading, added, counter bump */
const form=$('#buy');
if(form)form.addEventListener('submit',e=>{e.preventDefault();
  const btn=$('.add',form),out=$('output',form),pick=$('input[name=s]:checked',form);
  if(!pick){out.className='need';out.textContent='Избери размер.';$('input[name=s]',form).focus();return}
  if(btn.disabled)return;out.textContent='';btn.disabled=true;btn.innerHTML='<span class="spin" aria-hidden="true"></span> Добавяне';
  setTimeout(()=>{btn.innerHTML='✓ Добавено';add(pick.parentElement.textContent.trim());$('#live').textContent='Добавено в количката (демо).';
    setTimeout(()=>{btn.disabled=false;btn.textContent='Добави в количката'},1400)},600)});
const bar=$('.buybar a');
if(bar)bar.addEventListener('click',()=>setTimeout(()=>$('input[name=s]',form).focus({preventScroll:true}),50));

/* cart page */
function render(){const list=$('.lines');if(!list)return;list.textContent='';
  cart.forEach((item,i)=>{const li=document.createElement('li'),t=document.createElement('span'),x=document.createElement('button');
    t.textContent='Име на продукта · размер '+item.size+' · 00,00 €';x.type='button';x.textContent='Премахни';
    x.addEventListener('click',()=>{cart.splice(i,1);store.set(cart);count(false);render()});li.append(t,x);list.append(li)});
  $('.empty').hidden=cart.length>0;list.hidden=!cart.length;$('.filled').hidden=!cart.length}

$$('form[data-demo]:not(#buy)').forEach(f=>f.addEventListener('submit',e=>{e.preventDefault();$('output',f).textContent='Това е демо: нищо не е изпратено.'}));
count(false);render();

document.querySelectorAll('.bg-pause').forEach(b=>b.addEventListener('click',()=>{
  const on=b.closest('.has-bg').classList.toggle('paused');
  b.setAttribute('aria-pressed',on);b.textContent=on?'Пусни анимацията':'Спри анимацията'}));
