'use strict';
const Screening=(()=>{
 let on=true;
 function paint(){
  const tooltip=(on?'已开启，过滤 AI 生成、疑似 AI 和明确转载的作品。缺少署名或创作说明不影响入选。点击可解除。':'已解除，可能看到 AI 生成或转载的作品。点击重新开启。')+'花瓣除外。发文、读物、实拍过滤和 R18-G 保护始终开启。';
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
 function confirmAction(title,body,action,accept){
  const d=$('#checkAction');
  if(d.open)return;
  $('#checkTitle').textContent=title;$('#checkText').textContent=body;
  $('#checkAccept').textContent=action;
  d.returnValue='cancel';
  d.addEventListener('close',()=>{if(d.returnValue==='accept')accept()},{once:true});
  d.showModal();
 }
 function askHuaban(c,all=false,show=false){
  confirmAction('开启花瓣平台？','花瓣平台无AI模糊，无来源追溯。采集图片可能包含 AI 生成或转载内容，需自行审评。R18-G 保护和手动屏蔽仍然有效。','确认开启',()=>{
   if(busy||prefs.range!==c)return;
   c.huabanConsent=true;
   c.sites=all?[...Discovery.sites]:[...new Set([...c.sites,'huaban'])];
   if(show){savePrefs();choose('gallery','huaban')}
   else panelSaved();
  });
 }
 function clearHistory(){
  if(busy||!storageOK)return;
  const scope=listingScope(),items=listed(false,'filtered',true,true,false,scope);
  if(!items.length)return;
  const count=new Set(items.map(r=>r.fingerprint||r.id)).size;
  confirmAction('清空 '+count+' 条拦截记录？','将清空列表中的所有记录，无法撤销。收藏、参考集、手动屏蔽和偏好会保留。下次遇到同一作品时将重新筛选。','清空记录',async()=>{
   if(busy||!storageOK||page!=='filtered')return;
   busy=true;progress='正在清空拦截记录';updateStatus();
   try{
    const remove=new Set(),retain=new Map();
    // Entries filtered by a preference can be otherwise valid cached works.
    // Acknowledge only the current reason, never drop these files or approvals.
    for(const r of items){
     if(r.status==='ok'||scope.favorites.has(r.id)||scope.retained.has(r.id))
      retain.set(r.id,{...r,clearedReason:scope.reason(r)});
     else remove.add(r.id);
    }
    await storeDB.put([...retain.values()],[...remove]);
    rows=rows.filter(r=>!remove.has(r.id)).map(r=>retain.get(r.id)||r);
    toast('已清空 '+count+' 条拦截记录');
   }catch{toast('未能保存更改，已保留拦截记录')}
   finally{busy=false;progress='';render()}
  });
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
 return {init,askHuaban,clearHistory,get on(){return on}};
})();
