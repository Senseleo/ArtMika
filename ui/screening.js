'use strict';
const Screening=(()=>{
 let on=true;
 function paint(){
  const tooltip=on?'已开启，过滤 AI 生成、疑似 AI 和明确转载的作品。缺少署名或创作说明不影响入选。点击可解除。':'已解除，可能看到 AI 生成或转载的作品。点击重新开启。';
  for(const b of $$('.aiSwitch')){
   b.setAttribute('aria-checked',String(on));b.setAttribute('aria-label','AI 模糊，'+tooltip);
   b.title=tooltip;
   b.innerHTML='<span>AI 模糊</span><i aria-hidden="true"></i><b>'+(on?'ON':'OFF')+'</b>';
  }
 }
 function apply(state){
  const current=view.open?shown[position]?.id:'';
  Originals.reset();on=state;paint();Quick.hide();render();
  if(current&&view.open){
   const i=shown.findIndex(r=>r.id===current);
   if(i<0)view.close();else position=i;
  }
  toast(on?'已开启 AI 模糊，恢复筛选 AI 和明确转载的图片':'本次已解除筛选。刷新后可看到更多作品，也可在拦截记录中重新筛选。',5000);
 }
 function init(){
  const dialog=$('#aiConfirm');
  for(const b of $$('.aiSwitch'))b.onclick=()=>{
   if(!on){apply(true);return}
   if(dialog.open)return;
   dialog.returnValue='cancel';dialog.showModal();
  };
  dialog.addEventListener('close',()=>{if(dialog.returnValue==='off')apply(false)});
  paint();
 }
 return {init,get on(){return on}};
})();