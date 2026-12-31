'use strict';
let latestRun=null;
// A preview never enters rows, favorites or the persistent cache. Only show
// screened bytes already in memory or on disk, never a remote artwork URL.
function roundPreview(kind,signal){
 if(kind==='review'||kind==='ref'&&!$('#refTray').hidden)return null;
 const queryPlan=kind==='search'?Keywords.prepare(query.value):kind==='ref'?
  (typeof ArtFocus==='undefined'?Keywords.prepare:ArtFocus.reference)($('#prompt').value):null;
 const strip=document.createElement('section'),items=new Map();
 strip.style.cssText='flex:1 0 100%;min-width:0;display:flex;align-items:stretch;gap:6px;overflow:hidden;margin-top:5px';
 strip.setAttribute('aria-label','已通过筛选的作品预览');
 strip.hidden=true;
 function visible(){
  if(page!=='gallery'||signal.aborted)return false;
  if(kind==='search')return TopSearch.active;
  if(kind==='ref')return Refs.active&&Refs.online&&Refs.filtering;
  return !TopSearch.active&&!Refs.active;
 }
 function matches(row){
  if(!queryPlan)return true;
  const extra=[Vault.tags(row).join(' '),row.visualTags,row.colorTags];
  if(kind==='ref')extra.push(prefs.tags[row.id]?.join(' '),prefs.notes[row.id]);
  const result=Keywords.score(queryPlan,{...row,extra:extra.join(' ')});
  if(result.excluded)return false;
  if(kind==='search')return true;
  const mode=$('#refMatch').value;
  return mode==='all'?result.all:mode==='any'?!!result.hits.length:result.related;
 }
 function mount(container){
  if(!visible()){strip.hidden=true;return}
  for(const [key,{row}] of items)if(hidden(row)||!matches(row))drop(key);
  strip.hidden=!items.size;
  if(strip.parentNode!==container)container.append(strip);
 }
 function drop(key){
  const entry=items.get(key);if(!entry)return;
  entry.img.remove();
  if(entry.url)URL.revokeObjectURL(entry.url);
  items.delete(key);strip.hidden=!items.size;
 }
 function add(row){
  if(items.size>=6||!visible()||!row.fingerprint||items.has(row.fingerprint))return;
  if(!row.blob&&(!/^[a-f0-9]{64}\.(?:png|jpeg|jpg|bmp|webp|gif|avif)$/.test(row.cacheFile)||row.cacheFile.slice(0,64)!==row.fingerprint))return;
  if(!matches(row))return;
  const img=new Image();
  img.style.cssText='width:16%;min-width:0;max-width:168px;height:clamp(78px,14vh,148px);object-fit:contain;border-radius:5px;background:var(--panel)';
  img.alt=titleOf(row);img.title='本轮预览 · '+SITES[row.site].name+' · '+img.alt;
  img.decoding='async';img.draggable=false;
  const url=row.blob?URL.createObjectURL(row.blob):'';
  items.set(row.fingerprint,{row,img,url});
  img.onerror=()=>{if(items.get(row.fingerprint)?.img===img)drop(row.fingerprint)};
  img.src=url||'https://shihui.localhost/images/'+row.cacheFile;
  strip.append(img);strip.hidden=false;
 }
 function close(){
  signal.removeEventListener('abort',close);
  strip.remove();
  for(const key of items.keys())drop(key);
 }
 signal.addEventListener('abort',close,{once:true});
 return {add,mount,close};
}
function statsPanel(){
 if(!EXT)return '<div class="box"><b>请双击 ArtMika.exe</b></div>';
 if(!prefs.last)return '<div class="box"><b>还没有平台记录</b><p>点击顶部刷新按钮，或在「找参考」中输入检索词。</p></div>';
 const logs=prefs.log||[],sum=k=>logs.reduce((a,e)=>a+(+e[k]||0),0),label={artist:'画师定向找图',focus:'IP / 角色定向刷新',review:'重新筛选',ref:'联网找参考',search:'全平台搜索',daily:'全平台刷新',random:'随机发现',subscriptions:'订阅'}[prefs.lastKind]||'来源刷新';
 return '<div class="box"><b>'+label+' · '+new Set(logs.map(e=>e.site)).size+' 个平台</b><p>读取 '+sum('read')+' 张，入选 '+sum('admitted')+' 张。其他偏好未匹配 '+sum('excluded')+' 张，其他拦截 '+sum('blocked')+' 张，重复 '+sum('repeated')+' 张，图片或复核失败 '+sum('failed')+' 张。</p><p>不同站点可能出现同图，主界面按文件内容去重。点击下方的来源名可以到原站核对。</p></div>';
}
function renderRound(){
 const el=$('#roundInfo');
 const kind=latestRun?.kind||prefs.lastKind,logs=latestRun?.log||prefs.log;
 el.hidden=page==='stars'||!logs?.length||(kind==='search'?(!TopSearch.active||!latestRun&&!TopSearch.complete):!latestRun&&(Refs.active?(!Refs.online||kind!=='ref'||!Refs.filtering):kind==='ref'||chip!=='round'));
 if(el.hidden)return;
 const buckets=new Map(),counts=new Map();
 if(kind==='search'&&!latestRun)for(const row of shown)counts.set(row.site,(counts.get(row.site)||0)+1);
 for(const row of logs){
  const list=buckets.get(row.site)||[];list.push(row);buckets.set(row.site,list);
 }
 let html='';
 for(const [site,list] of buckets){
  const done=!latestRun||list.every(x=>x.done),failed=list.some(x=>x.error||x.failed),num=kind==='search'&&!latestRun?counts.get(site)||0:list.reduce((a,e)=>a+(e.admitted||0),0),n=list.reduce((a,e)=>a+(e.read||0),0);
  const label=list.every(e=>e.skipped)?'已跳过':!done?'读取中':latestRun?(failed&&!n?'受限':'读到 '+n):num?num+' 幅':failed?'受限':n?'未入选':'无结果';
  const details=list.map(x=>x.name+' · '+(x.error||x.note||'读取 '+x.read+' 张')).join('\n');
  html+='<button data-panel="log" class="'+(num?'pass':failed?'fail':'')+'" title="'+esc(details)+'"><i class="mark '+site+'">'+marks[site]+'</i>'+SITES[site].name+' <em>'+esc(label)+'</em></button>';
 }
 if(!latestRun||latestRun.html!==html){
  el.innerHTML=html;
  if(latestRun)latestRun.html=html;
 }
 latestRun?.preview?.mount(el);
}
function welcome(el){
 const available=prefs.range.sites, history=!!prefs.last;
 const caption=history?'本轮没有可显示的作品':'今天想看什么？';
 const art='<div class="artMark"><img src="brand.png" alt="" width="47" height="47"></div>';
 const quick=['白发少女 持剑','游戏王 青眼白龙','怪物设计','战斗动作','像素画 场景'];
 const top=history?(prefs.log.some(e=>e.read)?'找到候选，但未通过当前筛选。点击刷新记录查看原因。':'请检查各站的网络和登录状态。'):'刷新所选平台的画作，或输入关键词找参考。';
 el.innerHTML='<div class="startHere">'+art+'<h2>'+caption+'</h2><p>'+esc(top)+'</p><div class="welcomeBtns"><button class="primary" id="startNow">'+icon('refresh',16)+'<span>'+(busy?'正在读取…':'开始刷新')+'</span></button><button data-panel="'+(history?'log':'range')+'" class="secondary">'+(history?'刷新记录':'选择范围')+'</button></div>'+
   '<div class="miniSearch"><div><b>找参考</b><span>提示词或图片</span></div><form id="quickRef">'+icon('search',17)+'<input maxlength="160" aria-label="联网找参考" placeholder="试试「白发少女 持剑 -背影」"><button type="button" id="quickImage" aria-label="选择参考图片" title="选择图片或直接拖入">'+icon('photo',18)+'</button><button type="submit" class="quickGo" title="联网搜索" aria-label="联网搜索">'+icon('right',18)+'</button></form><div class="suggest">'+quick.map(x=>'<button data-quick="'+esc(x)+'">'+x+'</button>').join('')+'</div></div>'+
   '<div class="desktopHint">'+available.length+' 个平台 · '+esc(Scope.styles())+' <button data-panel="login" class="link">平台登录 '+icon('right',14)+'</button></div></div>';
 $('#startNow').onclick=()=>refresh();$('#startNow').disabled=busy;
 const go=(term,image=false)=>{
  if(busy)return toast('请先等待当前刷新完成');
  $('#findRef').click();Refs.reset();if(!Refs.online)$('[data-range-mode="web"]').click();
  if(image)$('#pick').click();
  else {$('#prompt').value=term;$('#prompt').focus();if(term)Refs.run()}
 };
 $('#quickRef').onsubmit=e=>{e.preventDefault();go(e.target.querySelector('input').value.trim())};
 $('#quickImage').onclick=()=>go('',true);
 el.querySelectorAll('[data-quick]').forEach(btn=>btn.onclick=()=>go(btn.dataset.quick));
}
function emptyInspector(){
 if(page==='filtered')return '<div class="ghost">'+icon('shield',30)+'<p>这里只显示拦截原因，点击原帖可核对出处。</p></div>';
 if(Refs.active)return '<section class="emptyInfo"><h3>参考检索</h3><p>用空格分开题材、动作和视角。排除词前加减号，例如「-背影」。</p><h3>图片匹配</h3><p>拖入或粘贴图片，可调整图文比例，选择按配色、构图或纹理排序。</p><p>参考图保留在本机，平台仅收到文字检索词。</p></section>';
 const cfg= prefs.taste??={enabled:true,learn:true,explore:25,boost:[],votes:[]};
 const options=[...prefs.range.topics.map(n=>Discovery.topics[n]?.zh),...prefs.range.enabledCustom].filter(Boolean);
 return '<section class="emptyInfo"><div class="eyetitle">'+icon('tune',16)+'刷图偏好<button data-tune class="link">调整</button></div><p>'+(cfg.enabled?'点选感兴趣的题材，下次刷新会优先搜索。':'已关闭个性化，点击调整可以开启。')+'</p>'+
 (cfg.enabled?'<div class="rangeTags" id="starterTopics">'+options.map(s=>'<button data-boost="'+esc(s)+'" aria-pressed="'+cfg.boost.includes(s)+'">'+esc(s)+'</button>').join('')+'</div><div class="insight">'+icon('shuffle',14)+'探索新内容 '+cfg.explore+'%</div>':'')+
 '<h3>作品信息</h3><p>选中作品后可取色、记录灵感、查看筛选依据，也可以固定一张图做对比。</p><button id="inspectorHelp" class="link" data-help>查看快捷键 '+icon('right',13)+'</button></section>';
}
document.addEventListener('click',e=>{
 const boost=e.target.closest('[data-boost]');
 if(boost){
  const t=prefs.taste,v=boost.dataset.boost;
  t.boost=t.boost.includes(v)?t.boost.filter(x=>x!==v):[...t.boost,v];
  boost.setAttribute('aria-pressed',String(t.boost.includes(v)));savePrefs();if(prefs.sort===3&&shown.length)render();
 }
 if(e.target.closest('[data-help]'))Studio.help();
});
