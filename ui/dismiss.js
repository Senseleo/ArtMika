'use strict';
// Hide by the source's stable post/image identifier, and by exact file when available.
// Archive membership and recommendation eligibility are independent.
const Dismiss=(()=>{
 let indexed=null, ids=new Map(), files=new Map();
 function lookup(r){
  if(indexed!==prefs.disliked){
   indexed=prefs.disliked;ids=new Map();files=new Map();
   for(const rec of indexed){
    ids.set(rec.id,rec);
    if(rec.file)files.set(rec.file,rec);
   }
  }
  return ids.get(r.id)||(r.fingerprint&&files.get(r.fingerprint))||null;
 }
 const skipped=r=>!!lookup(r);
 const muted=r=>AccountKey.blocked(r,prefs.muted);
 const reason=r=>muted(r)?'不再推荐该画师':skipped(r)?'已标为不感兴趣':'';
 function iconButton(index){
  const b=document.createElement('button');b.className='cardDismiss';b.dataset.dismissIndex=index;
  b.title='不感兴趣或屏蔽画师  D';b.setAttribute('aria-label','不感兴趣或屏蔽画师');
  b.innerHTML=icon('mute',16);return b;
 }
 function detail(r){
  const label=reason(r);
  return '<div class="dismissPair"><button data-dislike="one" title="隐藏图片或选择原因  D">'+icon('minus',14)+(skipped(r)?'恢复此图':'不感兴趣')+'</button><button data-dislike="artist" '+(AccountKey.entry(r)||muted(r)?'':'disabled title="没有可确认的画师主页，可单独隐藏此图"')+'>'+icon('mute',13)+(muted(r)?'恢复画师':'不推该画师')+'</button></div>'+
   (label?'<p class="savedNotice">'+esc(label)+' · 仅在已保存的位置显示</p>':'');
 }
 function sync(){
  const total=prefs.disliked.length+prefs.muted.length;
  $('#hideList small').textContent=total||'';
 }
 function remove(type,record){
  if(type==='artist')prefs.muted=prefs.muted.filter(m=>m!==record);
  else prefs.disliked=prefs.disliked.filter(m=>m!==record);
 }
 function redraw(target){
  const slot=view.open?position:shown.findIndex(x=>x.id===target?.id);
  const selectedBefore=selected;
  savePrefs();render();
  if(view.open){
   if(!shown.length){view.close();return}
   const at=shown.findIndex(x=>x.id===target?.id);
   openView(at>=0?at:Math.max(0,Math.min(slot,shown.length-1)));
  }else if(slot>=0&&selectedBefore===target?.id&&!shown.some(x=>x.id===selectedBefore)&&shown.length){
   selectItem(Math.min(slot,shown.length-1));
  }
 }
 function restore(type,record,r){
  if(!record)return;
  remove(type,record);redraw(r);
  toast('已解除限制，之后仍按当前范围和筛选规则显示',2200);
 }
 function apply(r,type){
  if(!r)return;
  const actor=AccountKey.entry(r);
  const label=String(r.author||'未署名').slice(0,65);
  let rec,confirmation;
  if(type==='artist'){
   if(muted(r))return restore(type,prefs.muted.find(x=>AccountKey.blocked(r,[x])),r);
   if(!actor)return toast('未找到可靠的画师主页，可选择只隐藏这张');
   rec=actor;prefs.muted=[rec,...prefs.muted];confirmation='不再推荐 '+SITES[r.site].name+' 的 '+actor.name;
  }else{
   const previous=lookup(r);if(previous)return restore('one',previous,r);
   rec={id:r.id,file:r.fingerprint||'',kind:type,site:r.site,name:label,artist:actor?.id||'',title:String(titleOf(r)).slice(0,80)};
   prefs.disliked=[rec,...prefs.disliked];
   confirmation=type==='quality'&&actor?'已隐藏，个性推荐将降低这位画师的排序':'已隐藏这张图';
  }
  redraw(r);
  toast(confirmation,5500);
  const undo=document.createElement('button');undo.className='undoDismiss';undo.textContent='撤销';
  undo.onclick=()=>restore(type,rec,r);
  toastEl.append(undo);
 }
 function open(r){
  if(!r)return;
  const person=AccountKey.entry(r),blocked=muted(r),gone=skipped(r);
  const option=(name,title,desc,symbol,unavailable=false)=>'<button class="reasonChoice" data-reason="'+name+'" '+(unavailable?'disabled':'')+'>'+icon(symbol,18)+'<span><b>'+esc(title)+'</b><small>'+esc(desc)+'</small></span>'+icon('right',15)+'</button>';
  const dialog=Studio.openDialog('管理推荐',
   '<div class="dismissPreview"><img alt="" src="'+esc(workURL(r))+'"><div><b>'+esc(titleOf(r))+'</b><small>'+esc([SITES[r.site].name,r.author].filter(Boolean).join(' · '))+'</small></div></div>'+
   option('one',gone?'恢复这张图':'不感兴趣，只隐藏这张',gone?'移除这张图的隐藏记录':'同一帖的这张图和内容完全相同的图片不再出现。','minus')+
   (gone||!person||blocked?'':option('quality','画得不合口味',prefs.taste?.enabled===false?'隐藏此图。开启个性推荐后降低这位画师的排序。':'隐藏此图，降低这位画师的推荐顺序，保留相同题材。','down'))+
   option('artist',blocked?'恢复画师推荐':'不再推荐这位画师',blocked?'解除当前账号的屏蔽':person?'对 '+SITES[r.site].name+' 上的这个账号生效，其他平台不受影响。':'无法确认作品对应的账号，可以只隐藏这张。','mute',!blocked&&!person)+
   '<p class="modalMsg">只影响绘迷咖里的推荐和检索。收藏与参考集仍保留，可在「个性化 → 隐藏与屏蔽」恢复。</p>','dismissDialog');
  dialog.querySelectorAll('[data-reason]').forEach(b=>b.onclick=()=>{dialog.close();apply(r,b.dataset.reason)});
 }
 let tab='one',term='';
 function list(start){
  if(start){tab=prefs.disliked.length?'one':prefs.muted.length?'artist':'one';term=''}
  const d=Studio.openDialog('隐藏与屏蔽','<div class="hiddenTabs"><button data-list="one" aria-pressed="'+(tab==='one')+'">不感兴趣 '+prefs.disliked.length+'</button><button data-list="artist" aria-pressed="'+(tab==='artist')+'">不推画师 '+prefs.muted.length+'</button></div>'+
   '<input id="muteTerm" type="search" placeholder="搜索作品、画师或平台" maxlength="90" aria-label="搜索隐藏记录">'+
   '<div id="muteResults"></div><p class="modalMsg">恢复后仍遵循画风和非 AI 筛选。已离开缓存的作品需要重新刷到才能显示。</p>','dismissDialog');
  const input=$('#muteTerm');input.value=term;
  const fill=()=>{
   term=input.value;
   const g=tab==='artist'?prefs.muted:prefs.disliked,match=term.normalize('NFKC').toLowerCase().trim();
   const box=$('#muteResults'),pos=box.scrollTop;
   box.innerHTML=g.map((m,i)=>{
    const site=SITES[m.site]?.name||'原有记录';
    const label=tab==='artist'?m.name:m.title;
    const subtitle=tab==='artist'?site+' · '+m.id.split('/').pop():[site,m.name,m.kind==='quality'?'画得不合口味':'只隐藏此图'].join(' · ');
    if(![label,subtitle].join(' ').normalize('NFKC').toLowerCase().includes(match))return '';
    return '<div class="muteEntry"><div><b>'+esc(label)+'</b><small>'+esc(subtitle)+'</small></div><button class="link" data-restore="'+i+'">恢复</button></div>';
   }).join('')||'<p class="noMute">'+(match?'没有匹配记录':tab==='artist'?'暂未屏蔽画师':'暂未隐藏作品')+'</p>';
   box.scrollTop=pos;
   box.querySelectorAll('[data-restore]').forEach(b=>b.onclick=()=>{
    const rec=g[+b.dataset.restore];if(!rec)return;
    remove(tab,rec);savePrefs();render();
    d.querySelector('[data-list="'+tab+'"]').textContent=(tab==='artist'?'不推画师 '+prefs.muted.length:'不感兴趣 '+prefs.disliked.length);
    fill();
   });
  };
  input.oninput=fill;fill();
  d.querySelectorAll('[data-list]').forEach(b=>b.onclick=()=>{tab=b.dataset.list;term='';list(false)});
 }
 function init(){
  $('#hideList').onclick=()=>list(true);
  $('#details').addEventListener('click',e=>{
   const b=e.target.closest('[data-dislike]');if(!b)return;
   const r=shown.find(x=>x.id===selected);if(!r)return;
   if(b.dataset.dislike==='artist')apply(r,'artist');
   else if(skipped(r))apply(r,'one');else open(r);
  });
  grid.addEventListener('contextmenu',e=>{
   const tile=e.target.closest('.piece');if(!tile||e.target.closest('a'))return;
   e.preventDefault();open(shown[+tile.dataset.index]);
  });
 }
 return {reason,skipped,iconButton,detail,open,init,sync};
})();
function searchTagsOnline(terms){
 if(busy)return toast('请先等待当前刷新结束，或点击停止');
 if(!terms.trim())return;
 if(!Refs.active){query.value='';$('#findRef').click()}
 Refs.reset();if(!Refs.online)$('[data-range-mode="web"]').click();
 $('#prompt').value=terms.trim().slice(0,160);$('#prompt').focus();
 return Refs.run();
}
