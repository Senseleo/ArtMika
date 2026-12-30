'use strict';
// Keep the selected work independent of whether the inspector is on screen.
const Workspace=(()=>{
 const root=document.body,info=$('#rightSide');
 let hover=0;
 const pairs=[['browseMode','browseList'],['personalMode','personalList'],['starMode','starList'],['settingsButton','settingsMenu'],['layoutButton','viewMenu']].map(([a,b])=>[$('#'+a),$('#'+b)]);
 function dismiss(except){
  clearTimeout(hover);
  for(const [trigger,pop] of pairs){
   if(!pop.hidden&&pop!==except){pop.hidden=true;trigger.setAttribute('aria-expanded','false')}
  }
 }
 function inspect(on){
  if(on&&root.classList.contains('focusMode'))$('#simpleMode').click();
  Quick.hide();dismiss();
  root.classList.toggle('inspecting',on);
  root.classList.toggle('noInfo',!on);
  info.setAttribute('aria-pressed',String(on));
  if(on){
   details();
   $('#details').scrollTop=0;
   requestAnimationFrame(()=>grid.querySelector('.piece.selected')?.scrollIntoView({block:'nearest'}));
  }else $('#details').replaceChildren();
 }
 function init(){
  info.onclick=()=>inspect(root.classList.contains('noInfo'));
  info.setAttribute('aria-pressed','false');
  $('#closeInfo').onclick=()=>{inspect(false);info.focus()};
  $('#rejected').onclick=()=>choose('filtered');
  const size=$('#size'),measure=()=>{$('#sizeLabel').textContent=size.value+' px'};
  size.addEventListener('input',measure);
  function show([trigger,pop]){
   if($('dialog[open]')||trigger.disabled)return;
   dismiss(pop);Quick.hide();measure();
   $('#tagMenu').hidden=true;$('#tags').setAttribute('aria-expanded','false');$('#sortMenu').hidden=true;
   pop.hidden=false;trigger.setAttribute('aria-expanded','true');
   if(pop.classList.contains('fly')){
    const rect=trigger.getBoundingClientRect();
    pop.style.left=Math.round(Math.max(6,Math.min(innerWidth-pop.offsetWidth-6,rect.left)))+'px';
    pop.style.top=Math.round(rect.bottom-2)+'px';
   }
  }
  function go(k){
   if(!k)return;
   if(k==='all'){choose('gallery');return}
   if(k==='queryInput'){if(page==='stars')$('#browseMode').click();query.focus();return}
   if(['s:','v:'].includes(k.slice(0,2))||k==='toggleBatch'){
    if(page!=='stars')$('#starMode').click();
    if(k.startsWith('s:'))return $('#vaultSide [data-shelf="'+k.slice(2)+'"]')?.click();
    if(k.startsWith('v:'))return $('#vaultSide [data-'+k.slice(2)+']')?.click();
   }else if(page==='stars'&&['findRef','random','rangeButton'].includes(k))$('#browseMode').click();
   document.getElementById(k)?.click();
  }
  for(const pair of pairs){
   const [trigger,pop]=pair;
   trigger.setAttribute('aria-controls',pop.id);
   const fly=pop.classList.contains('fly');
   if(!fly||trigger.id==='settingsButton'){
    trigger.onclick=()=>{if(pop.hidden||fly&&trigger.matches(':hover'))show(pair);else dismiss()};
   }else trigger.addEventListener('click',()=>dismiss());
   if(!fly)continue;
   const later=()=>{clearTimeout(hover);hover=setTimeout(()=>{if(!pop.hidden)dismiss()},190)};
   trigger.addEventListener('pointerenter',e=>{
    if(e.pointerType!=='mouse'||e.buttons)return;
    const any=pairs.some(([,p])=>!p.hidden&&p.classList.contains('fly'));
    clearTimeout(hover);hover=setTimeout(()=>show(pair),any?55:220);
   });
   trigger.addEventListener('pointerleave',later);
   pop.addEventListener('pointerenter',()=>clearTimeout(hover));
   pop.addEventListener('pointerleave',later);
   pop.addEventListener('click',e=>{
    const btn=e.target.closest('button');if(!btn)return;
    dismiss();go(btn.dataset.goTo);
   });
  }
  window.addEventListener('resize',()=>dismiss());
  document.addEventListener('pointerdown',e=>{
   const pair=pairs.find(([trigger,pop])=>trigger.contains(e.target)||pop.contains(e.target));
   if(!pair)dismiss();
   if(innerWidth<=1080&&root.classList.contains('inspecting')&&!e.target.closest('#inspect,#rightSide,dialog'))inspect(false);
  },true);
  document.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||$('dialog[open]'))return;
   const menu=pairs.find(([t,p])=>t.contains(e.target)||p.contains(e.target));
   if(menu&&menu[1].classList.contains('fly')&&['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Escape'].includes(e.key)){
    const [trigger,pop]=menu;
    if(e.key==='Escape'){dismiss();trigger.focus()}
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     const nav=pairs.filter(([,p])=>p.classList.contains('fly'));
     const next=nav[(nav.indexOf(menu)+(e.key==='ArrowRight'?1:-1)+nav.length)%nav.length];
     next[0].focus();show(next);
    }else{
     show(menu);
     const list=[...pop.querySelectorAll('button:not(:disabled)')],i=list.indexOf(e.target);
     list[(i<0?(e.key==='ArrowDown'?0:list.length-1):(i+(e.key==='ArrowDown'?1:-1)+list.length)%list.length)]?.focus();
    }
    e.preventDefault();e.stopImmediatePropagation();return;
   }
   if(e.key==='Escape'){
    const pair=pairs.find(([t,p])=>!p.hidden);
    if(pair){dismiss();pair[0].focus();e.preventDefault();return}
   }
   if(e.target.matches('input,textarea,select,[contenteditable]'))return;
   if(e.key.toLowerCase()==='i'&&!e.repeat){info.click();e.preventDefault()}
   if(e.key==='Escape'&&!root.classList.contains('noInfo')&&$('#tagMenu').hidden&&$('#sortMenu').hidden)inspect(false);
  },true);
  for(const key of ['#browseMode','#starMode','#simpleMode','#toggleBatch','#leftSide']){
   $(key).addEventListener('click',()=>{dismiss();if(key!=='#leftSide'&&root.classList.contains('inspecting'))inspect(false)});
  }
  $('#sort').addEventListener('click',()=>{
   const menu=$('#sortMenu'),trigger=$('#sort');
   if(menu.hidden)return;
   menu.style.left=Math.max(8,trigger.offsetLeft+trigger.offsetWidth-menu.offsetWidth)+'px';
   menu.style.top=(trigger.offsetTop+trigger.offsetHeight+5)+'px';
  });
  // Display the current group after navigating to an author or a site.
  for(const [id,section] of [['#authors','#artistTree'],['#chips','#platformTree']]){
   const box=$(id);
   new MutationObserver(()=>{if(box.querySelector('.sel'))$(section).open=true}).observe(box,{childList:true});
  }
 }
 document.addEventListener('DOMContentLoaded',init);
 return {inspect};
})();
