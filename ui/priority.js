'use strict';
// Account identity always comes from a canonical platform profile, never a display name.
const Priority=(()=>{
 const state=()=>prefs.priority??={enabled:true,guest:true,custom:[],off:[],cursor:0,artists:[]};
 const pix=id=>'https://www.pixiv.net/users/'+id;
 const canon=(site,profile)=>AccountKey.of({site,profile});
 const muted=(site,profile)=>AccountKey.blocked({site,profile},prefs.muted);
 const platforms=['pixiv','xiaohongshu','x','bsky','mihuashi'];
 const normalize=a=>{
  const site=a.site||'pixiv',profile=canon(site,a.profile||pix(a.id));
  return {...a,site,profile,id:site==='pixiv'?profile.split('/').pop():profile};
 };
 const preset=[...FEATURED_ARTISTS,...FEATURED_MORE].map(normalize).filter(a=>a.profile);
 const listedArtists=()=>[...state().custom.map(normalize).filter(a=>a.profile),...preset];
 const enabled=a=>!state().off.includes(a.id)&&!muted(a.site,a.profile);
 const active=a=>enabled(a)&&prefs.range.sites.includes(a.site)&&(a.site!=='mihuashi'||prefs.mhsSession===true);
 const count=()=>!state().enabled?'关闭':String(listedArtists().filter(active).length);
 function known(r){
  if(!state().enabled||!platforms.includes(r.site))return false;
  if(r.site==='mihuashi'&&(!prefs.mhsSession||r.signedIn!==true))return false;
  const profile=AccountKey.of(r);
  if(!profile||muted(r.site,profile))return false;
  const match=a=>a.site===r.site&&enabled(a)&&(a.profile===profile||r.site==='bsky'&&r.accountHandle&&a.profile==='https://bsky.app/profile/'+r.accountHandle.toLowerCase());
  return preset.some(match)||state().custom.some(a=>match(normalize(a)));
 }
 const retired=r=>!!SITES[r.site]?.archived;
 const blockedOrigin=r=>!!r.mhsFrom&&muted('mihuashi',r.mhsFrom);
 function evidence(r){
  if(r.site==='artstation')return 'ArtStation 作品页';
  if(!AccountKey.of(r))return '';
  if(r.site==='pinterest')return 'Pinterest · 可定位创作者主页';
  if(r.site==='mihuashi'&&r.artistId)return r.signedIn?'米画师 · 画师公开作品':'米画师 · 游客公开作品';
  if(r.mhsFrom&&r.mhsTarget&&AccountKey.of(r)===r.mhsTarget)return '米画师主页列出的账号';
  return '';
 }
 function account(site,profile,name,from=''){
  if(!prefs.range.sites.includes(site)||muted(site,profile))return null;
  const id=canon(site,profile);
  if(!id)return null;
  const suffix=({pixiv:'/artworks',x:'/media'})[site]||'';
  try{
   const source=parseSource(id+suffix);
   if(source.site!==site)return null;
   return {...source,name:name+' · '+SITES[site].name,id:'discover:'+site,profile:id,exact:id,mhsFrom:from};
  }catch{return null}
 }
 function lead(all){
  const queue=all.filter(s=>s.site==='mihuashi'&&s.discover);
  if(!state().enabled)return queue;
  const cursors=state().cursors??={pixiv:state().cursor||0};
  const eligible=listedArtists().filter(active);
  for(const site of platforms){
   if(!all.some(s=>s.site===site&&s.discover))continue;
   const chosen=eligible.filter(a=>a.site===site);
   if(!chosen.length)continue;
   const n=Math.min(site==='pixiv'?2:1,chosen.length),cursor=Math.max(0,cursors[site]||0);
   for(let i=0;i<n;i++){
    const a=chosen[(cursor+i)%chosen.length],s=account(site,a.profile,'优先 · '+a.name);
    if(s)queue.push({...s,priority:true,artistName:a.name});
   }
   cursors[site]=(cursor+n)%chosen.length;
  }
  return queue;
 }
 function cleanLinks(raw){
  const output=new Set();
  for(const v of raw||[]){
   try{
    const u=new URL(v),site=siteOf(u.hostname);
    if(!site||site==='mihuashi'||!Discovery.sites.includes(site))continue;
    const id=canon(site,v);
    if(id&&!muted(site,id))output.add(id);
   }catch{}
  }
  return [...output].slice(0,14);
 }
 const allowed=a=>a&&a.profile&&!muted('mihuashi',a.profile)&&canon('mihuashi',a.profile)===a.profile&&a.profile.endsWith('/'+a.id);
 const latest=profile=>state().artists.find(a=>a.profile===profile);
 const nameOf=a=>a.name||'米画师 '+a.id;
 const bareName=a=>String(a||'').normalize('NFKC').replace(/^@/,'').trim().toLowerCase();
 function remember(a){
  state().artists=[a,...state().artists.filter(x=>x.profile!==a.profile)].slice(0,80);
 }
 async function capture(batch,source,signal,focus=false){
  if(!state().guest&&!focus||/登录|验证|受限|频繁|请求过多/.test(batch.note||''))return [];
  const byProfile=new Map(),people=[],notes=[];
  for(const r of batch.items){
   if(!r.artistId||Dismiss.skipped(r)||['risk','skip','draft','other'].includes(judge(r)[0]))continue;
   byProfile.set(r.profile,{id:r.artistId,profile:r.profile,name:r.author});
  }
  for(const a of batch.artists||[]){
   if(!allowed(a)||focus&&a.profile!==source.exact)continue;
   if(!byProfile.has(a.profile)&&batch.items.some(it=>it.profile===a.profile))continue;
   byProfile.set(a.profile,a);
  }
  const roster=[...byProfile.values()].filter(allowed);
  // Rotate previously checked artists behind new ones. Keep the number of page reads bounded.
  roster.sort((a,b)=>(latest(a.profile)?.time||0)-(latest(b.profile)?.time||0));
  for(const a of roster.slice(0,focus?1:2)){
   signal.throwIfAborted();
   let owner=a,detail=null;
   if(!focus&&source.url!==a.profile){
    try{
     detail=await fromPage({...source,url:a.profile,discover:false,trust:false},signal);
     const match=detail.artists?.find(x=>x.profile===a.profile&&x.id===a.id);
     if(match)owner=match;
     if(/登录|验证|受限|频繁|请求过多/.test(detail.note||''))notes.push(detail.note);
    }catch(e){signal.throwIfAborted();notes.push(String(e.message||'画师主页读取失败').slice(0,80))}
   }
   const entry={id:a.id,profile:a.profile,name:String(owner.name||a.name||latest(a.profile)?.name||'').slice(0,84),
    links:cleanLinks(owner.externalProfiles),candidates:[],time:Date.now()};
   remember(entry);people.push(entry);
   for(const item of detail?.items||[]){
    if(batch.items.length>=30)break;
    if(item.artistId!==a.id||AccountKey.of(item)!==a.profile||batch.items.some(r=>r.id===item.id))continue;
    batch.items.push(item);
   }
   if(notes.length)break;
  }
  if(people.length)batch.note=[(batch.signedIn?'登录后读取 ':'游客读取 ')+people.length+' 位画师主页，找到 '+people.reduce((n,a)=>n+a.links.length,0)+' 个外站账号',...notes].join(' · ');
  return people;
 }
 function targets(people,focus=false){
  const result=new Map(),fuzzy=new Map(),sites=prefs.range.sites;
  for(const a of people){
   if(!allowed(a))continue;
   let direct=0;
   for(const id of cleanLinks(a.links)){
    const site=siteOf(new URL(id).hostname),source=account(site,id,'米画师 · '+nameOf(a),a.profile);
    if(source){result.set(source.url,source);direct++}
   }
   if(direct||!a.name||/^米画师\s|^\d+$/.test(a.name)||a.name.length<2||a.name.length>50)continue;
   // No confirmed account. Look up a literal name and present matching profiles separately.
   const query=encodeURIComponent(a.name.toWellFormed?.()??a.name);
   const urls={x:'https://x.com/search?q='+query+'&f=media',
    xiaohongshu:'https://www.xiaohongshu.com/search_result?keyword='+query,
    bsky:'https://bsky.app/search?q='+query,artstation:'https://www.artstation.com/search?query='+query,
    pinterest:'https://www.pinterest.com/search/pins/?q='+query,huaban:'https://huaban.com/search?q='+query};
   for(const site of Object.keys(urls).filter(k=>sites.includes(k)).slice(0,focus?4:2)){
    fuzzy.set(urls[site],{site,url:urls[site],term:a.name,discover:true,matchName:a.name,mhsFrom:a.profile,id:'discover:'+site,name:'同名待核对 · '+a.name+' · '+SITES[site].name});
   }
  }
  return [...result.values(),...fuzzy.values()].slice(0,focus?14:4);
 }
 function refine(batch,s){
  if(s.matchName){
   const a=latest(s.mhsFrom),found=new Set();
   for(const r of batch.items){
    if(!a||r.site!==s.site||bareName(r.author)!==bareName(s.matchName)||!AccountKey.of(r)||AccountKey.blocked(r,prefs.muted)||Dismiss.skipped(r)||['risk','skip','draft','other'].includes(judge(r)[0]))continue;
    found.add(AccountKey.of(r));
   }
   if(a)a.candidates=[...new Set([...a.candidates,...found])].slice(0,12);
   if(!batch.note)batch.note=found.size?'发现 '+found.size+' 个同名账号，请在优先画师中核对':'未检索到同名账号';
   batch.items=[];return;
  }
  if(!s.exact)return;
  batch.items=batch.items.filter(r=>r.site===s.site&&(AccountKey.of(r)===s.exact||s.site==='bsky'&&r.accountHandle&&'https://bsky.app/profile/'+r.accountHandle.toLowerCase()===s.exact));
  for(const r of batch.items){
   if(s.priority&&(!r.author||/^pixiv\s*\d+$/i.test(r.author)))r.author=s.artistName;
   if(s.mhsFrom){r.mhsFrom=s.mhsFrom;r.mhsTarget=AccountKey.of(r)}
  }
  if(!batch.items.length&&!batch.note)batch.note='未读到与目标账号一致的公开配图';
 }
 function manual(profile){
  const s=account('mihuashi',profile,'米画师 · 指定画师');
  if(!s)throw Error('请检查画师是否已屏蔽，并在范围里启用米画师');
  return s;
 }
 function order(ids,rows,fresh){
  const byId=new Map(rows.map(r=>[r.id,r]));
  const score=r=>(fresh.has(r.id)?8:0)+(Quality.role(r)?4:0)+(known(r)?2:r.mhsFrom?1:0);
  return ids.sort((a,b)=>score(byId.get(b))-score(byId.get(a)));
 }
 function accounts(list){
  return cleanLinks(list).map(v=>link(v,esc(SITES[siteOf(new URL(v).hostname)].name)+' '+icon('external',11),'link')).join('　');
 }
 function trace(a){
  return '<div class="traceRow"><div><b>'+link(a.profile,esc(nameOf(a))+' '+icon('external',12))+'</b><small>米画师 ID '+esc(a.id)+'</small><p>'+
    (a.links.length?'主页外链　'+accounts(a.links):'暂无公开外链')+
    (a.candidates.length?'<br>同名待核对　'+accounts(a.candidates):'')+'</p></div>'+
    '<button type="button" class="link" data-follow="'+esc(a.profile)+'">定向找图</button></div>';
 }
 function detail(r){
  const id=AccountKey.of(r);
  if(r.site==='mihuashi'&&id){
   const a=latest(id)||{id:r.artistId||id.split('/').pop(),name:r.author,profile:id,links:[],candidates:[]};
   return '<div class="unit traceDetail">'+trace(a)+'</div>';
  }
  return id?'<div class="traceDetail">'+link(id,(known(r)?'优先画师':'画师主页')+' '+icon('external',12),'link')+
   (r.mhsFrom&&canon('mihuashi',r.mhsFrom)===r.mhsFrom?'　'+link(r.mhsFrom,'米画师出处','link'):'')+'</div>':'';
 }
 function panelHTML(){
  const settings=state(),recent=settings.artists.filter(allowed),all=listedArtists();
  const check=(key,on,label)=>'<input type="checkbox" aria-label="'+esc(label)+'" data-priority="'+key+'" '+(on?'checked ':'')+(busy?'disabled':'')+'>';
  const mode=(key,title,desc)=>'<label class="row"><div><b>'+title+'</b><p>'+desc+'</p></div>'+check(key,settings[key],title)+'</label>';
  return '<section class="priorityPane">'+
    mode('guest','米画师 · 跨站找画师','一键刷新先取公开配图和 ID，每轮选最多两位查看主页。仅在选中平台追踪外链，同名候选不进入图库。')+
    (recent.length?'<details open><summary>最近发现的画师 · '+recent.length+'</summary><div class="traceList">'+recent.map(trace).join('')+'</div></details>':'')+
    mode('enabled','优先刷新知名画师','按账号轮换，自动放宽画风和手绘声明。米画师需确认已登录。AI 生成标记、未完成和屏蔽规则仍生效。')+
    '<div class="priorityAdd"><input type="text" id="priorityID" maxlength="220" placeholder="粘贴五站画师主页或输入 pixiv 数字 ID"><button type="button" id="priorityAdd">添加画师</button></div>'+
    platforms.map(site=>{
     const entries=all.filter(a=>a.site===site);
     const hint=!prefs.range.sites.includes(site)?'未选平台':site==='mihuashi'&&!prefs.mhsSession?'等待登录':entries.filter(enabled).length+' 个账号';
     return '<details class="artistGroup" open><summary>'+esc(SITES[site].name)+' · '+hint+'</summary><div class="priorityGrid">'+entries.map(a=>{
      const own=!a.source,blocked=muted(site,a.profile);
      const caption=site==='pixiv'?a.style+' · '+a.id:a.style;
      return '<div class="priorityTile"><div><b>'+link(a.profile,esc(a.name)+' '+icon('external',11))+'</b><small>'+esc(blocked?'已屏蔽':caption)+'</small></div>'+
       (own?'<button class="link" data-unpin="'+esc(a.id)+'" type="button">移除</button>':check(esc(a.id),!settings.off.includes(a.id),a.name))+'</div>';
     }).join('')+'</div></details>';
    }).join('')+'</section>';
 }
 function add(){
  if(busy)return;
  const raw=$('#priorityID').value.trim();
  const url=/^[1-9]\d{0,14}$/.test(raw)?pix(raw):raw;
  const site=platforms.find(k=>canon(k,url));
  if(!site)return toast('请输入上方五个平台的画师主页，或 pixiv 数字 ID');
  let profile=canon(site,url);
  if(site==='bsky'){
   const actor=ARTISTS.find(a=>profile.endsWith('/'+a.handle));
   if(actor)profile='https://bsky.app/profile/'+actor.did;
  }
  const a=normalize({site,profile,name:SITES[site].name+' '+profile.split('/').pop(),style:'自己添加'});
  if(muted(site,profile))return toast('这位画师已屏蔽，请先在「隐藏与屏蔽」中恢复');
  if(!listedArtists().some(x=>x.profile===profile)){
   if(state().custom.length>=100)return toast('已添加 100 位，请先移除不需要的画师');
   state().custom.unshift(a);
  }
  state().off=state().off.filter(x=>x!==a.id);state().enabled=true;
  (state().cursors??={})[site]=Math.max(0,listedArtists().filter(x=>x.site===site&&enabled(x)).findIndex(x=>x.profile===profile));
  panelSaved();toast(!prefs.range.sites.includes(site)?'已添加，请在范围里启用该站':site==='mihuashi'&&!prefs.mhsSession?'已添加，请先登录米画师':'下次优先读取该画师');
 }
 panel.addEventListener('change',e=>{
  const key=e.target.dataset.priority;if(!key||busy)return;
  const on=e.target.checked;
  if(['enabled','guest'].includes(key))state()[key]=on;
  else if(listedArtists().some(a=>a.id===key)){
   state().off=state().off.filter(id=>id!==key);
   if(!on)state().off.push(key);
  }
  state().cursor=0;state().cursors={};panelSaved();
 });
 panel.addEventListener('keydown',e=>{if(e.target.id==='priorityID'&&e.key==='Enter'){e.preventDefault();add()}});
 document.addEventListener('click',e=>{
  const btn=e.target.closest('#priorityAdd,[data-unpin],[data-follow]');if(!btn)return;
  if(busy)return toast('请等待本轮完成，或先停止刷新');
  if(btn.id==='priorityAdd')return add();
  if(btn.dataset.unpin){state().custom=state().custom.filter(x=>x.id!==btn.dataset.unpin);state().cursor=0;state().cursors={};panelSaved();return}
  if(btn.dataset.follow)refresh('artist',btn.dataset.follow);
 });
 return {known,cleanLinks,retired,evidence,blockedOrigin,lead,targets,manual,capture,refine,order,count,detail,panel:panelHTML};
})();
