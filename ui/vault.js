'use strict';
const Vault=(()=>{
 const files=new Map(),ids=new Map(),byHash=new Map();
 let dir='',tab='all',pending=false,sync=Promise.resolve(),offline=false,exporting=false;
 const valid=/^[0-9a-f]{64}\.(?:jpe?g|png|bmp|avif|webp|gif)$/;
 const text=(value,n=128)=>typeof value==='string'?value.slice(0,n):'';
 const list=a=>Array.isArray(a)?[...new Set(a.filter(s=>typeof s==='string'&&s.length<=72&&s.trim()).slice(0,80))]:[];
 const safe=url=>{
  if(!url||typeof url!=='string'||url.length>2048)return '';
  try{const u=new URL(url);if(u.protocol!=='https:'||u.password||u.username||u.port)return '';return u.origin+u.pathname}catch{return ''}
 };
 function direct(r){
  const raw=r.resolvedImage||'',u=safe(raw);if(!u)return '';
  if(/^https:\/\/pbs\.twimg\.com\/media\/[\w-]+\?format=(?:jpe?g|png|webp|gif)&name=orig$/.test(raw))return raw;
  if(u!==raw||!/^https:\/\/[^/]+\/(?:img-original|originals|p\/assets\/images\/images|img\/feed_fullsize)\//.test(u))return '';
  return Resolution.candidates({...r,image:u,thumb:u,variants:[]}).includes(u)?u:'';
 }
 const lookup=r=>r.disk?byHash.get(r.fingerprint):(byHash.get(r.fingerprint)||ids.get(r.id));
 const marked=r=>!!lookup(r)||prefs.stars.includes(r.id);
 const original=r=>r.imageTier==='原图链接'&&(r.disk?!!direct(r):!!r.resolvedImage);
 const tier=r=>r.site==='local'?'本地原件':original(r)?'平台原图':r.previewOnly||Math.max(r.width,r.height)<=480?'预览图':'当前大图';
 const size=r=>r.width+' × '+r.height+' px';
 function decode(raw){
  const o=JSON.parse(raw);
  if(!valid.test(o.file)||!Object.hasOwn(SITES,o.site)||typeof o.id!=='string'||(o.site==='local'?o.id!=='local:'+o.file.slice(0,64):!(/^(?:https:\/\/[^?\s]+|print-[a-z]\d+)$/.test(o.id)))||o.id.length>2048)throw Error('无效收藏条目');
  const dt=Number(o.date)||0;
  return {id:o.id,site:o.site,url:safe(o.url),title:text(o.title,240),text:text(o.text,640),profile:safe(o.profile),author:text(o.author),
   mhsFrom:safe(o.mhsFrom),resolvedImage:text(o.resolvedImage,2048),width:Math.max(1,+o.width||1),height:Math.max(1,+o.height||1),
   date:dt,published:Number(o.published)||0,suggestions:list(o.suggestions),added:dt,fingerprint:o.file.slice(0,64),file:o.file,style:text(o.style,64),auto:list(o.auto),manual:list(o.manual),
   hashtags:list(o.hashtags),excluded:list(o.excluded),note:text(o.note,1200),imageTier:text(o.imageTier,30),previewOnly:o.previewOnly===true,
   removed:o.removed===true,status:'ok',reason:'本地收藏 · 已保存文件',disk:true};
 }
 function register(r){
  files.set(r.file,r);
  if(!r.removed){ids.set(r.id,r);byHash.set(r.fingerprint,r)}
  else{if(ids.get(r.id)?.file===r.file)ids.delete(r.id);byHash.delete(r.fingerprint)}
 }
 function install(result){
  if(!result)return false;
  const parsed=[];let n=result.errors||0;
  for(const raw of result.items)try{parsed.push(decode(raw))}catch{n++}
  files.clear();ids.clear();byHash.clear();dir=result.path;offline=false;tab='all';
  parsed.sort((a,b)=>a.date-b.date).forEach(register);
  // A matching original catalog image can repair old automatic Bluesky tags;
  // a missing/mismatched original is not evidence. Never alter manual/excluded.
  const sameImage=new Map(rows.filter(r=>r.site==='bsky'&&r.status==='ok'&&r.fingerprint&&typeof r.ipText==='string').map(r=>[r.id+'|'+r.fingerprint,r]));
  for(const a of ids.values()){
   const matched=sameImage.get(a.id+'|'+a.fingerprint);
   if(matched&&!prefs.manualOnly){a.suggestions=auto(matched);a.auto=list(a.suggestions.filter(t=>!a.excluded.includes(TagSearch.canonical(t))));}
   else if(a.site!=='bsky'&&!prefs.manualOnly)a.auto=list([...a.auto,...Subject.categories(a)].filter(t=>!a.excluded.includes(TagSearch.canonical(t))));
   if(a.site!=='local'&&!prefs.stars.includes(a.id))prefs.stars.push(a.id);
   prefs.tags[a.id]=a.manual;prefs.notes[a.id]=a.note;
  }
  if(n)toast('收藏库中有 '+n+' 项文件缺失或资料异常，请检查磁盘');
  return true;
 }
 async function load(){
  try{install(await Desktop.call('shelfList'))}catch(e){offline=true;toast('收藏盘暂不可用，请重新连接或选择位置',5400)}
 }
 async function pick(){
  await sync;
  const ok=install(await Desktop.call('shelfPick'));
  if(ok){await savePrefs();render()}
  return ok;
 }
 function persist(r,src='disk',data=''){
  const payload={src,file:r.file,json:JSON.stringify(r),data};
  const result=sync.then(()=>Desktop.call('shelfPut',payload));
  sync=result.catch(()=>{});
  return result;
 }
 async function media(r){
  if(r.disk)return {file:r.file,src:'disk'};
  if(r.blob instanceof Blob&&r.fingerprint&&!r.cacheFile){
   const ext=r.blob.type.split('/')[1]?.toLowerCase().replace(/^jpeg$/,'jpg');
   const file=r.fingerprint+'.'+ext;
   if(!valid.test(file))throw Error('图片类型不支持保存');
   const data=await new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(r.blob);
   });
   return {file,src:'transient',data};
  }
  if(valid.test(r.cacheFile)&&r.cacheFile.slice(0,64)===r.fingerprint)return {file:r.cacheFile,src:'cache'};
  if(r.site==='prints'&&/^prints\/[a-z]\d+\.(?:jpeg|png)$/.test(r.image)){
   const b=await (await fetch(r.image)).arrayBuffer(),digest=new Uint8Array(await crypto.subtle.digest('SHA-256',b));
   return {file:[...digest].map(x=>x.toString(16).padStart(2,'0')).join('')+'.'+r.image.split('.').pop(),src:r.image};
  }
  throw Error('没有可用的完整文件，请先重新读取原帖');
 }
 function auto(r){const ip=IpTags.infer(r),subject=r.site==='huaban'?[]:Subject.categories(r);return list([...(globalThis.Categories?.labels(r)||[]),...subject,...ip,...TagSearch.fromPost(r).map(t=>ip.includes(IpTags.norm(t))?IpTags.norm(t):t),r.style])}
 function tags(r){
  const a=lookup(r);
  if(!a)return [...(prefs.tags[r.id]||[]),...auto(r)];
  return [...a.manual,...a.auto.filter(v=>!a.excluded.includes(TagSearch.canonical(v)))];
 }
 function entry(r,file,prior){
  const automatic=auto(r),caption=r.site==='bsky'&&typeof r.ipText==='string'?r.ipText:r.text;
  const o={file,id:r.id.split('?')[0],site:r.site,title:r.title,hashtags:list(r.hashtags),text:String(caption||'').replace(/(?:https?:\/\/|www\.)\S+/gi,' ').replace(/\s+/g,' ').trim().slice(0,640),url:safe(r.url),author:r.author,profile:AccountKey.of(r),
    mhsFrom:safe(r.mhsFrom),width:r.width,height:r.height,date:Date.now(),published:r.date,suggestions:automatic,imageTier:r.imageTier||tier(r),previewOnly:r.previewOnly===true,resolvedImage:direct(r),
    style:r.style,auto:prefs.manualOnly?[]:automatic,manual:prefs.tags[r.id]||[],note:prefs.notes[r.id]||''};
  if(prior){o.manual=list([...prior.manual,...o.manual]);o.auto=list([...prior.auto,...o.auto]);o.excluded=prior.excluded;o.note=o.note||prior.note}
  return decode(JSON.stringify(o));
 }
 function current(r){return r.disk?r:rows.find(x=>x.id===r.id&&x.status==='ok')||r}
 async function add(r){
  const mediaInfo=await media(r),prev=files.get(mediaInfo.file);
  const item=entry(r,mediaInfo.file,prev);
  await persist(item,mediaInfo.src,mediaInfo.data);register(item);
  for(const id of [r.id,item.id])if(!prefs.stars.includes(id))prefs.stars.push(id);
  prefs.tags[item.id]=item.manual;
  return item;
 }
 async function star(r,full=null){
  if(!r||pending||exporting)return;
  pending=true;
  try{
   let a=lookup(r);
   if(a||prefs.stars.includes(r.id)){
    if(a){const next={...a,removed:true};await persist(next);register(next)}
    prefs.stars=prefs.stars.filter(id=>id!==r.id&&id!==a?.id);
    toast(a?'已取消收藏，磁盘图片已保留':'已取消收藏');
   }else{
    if(!dir&&!(await pick()))return;
    if(!lookup(r)){
     if(Originals.needed(r)){
      toast('正在读取更清晰的版本');
      r=full?.id===r.id?full:await Originals.obtain(r);
     }
     if((r.previewOnly||Math.max(r.width,r.height)<=480)&&!original(r)&&!await confirmFile(r,'收藏预览图'))return;
     a=await add(r);toast('已收藏 · '+tier(a)+' · '+size(a));
    }else toast('这幅图已在收藏库中');
   }
   await savePrefs();render();
  }catch(e){toast('未完成收藏操作 · '+e.message,5000)}finally{pending=false}
 }
 function shelf(pool,refine){
  const pendingItems=pool.filter(r=>!lookup(r));
  const cached=new Map(pool.map(x=>[x.id,x.text]));
  const library=[...ids.values()].map(r=>!r.text&&cached.has(r.id)?{...r,text:cached.get(r.id)}:r).sort((a,b)=>b.date-a.date);
  const combined=distinctArt([...library,...pendingItems]);
  if(!refine)return combined;
  if(tab==='pending')return pendingItems;
  if(tab==='empty')return combined.filter(r=>!tags(r).length);
  if(tab==='recent')return library.filter(r=>Date.now()-r.date<=7*86400000);
  return combined;
 }
 async function migrate(){
  if(pending||exporting)return;
  pending=true;
  try{
   if(!dir&&!(await pick()))return;
   const waiting=listed(false,'stars',true).filter(r=>!lookup(r));
   let n=0;
   for(const r of waiting){
    if(lookup(r))continue;
    try{await add(r);n++}catch(e){toast('已存 '+n+' 幅，其余保留在待存盘列表 · '+e.message);return}
   }
   toast('已将 '+n+' 幅现有文件存入收藏库');
  }finally{pending=false;savePrefs();render()}
 }
 function edit(r,change){
  const a=lookup(r);
  if(!a){change(null);savePrefs();render();return}
  if(pending)return toast('请等待收藏操作完成');
  const next={...a,manual:[...a.manual],excluded:[...a.excluded]};
  change(next);
  register(next);prefs.tags[next.id]=next.manual;prefs.notes[next.id]=next.note;
  persist(next).catch(e=>{if(files.get(next.file)===next){register(a);prefs.tags[a.id]=a.manual;prefs.notes[a.id]=a.note;savePrefs();render()}toast('未能同步收藏资料 · '+e.message,6000)});
  savePrefs();
  if(next.note===a.note)render();
 }
 function tagChange(r,v,remove=false){
  const key=TagSearch.canonical(v),prior=lookup(r)?.manual||prefs.tags[r.id]||[];
  if(!key||!remove&&prior.length>=28)return toast('请填写有效标签，每张最多 28 个手动标签');
  edit(r,a=>{
   const m=prior.filter(t=>TagSearch.canonical(t)!==key);if(!remove)m.push(v);
   if(!a){prefs.tags[r.id]=m;return}
   a.manual=m;a.excluded=a.excluded.filter(t=>t!==key);
   if(remove&&a.auto.some(t=>TagSearch.canonical(t)===key))a.excluded.push(key);
  });
 }
 function note(r,value){
  if(!lookup(r)){prefs.notes[r.id]=value;savePrefs();return}
  edit(r,a=>{a.note=value});
 }
 function actionHTML(r){
  const a=lookup(r),f=a?'<button id="locateArt">定位文件</button><button id="assignAuto">自动打标</button>':'';
  if(r.site==='local')return '<div class="vaultActions"><button id="saveFile">'+icon('download',15)+'另存为</button>'+f+'</div>';
  return '<div class="vaultActions"><button id="saveFile" title="先查找原图，再选择保存位置 · Ctrl+S">'+icon('download',15)+'保存原图</button><button id="traceFile">'+icon('external',14)+(r.site==='huaban'?'查看采集':'溯源原图')+'</button>'+f+'</div>';
 }
 function bind(r){
  $('#saveFile').onclick=()=>save(r);if($('#traceFile'))$('#traceFile').onclick=()=>trace(r);
  const a=lookup(r);
  if(!a)return;
  $('#locateArt').onclick=()=>show(a.file);
  $('#assignAuto').onclick=()=>edit(r,next=>{
   const src=rows.find(x=>x.id===r.id)||{...r,disk:false};
   next.auto=list([...next.auto,...(next.suggestions||[]),...auto(src)]);next.excluded=[];
  });
 }
 function show(file=''){Desktop.call('shelfShow',{file}).catch(e=>toast(e.message))}
 function promptBox(html){
  const d=$('#vaultDialog');d.innerHTML=html;d.showModal();return d;
 }
 function confirmFile(r,label){
  return new Promise(resolve=>{
   const d=promptBox('<h2>暂未取得平台原图</h2><p>当前文件是'+tier(r)+'，实际尺寸 '+size(r)+'。保存时会保留现有画质和文件格式。</p><div class="vaultActions"><button data-go>'+label+'</button><button data-no>取消</button></div>');
   d.returnValue='';d.querySelector('[data-go]').onclick=()=>d.close('ok');d.querySelector('[data-no]').onclick=()=>d.close();
   d.addEventListener('close',()=>resolve(d.returnValue==='ok'),{once:true});
  });
 }
 async function save(r,full=null){
  if(!r||exporting||pending)return;
  exporting=true;
  try{
   const active=rows.find(x=>x.id===r.id&&x.status==='ok'&&(!r.disk||x.fingerprint===r.fingerprint||x.resolvedImage===r.resolvedImage&&!!x.resolvedImage));
   if(full?.id===r.id)r=full;
   else if(Originals.needed(r)){
    toast('正在读取更清晰的版本');r=await Originals.obtain(r);
   }else if(active&&!original(r)&&!busy&&r.site!=='prints'){
    const result=await upgradePicture(active);
    if(result==='cancelled')return;
    const newer=current(active);
    if(newer.width*newer.height>=r.width*r.height)r=newer;
   }
   if(r.site!=='local'&&!original(r)&&!await confirmFile(r,'保存'+tier(r)))return;
   const name=await Desktop.call('shelfExport',{...await media(r),name:[r.author,titleOf(r),r.width+'x'+r.height].filter(Boolean).join(' - ')});
   if(name)toast('已保存 '+name);
  }catch(e){toast('保存失败 · '+e.message,5400)}finally{exporting=false}
 }
 function trace(r){
  if(r.site==='local')return show(r.file);
  if(r.site==='huaban'){
   const url=safe(r.url);
   const d=promptBox('<h2>花瓣采集</h2><p>花瓣平台无AI模糊，无来源追溯。请自行审评，采集账号不代表原作者。</p>'+
    (url?link(url,'查看采集页 '+icon('external',14),'proofLink'):'')+'<div class="vaultActions"><button data-ok>关闭</button></div>');
   d.querySelector('[data-ok]').onclick=()=>d.close();return;
  }
  const links=new Map();
  const add=(url,label)=>{if(url&&!links.has(url))links.set(url,label)};
  add(safe(r.url),SITES[r.site]?.name+' · 作品原帖');
  add(AccountKey.of(r),'署名账号 · '+(r.author||'查看主页'));
  add(safe(r.mhsFrom),'米画师 · 关联主页');
  add(direct(r),tier(r)+' · 图片地址');
  if(r.fingerprint)for(const x of [...rows,...ids.values()]){
   if(x.site!=='huaban'&&x.status==='ok'&&x.fingerprint===r.fingerprint&&!Dismiss.skipped(x)&&!AccountKey.blocked(x,prefs.muted))
    add(safe(x.url),'相同文件 · '+SITES[x.site]?.name+' · '+(x.author||'查看帖子'));
  }
  const publicImage=direct(r);
  const search=publicImage?'<p>点击下方搜图服务，会把上面的公开图片网址发送给所选服务。不会上传本地文件。</p><div class="vaultActions">'+
    link('https://saucenao.com/search.php?url='+encodeURIComponent(publicImage),'SauceNAO ↗','vControl')+
    link('https://lens.google.com/uploadbyurl?url='+encodeURIComponent(publicImage),'Google Lens ↗','vControl')+'</div>':'';
  const d=promptBox('<h2>溯源原图</h2><p>'+esc(titleOf(r))+' · '+size(r)+' · '+tier(r)+'</p>'+
   [...links].map(([url,label])=>link(url,esc(label)+icon('external',14),'proofLink')).join('')+
   '<p>来源依据为作品页、署名账号和库内相同文件。转载页与同图记录不能证明首发。带签名的图片地址不会分享。</p>'+search+
   '<div class="vaultActions"><button data-find>以图找参考</button><button data-ok>关闭</button></div>');
  d.querySelector('[data-ok]').onclick=()=>d.close();
  d.querySelector('[data-find]').onclick=()=>{d.close();if(view.open)view.close();Refs.similar(r)};
 }

 let lastSideMarkup;
 function paint(stars){
  const on=page==='stars';
  arrange(false);
  document.body.classList.toggle('vaultMode',on);
  $('#browseMode').setAttribute('aria-pressed',String(!on));$('#starMode').setAttribute('aria-pressed',String(on));
  $('#sidebarScroll').hidden=on;$('#vaultSide').hidden=!on;
  if(!on){tab='all';$('#importDrop').hidden=true;return}
  const waiting=stars.filter(r=>!lookup(r)).length,count=new Map();
  for(const r of stars)for(const t of TagSearch.tags(r))count.set(t,(count.get(t)||0)+1);
  const tagRows=[...count].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh-CN'));
  const menu=[['all','全部收藏',stars.length,'heart'],['recent','最近七天',stars.filter(r=>r.disk&&Date.now()-r.date<=604800000).length,'history'],['empty','未整理',stars.filter(r=>!tags(r).length).length,'tag'],['pending','待存盘',waiting,'folder']];
  const markup='<div class="sideLabel">本地图库</div>'+menu.map(([k,label,n,g])=>rowButton(k,label,n,icon(g,16),tab===k&&!tagFilter,'shelf')).join('')+
    '<div class="folderBar importBar"><button data-import>导入图片</button><button data-folder>导入文件夹</button></div><div class="importTip">也可将多张图片或文件夹拖到窗口</div>'+
    '<div class="sideLabel">收藏位置</div><div class="diskPath" title="'+esc(dir)+'">'+esc(dir||(offline?'收藏盘未连接':'尚未选择文件夹'))+'</div>'+
    '<div class="folderBar"><button data-loc>'+ (dir?'切换位置':'选择文件夹')+'</button>'+(dir?'<button data-open>打开</button>':'')+'</div>'+
    (waiting?'<button data-backup class="sideBtn" title="按已有尺寸保存到当前收藏库">存入现有文件 · '+waiting+'</button>':'')+
    '<label class="autoBox"><input id="autoTags" type="checkbox" '+(prefs.manualOnly?'':'checked')+'>收藏时自动打标签</label>'+
    '<div class="sideLabel">标签 · '+tagRows.length+'</div>'+tagRows.slice(0,120).map(([t,n],i)=>rowButton(i,t,n,'#',tagFilter===t,'vt')).join('')+
    (tagRows.length>120?'<button class="sideBtn" data-alltags>查看全部标签</button>':'');
  if(markup===lastSideMarkup)return;
  $('#vaultSide').innerHTML=markup;lastSideMarkup=markup;
  $('#autoTags').onchange=e=>{prefs.manualOnly=!e.target.checked;savePrefs()};
  $('#vaultSide').onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-import'))return selectImport(false);
   if(b.hasAttribute('data-folder'))return selectImport(true);
   if(b.hasAttribute('data-open'))return show();
   if(b.hasAttribute('data-loc'))return changeDir();
   if(b.hasAttribute('data-alltags'))return $('#tags').click();
   if(b.hasAttribute('data-backup'))return migrate().catch(e=>toast(e.message));
   if(b.dataset.shelf){tab=b.dataset.shelf;tagFilter=''}
   if(b.dataset.vt){tab='all';const t=tagRows[+b.dataset.vt][0];tagFilter=tagFilter===t?'':t}
   query.value='';chip='all';sideAuthor='';render();$('#scroll').scrollTop=0;
  };
 }
 async function changeDir(){
  if(pending||exporting)return;
  pending=true;
  try{await pick()}catch(e){toast('无法打开收藏库 · '+e.message,5200)}finally{pending=false}
 }
 const batch=new Set();let choosing=false;
 function markCards(){
  for(const card of grid.querySelectorAll('.piece')){
   const r=shown[+card.dataset.index];card.classList.toggle('tagPicked',!!r?.disk&&batch.has(r.file));
   card.classList.toggle('notOnDisk',!!choosing&&!r?.disk);
  }
  $('#pickedNumber').textContent='已选 '+batch.size;
  $('#editTags').disabled=!batch.size;
 }
 function arrange(active){
  choosing=!!active;
  if(!choosing)batch.clear();
  document.body.classList.toggle('batchMode',choosing);
  $('#batchTools').hidden=!choosing;$('#toggleBatch').hidden=page!=='stars'||choosing;
  if(choosing)markCards();
 }
 async function applyLabels(words,remove){
  if(pending||!words.length||!batch.size)return;
  pending=true;
  let changed=0,skipped=0;
  try{
   await sync;
   const keys=words.map(TagSearch.canonical);
   for(const file of [...batch]){
    const a=files.get(file);if(!a||a.removed)continue;
    const manual=a.manual.filter(x=>!keys.includes(TagSearch.canonical(x)));
    if(!remove)manual.push(...words);
    if(manual.length>28){skipped++;continue}
    const excluded=new Set(a.excluded);
    for(const k of keys)if(remove&&a.auto.some(t=>TagSearch.canonical(t)===k))excluded.add(k);else excluded.delete(k);
    const next={...a,manual,excluded:[...excluded]};
    await persist(next);register(next);prefs.tags[a.id]=manual;changed++;
   }
   toast('已更新 '+changed+' 幅作品'+(skipped?'，'+skipped+' 幅超过标签数量上限':''));
  }catch(e){toast('已保存 '+changed+' 幅，后续未写入 · '+e.message,5000)}
  finally{pending=false;arrange(false);await savePrefs();render()}
 }

 const supported=/\.(?:jpe?g|png|webp|bmp|avif|gif)$/i;
 const imageFile=f=>f&&(supported.test(f.name)||/^image\/(?:jpe?g|png|webp|bmp|avif|gif)$/i.test(f.type));
 function snapshot(dt){
  // Chromium only allows access to drag entries during the synchronous drop event.
  const items=Array.from(dt.items||[]).filter(i=>i.kind==='file');
  return items.length?items.map(i=>{
   const entry=i.webkitGetAsEntry?.();
   return entry?.isDirectory?{entry}:{file:i.getAsFile(),entry};
  }):Array.from(dt.files,f=>({file:f}));
 }
 function selectImport(folder){
  if(pending||exporting)return toast('请等待当前收藏操作完成');
  const picker=document.createElement('input');
  picker.type='file';picker.multiple=true;
  if(folder)picker.webkitdirectory=true;
  else picker.accept='.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif';
  picker.onchange=()=>importFiles(Array.from(picker.files,file=>({file})));
  picker.click();
 }
 async function collect(items,job){
  const queue=[...items];
  for(let i=0;i<queue.length&&!job.stop;i++){
   const {entry,file}=queue[i];
   if(file){if(imageFile(file))job.files.push(file);else job.skipped++;continue}
   if(!entry){job.failed++;continue}
   try{
    if(entry.isDirectory){
     const reader=entry.createReader();
     while(!job.stop){
      const chunk=await new Promise((yes,no)=>reader.readEntries(yes,no));
      if(!chunk.length)break;
      for(const child of chunk)queue.push({entry:child});
     }
    }else if(entry.isFile&&supported.test(entry.name)){
     job.files.push(await new Promise((yes,no)=>entry.file(yes,no)));
    }else job.skipped++;
   }catch{job.failed++}
  }
 }
 function imageFormat(buf){
  const a=new Uint8Array(buf,0,Math.min(16,buf.byteLength)),s=String.fromCharCode(...a);
  if(a[0]===255&&a[1]===216&&a[2]===255)return 'jpeg';
  if(s.startsWith('\x89PNG\r\n\x1a\n'))return 'png';
  if(s.startsWith('GIF87a')||s.startsWith('GIF89a'))return 'gif';
  if(s.startsWith('BM'))return 'bmp';
  if(s.startsWith('RIFF')&&s.slice(8,12)==='WEBP')return 'webp';
  if(/^ftyp(?:avif|avis|mif1)/.test(s.slice(4)))return 'avif';
  throw Error('不支持的图片格式');
 }
 async function importOne(f,job){
  if(!f.size||f.size>36*1024*1024)throw Error(f.size?'超过 36 MB':'空文件');
  const bytes=await f.arrayBuffer(),ext=imageFormat(bytes);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(byHash.has(hash)){job.dup++;return}
  const filename=hash+'.'+ext,old=files.get(filename)||files.get(hash+'.jpg');
  const url=URL.createObjectURL(f),img=new Image();
  try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
  if(job.stop)return;
  const art={id:'local:'+hash,site:'local',title:f.name.replace(supported,'').slice(0,240)||'本地图片',author:'本地导入',text:'',profile:'',url:'',
   width:img.naturalWidth,height:img.naturalHeight,imageTier:'本地原件',date:f.lastModified||0};
  let card=old?{...old,removed:false,date:Date.now()}:entry(art,filename);
  const data=await new Promise((yes,no)=>{
   const reader=new FileReader();reader.onload=()=>yes(reader.result.split(',')[1]);reader.onerror=()=>no(reader.error);
   reader.readAsDataURL(f);
  });
  if(job.stop)return;
  const prior=await persist(card,'import',data);
  if(typeof prior==='string'){
   card=decode(prior);
   if(card.removed){card={...card,removed:false,date:Date.now()};await persist(card)}
   else job.dup++;
  }
  register(card);
  job.saved++;
 }
 async function importFiles(items){
  if(!items.length)return;
  if(pending||exporting)return toast('已有收藏操作进行中，请完成后再导入');
  pending=true;arrange(false);
  const job={files:[],saved:0,failed:0,skipped:0,dup:0,stop:false};
  const box=$('#importStatus'),caption=box.querySelector('div'),bar=box.querySelector('progress'),cancel=box.querySelector('button');
  box.hidden=false;caption.textContent='正在整理导入列表…';bar.removeAttribute('value');
  cancel.disabled=false;cancel.onclick=()=>{job.stop=true;cancel.disabled=true;caption.textContent='正在停止…'};
  let error='',done=0;
  try{
   await collect(items,job);
   if(!job.files.length&&!job.stop)return toast('未找到支持的图片 · JPG、PNG、GIF、WebP、BMP、AVIF');
   if(job.stop||(!dir&&!(await pick())))return;
   bar.max=job.files.length;
   let tick=0;
   for(const file of job.files){
    if(job.stop)break;
    if(performance.now()>=tick){
     tick=performance.now()+120;
     caption.textContent='正在收藏 '+done+' / '+job.files.length+'　已存 '+job.saved+'　重复 '+job.dup;bar.value=done;
     await new Promise(resolve=>setTimeout(resolve,0));
    }
    try{await importOne(file,job)}
    catch(e){job.failed++;if(!error)error=file.name.slice(0,36)+' · '+(e.name==='EncodingError'?'图片损坏或无法解码':e.message)}
    done++;
   }
   if(job.saved&&page==='stars'&&!$('dialog[open]')){
    tab='all';tagFilter='';sideAuthor='';chip='all';query.value='';Semantic.clear();render();$('#scroll').scrollTop=0;
   }else if(job.saved&&!$('dialog[open]'))render();
   toast([job.stop?'已停止':'导入完成','已收藏 '+job.saved+' 张',job.dup?'重复 '+job.dup:'',job.skipped?'跳过 '+job.skipped:'',job.failed?'失败 '+job.failed:'',error].filter(Boolean).join(' · '),job.failed?7500:4600);
  }catch(e){toast('已存 '+job.saved+' 张 · '+e.message,6000)}
  finally{cancel.onclick=null;box.hidden=true;pending=false}
 }
 function setupImport(){
  const target=$('#importDrop');
  const ready=()=>page==='stars'&&!$('dialog[open]');
  const over=e=>{
   if(!ready()||!Array.from(e.dataTransfer?.types||[]).includes('Files'))return;
   e.preventDefault();e.dataTransfer.dropEffect='copy';target.hidden=false;
  };
  document.addEventListener('dragover',over);document.addEventListener('dragenter',over);
  const clear=()=>{target.hidden=true};
  document.addEventListener('dragleave',e=>{if(!e.relatedTarget)clear()});
  window.addEventListener('blur',clear);document.addEventListener('dragend',clear);
  document.addEventListener('drop',e=>{
   clear();if(!ready()||!Array.from(e.dataTransfer?.types||[]).includes('Files'))return;
   e.preventDefault();importFiles(snapshot(e.dataTransfer));
  });
  document.addEventListener('paste',e=>{
   if(!ready()||e.target.closest?.('input,textarea,[contenteditable]'))return;
   const files=Array.from(e.clipboardData?.files||[]).filter(imageFile);
   if(files.length){e.preventDefault();importFiles(files.map(file=>({file})))}
  });
 }

 function setupBatch(){
  $('#toggleBatch').onclick=()=>arrange(true);
  $('#cancelBatch').onclick=()=>arrange(false);
  $('#allBatch').onclick=()=>{const all=shown.filter(r=>r.disk);if(all.every(r=>batch.has(r.file)))batch.clear();else for(const r of all)batch.add(r.file);markCards()};
  $('#editTags').onclick=()=>{
   const d=promptBox('<h2>为 '+batch.size+' 幅收藏整理标签</h2><p>用逗号或顿号分隔标签。移除只会取消所填标签与这些作品的关联。</p><input id="batchField" maxlength="200" placeholder="例如  武器、动态、衣褶"><div class="vaultActions"><button data-go>添加标签</button><button data-remove>移除标签</button></div><button class="link" data-back>取消</button>');
   const field=$('#batchField');field.focus();
   const apply=remove=>{
    const labels=new Map();
    for(const part of field.value.split(/[,，、]/)){
     const t=TagSearch.clean(part);
     if(t.length>32)return toast('单个标签最多 32 个字符');
     if(t)labels.set(TagSearch.canonical(t),t);
    }
    if(!labels.size)return toast('请先填写标签');
    d.close();applyLabels([...labels.values()],remove);
   };
   d.querySelector('[data-go]').onclick=()=>apply(false);d.querySelector('[data-remove]').onclick=()=>apply(true);
   d.querySelector('[data-back]').onclick=()=>d.close();field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)apply(false)};
  };
  for(const name of ['click','dblclick'])grid.addEventListener(name,e=>{
   if(page!=='stars'||!choosing&&!e.ctrlKey)return;
   const card=e.target.closest('.piece');if(!card)return;
   e.preventDefault();e.stopImmediatePropagation();if(name!=='click')return;
   const r=shown[+card.dataset.index];if(!r?.disk)return toast('请先把旧收藏存入当前文件夹');
   if(!choosing)arrange(true);
   if(batch.has(r.file))batch.delete(r.file);else batch.add(r.file);
   markCards();
  },true);
  document.addEventListener('keydown',e=>{
   if(!choosing||$('dialog[open]')||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
   if(e.key==='Escape'){arrange(false);e.stopImmediatePropagation()}
   if(e.ctrlKey&&e.key.toLowerCase()==='a'){e.preventDefault();$('#allBatch').click()}
  },true);
  new MutationObserver(()=>{if(choosing)markCards()}).observe(grid,{childList:true});
 }
 function mount(){
  setupBatch();setupImport();
  const toggle=()=>{
   arrange(false);const state=document.body.classList.toggle('focusMode');
   $('#simpleMode').setAttribute('aria-pressed',String(state));$('#simpleMode').textContent=state?'退出简洁':'简洁';$('#simpleMode').title=(state?'退出简洁模式':'简洁模式')+' · Tab';
   $('#tagMenu').hidden=true;layout();
  };
  let feed=null;
  $('#browseMode').onclick=()=>{
   if(page!=='stars'||!feed){choose('gallery');return}
   const snapshot=feed;feed=null;
   choose('gallery',snapshot.chip,snapshot.sideAuthor);TopSearch.restore(snapshot.search);query.value=snapshot.q;tagFilter=snapshot.tags;selected=snapshot.id;
   render();$('#scroll').scrollTop=snapshot.top;
  };
  $('#starMode').onclick=()=>{
   if(page!=='stars')feed=page==='gallery'&&!Refs.active?{chip,sideAuthor,search:TopSearch.snapshot,q:TopSearch.active&&!TopSearch.complete?'':query.value,tags:tagFilter,id:selected,top:$('#scroll').scrollTop}:null;
   tab='all';choose('stars');
  };
  $('#simpleMode').onclick=toggle;
  document.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable]')||$('dialog[open]:not(#view)'))return;
   if(e.ctrlKey&&e.key.toLowerCase()==='s'&&page!=='filtered'){
    e.preventDefault();save(view.open?shown[position]:shown.find(r=>r.id===selected));
   }else if(!view.open&&!e.ctrlKey&&!e.shiftKey&&e.key==='Tab'&&(e.target===document.body||e.target.closest?.('#gallery,#simpleMode'))){
    e.preventDefault();toggle();
   }else if(!view.open&&e.key==='Escape'&&document.body.classList.contains('focusMode'))toggle();
  },true);
 }
 return {paint,load,mount,star,marked,shelf,tags,lookup,note,tagChange,actionHTML,bind,save,trace};
})();
