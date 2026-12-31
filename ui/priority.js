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
 const badgeKeys=['mhsVerified','mhsFeatured','mhsResident'];
 function copyBadges(to,from){
  if(!to.profile||to.profile!==from?.profile)return;
  for(const key of badgeKeys)if(from[key]===true)to[key]=true;
 }
 const badgeRank=r=>r.mhsVerified===true||r.mhsFeatured===true?3:r.mhsResident===true?2:0;
 function finished(r){
  if(r.finishState==='draft'||Quality.unfinished(r))return false;
  const text=[r.title,...(Array.isArray(r.hashtags)?r.hashtags:[]),r.text].join(' ');
  if(/未完成|未完稿|没画完|未上色|半成品|草稿阶段|未定稿|未精修|绘制中|还在画|待完稿|未交稿|not finished|\bwip\b/i.test(text))return false;
  return r.finishState==='finished'||/完整成稿|完稿|定稿|精修完成|精细成稿|精细立绘|成品(?:展示|图)|完成(?:稿|图|作品)|最终(?:稿|成品|版)|已完成|仕上げました|完成イラスト|완성작|\b(?:fully rendered|finished (?:piece|artwork|illustration)|final (?:illustration|render|artwork))\b/i.test(text);
 }
 function mhsRank(r){
  if(r?.site!=='mihuashi'||!r.artistId||!AccountKey.of(r)?.endsWith('/'+r.artistId))return 0;
  return badgeRank(r)||(finished(r)?1:0);
 }
 function mhsLabel(r){
  const rank=mhsRank(r);
  return rank===3?(r.mhsFeatured?'优选画师':'认证画师'):rank===2?'入驻画师':rank===1?'完稿线索':'';
 }
 function mhsScore(r){
  const rank=mhsRank(r);
  return rank*2+Number(rank>=2&&finished(r));
 }
 function evidence(r){
  if(r.site==='artstation')return 'ArtStation 作品页';
  if(!AccountKey.of(r))return '';
  if(r.site==='pinterest')return 'Pinterest · 可定位创作者主页';
  if(r.site==='mihuashi'&&r.artistId)return '米画师 · '+(mhsLabel(r)||(r.signedIn?'画师公开作品':'游客公开作品'));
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
    if(!site||site==='mihuashi'||site==='huaban'||!Discovery.sites.includes(site))continue;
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
  const byProfile=new Map(),people=[],notes=[],completed=new Map();
  for(const r of batch.items){
   if(!r.artistId||Dismiss.skipped(r)||['risk','skip','draft','other'].includes(judge(r)[0]))continue;
   const person=byProfile.get(r.profile)||{id:r.artistId,profile:r.profile,name:r.author};
   copyBadges(person,r);
   byProfile.set(r.profile,person);
   if(finished(r))completed.set(r.profile,(completed.get(r.profile)||0)+1);
  }
  for(const a of batch.artists||[]){
   if(!allowed(a)||focus&&a.profile!==source.exact)continue;
   if(!byProfile.has(a.profile)&&batch.items.some(it=>it.profile===a.profile))continue;
   copyBadges(a,byProfile.get(a.profile));
   byProfile.set(a.profile,a);
  }
  const roster=[...byProfile.values()].filter(allowed);
  // Give artist badges and completed work priority within the same two-page budget.
  roster.sort((a,b)=>badgeRank(b)-badgeRank(a)||(completed.get(b.profile)||0)-(completed.get(a.profile)||0)||
    (latest(a.profile)?.time||0)-(latest(b.profile)?.time||0));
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
   copyBadges(entry,a);copyBadges(entry,owner);
   for(const item of detail?.items||[]){
    if(item.artistId===a.id&&AccountKey.of(item)===a.profile)copyBadges(entry,item);
   }
   remember(entry);people.push(entry);
   for(const item of detail?.items||[]){
    if(batch.items.length>=30)break;
    if(item.artistId!==a.id||AccountKey.of(item)!==a.profile||batch.items.some(r=>r.id===item.id))continue;
    batch.items.push(item);
   }
   for(const item of batch.items)if(item.artistId===a.id)copyBadges(item,entry);
   if(notes.length)break;
  }
  if(people.length){
   prioritizeMhs(batch);
   batch.note=[(batch.signedIn?'登录后读取 ':'游客读取 ')+people.length+' 位画师主页，找到 '+people.reduce((n,a)=>n+a.links.length,0)+' 个外站账号',...notes].join(' · ');
  }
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
    pinterest:'https://www.pinterest.com/search/pins/?q='+query};
   for(const site of Object.keys(urls).filter(k=>sites.includes(k)).slice(0,focus?4:2)){
    fuzzy.set(urls[site],{site,url:urls[site],term:a.name,discover:true,matchName:a.name,mhsFrom:a.profile,id:'discover:'+site,name:'同名待核对 · '+a.name+' · '+SITES[site].name});
   }
  }
  return [...result.values(),...fuzzy.values()].slice(0,focus?14:4);
 }
 function prioritizeMhs(batch){
  const artists=new Map((batch.artists||[]).map(a=>[a.profile,a])),scores=new Map();
  for(const row of batch.items){
   const artist=artists.get(row.profile);
   if(artist&&artist.id===row.artistId)copyBadges(row,artist);
   scores.set(row,mhsScore(row));
  }
  batch.items.sort((a,b)=>scores.get(b)-scores.get(a));
 }
 function refine(batch,s){
  if(s.site==='mihuashi')prioritizeMhs(batch);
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
  // Score once per item, preserving freshness, character and named-artist tiers.
  const scores=new Map();
  for(const id of ids){
   const r=byId.get(id);
   const base=(fresh.has(id)?8:0)+(Quality.role(r)?4:0)+(known(r)?2:r.mhsFrom?1:0);
   const tie=Scope.styleBias(r)*2+(AccountKey.of(r)?1:0)+(Scope.popularPixiv(r)?2:0);
   scores.set(id,(base*8+mhsScore(r))*8+tie);
  }
  return ids.sort((a,b)=>scores.get(b)-scores.get(a));
 }
 function accounts(list){
  return cleanLinks(list).map(v=>link(v,esc(SITES[siteOf(new URL(v).hostname)].name)+' '+icon('external',11),'link')).join('　');
 }
 function trace(a){
  const badge=mhsLabel({...a,site:'mihuashi',artistId:a.id});
  return '<div class="traceRow"><div><b>'+link(a.profile,esc(nameOf(a))+' '+icon('external',12))+'</b><small>米画师 ID '+esc(a.id)+(badge?' · '+badge:'')+'</small><p>'+
    (a.links.length?'主页外链　'+accounts(a.links):'暂无公开外链')+
    (a.candidates.length?'<br>同名待核对　'+accounts(a.candidates):'')+'</p></div>'+
    '<button type="button" class="link" data-follow="'+esc(a.profile)+'">定向找图</button></div>';
 }
 function detail(r){
  if(r.site==='huaban')return '';
  const id=AccountKey.of(r);
  if(r.site==='mihuashi'&&id){
   const a={id:r.artistId||id.split('/').pop(),name:r.author,profile:id,links:[],candidates:[],...latest(id)};
   copyBadges(a,r);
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
    mode('guest','米画师 · 跨站找画师','优先有认证、优选或入驻标识的画师及有完稿线索的作品。每轮最多查看两位画师的公开主页，仅在选中的平台跟进外链。')+
    (recent.length?'<details open><summary>最近发现的画师 · '+recent.length+'</summary><div class="traceList">'+recent.map(trace).join('')+'</div></details>':'')+
    mode('enabled','优先刷新知名画师','按账号轮换，自动放宽画风和手绘声明。米画师需确认已登录。仍检查摄影、日记、周边、书刊、未完成作品及 AI 生成标记。')+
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
 return {known,mhsRank,mhsLabel,cleanLinks,retired,evidence,blockedOrigin,lead,targets,manual,capture,refine,order,count,detail,panel:panelHTML};
})();
