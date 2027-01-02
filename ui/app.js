'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const paths={cal:'M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4 M7 14h2 M12 14h2 M7 17h2',paint:'M20 3c2 2-5 10-8 12l-3-3C11 9 18 1 20 3z M9 12c-6 1-2 5-6 8 7 1 9-3 9-5',grey:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20v20M9 4v16M6 6v12M4 9v6',mirror:'M12 2v3m0 4v6m0 4v3M3 18l6-12v12zM21 18 15 6v12z',keyboard:'M2 5h20v14H2zM5 9h.4M9 9h.4M13 9h.4M17 9h.4M6 12h.4M10 12h.4M14 12h.4M18 12h.4M8 15.5h8',clean:'M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6M7 15l3-4 3 3 2-2 2 3z',edit:'M4 17 15 6l3 3L7 20H4zM17 4l2-2 3 3-2 2',shuffle:'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3c2.2 0 3.4-1.8 4.5-4M14 9c1.3-2.1 2.5-3 4-3h3m-3-3 3 3-3 3',
 side:'M3 4h18v16H3z M9 4v16',inspector:'M3 4h18v16H3z M15 4v16',down:'M7 10l5 5 5-5',tag:'M3 4h8l10 10-7 7L3 10z M7 7h1v1H7z',photo:'M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5 M15 8h1v1h-1z',smallPic:'M6 7h12v10H6z M6 16l5-5 6 6',masonry:'M4 4h6v9H4z M4 17h6v3H4z M14 4h6v4h-6z M14 12h6v8h-6z',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
 login:'M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5 M3 12h12 M10 7l5 5-5 5',
 history:'M4 10a8.5 8.5 0 1 1 1 7 M4 4v6h5 M12 7v5l3 2',person:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a8 5 0 0 1 16 0v2z',
 star:'M12 2l3 6.5 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',folder:'M3 6a1 1 0 0 1 1-1h6l2 2h8a1 1 0 0 1 1 1v11H3z',
 search:'M20 20l-4.2-4.2 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
 refresh:'M20 11a8 8 0 0 0-14-5L3 9m0-5v5h5 M4 13a8 8 0 0 0 14 5l3-3m0 5v-5h-5',
 tune:'M3 7h4m4 0h10M3 17h10m4 0h4 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 shield:'M12 2 4 5v6c0 6 5 9 8 11 3-2 8-5 8-11V5L12 2Z M8 12l3 3 5-6',
 big:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 small:[3,10.5,18].map(x=>[3,10.5,18].map(y=>'M'+x+' '+y+'h3v3h-3z').join(' ')).join(' '),
 sort:'M3 6h12M3 11h9M3 16h6M18 5v15m-3.5-3.5L18 20l3.5-3.5',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'M5 5l14 14M5 19 19 5',
 heart:'M12 21 3.7 12.7C-2 6.8 6 0 11 5l1 1 1-1c5-5 13 1.8 7.3 7.7Z',
 external:'M10 5H5v14h14v-5 M13 3h8v8M21 3 10 14',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
 left:'M15 5 8 12l7 7',right:'M9 5l7 7-7 7',
 mute:'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0 M6 6 18 18'
};
function icon(k,n=18){return '<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'}
$$('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
const link=(url,txt,cls='')=>'<a target="_blank" rel="noreferrer noopener" class="'+cls+'" href="'+esc(url)+'">'+txt+'</a>';
const clock=n=>new Date(n).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
const day=n=>new Date(n).toLocaleDateString('sv-SE');
const titleOf=r=>r.title||r.author||'未题名';
const mutedId=r=>AccountKey.of(r);
const prefs={boards:[],pure:false,lastKind:'',roundIds:[],tags:{},notes:{},size:250,feeds:[],off:ARTISTS.filter(a=>!a.explicit).map(a=>a.did),stars:[],muted:[],disliked:[],log:[],last:0,success:0,newIds:[],compact:false,prints:true,vision:'',sort:0};
let rows=[],page='gallery',chip='all',sheet='feeds',busy=false,shown=[],position=0,objectURLs=new Map(),timer,progress='',controller=null,storageOK=true;
const nav=$('#nav'),query=$('#query input'),manager=$('#manager'),view=$('#view'),panel=$('#panel'),grid=$('#gallery'),toastEl=$('#toast');
function toast(msg,ms=3400){
 clearTimeout(timer);(document.querySelector('dialog[open]#studioDialog')||document.querySelector('dialog[open]:not(#manager):not(#view)')||(view.open?view:manager.open?manager:document.body)).append(toastEl);
 toastEl.textContent=msg;toastEl.hidden=false;timer=setTimeout(()=>toastEl.hidden=true,ms);
}
let saving=false,dirty=false;
async function savePrefs(){
 if(!Desktop.available||!storageOK)return;
 dirty=true;if(saving)return;saving=true;
 try{while(dirty){dirty=false;await Desktop.call('catalogSave',{key:'prefs',json:JSON.stringify(prefs)})}}
 catch{toast('暂时无法写入本机，设置仅在本次打开期间生效')}finally{saving=false}
}
function workURL(row){
 if(row.disk)return 'https://shihui.localhost/shelf/'+row.file;
 if(row.cacheFile&&/^[a-f0-9]{64}\.(?:png|jpeg|jpg|bmp|webp|gif|avif)$/.test(row.cacheFile))return 'https://shihui.localhost/images/'+row.cacheFile;
 if(row.blob){if(!objectURLs.has(row.id))objectURLs.set(row.id,URL.createObjectURL(row.blob));return objectURLs.get(row.id)}
 return AnonymousSources.isAuto(row.site)?row.image:"";
}
function clearURLs(){for(const url of objectURLs.values())URL.revokeObjectURL(url);objectURLs.clear()}
function subscriptions(){
 return ARTISTS.filter(a=>!prefs.off.includes(a.did)).map(a=>({site:'bsky',id:a.did,actor:a.did,name:a.name,url:'https://bsky.app/profile/'+a.handle})).concat(prefs.feeds.filter(s=>s.enabled&&AnonymousSources.isAuto(s.site)&&s.site==='bsky'));
}
function hidden(r,keepSaved=false){
 if(r.disk)return '';
 if(!keepSaved&&r.site==='huaban'&&!huabanEnabled())return '花瓣未启用';
 if(!keepSaved&&r.contentHold)return r.contentHold;
 if(!keepSaved&&r.status==='ok'&&violentContent(r))return '已屏蔽 R18-G 或强烈血腥内容';
 if(!keepSaved&&aiFilterOn(r)&&(r.aiWarning||r.admission==='unfiltered'))return r.aiWarning||'AI 或来源未确认';
 if(!keepSaved&&r.site==='pixiv'&&Number(r.xRestrict)===1)return '已跳过敏感内容';
 if(!keepSaved&&r.photoScreen<0)return MediaFilter.reason(r.photoScreen)||r.reason||'非画作';
 if(!keepSaved&&r.status==='ok'){
  const nonArt=PostFilter.reason(r);if(nonArt)return nonArt;
  if(MediaFilter.pending(r))return r.screenRetry?'图片复查未完成，请检查本机 Vision 文件夹后重试':'等待本机图片复查';
 }
 if(Priority.retired(r))return keepSaved&&r.status==='ok'?'':'旧版条目';
 if(!keepSaved&&Priority.blockedOrigin(r))return '已屏蔽米画师来源账号';
 const manual=keepSaved?'':Dismiss.reason(r);if(manual)return manual;
 if(r.site==='prints')return '';
 if(r.status!=='ok')return r.reason||'未完成筛选';
 if(keepSaved&&(!AnonymousSources.isAuto(r.site)||r.contentHold||r.photoScreen<0||PostFilter.reason(r)||['pixiv','known'].includes(r.admission)))return '';
 if(!keepSaved){const draft=Quality.unfinished(r);if(draft)return draft}
 if(r.admission&&((['pixiv','known'].includes(r.admission)&&!Scope.relaxed(r))||(r.admission==='subject'&&!Scope.subject(r)))){
  const [status,reason]=judge(r);if(status!=='ok')return reason;
 }
 if(r.trusted&&!prefs.feeds.some(f=>f.id===r.source&&f.trust)){const [status,reason]=judge({...r,trusted:false});if(status!=='ok')return reason}
 if(!keepSaved&&prefs.vision&&MediaFilter.eligible(r)&&r.vision!==prefs.vision)return '尚未通过本机视觉复筛';
 return '';
}
// Share the expensive moderation checks between the counters, filter and cards
// for this render only. The next render always reads current preferences.
function showRecord(r,reason){
 return !!reason&&reason!=='等待本机图片复查'&&reason!==r.clearedReason&&(r.site!=='huaban'||huabanEnabled());
}
function listingScope(){
 const ids=new Set([...subscriptions().map(s=>s.id),...Discovery.sites.map(s=>'discover:'+s)]);
 const favorites=new Map();
 for(let i=0;i<prefs.stars.length;i++)favorites.set(prefs.stars[i],i);
 const retained=new Set((prefs.boards||[]).flatMap(b=>b.ids)),reasons=new Map();
 function reason(r){
  if(!reasons.has(r))reasons.set(r,hidden(r));
  return reasons.get(r);
 }
 return {ids,favorites,retained,reason};
}
const artistOrder=new Intl.Collator('zh-CN');
// Old gallery snapshots could contain a removed sidebar category. Keep the
// actual platform, author, favorites and tag choices independent of that state.
function galleryChip(k){return typeof k==='string'&&!k.startsWith('kind:')?k:'all'}
function listed(refine=false,section=page,unfiltered=false,duplicates=false,skipTags=false,scope=listingScope()){
 const currentChip=galleryChip(chip);
 const {ids,favorites,retained,reason}=scope,board=Studio.current();
 const member=section==='board'?new Map((board?.ids||[]).map((id,i)=>[id,i])):null;
 const recent=refine&&chip==='round'?new Map(prefs.roundIds.map((id,i)=>[id,i])):null;
 const fresh=refine&&chip==='new'?new Set(prefs.newIds):null;
 const web=refine&&section==='gallery'&&TopSearch.active;
 const online=refine&&Refs.active&&section==='gallery'&&Refs.online&&Refs.filtering;
 let pool=rows.filter(r=>ids.has(r.source)||favorites.has(r.id)||retained.has(r.id)||web||online&&Refs.contains(r.id));
 if(section!=='stars'&&section!=='board')pool=pool.filter(r=>!Priority.retired(r));
 if(section!=='filtered')pool=pool.concat(PRINTS.filter(r=>prefs.prints||favorites.has(r.id)||retained.has(r.id)));
 if(section==='stars')pool=Vault.shelf(pool.filter(r=>favorites.has(r.id)&&(r.status==='ok'||r.site==='prints')),refine);
 if(member)pool=pool.filter(r=>member.has(r.id));
 if(section==='gallery'&&!online&&!web)pool=pool.filter(r=>r.site==='prints'?prefs.prints:ids.has(r.source));
 if(web)pool=TopSearch.filter(pool);
 if(online)pool=pool.filter(r=>Refs.contains(r.id));
 if(refine)pool=pool.filter(r=>(recent?recent.has(r.id):fresh?fresh.has(r.id):currentChip==='all'||r.site===currentChip)&&(!sideAuthor||r.author===sideAuthor)&&(skipTags||!tagFilter||TagSearch.match(r,tagFilter)));
 if(section!=='stars')pool=pool.filter(r=>section==='filtered'?showRecord(r,reason(r)):section==='board'?!hidden(r,true):!reason(r));
 const terms=unfiltered||section!=='stars'||page!=='stars'?[]:query.value.trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
 if(terms.length)pool=pool.filter(TagSearch.localFilter(terms));
 if(web)return duplicates?pool:distinctArt(pool);
 if(recent)pool.sort((a,b)=>recent.get(a.id)-recent.get(b.id));
 else if(member)pool.sort((a,b)=>member.get(b.id)-member.get(a.id));
 else if(section==='stars')pool.sort((a,b)=>(b.disk?b.date:favorites.get(b.id)||0)-(a.disk?a.date:favorites.get(a.id)||0));
 else if(prefs.sort===1)pool.sort((a,b)=>artistOrder.compare(a.author||'',b.author||''));
 else if(prefs.sort===2){
  const today=day(Date.now()),keys=new Map();
  for(const r of pool)keys.set(r.id,dailyKey(r.id,today));
  pool.sort((a,b)=>keys.get(a.id)-keys.get(b.id));
 }
 else if(prefs.sort===3&&section!=='filtered'&&!Refs.active&&prefs.taste?.enabled!==false)pool=Taste.sorted(pool);
 else pool.sort((a,b)=>(b.date||0)-(a.date||0));
 if(terms.length){
  // Stable partition: the previous order still breaks ties inside each group.
  const hits=[],others=[];
  for(const r of pool)(Semantic.hit(r)?hits:others).push(r);
  pool=hits.concat(others);
 }
 if(duplicates)return pool;
 return distinctArt(pool);
}
function distinctArt(list){
 const seen=new Set();
 return list.filter(r=>{const key=r.fingerprint||r.id;if(seen.has(key))return false;seen.add(key);return true});
}

function dailyKey(id,today=day(Date.now())){let n=13;for(const c of id+today)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0}
function updateStatus(){
 const running=$('#refresh');const homeStart=$('#startNow');if(homeStart){homeStart.disabled=busy;homeStart.querySelector('span').textContent=busy?'正在读取…':'开始刷新'} running.classList.toggle('running',busy);
 running.querySelector('span').textContent=busy?'停止':(Scope.sites()==='全平台'?'全平台刷新':'一键刷新');$('#rangeButton span').textContent=TopSearch.active?'全平台 · '+Scope.styles():Scope.caption();$('#random').disabled=busy;$('#goRef').disabled=busy;$('#run').textContent=Refs.active&&Refs.online?'按此范围找参考':'刷新所选平台';
 running.title=busy?'停止更新，保留此前图集':'更新所有启用的来源';
 $('#meter').hidden=!busy;$('#run').disabled=busy;
 $('#safety span').textContent=prefs.vision?'作品筛选 + 视觉复筛':'作品筛选';
 const total=new Set(prefs.log.map(x=>x.site)).size;const success=new Set(prefs.log.filter(x=>!x.error&&x.read).map(x=>x.site)).size;
 if(typeof ArtFocus!=='undefined')ArtFocus.sync();
 $('#sync').textContent=busy?progress:!prefs.last?Scope.caption()+' · 等待刷新':(day(prefs.last)===day(Date.now())?'':day(prefs.last).slice(5)+' ')+clock(prefs.last)+' · '+success+'/'+total+' 个平台读到作品';
}
// Retain only the current gallery. Reuse unchanged images even when a refresh
// supplies new row objects, and keep all delegated button indices in sync.
let galleryLayout;
function makeTile(r,src,hit){
 const card=document.createElement('article');
 card.className='piece';card.draggable=true;card.dataset.workId=r.id;
 const open=document.createElement('button');open.className='picture';open.setAttribute('aria-label','查看 '+titleOf(r));
 const img=new Image();img.draggable=false;img.alt=titleOf(r);img.decoding='async';open.append(img);
 const missing=r.site==='local'?'本地图片不可用，请检查收藏盘':'本机缓存缺失，请前往原帖';
 img.addEventListener('error',()=>{if(open.isConnected){open.classList.add('missing');img.hidden=true;open.title=missing}});
 const line=document.createElement('div');line.className='byline';
 line.innerHTML='<div><b title="'+esc(titleOf(r))+'">'+esc(titleOf(r))+'</b><span title="'+esc(r.reason)+'">'+esc((r.author||'未署名')+'  ·  '+r.width+' × '+r.height+(r.previewOnly?' · 预览':''))+'</span></div>'+(r.site==='local'?'':link(r.url,icon('external',16)));
 const source=line.querySelector('a');if(source){source.title=r.site==='huaban'?'查看采集页':'查看原出处';source.setAttribute('aria-label',source.title)}
 const fav=document.createElement('button');fav.className='favorite';fav.innerHTML=icon('heart',17);
 open.title=titleOf(r)+' · '+r.author+' · '+SITES[r.site].name;Refs.decorate(line,r);
 if(r.site==='huaban'){
  const hint=document.createElement('small');hint.className='manualReview';hint.textContent='花瓣 · 自审';hint.title='花瓣平台无AI模糊，无来源追溯';open.append(hint);
 }
 if(hit){
  const hint=document.createElement('small');hint.className='clipMatch';hint.textContent='画面相关';hint.title='本机根据画面推测，可能误判';open.append(hint);
 }
 const dismiss=Dismiss.iconButton(0);
 card.append(open,fav,dismiss,line);
 const {id,title,author,width,height,reason,url,site}=r;
 return {card,open,img,fav,dismiss,id,title,author,width,height,reason,url,site,src,hit};
}
function tileMatches(tile,r,src,hit){
 return tile&&!tile.img.hidden&&tile.id===r.id&&tile.src===src&&tile.hit===hit&&tile.title===r.title&&
  tile.author===r.author&&tile.width===r.width&&tile.height===r.height&&tile.reason===r.reason&&tile.url===r.url&&tile.site===r.site;
}
function updateTile(tile,i,ratio,loading,star){
 const {card,open,img,fav,dismiss}=tile;
 if(tile.index!==i){
  tile.index=i;card.dataset.index=i;open.dataset.open=i;fav.dataset.fav=i;dismiss.dataset.dismissIndex=i;
 }
 if(tile.ratio!==ratio){tile.ratio=ratio;open.style.aspectRatio=ratio}
 if(tile.loading!==loading){
  img.loading=loading;
  if(!tile.loading)img.src=tile.src;
  tile.loading=loading;
 }
 if(tile.star!==star){
  tile.star=star;fav.classList.toggle('on',star);fav.title=star?'取消收藏':'收藏';
  fav.setAttribute('aria-label',fav.title);fav.setAttribute('aria-pressed',star);
 }

}
function layout(scope){
 const prev=galleryLayout,width=grid.clientWidth,pure=!!prefs.pure||document.body.classList.contains('focusMode');
 const cols=Math.max(width<310?1:2,Math.round((width+12)/(prefs.size+12)));
 layoutWidth=width;
 grid.classList.toggle('pure',pure);grid.classList.toggle('records',page==='filtered');
 if(!shown.length){galleryLayout=null;if(grid.firstChild)grid.replaceChildren();return}
 if(page==='filtered'){
  if(!scope&&prev?.items===shown)return;
  galleryLayout={items:shown};
  const reason=scope?.reason||hidden;
  grid.innerHTML=shown.map(r=>'<div class="entry"><div><strong>'+esc(titleOf(r))+'</strong><small>'+esc((r.author||'未署名')+' · '+SITES[r.site].name)+'</small></div><span class="reason '+(['risk','vision'].includes(r.status)?'red':'')+'">'+esc(reason(r))+'</span>'+(r.site==='local'?'':link(r.url,'原帖'+icon('external',14),'link'))+'</div>').join('');return;
 }
 const resizing=!scope&&prev?.items===shown&&prev.tiles;
 if(resizing&&prev.width===width&&prev.cols===cols&&prev.pure===pure&&prev.compact===prefs.compact)return;
 const tiles=new Map(),heights=Array(cols).fill(0),extra=12;
 const tileWidth=(width-12*(cols-1))/cols;
 const stars=scope?.favorites||new Set(prefs.stars);
 let current=null,moved=!prev||prev.cols!==cols||prev.items.length!==shown.length;
 for(let i=0;i<shown.length;i++){
  let j=0;
  for(let k=1;k<cols;k++)if(heights[k]<heights[j])j=k;
  const r=shown[i],ratio=prefs.compact?1:Math.max(.38,Math.min(3,r.width/r.height||1));
  const key=r.fingerprint||r.id;
  let tile=prev?.tiles?.get(key);
  if(!resizing||!tile){
   const src=workURL(r),hit=!Refs.active&&!!(Semantic.hit(r)||TopSearch.hit(r));
   if(Refs.active||prev?.refs||!tileMatches(tile,r,src,hit))tile=makeTile(r,src,hit);
  }
  if(tile.column!==j||tile.index!==i)moved=true;
  tile.column=j;tiles.set(key,tile);
  updateTile(tile,i,ratio,i<cols*2?'eager':'lazy',!!Vault.lookup(r)||stars.has(r.id));
  if(!current&&selected===r.id)current=tile;
  heights[j]+=tileWidth/ratio+extra;
 }
 if(current!==prev?.current){
  prev?.current?.card.classList.remove('selected');
  current?.card.classList.add('selected');
 }
 galleryLayout={items:shown,tiles,current,width,cols,pure,compact:prefs.compact,refs:Refs.active};
 if(prev?.cols!==cols)grid.style.setProperty('--cols',cols);
 if(moved){
  const stacks=Array.from({length:cols},()=>{const stack=document.createElement('div');stack.className='stack';return stack});
  for(const tile of tiles.values())stacks[tile.column].append(tile.card);
  grid.replaceChildren(...stacks);
 }else{
  // Quick's observer only runs on a grid child-list change.
  const target=prev.current?.card.classList.contains('quickTarget')?prev.current.card:null;
  if(target)target.dataset.workId===selected?Quick.show(+target.dataset.index):Quick.hide();
 }
}
function navigate(p){
 choose(p);
}
function toggleStar(i){return Vault.star(shown[i])}
let selected='',layoutWidth=0,sideAuthor='',tagFilter='',mobile=innerWidth<=870;
function rowButton(key,name,n,kind,active,action='page'){
 return '<button class="sideBtn '+(active?'sel':'')+'" data-'+action+'="'+esc(key)+'">'+kind+'<span>'+esc(name)+'</span><small>'+n+'</small></button>';
}
const marks={safebooru:"S",openverse:"O",...ExtraSites.marks,pixiv:'P',x:'𝕏',pinterest:'P',huaban:'花',xiaohongshu:'红',bsky:'B',prints:'版'};
function tagsFor(r){return TagSearch.tags(r)}
let authorMenu;
function renderAuthors(counts){
 const authors=[...counts.keys()],totals=authors.map(a=>counts.get(a).size);
 if(authorMenu&&authorMenu.active===sideAuthor&&authors.length===authorMenu.authors.length&&
    authors.every((a,i)=>a===authorMenu.authors[i]&&totals[i]===authorMenu.totals[i]))return;
 const menu=$('#authors'),glyph=icon('person',16);
 menu.innerHTML=authors.map((a,i)=>rowButton(i,a,totals[i],glyph,a===sideAuthor,'artist')).join('')||'<button class="sideBtn" data-panel="artists">选择订阅画师</button>';
 menu.onclick=e=>{const btn=e.target.closest('[data-artist]');if(btn)choose('gallery','all',authors[+btn.dataset.artist])};
 authorMenu={authors,totals,active:sideAuthor};
}
// This is a count only. Preserve archived-source and board membership rules
// without allocating and sorting a second list of all the rejected works.
function blockedCount({ids,favorites,retained,reason}){
 const seen=new Set();
 for(const r of rows){
  if((ids.has(r.source)||favorites.has(r.id)||retained.has(r.id))&&!Priority.retired(r)&&showRecord(r,reason(r)))seen.add(r.fingerprint||r.id);
 }
 return seen.size;
}
const menuHTML=new WeakMap();
function updateMenu(node,html){
 if(menuHTML.get(node)===html)return;
 node.innerHTML=html;menuHTML.set(node,html);
}
function render(){
 chip=galleryChip(chip);
 const scope=listingScope(),every=listed(false,'gallery',true,true,false,scope),all=distinctArt(every);
 // Vault.shelf already deduplicates its result. Its sidebar needs no resort.
 const favorites=scope.favorites;
 const onlineStars=favorites.size?rows.filter(r=>favorites.has(r.id)&&(r.status==='ok'||r.site==='prints')).concat(PRINTS.filter(r=>favorites.has(r.id))):[];
 const stars=Vault.shelf(onlineStars,false),blocked=blockedCount(scope);
 Vault.paint(stars);
 const counts=new Map(),sources=new Map(),byID=new Map();
 for(const r of every){
   byID.set(r.id,r);
   if(!counts.has(r.author))counts.set(r.author,new Set());
   counts.get(r.author).add(r.fingerprint||r.id);
   if(!sources.has(r.site))sources.set(r.site,new Set());
   sources.get(r.site).add(r.fingerprint||r.id);
 }
 const howMany=ids=>{
  const seen=new Set();
  for(const id of ids){const r=byID.get(id);if(r)seen.add(r.fingerprint||id)}
  return seen.size;
 };
 updateMenu(nav,[['gallery','全部作品',all.length,'big'],['round','上次发现',howMany(prefs.roundIds),'shuffle'],['new','本次新增',howMany(prefs.newIds),'history'],['stars','我的收藏',stars.length,'heart'],['filtered','拦截记录',blocked,'shield']].map(([k,name,n,g])=>rowButton(k,name,n,icon(g,17),['new','round'].includes(k)?chip===k:!Refs.active&&!TopSearch.active&&page===k&&chip==='all'&&!sideAuthor)).join(''));
 updateMenu($('#chips'),Object.keys(SITES).filter(k=>!SITES[k].archived).filter(k=>k!=='prints'||(prefs.prints&&prefs.range.styles.includes('any'))).map(k=>rowButton(k,k==='huaban'&&!huabanEnabled()?'花瓣 · 未开启':SITES[k].name,sources.get(k)?.size||0,'<i class="mark '+k+'">'+marks[k]+'</i>',chip===k,'chip')).join(''));
 renderAuthors(counts);
 globalThis.Categories?.prepareTags(every);
 const home=page==='gallery'&&chip==='all'&&!sideAuthor&&!tagFilter&&!TopSearch.active&&!Refs.active;
 shown=Refs.rank(home?all:listed(true,page,false,false,false,scope));TopSearch.sync();
 Studio.renderBoards();
 $('#headline').textContent=TopSearch.active?'搜索结果':Refs.active?'找参考':page==='board'?Studio.current()?.name||'参考集':chip==='round'?'上次发现':sideAuthor||SITES[chip]?.name||(chip==='new'?'本次新增':({gallery:'全部作品',stars:'我的收藏',filtered:'拦截记录'})[page]);

 $('#total').textContent=shown.length;$('#period').textContent=page==='filtered'?shown.length+' 条记录':shown.length+' 幅作品  ·  '+new Set(shown.map(r=>r.author)).size+' 位画师';
 TagSearch.sync(scope);Dismiss.sync();
 $('#layout').hidden=page==='filtered';$('#sort').hidden=page==='board'||page==='stars'||Refs.active||TopSearch.active||chip==='round';$('#tags').hidden=page==='filtered';
 $('#sort span').textContent=Studio.sortNames[page==='filtered'&&prefs.sort===3?0:prefs.sort];$('#sort').title=$('#sort span').textContent+' · 切换排序';
 $('#priorityArtists small').textContent=Priority.count();
 $('#myTaste small').textContent=prefs.taste?.enabled===false?'关闭':'开启';
 $('#large').classList.toggle('active',!prefs.compact);$('#compact').classList.toggle('active',prefs.compact);
 $('#size').value=prefs.size;$('#pure').classList.toggle('active',!!prefs.pure);$('#pure').setAttribute('aria-pressed',String(!!prefs.pure));
 renderRound();const notice=$('#notice');notice.hidden=true;
 function note(msg,action,target){notice.hidden=false;notice.innerHTML='<span>'+esc(msg)+'</span><button data-panel="'+target+'">'+esc(action)+' '+icon('right',14)+'</button>'}
 if(page==='filtered'){
  const n=recheckGroups(listed(true,'filtered',false,true,false,scope)).reduce((count,group)=>count+group.review.length,0);
  if(n){
   notice.hidden=false;notice.innerHTML='<span>按新规则可复查 '+n+' 条记录，需要联网补读图片。</span><button id="reviewOld" '+(busy?'disabled':'')+'>重新筛选 '+icon('refresh',14)+'</button>';
   $('#reviewOld').onclick=()=>{if(!busy)refresh('review')};
  }else note('未通过筛选的作品默认隐藏图片，点击原帖核对。','筛选规则','rules');
  if(blocked){
   const clear=document.createElement('button');clear.type='button';clear.id='clearBlocked';clear.textContent='清空记录';
   clear.disabled=busy||!storageOK;clear.onclick=Screening.clearHistory;notice.append(clear);
  }
 }
 else if(!Refs.active&&chip==='round'&&prefs.lastRoundKept&&!latestRun)note('本轮没有入选作品，仍显示上次发现。','查看原因','log');
 else if(!Refs.active&&!TopSearch.active&&page==='gallery'&&chip==='all'&&!sideAuthor){
  if(!storageOK)note('暂时无法访问本机图库，刷新记录可能无法保存。','刷新记录','log');
  else if(prefs.log.some(e=>e.site!=='bsky'&&/登录|验证/.test(e.error||e.note||'')))note('部分平台需要登录或验证。完成后可再次刷新。','平台登录','login');
  else if(prefs.last&&!prefs.log.some(e=>!e.error))note('暂时无法读取来源，已保留原有图集。','查看原因','log');
  else if(prefs.last&&!prefs.log.some(e=>e.admitted>0))note('本次没有作品通过筛选，已保留原有图集。','刷新记录','log');
  else if(prefs.last&&prefs.log.some(e=>e.error||e.failed))note('有来源或图片未能读取。','查看详情','log');
 }
 updateStatus();
 const empty=$('#empty');empty.hidden=!!shown.length;
 if(!shown.length&&home&&rows.some(r=>!r.screenRetry&&MediaFilter.pending(r))){
  empty.innerHTML='<h2>正在复查旧预览</h2><p>通过筛选的作品将逐步显示。收藏和参考集仍可查看。</p>';
 }else
 if(!shown.length){
 const prompt=TopSearch.active?TopSearch.empty():page==='board'&&!tagFilter?['参考集里还没有可见的作品','把图片拖到左侧的参考集，或在作品信息里加入。','全部作品']:Refs.active?[Refs.hint,Refs.explain,'清空筛选']:((page==='stars'&&query.value)||tagFilter)?['没有匹配的作品','换一个标签、画师名或搜索词试试。','清空筛选']:page==='stars'?['还没有收藏','拖入图片或文件夹，也可以点击爱心收藏作品。','全部作品']:page==='filtered'?['暂无拦截记录','刷新后，这里会显示作品的拦截原因。','全部作品']:chip==='round'?['暂无符合当前范围的作品','查看各平台记录，检查平台登录和可用状态。','各平台记录']:chip==='new'?['本次暂无新作','点击一键刷新，获取已订阅的最新作品。','全部作品']:[prefs.last?'没有匹配当前范围的作品':'从喜欢的画风开始','优先寻找角色和人物插画，按你的范围和偏好筛选新作。','开始刷新'];
 empty.innerHTML='<h2>'+esc(prompt[0])+'</h2><p>'+esc(prompt[1])+'</p><button class="secondary">'+esc(prompt[2])+'</button>';
 empty.querySelector('button').onclick=()=>{if(TopSearch.active){if(prompt[2]==='清除标签'){tagFilter='';render()}else TopSearch.exit();return}if(Refs.active){Refs.reset();return}if(prompt[2]==='开始刷新')refresh();else if(prompt[2]==='各平台记录')openPanel('log');else if(prompt[2]==='清空筛选'){tagFilter='';query.value='';render()}else choose('gallery')};
 if(!Refs.active&&!TopSearch.active&&page==='gallery'&&chip==='all'&&!tagFilter&&!sideAuthor)welcome(empty);
 }
 $('#footnote').textContent=!shown.length?'':page==='filtered'?'筛选依据仅供个人整理参考。':shown.every(r=>r.site==='prints')?'经典图册 · 12 幅历史作品随附于本地，点击「一键刷新」读取画师订阅。':'单击快捷操作  ·  双击或空格预览  ·  S 收藏';
 if(!shown.some(r=>r.id===selected))selected=shown[0]?.id||'';
 layout(scope);details();Compare.refresh();
}
function choose(p,k='all',a=''){
 TopSearch.clear();Refs.close();page=p;chip=galleryChip(k);sideAuthor=a;query.value='';tagFilter='';selected='';$('#scroll').scrollTop=0;$('#tagMenu').hidden=true;document.body.classList.remove('showSide');render();
}
function selectedIndex(){
 const tile=galleryLayout?.current;
 return tile&&tile.id===selected&&galleryLayout.items===shown?tile.index:shown.findIndex(r=>r.id===selected);
}
function selectItem(i){
 const r=shown[i];if(!r)return;
 const next=galleryLayout?.tiles?.get(r.fingerprint||r.id);
 if(next&&next!==galleryLayout.current){
  galleryLayout.current?.card.classList.remove('selected');
  next.card.classList.add('selected');galleryLayout.current=next;
 }
 selected=r.id;details();
}
// Reuse the small colour strip when revisiting a picture. Keep no pixel buffers.
const paletteHTML=new Map();
function swatches(img){
 if(!img.isConnected||!img.naturalWidth)return;
 const src=img.currentSrc||img.src;
 if(paletteHTML.has(src)){$('#palette').innerHTML=paletteHTML.get(src);return}
 const c=document.createElement('canvas');c.width=64;c.height=64;
 const ctx=c.getContext('2d');ctx.drawImage(img,0,0,64,64);
 const bytes=ctx.getImageData(0,0,64,64).data,map=new Map();
 for(let i=0;i<bytes.length;i+=4){
  if(bytes[i+3]<190)continue;
  let key=(bytes[i]>>5)*64+(bytes[i+1]>>5)*8+(bytes[i+2]>>5);
  let entry=map.get(key)||[0,0,0,0];entry[0]++;for(let a=0;a<3;a++)entry[a+1]+=bytes[i+a];map.set(key,entry);
 }
 let out=[];
 for(const [n,a,b,d] of [...map.values()].sort((a,b)=>b[0]-a[0])){
  const rgb=[a,b,d].map(x=>Math.round(x/n));if(out.some(t=>Math.hypot(...rgb.map((x,i)=>x-t[i]))<42))continue;
  out.push(rgb);if(out.length>=7)break;
 }
 const html=out.map(rgb=>{const code='#'+rgb.map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();return '<button title="复制 '+code+'" data-color="'+code+'" style="background:'+code+'"></button>'}).join('');
 $('#palette').innerHTML=html;
 if(src&&src.length<2048){
  if(paletteHTML.size>=128)paletteHTML.delete(paletteHTML.keys().next().value);
  paletteHTML.set(src,html);
 }
}
function details(){
 if(document.body.classList.contains('noInfo'))return;
 const detail=$('#details'),i=selectedIndex(),r=shown[i];
 if(!r||page==='filtered'){detail.innerHTML=emptyInspector();return}
 const star=Vault.marked(r),tags=tagsFor(r),published=r.disk?r.published:r.date;
 const fold=(name,key,html)=>'<details class="fold" id="'+key+'"'+(document.getElementById(key)?.open?' open':'')+'><summary>'+name+'</summary>'+html+'</details>';
 if(detail.dataset.work!==r.id){detail.dataset.work=r.id;detail.scrollTop=0}
 const automatic=new Set(IpTags.infer(r)),saved=Vault.lookup(r),manual=new Set((prefs.tags[r.id]||[]).map(TagSearch.key));
 const classes=tags.filter(t=>['原画设计','游戏原画','动作设计','怪物设计','角色设计','机甲设计','卡牌原画'].includes(t));
 const category=classes.filter(t=>!(t==='原画设计'&&classes.includes('游戏原画'))).slice(0,3).join(' · ');
 const origin=r.site==='huaban'?{titles:[],characters:[]}:IpTags.source(r);
 const hints=r.site==='huaban'?['需自行审评']:[...new Set([...(category?category.split(' · '):[]),...(globalThis.Categories?.labels(r)||[]),...Subject.categories(r),r.visualStyle==='jp'?'日系':r.visualStyle==='kr'?'韩系':'',r.visualTags?'画面识别':''].filter(Boolean))].slice(0,3);
 const title=(key,value)=>'<div class="itemInfo"><span>'+key+'</span><div>'+esc(value)+'</div></div>';
 detail.innerHTML='<button id="thumb" title="查看大图"><img alt=""></button><div id="palette"></div>'+
 '<div class="artname"><b>'+esc(titleOf(r))+'</b><button title="'+(star?'取消收藏':'收藏')+'" id="love" class="'+(star?'on':'')+'">'+icon('heart',20)+'</button></div>'+
 '<button class="artistLink">'+icon('person',15)+esc(r.site==='huaban'?'采集账号 · '+(r.author||'未显示'):r.author||'原帖未显示画师')+'</button>'+
 Priority.detail(r)+
 '<section class="attribution">'+(origin.titles.length?title('作品出处',origin.titles.join(' · ')):'')+
 (origin.characters.length?title('角色',origin.characters.join(' · ')):'')+
 title(r.site==='local'?'来源':'发布平台',SITES[r.site].name)+title('识别线索',hints.join(' · ')||(origin.titles.length?'作品名或角色名':Scope.styleLabel(r)))+'</section>'+
 Vault.actionHTML(r)+
 '<div class="detailTools"><button id="similar">'+icon('search',15)+'以图找参考</button>'+Compare.controls(r)+(r.disk?'':Studio.detail(r))+'</div>'+
 (r.disk?'':fold('推荐偏好与屏蔽','feedbackFold',Taste.controls(r)+Dismiss.detail(r)))+
 '<div class="unit"><div class="unitLabel">标签</div><div class="tagList">'+tags.map((t,j)=>'<div class="workTag'+(automatic.has(t)?' auto':'')+'"><button title="'+(automatic.has(t)?'自动标签 · ':'')+'按此标签筛选" data-tag="'+j+'">#'+esc(t)+'</button>'+(saved||manual.has(TagSearch.key(t))?'<button data-delete-tag="'+j+'" aria-label="移除此标签" title="移除此标签">×</button>':'')+'</div>').join('')+'</div><input type="text" id="newTag" placeholder="添加标签，按回车确认" maxlength="32"></div>'+
 '<div class="unit"><div class="unitLabel">备注</div><textarea placeholder="添加灵感或绘画笔记…" id="notepad" maxlength="1200">'+esc(saved?.note??prefs.notes[r.id]??'')+'</textarea></div>'+
 fold('文件与来源','sourceFold','<div class="unit">'+title(r.previewOnly?'预览尺寸':'实际尺寸',r.width+' × '+r.height+' px')+(r.imageTier?title('图像版本',r.previewOnly?'预览图':r.imageTier):'')+(published&&r.site==='bsky'?title('发布',day(published)):'')+(r.added?title(r.disk?'收藏':'收录',day(r.added)):'')+
 (!r.disk&&r.site!=='prints'&&!Priority.retired(r)&&r.url?'<div class="itemInfo"><span>画质</span><button class="link" id="upgradePicture">重新查找原图</button></div>':'')+
 (r.site==='local'?'':'<div class="itemInfo"><span>链接</span>'+link(r.url,'查看原帖 '+icon('external',13),'link')+'</div>')+'</div>'+
 '<div class="unit"><div class="proof">'+icon('shield',16)+'筛选依据</div><p>'+esc(r.site==='huaban'?'花瓣平台无AI模糊，无来源追溯。请自行审评。':r.reason)+(r.photoScreen===1&&MediaFilter.current(r)?' · 已通过图片筛选':'')+(r.vision&&r.site!=='huaban'?' · 已通过本机视觉复筛':'')+'</p></div>');
 Vault.bind(r);
 if($('#upgradePicture'))$('#upgradePicture').onclick=()=>upgradePicture(r);
 const img=$('#thumb img');img.onload=()=>swatches(img);img.src=workURL(r);
 $('.artistLink').disabled=!r.author;$('#similar').onclick=()=>Refs.similar(r);$('#thumb').onclick=()=>openView(i);$('#love').onclick=()=>toggleStar(i);$('.artistLink').onclick=()=>choose(page==='stars'?'stars':'gallery','all',r.author);
 $('#newTag').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.value.trim()){
  const value=TagSearch.clean(e.target.value),prior=Vault.lookup(r)?.manual||prefs.tags[r.id]||[];
  if(!value)return;
  if(prior.length>=28)return toast('每幅作品最多添加 28 个标签');
  Vault.tagChange(r,value);$('#newTag')?.focus();
 }};
 $('#notepad').oninput=e=>{Vault.note(r,e.target.value)};
 $$('.tagList [data-tag]').forEach(b=>b.onclick=()=>{const tag=tags[+b.dataset.tag];tagFilter=tagFilter===tag?'':tag;render();$('#scroll').scrollTop=0});
 $$('.tagList [data-delete-tag]').forEach(b=>b.onclick=()=>{const tag=tags[+b.dataset.deleteTag];Vault.tagChange(r,tag,true)});
 $('#palette').onclick=async e=>{if(!e.target.dataset.color)return;const color=e.target.dataset.color;try{await navigator.clipboard.writeText(color);toast('已复制 '+color)}catch{toast(color)}};
}
function startUI(){
 if(!EXT){$('#shell').innerHTML='<div class="exeHint"><img src="brand.png" alt="" width="44" height="44">请双击 ArtMika.exe</div>';return}
 Studio.init();$('#logo').onclick=()=>choose('gallery');
 nav.onclick=e=>{const b=e.target.closest('button');if(b){const key=b.dataset.page;['new','round'].includes(key)?choose('gallery',key):choose(key)}};
 $('#chips').onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.chip==='huaban'&&!huabanEnabled()){if(!busy)Screening.askHuaban(prefs.range,false,true);else toast('请等本轮刷新完成后开启花瓣');return}
  choose('gallery',b.dataset.chip)};
 $('#leftSide').onclick=()=>document.body.classList.toggle(innerWidth<=870?'showSide':'noSide');

 $('#sort').onclick=Studio.sortMenu;
 function setCompact(value){
  if(prefs.compact===value)return;
  prefs.compact=value;savePrefs();
  $('#large').classList.toggle('active',!value);$('#compact').classList.toggle('active',value);
  layout();
 }
 $('#large').onclick=()=>setCompact(false);
 $('#compact').onclick=()=>setCompact(true);
 let resizeTask;$('#size').oninput=e=>{prefs.size=+e.target.value;cancelAnimationFrame(resizeTask);resizeTask=requestAnimationFrame(()=>layout())};$('#size').onchange=savePrefs;
 TopSearch.init();
 $('#sources').onclick=()=>openPanel('range');$('#random').onclick=()=>refresh('random');
 $('#safety').onclick=()=>openPanel('rules');$('#sync').onclick=()=>openPanel('log');
 $('#refresh').onclick=()=>refresh();$('#run').onclick=()=>{manager.close();if(Refs.active&&Refs.online){if($('#prompt').value.trim())Refs.run();else $('#prompt').focus()}else refresh()};
 $('[data-dismiss="manager"]').onclick=()=>manager.close();
 manager.onclick=e=>{if(e.target===manager&&e.clientX<manager.getBoundingClientRect().left)manager.close()};
 TagSearch.init();Dismiss.init();Vault.mount();
 $('#morePlatforms').onclick=()=>PlatformLinks.open(tagFilter&&tagsForCurrent().includes(tagFilter)?tagFilter:'');
 function tagsForCurrent(){const row=shown.find(x=>x.id===selected);return row?tagsFor(row):[]}
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-panel]');if(b)openPanel(b.dataset.panel);
  if(!e.target.closest('#tagMenu,#tags'))$('#tagMenu').hidden=true;
  if(!e.target.closest('#side,#leftSide'))document.body.classList.remove('showSide');

 });
 grid.onclick=e=>{
  const card=e.target.closest('.piece');if(!card||e.target.closest('a'))return;
  const i=+card.dataset.index;if(e.target.closest('.cardDismiss')){Dismiss.open(shown[i]);return}if(e.target.closest('.favorite'))toggleStar(i);else{selectItem(i);if(e.detail===0||matchMedia('(pointer:coarse)').matches)openView(i);else if(e.detail===1)Quick.show(i)}
 };
 grid.ondblclick=e=>{let b=e.target.closest('[data-open]');if(b&&!view.open)openView(+b.dataset.open)};
 document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
  if(e.target.matches('input,textarea,select,[contenteditable]')){if(e.key==='Escape')e.target.blur();return}
  if(e.key==='/'){e.preventDefault();query.focus();return}
  if(e.key==='Escape'){$('#tagMenu').hidden=true;document.body.classList.remove('showSide');return}
  if(e.key.toLowerCase()==='t'&&!e.repeat){Studio.togglePure();return}if(e.key==='?'&&!e.repeat){Studio.help();return}if(!shown.length||page==='filtered')return;
  const i=selectedIndex();
  if(e.key===' '||e.key==='Enter'&&!e.target.closest('button,a')){e.preventDefault();openView(i)}
  else if(e.key.toLowerCase()==='d'&&!e.repeat)Dismiss.open(shown[i]);
  else if(e.key.toLowerCase()==='s'&&!e.repeat)toggleStar(i);
  else if(e.key.startsWith('Arrow')){e.preventDefault();const k=Studio.neighbor(i,e.key);if(k!==i)selectItem(k);galleryLayout?.current?.card.scrollIntoView({block:'nearest'});Quick.show(k)}
 });
 // Move DOM writes outside ResizeObserver's delivery phase. A new scrollbar
 // can otherwise cause a second resize while the first one is being delivered.
 let frame=0;
 new ResizeObserver(()=>{
  if(!frame&&layoutWidth!==grid.clientWidth)frame=requestAnimationFrame(()=>{frame=0;if(layoutWidth!==grid.clientWidth)layout()});
 }).observe(grid);
 render();
 (async()=>{
 let upgraded=false;
 try{await storeDB.open();upgraded=Scope.upgrade();rows=await storeDB.load()}catch(error){storageOK=false;if(Desktop.available)await Desktop.call('startupError',{message:'DB '+error.name+' '+error.message}).catch(()=>{});}
 render();
 if(!Desktop.available)return;
 const mode=await Desktop.call('ready',{items:rows.length,stars:prefs.stars.length,visible:shown.length,ok:storageOK&&!!document.querySelector('#findRef')&&Discovery.sites.length===3&&Scope.plan('ref','白发少女').length===prefs.range.sites.length,storage:storageOK,sites:Discovery.sites.length,scripts:document.scripts.length,scope:Scope.caption()});
 await ArtMika.init();Semantic.init(mode!=='self-test');Sessions.init(mode!=='self-test');
 if(mode!=='self-test'&&storageOK){await Vault.load();render()}
 Screening.init();Personal.init();
 if(upgraded&&storageOK)await savePrefs();
 if(mode==='self-test'){
  try{
   const phase=rows.length?'restore':'write',id='cache-test';
   openPanel('login');
   const oldRange=structuredClone(prefs.range);
   prefs.range={...structuredClone(prefs.range),sites:['x','pinterest','pixiv','bsky'],anonymousEdition:0,safebooruConsent:false};
   Scope.upgrade();
   const migrationOK=JSON.stringify(prefs.range.sites)===JSON.stringify(['bsky','openverse'])&&prefs.range.previousSources.includes('x')&&prefs.range.previousSources.includes('pinterest')&&prefs.autoSessions===false&&prefs.mhsSession===false;
   prefs.range=oldRange;
   if(!migrationOK)throw Error('Anonymous migration regression');
   const browserBefore=JSON.stringify(prefs.siteSessions||{});
   let denied=0;
   for(const payload of [['login',{site:'x'}],['login',{site:'pinterest'}],['login',{site:'artstation'}],['open',{site:'pixiv',url:'https://www.pixiv.net/'}],['checkLogin',{site:'pixiv'}],['collect',{site:'x'}],['openSystemBrowser',{site:'x'}],['get',{url:'https://pbs.twimg.com/media/test.jpg'}]]){try{await Desktop.call(...payload)}catch{denied++}}
   let manualOK=true;for(const site of ['pixiv','xiaohongshu','mihuashi'])manualOK=manualOK&&await Desktop.call('login',{site})===true;
   let live=[];
   if(await Desktop.call('qaAnonymousLive',{})){
    const signal=new AbortController().signal;
    for(const [site,term] of [['safebooru','touhou'],['openverse','japanese landscape drawing']]){
      try{
       const result=await AnonymousSources.read({site,term},signal);
       if(!result.items.length){live.push({site,count:0,ok:false,note:result.note});continue;}
       const item=result.items[0],response=await Desktop.fetch(item.thumb,{signal});
       if(!response.ok){live.push({site,count:result.items.length,ok:false,http:response.status});continue;}
       const bitmap=await createImageBitmap(await response.blob());
       live.push({site,count:result.items.length,ok:bitmap.width>0&&!!item.sourceLink,width:bitmap.width,height:bitmap.height,source:item.sourceLink,license:item.license});
       bitmap.close();
      }catch(e){live.push({site,ok:false,error:e.message});}
    }
    try{
     const artist=ARTISTS.find(a=>a.explicit&&a.did)||ARTISTS.find(a=>a.did);
     const r=await fromBsky({actor:artist.did},signal);
     const item=r.items[0];
     if(!item)live.push({site:'bsky',ok:false,count:0,note:r.note});
     else{const media=await Desktop.fetch(item.thumb,{signal});if(!media.ok)throw Error('HTTP '+media.status);const bmp=await createImageBitmap(await media.blob());live.push({site:'bsky',count:r.items.length,ok:bmp.width>0,width:bmp.width,height:bmp.height,source:item.url});bmp.close();}
    }catch(e){live.push({site:'bsky',ok:false,error:e.message})}
   }
   const handoffOK=denied===8&&manualOK&&browserBefore===JSON.stringify(prefs.siteSessions||{});
   if(!handoffOK)throw Error('Anonymous mode boundary regression');
   if(!rows.length){
    const blob=await (await fetch(PRINTS[0].image)).blob();
    const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    const fingerprint=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
    const work={...PRINTS[0],id,site:'x',url:'https://x.com/mockartist/status/123456',blob,fingerprint,status:'ok',source:'discover:x'};
    await storeDB.put([work]);
    prefs.stars=[id];prefs.notes[id]='素材笔记';prefs.range.styles=['any'];prefs.tags[id]=['构图'];
    await savePrefs();rows=await storeDB.load();
   }
   choose('stars');
   Workspace.inspect(true);
   const img=$('#thumb img');await img.decode();
   const ok=shown.length===1&&shown[0].id===id&&img.src.includes('/images/')&&img.naturalWidth>0&&$('#notepad').value==='素材笔记'&&prefs.tags[id][0]==='构图'&&!!$('.favorite.on');
   Desktop.call('checked',{phase,ok:ok&&handoffOK,anonymousBoundary:handoffOK,migration:migrationOK,live:live,width:img.naturalWidth,height:img.naturalHeight}).catch(()=>{});
  }catch(e){Desktop.call('checked',{ok:false,error:e.message}).catch(()=>{})}
 }
 })();
}
document.addEventListener('DOMContentLoaded',startUI);
