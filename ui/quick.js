'use strict';
// One floating toolbar for the gallery. Match the work by id after sorting or saving changes.
const Quick=(()=>{
 const scroller=$('#scroll'),rail=document.createElement('div'),pop=document.createElement('section');
 rail.id='quickArt';rail.hidden=true;rail.setAttribute('role','group');rail.setAttribute('aria-label','选中作品快捷操作');
 rail.innerHTML=[['save','download','保存','保存原图 · Ctrl+S'],['star','heart','收藏','收藏 · S'],['tags','tag','标签','编辑标签'],['info','inspector','详情','作品信息 · I']].map(([act,g,t,tip])=>
  '<button type="button" data-quick="'+act+'" aria-label="'+tip.split(' · ')[0]+'" title="'+tip+'">'+icon(g,18)+'<span>'+t+'</span></button>').join('');
 pop.id='quickTags';pop.hidden=true;pop.setAttribute('aria-label','编辑当前图片的标签');
 pop.innerHTML='<div class="qtHead"><b>作品标签</b><button type="button" title="关闭标签" aria-label="关闭标签">'+icon('close',15)+'</button></div><div class="qtList"></div><div class="qtOptions" aria-label="快捷添加分类"></div>'+
  '<form><input type="text" maxlength="32" autocomplete="off" placeholder="输入标签，回车添加" aria-label="添加作品标签"><button aria-label="添加标签" title="添加标签">'+icon('plus',16)+'</button></form>';
 document.body.append(rail,pop);
 const love=rail.querySelector('[data-quick=star]'),edit=rail.querySelector('[data-quick=tags]'),input=pop.querySelector('input');
 edit.setAttribute('aria-expanded','false');edit.setAttribute('aria-controls',pop.id);
 let id='',card=null,frame=0,items=[],job=false;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
 const current=()=>id&&selected===id&&page!=='filtered'&&shown.find(r=>r.id===id);
 const animate=(el,frames,duration)=>{if(!reduce.matches)el.animate(frames,{duration,easing:'cubic-bezier(.2,.76,.23,1)'})};
 function closeTags(){
  if(pop.contains(document.activeElement))edit.focus({preventScroll:true});
  pop.hidden=true;input.value='';edit.setAttribute('aria-expanded','false');
 }
 function hide(){
  closeTags();card?.classList.remove('quickTarget');card=null;id='';
  rail.hidden=true;
 }
 function drawTags(r){
  items=TagSearch.tags(r);
  const stored=Vault.lookup(r),manual=prefs.tags[r.id]||[];
  pop.querySelector('.qtList').innerHTML=items.map((t,i)=>{
   const canRemove=stored||manual.some(x=>TagSearch.canonical(x)===TagSearch.canonical(t));
   return '<span title="'+esc(t)+'"><b>#'+esc(t)+'</b>'+(canRemove?'<button type="button" data-drop="'+i+'" aria-label="移除标签 '+esc(t)+'">'+icon('close',12)+'</button>':'')+'</span>';
  }).join('')||'<small>还没有标签</small>';
  const choices=['游戏原画','原画设计','动作设计','怪物设计'];
  pop.querySelector('.qtOptions').innerHTML=choices.filter(t=>!TagSearch.has(r,t)).map(t=>
   '<button type="button" data-add="'+t+'" title="添加'+t+'标签">'+icon('plus',12)+t+'</button>').join('');
 }
 function position(){
  if(!id)return;
  if(!card?.isConnected||card.dataset.workId!==id||id!==selected||document.body.classList.contains('batchMode'))return hide();
  const r=card.querySelector('.picture').getBoundingClientRect(),box=scroller.getBoundingClientRect();
  const low=Math.max(box.top,r.top,0),high=Math.min(box.bottom,r.bottom,innerHeight),mid=(low+high)/2;
  if(high-low<12||r.width<1)return hide();
  const left=Math.max(6,box.left+5),right=Math.min(innerWidth-6,box.left+scroller.clientWidth-5);
  const side=r.right+70<=right?1:r.left-70>=left?-1:0;
  rail.classList.toggle('alongBottom',!side);
  const w=rail.offsetWidth,h=rail.offsetHeight;
  const x=side===1?r.right+10:side===-1?r.left-w-10:clamp(r.left+(r.width-w)/2,left,right-w);
  const y=clamp(side?mid-h/2:high-h-8,Math.max(6,box.top+4),Math.min(innerHeight-6,box.bottom-5)-h);
  rail.style.left=Math.round(x)+'px';rail.style.top=Math.round(y)+'px';
  if(!pop.hidden){
   const pw=pop.offsetWidth,ph=pop.offsetHeight;
   const toLeft=x+w+pw+10>innerWidth-8||side===-1&&x>pw+14;
   pop.style.left=Math.round(clamp(toLeft?x-pw-8:x+w+8,8,innerWidth-pw-8))+'px';
   pop.style.top=Math.round(clamp(y+h-ph,8,innerHeight-ph-8))+'px';
  }
  return side;
 }
 function sync(){
  if(!id)return;
  const r=current(),next=grid.querySelector('.piece.selected');
  if(!r||next?.dataset.workId!==id)return hide();
  card=next;card.classList.add('quickTarget');
  const on=Vault.marked(r);
  love.setAttribute('aria-pressed',String(on));
  love.setAttribute('aria-label',on?'取消收藏':'收藏');
  love.title=(on?'取消收藏':'收藏')+' · S';love.querySelector('span').textContent=on?'已收藏':'收藏';
  if(!pop.hidden)drawTags(r);
  return position();
 }
 function show(index){
  if(document.body.classList.contains('inspecting'))return hide();
  const r=shown[index];if(!r||r.id!==selected||document.body.classList.contains('batchMode'))return hide();
  const changed=id!==r.id||rail.hidden;
  if(changed)hide();
  id=r.id;rail.hidden=false;
  const side=sync();
  if(!changed||!card)return;
  const start=side?'translateX('+(-side*16)+'px) scale(.95)':'translateY(10px) scale(.95)';
  animate(rail,[{opacity:0,transform:start},{opacity:1,transform:'none'}],190);
  [...rail.children].forEach((b,i)=>animate(b,[{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],155+i*36));
  const pic=card.querySelector('.picture');
  animate(pic,[{transform:'scale(.986)'},{transform:'scale(1.005)',offset:.62},{transform:'none'}],230);
 }
 function schedule(){
  if(!id||frame)return;
  frame=requestAnimationFrame(()=>{frame=0;position()});
 }
 rail.onclick=async e=>{
  const b=e.target.closest('button'),r=current();
  if(!r)return hide();
  if(!b||job)return;
  if(b.dataset.quick==='info'){hide();Workspace.inspect(true);return}
  if(b===edit){
   if(!pop.hidden)return closeTags();
   drawTags(r);pop.hidden=false;edit.setAttribute('aria-expanded','true');position();
   animate(pop,[{opacity:0,transform:'translateY(6px) scale(.98)'},{opacity:1,transform:'none'}],165);
   input.focus({preventScroll:true});return;
  }
  closeTags();job=true;
  rail.setAttribute('aria-busy','true');
  try{
   if(b===love){
    const before=Vault.marked(r);
    await Vault.star(r);sync();
    if(id===r.id&&Vault.marked(r)!==before)animate(love.querySelector('svg'),[{transform:'scale(.82)'},{transform:'scale(1.24)',offset:.45},{transform:'none'}],255);
   }else if(b.dataset.quick==='save')await Vault.save(r);
  }finally{job=false;rail.removeAttribute('aria-busy')}
 };
 pop.querySelector('.qtHead button').onclick=closeTags;
 pop.querySelector('.qtList').onclick=e=>{
  const b=e.target.closest('[data-drop]'),r=current();if(!r||!b)return;
  const t=items[+b.dataset.drop];if(t)Vault.tagChange(r,t,true);sync();
 };
 pop.querySelector('.qtOptions').onclick=e=>{
  const t=e.target.closest('[data-add]')?.dataset.add,r=current();
  if(t&&r&&!TagSearch.has(r,t)){Vault.tagChange(r,t);sync()}
 };
 pop.querySelector('form').onsubmit=e=>{
  e.preventDefault();
  const r=current(),t=TagSearch.clean(input.value);
  if(!r||!t)return;
  if(TagSearch.has(r,t)){input.select();return toast('这幅作品已有该标签')}
  if((Vault.lookup(r)?.manual||prefs.tags[r.id]||[]).length>=28)return toast('每幅作品最多添加 28 个手动标签');
  Vault.tagChange(r,t);sync();
  if(!pop.hidden){input.value='';input.focus({preventScroll:true})}
 };
 document.addEventListener('pointerdown',e=>{
  if(id&&!rail.contains(e.target)&&!pop.contains(e.target)&&!e.target.closest('dialog'))hide();
 },true);
 document.addEventListener('keydown',e=>{
  if(!id||e.isComposing||$('dialog[open]'))return;
  if(e.key==='Escape'){
   e.preventDefault();e.stopImmediatePropagation();
   if(!pop.hidden)closeTags();else hide();
  }
 },true);
 grid.addEventListener('dragstart',hide);
 scroller.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);
 new ResizeObserver(schedule).observe(scroller);
 new MutationObserver(sync).observe(grid,{childList:true});
 new MutationObserver(()=>{if(id&&document.body.classList.contains('batchMode'))hide()}).observe(document.body,{attributes:true,attributeFilter:['class']});
 return {show,hide};
})();
