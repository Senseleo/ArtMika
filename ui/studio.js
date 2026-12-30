'use strict';
const Studio=(()=>{
 const modal=$('#studioDialog'), list=$('#boards'), head=$('#boardHead'), menu=$('#sortMenu');
 let boardId='', dragged='', sortNames=['最新优先','按画师','每日洗牌','个性推荐'];
 const current=()=>prefs.boards.find(b=>b.id===boardId);
 function openDialog(title,body,cls=''){
  if(modal.contains(toastEl))document.body.append(toastEl);
  modal.className=cls;
  modal.innerHTML='<div class="modalTop"><h2>'+esc(title)+'</h2><button aria-label="关闭" data-dismiss>'+icon('close',17)+'</button></div><div class="modalContent">'+body+'</div>';
  modal.querySelector('[data-dismiss]').onclick=()=>modal.close();
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  return modal;
 }
 modal.addEventListener('close',()=>{if(modal.contains(toastEl))document.body.append(toastEl)});
 modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
 function create(edit=null,item=null){
  const d=openDialog(edit?'重命名参考集':'新建参考集','<form id="boardForm"><label>名称<input name="name" required maxlength="32" autocomplete="off" placeholder="例如，角色动态、哥特场景" value="'+esc(edit?.name||'')+'"></label><p class="modalMsg">'+(item?'创建后将加入当前作品。':'把作品拖到左侧的参考集，或从作品信息里添加。')+'</p><button class="primary">'+(edit?'保存':'创建')+'</button></form>');
  const input=d.querySelector('input');input.focus();input.select();
  d.querySelector('form').onsubmit=e=>{
   e.preventDefault();
   const name=input.value.trim();
   if(!name||prefs.boards.some(b=>b!==edit&&b.name.toLowerCase()===name.toLowerCase())){d.querySelector('.modalMsg').textContent='请填写尚未使用的名称。';return}
   const b=edit||{id:crypto.randomUUID(),name,ids:[]};
   b.name=name;if(!edit)prefs.boards.unshift(b);
   if(item)b.ids.push(item.id);
   savePrefs();d.close();render();if(!edit)toast((item?'已加入「':'已新建「')+name+'」',1700);
  };
 }
 function remove(b){
  const d=openDialog('删除参考集','<p>移除「'+esc(b.name)+'」和其中的 '+b.ids.length+' 条关联，原有收藏不变。仅保存在此集的图片将进入普通缓存。</p><div class="dialogButtons"><button class="secondary" id="keepBoard">取消</button><button class="danger" id="removeBoard">删除参考集</button></div>');
  $('#keepBoard').onclick=()=>d.close();$('#keepBoard').focus();
  $('#removeBoard').onclick=()=>{prefs.boards=prefs.boards.filter(x=>x!==b);savePrefs();d.close();choose('gallery')};
 }
 function add(b,id){
  if(!b||!id)return;
  if(b.ids.includes(id)){toast('已经在「'+b.name+'」中',1300);return}
  b.ids.push(id);savePrefs();render();toast('已加入「'+b.name+'」',1500);
 }
 function pick(item){
  const d=openDialog('加入参考集','<p class="modalMsg">可多选，已加入的参考集会显示勾选标记。</p><div class="boardChoices">'+prefs.boards.map((b,i)=>'<button data-pick="'+i+'" aria-pressed="'+b.ids.includes(item.id)+'">'+icon('folder',17)+'<span>'+esc(b.name)+'</span><b>✓</b></button>').join('')+'</div><div class="dialogButtons"><button class="link" id="newBoardHere">'+icon('plus',16)+'新建参考集</button><button class="primary" id="boardDone">完成</button></div>');
  d.querySelectorAll('[data-pick]').forEach(btn=>btn.onclick=()=>{
   const b=prefs.boards[+btn.dataset.pick],has=b.ids.includes(item.id);
   if(has)b.ids=b.ids.filter(id=>id!==item.id);else b.ids.push(item.id);
   btn.setAttribute('aria-pressed',String(!has));savePrefs();render();
  });
  $('#newBoardHere').onclick=()=>create(null,item);$('#boardDone').onclick=()=>d.close();
 }
 function detail(item){
  const present=prefs.boards.filter(b=>b.ids.includes(item.id));
  return '<button id="assignBoard" title="'+esc(present.map(b=>b.name).join('、')||'整理当前作品')+'">'+icon('folder',16)+(present.length?'已加入 '+present.length+' 个参考集':'加入参考集')+'</button>';
 }
 let lastGroups;
 function renderBoards(){
  const visible=prefs.boards.length?new Set([...rows,...PRINTS].filter(r=>!hidden(r,true)).map(r=>r.id)):null;
  const groups=prefs.boards.map(b=>rowButton(b.id,b.name,b.ids.filter(id=>visible.has(id)).length,icon('folder',16),page==='board'&&boardId===b.id,'board')).join('')||'<button class="sideBtn" id="newFirst">'+icon('folder',16)+'新建参考集</button>';
  if(groups!==lastGroups){list.innerHTML=groups;lastGroups=groups}
  head.hidden=page!=='board'||!current();
  if(!head.hidden){
   head.innerHTML='<span>用右栏或拖放整理作品</span><button id="boardRename" class="link">重命名</button><button id="boardRemove" class="link">删除参考集</button>';
   $('#boardRename').onclick=()=>create(current());$('#boardRemove').onclick=()=>remove(current());
  }
 }
 function sortMenu(){
  if(!menu.hidden){menu.hidden=true;return}
  menu.innerHTML=sortNames.map((s,i)=>i===3&&page==='filtered'?'':'<button data-idx="'+i+'" aria-pressed="'+(prefs.sort===i)+'">'+(i===3&&prefs.taste?.enabled===false?'开启个性推荐…':s)+'<span>'+(prefs.sort===i?'✓':'')+'</span></button>').join('');
  menu.style.left=$('#sort').offsetLeft+'px';menu.hidden=false;
  menu.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   if(+b.dataset.idx===3&&prefs.taste?.enabled===false){menu.hidden=true;Taste.open();return}
   prefs.sort=+b.dataset.idx;menu.hidden=true;savePrefs();render();$('#scroll').scrollTop=0;
  };
 }
 function togglePure(){
  prefs.pure=!prefs.pure;savePrefs();render();
  grid.querySelector('.selected')?.scrollIntoView({block:'nearest'});
 }
 function neighbor(i,key){
  const here=grid.querySelector('[data-index="'+i+'"]');if(!here)return 0;
  const vertical=/Up|Down/.test(key),step=/Up|Left/.test(key)?-1:1;
  const along=(el)=>step<0?el.previousElementSibling:el.nextElementSibling;
  if(vertical)return +(along(here)?.dataset.index??i);
  const adjacent=along(here.parentElement);if(!adjacent?.children?.length)return i;
  const center=el=>el.offsetTop+el.offsetHeight/2,cur=center(here);
  return +[...adjacent.children].reduce((a,b)=>Math.abs(center(a)-cur)<=Math.abs(center(b)-cur)?a:b).dataset.index;
 }
 function help(){
  const keys=[['全平台搜索 / 收藏内筛选','/'],['不感兴趣 · 选择原因','D'],['作品信息','I'],['简洁模式','Tab'],['缩略图只看图片','T'],['选中相邻作品','方向键'],['预览 / 关闭','空格'],['收藏 / 取消收藏','S'],['固定 A，再选 B 对比','C'],['明度检查（大图、对比）','G'],['水平翻转（大图）','H'],['适应窗口 / 原始像素（大图）','0 / 1'],['双图交换位置','X'],['放大 / 缩小','+ / −'],['大图全屏','F'],['退出当前窗口','Esc']];
  openDialog('快捷键',keys.map(([t,k])=>'<div class="keyRow">'+t+'<kbd>'+k+'</kbd></div>').join(''));
 }
 function init(){
  $('#createBoard').onclick=()=>create();
  list.onclick=e=>{const b=e.target.closest('[data-board]');if(b){boardId=b.dataset.board;choose('board')}else if(e.target.closest('#newFirst'))create()};
  grid.addEventListener('dragstart',e=>{
   const el=e.target.closest('[data-work-id]');if(!el)return;
   dragged=el.dataset.workId;e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('application/x-shihui-art',dragged);
   document.body.classList.add('dragArt');
  });
  const resetDrop=()=>{dragged='';document.body.classList.remove('dragArt');list.querySelector('.target')?.classList.remove('target')};
  grid.addEventListener('dragend',resetDrop);
  list.ondragover=e=>{
   if(!dragged)return;
   e.preventDefault();e.dataTransfer.dropEffect='copy';list.querySelector('.target')?.classList.remove('target');e.target.closest('button')?.classList.add('target');
  };
  list.ondragleave=e=>{if(!list.contains(e.relatedTarget))list.querySelector('.target')?.classList.remove('target')};
  list.ondrop=e=>{
   if(!dragged)return;
   e.preventDefault();e.stopPropagation();const item=shown.find(r=>r.id===dragged),b=e.target.closest('button');
   resetDrop();if(!item||!b)return;
   if(b.id==='newFirst')create(null,item);else add(prefs.boards.find(x=>x.id===b.dataset.board),item.id);
  };
  document.addEventListener('click',e=>{
   if(!e.target.closest('#sortMenu,#sort'))menu.hidden=true;
   if(e.target.closest('#assignBoard')){const item=shown.find(r=>r.id===selected);if(item)pick(item)}
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.hidden=true});
  $('#pure').onclick=togglePure;$('#keyHelp').onclick=help;
  Taste.init();
 }
 return {init,renderBoards,current,detail,togglePure,sortMenu,neighbor,help,openDialog,sortNames};
})();
