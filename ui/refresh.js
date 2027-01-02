'use strict';
// Spread new pictures over different artists, then surface older results.
// Fingerprints follow the image even if a repost or signed URL has a new id.
function arrangeDiscovery(ids,index,fresh){
 const shuffle=items=>{
  for(let i=items.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1));
   [items[i],items[j]]=[items[j],items[i]];
  }
  return items;
 };
 function weave(matches){
  const groups=new Map(),out=[];
  for(const id of shuffle(matches)){
   const row=index.get(id),key=row.profile||row.site+':'+row.author;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(id);
  }
  let active=shuffle([...groups.values()]);
  while(active.length){
   for(const bucket of active)out.push(bucket.pop());
   active=active.filter(bucket=>bucket.length);
  }
  return out;
 }
 return [...weave(ids.filter(id=>fresh.has(id))),...weave(ids.filter(id=>!fresh.has(id)))];
}
function discoveryHistory(list){
 const history=new Set(prefs.seenPrints||[]);
 for(const row of list){
  if(row.status!=='ok'||!row.fingerprint)continue;
  const key=row.fingerprint.slice(0,24);
  history.delete(key);history.add(key);
 }
 return history;
}
function recheckGroups(pool=rows){
 const bySite=new Map();
 const enabled=new Set(prefs.range.sites);
 const active=new Set([...subscriptions().map(s=>s.id),...Discovery.sites.map(s=>'discover:'+s)]);
 for(const item of pool){
  if(item.clearedReason||Priority.retired(item)||!enabled.has(item.site)||!active.has(item.source)||!item.image||Dismiss.reason(item))continue;
  const retryCache=item.status==='ok'&&item.screenRetry&&MediaFilter.pending(item);
  if(!retryCache&&!['unknown','style','vision','risk','failed','other','draft'].includes(item.status))continue;
  if(item.status==='risk'&&!canRecheckRisk(item))continue;
  if(item.status==='vision'&&(!Scope.relaxed(item)||/^可能不是绘画/.test(item.reason||''))&&
     (typeof Screening==='undefined'||Screening.on||/^可能不是绘画/.test(item.reason||'')))continue;
  if(item.status==='failed'&&!item.retryReview)continue;
  if(judge(item)[0]!=='ok')continue;
  if(!bySite.has(item.site))bySite.set(item.site,{site:item.site,name:SITES[item.site].name+' · 重新筛选',review:[]});
  bySite.get(item.site).review.push({...item});
 }
 return [...bySite.values()];
}
// Reconsider a few old metadata-only rejects after new work, without
// contacting extra platforms or requesting full originals in the background.
function oldPreviews(planned){
 const enabled=new Set(planned.filter(s=>!s.review&&!Sessions.skipReason(s.site)).map(s=>s.site));
 const prior=rows.filter(r=>enabled.has(r.site)&&(r.status==='style'||r.status==='unknown'));
 if(!prior.length)return [];
 const groups=recheckGroups(prior),out=new Map();
 const pending=groups.map(source=>({source,rows:source.review.filter(r=>r.needsReview)})).filter(g=>g.rows.length);
 let remaining=16;
 function take(source,review){
  if(!review.length)return;
  if(!out.has(source.site))out.set(source.site,{...source,legacy:true,review:[]});
  out.get(source.site).review.push(...review);remaining-=review.length;
 }
 // Spread restarts across sites. A lone site can use all 16 slots. Rotate
 // excess sites between rounds instead of stranding the last ones.
 if(pending.length){
  const offset=(Number(prefs.reviewOffset)||0)%pending.length;
  const turn=pending.slice(offset).concat(pending.slice(0,offset));
  for(let i=0;remaining&&turn.some(g=>g.rows.length>i);i++){
   for(const g of turn)if(remaining&&g.rows[i])take(g.source,[g.rows[i]]);
  }
  prefs.reviewOffset=(offset+1)%pending.length;
 }
 for(const source of groups){
  if(!remaining||out.size>=3)break;
  if(!out.has(source.site))take(source,source.review.slice(0,1));
 }
 return [...out.values()];
}
async function refresh(kind='daily',phrase='',supply=null) {
 if(kind==='personal'){
  if(busy||!EXT||manager.open||!supply?.active()||!supply.sources.length)return null;
  return refreshRound(kind,'',supply.sources,null,false,{},supply);
 }
 if(busy&&typeof PersonalSupply!=='undefined'&&PersonalSupply.pending){
  await PersonalSupply.stop();
  if(busy)return null;
 }
 if(!busy&&EXT&&typeof ArtFocus!=='undefined'){
  try{
   const pin=kind==='daily'&&ArtFocus.current();
   if(pin){
    const focus=ArtFocus.target(pin);
    return refreshRound('focus',pin.label,focus.tasks,null,false,{focus});
   }
   if(kind==='ref'&&Refs.study){
    const tasks=Discovery.sources(prefs.range.sites,phrase,0,'any',true)
     .map(r=>({...r,styleRequest:'any',topic:phrase}));
    return refreshRound(kind,phrase,tasks);
   }
  }catch(e){toast(e.message);return null}
 }
 if(busy||!EXT||!['daily','artist'].includes(kind))return refreshRound(kind,phrase);
 let all,lead;
 try{
  all=kind==='daily'?Scope.plan(kind,phrase):[];
  lead=[];if(kind==='artist'){toast('该平台仅手动浏览，自动刷图已改为匿名图源');return null;}
 }catch(e){toast(e.message);return null}
 if(!lead.length)return refreshRound(kind,phrase,all);
 const vision={};
 const first=await refreshRound(kind,phrase,lead,null,true,vision);
 if(!first)return null;
 const covered=s=>lead.includes(s)||lead.some(t=>t.priority&&t.site===s.site&&(t.url===s.url||t.actor&&t.actor===s.actor));
 const next=Priority.targets(first.people,kind==='artist').filter(s=>!covered(s));
 const queue=[...next,...all.filter(s=>!covered(s)&&!next.some(t=>t.url===s.url))];
 if(!queue.length&&kind==='daily'&&rows.length)queue.push(...oldPreviews(all));
 return queue.length?refreshRound(kind,phrase,queue,first,false,vision):first;
}
// Exact duplicate source descriptions can share the page/API read. Exclude only
// the display label/record ID; keep all query, trust and scope fields distinct.
function refreshSourceReads(){
 const completed=new Map();
 return async function read(source,reader,signal){
  const key=JSON.stringify(Object.keys(source).filter(k=>k!=='name'&&k!=='id').sort().map(k=>[k,source[k]]));
  let task=completed.get(key);
  if(!task){
   task=Promise.resolve().then(()=>reader(source,signal));
   completed.set(key,task);
   task.catch(()=>{if(completed.get(key)===task)completed.delete(key)});
  }
  // Consumers refine and mutate their metadata; never share mutable rows.
  const result=await task;
  signal.throwIfAborted();
  if(result.artGate||!result.items?.length)completed.delete(key);
  return structuredClone(result);
 };
}
async function refreshRound(kind,phrase,planned,first=null,leading=false,vision={},supply=null) {
 if(kind==='personal'&&!supply)return null;
 if (busy) {
  if (controller) {
   progress='正在取消…';
   controller.abort();
   updateStatus();
  }
  return;
 }
 if(!EXT){openPanel('log');return null}
 const startedInRefs=Refs.active,lookupOnly=kind==='ref'||kind==='search'||!!supply;
 let stay=true;
 function showRound(){
  if(startedInRefs&&Refs.active)Refs.close();
  if(!Refs.active&&page!=='stars'){
   TopSearch.clear();stay=false;page='gallery';chip='round';query.value='';sideAuthor='';tagFilter='';selected='';$('#scroll').scrollTop=0;
  }
 }
 function emptyFocus(){
  // Keep existing gallery items, not the old selection, when no result
  // matched this IP or character. Cancellation leaves both intact.
  prefs.roundIds=[];prefs.newIds=[];prefs.lastRoundKept=false;showRound();
 }
 let sources;try{sources=planned||(kind==='review'?recheckGroups(listed(true,'filtered',false,true)):Scope.plan(kind,phrase))}catch(e){toast(e.message);return null}
 // Apply even to saved subscriptions, artist redirects and manual retries.
 sources=sources.filter(s=>AnonymousSources.isAuto(s.site)&&prefs.range.sites.includes(s.site));
 if (!sources.length) {
  if(kind==='review'){toast('没有符合新规则的待复查作品');return}
  if (!manager.open) openPanel('feeds');
  toast('请先启用画师或添加订阅页面');
  return;
 }
 if(kind==='daily'&&!leading&&rows.length&&!sources.some(s=>s.legacy))sources=sources.concat(oldPreviews(sources.concat(first?.log||[])));
 if (manager.open) manager.close();
 const log=sources.map(({name,site,discover,url,topic,styleRequest})=>({name,site,discover:!!discover,url,topic,styleRequest,error:'',note:'',read:0,admitted:0,failed:0,excluded:0,blocked:0,repeated:0}));
 const combined=first?[...first.log,...log]:log;
 // A stage may contain only one site even in an all-platform refresh.
 // Only a deliberate one-site scope (or a manually opened artist) is a retry.
 const stops=vision.stops||=new Map();
 const single=['daily','focus','random','ref','subscriptions'].includes(kind)&&prefs.range.sites.length===1?
  prefs.range.sites[0]:kind==='artist'&&leading?'mihuashi':supply?.retrySite;
 const skip=source=>source.review&&!source.legacy?'':stops.get(source.site)||
  (source.site===single?'':Sessions.skipReason(source.site));
 const markSkipped=(entry,reason)=>{
  entry.skipped=true;entry.done=true;entry.error='已跳过 · '+reason;
 };
 const eligible=sources.filter((source,i)=>{
  const reason=skip(source);
  if(reason)markSkipped(log[i],reason);
  return !reason;
 });
 if(!eligible.length){
  const result=first?{...first,log:combined}:{ids:[],added:[],people:[],log:combined,kind,throttled:[]};
  if(!leading&&!supply){
   prefs.log=combined;prefs.lastKind=kind;prefs.last=Date.now();
   prefs.success=combined.filter(r=>!r.error&&r.read).length;
   prefs.lastRoundKept=!!(!lookupOnly&&!result.ids.length&&prefs.roundIds.length);
   if(kind==='focus'){emptyFocus();render()}else renderRound();
   savePrefs();
   toast((kind==='focus'?'定向刷新暂无结果':result.ids.length?'保留优先画师结果':'已保留原有画廊')+' · 受限平台已跳过，可到「平台登录」复查');
  }
  if(supply)result.error='来源暂时受限，可到「平台登录」复查';
  return result;
 }
 busy=true;
 controller=supply?.controller||new AbortController();
 const {signal}=controller;
 const people=[];
 const meter=$('#meter div');
 const setProgress=(label,pct)=>{
  if (signal.aborted||supply) return;
  progress=(kind==='focus'?'定向 · '+phrase+' · ':leading?'优先画师 · ':first?'跨站刷新 · ':'')+label;
  meter.style.width=Math.round(pct)+'%';
  updateStatus();
 };
 const message=e=>e?.name==='TimeoutError'?'连接超时，请稍后重试':
  /failed to fetch|networkerror|load failed/i.test(e?.message)?'无法连接，请检查网络或平台登录状态':String(e?.message||'读取失败').slice(0,120);
 let result='',response=null;
 const recordRun=kept=>{
  if(supply)return;
  prefs.log=combined;prefs.lastKind=kind;prefs.last=Date.now();
  prefs.success=combined.filter(r=>!r.error&&r.read).length;
  prefs.lastRoundKept=!!(!lookupOnly&&kept&&prefs.roundIds.length);
 };
 const run={kind,log:combined};
 const sourceReads=refreshSourceReads(),startedAt=vision.startedAt??=performance.now();
 if(!first&&!supply)delete prefs.refreshPerf;
 try {
  if(!supply){
   latestRun=run;
   if(typeof roundPreview==='function')run.preview=roundPreview(kind,signal);
   renderRound();
  }
  setProgress('正在打开平台来源',1);
  signal.throwIfAborted();
  let model='';
  if (prefs.vision&&eligible.some(s=>s.site!=='huaban')) {
   setProgress('正在检查本机视觉模型',1);
   try {
    // The two stages of one daily refresh use the same verified local model.
    const requested=prefs.vision;
    if(vision.name!==requested){
     vision.model=await checkVision(requested,signal);
     vision.name=requested;
    }
    model=vision.model;
   }
   catch (e) {
    signal.throwIfAborted();
    const error='视觉复筛未就绪 · '+message(e);
    if(eligible.some(s=>s.site==='huaban')){
     sources.forEach((s,i)=>{if(!log[i].skipped&&s.site!=='huaban')log[i].error=error});
    }else{
     log.forEach(r=>{if(!r.skipped){r.done=true;r.error=error}});
     if(supply)return {ids:[],added:[],log,error};
     recordRun(true);if(kind==='focus')emptyFocus();savePrefs();result=error;return;
    }
   }
  }
  signal.throwIfAborted();
  let finished=0,done=0,lastDraw=0;
  const batches=[],throttled=new Set(first?.throttled||[]);
  const queued=new Map(),old=new Map(rows.map(r=>[r.id,r])),order=sources.map(()=>[]);
  const priorIds=new Set(first?.ids),priorAdded=new Set(first?.added);
  // The priority and cross-platform stages belong to one refresh. Reuse
  // completed image analysis between them, never a failed request or a post
  // decision. Raw image blobs remain bounded to the current stage.
  const changes=new Map(),currentResults=new Set();
  const memo={images:new Map(),metrics:vision.metrics||=new Map()};
  // Background replenishment only needs a small batch of unseen pictures.
  // Repeated cards must still honor new explicit warnings about an old work.
  const available=supply?new Set(Array.isArray(prefs.personalSeen)?prefs.personalSeen:[]):null;
  const quota=supply?Math.ceil(18/eligible.length):0;
  if(supply)for(const row of rows){
   if(row.status==='ok'&&!row.disk&&prefs.range.sites.includes(row.site)&&!hidden(row))available.add(row.fingerprint||row.id);
  }
  const processing=(force=false)=>{
   if(signal.aborted||supply)return;
   const now=Date.now();
   if(!force&&now-lastDraw<100)return;
   lastDraw=now;
   const reading=finished<eligible.length;
   const label=(reading?'读取 '+finished+' / '+eligible.length+' · ':'')+
    (model?'复筛 ':'筛选 ')+done+(reading?' 幅':' / '+queued.size);
   setProgress(label,reading?2+38*finished/eligible.length:40+55*done/Math.max(queued.size,1));
  };
  setProgress('正在读取 0 / '+eligible.length,2);
  const read=async ({source,index})=>{
   if (signal.aborted) return;
   const entry=log[index],readStart=performance.now();
   try {
    if(entry.error)return;
    const reason=skip(source);
    if(reason){markSkipped(entry,reason);return}
    if(throttled.has(source.site))throw Error('原站请求过多，已暂停本轮的后续读取');
    const reader=source.site==='bsky'?(source.discover?Discovery.searchBsky:fromBsky):AnonymousSources.read;
    const batch=source.review?{items:source.review,note:'按新规则复查旧记录'}:await sourceReads(source,reader,signal);
    if(batch.artGate)stops.set(source.site,batch.artGate);
    if(!source.review){
     Priority.refine(batch,source);
     if(leading&&source.site==='mihuashi'&&!source.priority)people.push(...await Priority.capture(batch,source,signal,kind==='artist'));
    }
    entry.read=batch.items.length;entry.note=batch.note||'';
    if (!entry.read && /登录|验证|超时|失败|权限|受限/.test(entry.note)) {
     entry.error=entry.note;entry.note='';
    }
    batches[index]=batch.items;
   } catch(e){entry.error=message(e);if(e.artGate)stops.set(source.site,e.artGate)}
   finally{
    if(/429|请求过多|操作频繁|过于频繁/.test(entry.error||entry.note))throttled.add(source.site);
    entry.sourceMs=Math.round(performance.now()-readStart);entry.done=true;finished++;
    if(!supply&&!signal.aborted){renderRound();if(finished<eligible.length)processing(true)}
   }
  };
  const screen=async ({item,index,status})=>{
   if (signal.aborted) return;
   const previous=old.get(item.id),entry=log[index],screenStart=performance.now(),trace={};
   try {
    if(supply){
     if(!previous&&entry.supplied>=quota)return;
     if(previous?.status==='ok'&&available.has(previous.fingerprint||previous.id)&&!['risk','skip','draft','other'].includes(status)&&
        (!model||item.site==='huaban'||previous.vision===model)&&MediaFilter.current(previous)&&previous.screenVersion===MediaFilter.stamp(item)){
      entry.repeated++;return;
     }
    }
    // Signed CDN links change. Keep past rejections tied to the post, not its URL.
    if (status!=='skip' && ((previous?.status==='risk'&&!canRecheckRisk(previous)) || (previous?.status==='vision'&&item.site!=='huaban' && model && previous.vision===model && status!=='risk'&&
       (typeof Screening==='undefined'||Screening.on||/^可能不是绘画/.test(previous.reason||''))))){
     entry.blocked++;
     return;
    }
    const next=await inspect(item,previous,model,signal,memo,kind==='review',trace);
    if(signal.aborted)return;
    if((next.status==='skip'||next.status==='other')&&previous?.status==='ok'&&(prefs.stars.includes(item.id)||prefs.boards?.some(b=>b.ids.includes(item.id)))){
     // Do not delete an existing collection or reference-board copy on a new rating.
     // It stays hidden from all discovery surfaces.
     changes.set(item.id,{...previous,contentHold:next.reason||'已跳过敏感内容'});entry.blocked++;return;
    }
    if(vision.focus&&next.status==='ok'&&!vision.focus.matches(next)){
     entry.excluded++;return;
    }
    if(next.status==='draft'&&previous?.status==='ok'&&(prefs.stars.includes(item.id)||(prefs.boards||[]).some(b=>b.ids.includes(item.id)))){
     changes.set(item.id,{...previous,finishState:'draft'});entry.blocked++;return;
    }
    if (next.status==='failed') {
     if(kind==='review'||item.needsReview)next.retryReview=true;
     entry.failed++;
     if (!entry.note) entry.note=next.reason;
     if(previous?.blob||previous?.cacheFile)return;
    } else if (next.status==='ok'&&!hidden(next)){
     if(supply){
      const key=next.fingerprint||next.id;
      if(available.has(key)||entry.supplied>=quota){entry.repeated++;return}
      available.add(key);
      entry.supplied=(entry.supplied||0)+1;
     }
     delete next.retryReview;currentResults.add(next.id);
     // Rendering a thumbnail is optional and must never break the catalog commit.
     try{run.preview?.add(next)}catch{}
    }
    else if(next.status==='ok'&&Dismiss.reason(next))entry.blocked++;
    else if(next.status==='style'||next.status==='ok')entry.excluded++;
    else{
     entry.blocked++;
     // A partial card with no author/process data does not invalidate an
     // existing, documented copy. Positive risk flags still supersede it.
     if(next.status==='unknown'&&previous?.status==='ok'&&next.image===previous.image&&
        !/转载/.test(next.reason)&&(!next.profile||next.profile===previous.profile))return;
    }
    changes.set(item.id,next);
   } catch(e) {
    if(!signal.aborted){entry.failed++; if(!entry.note)entry.note=message(e)}
   } finally {entry.screenMs=(entry.screenMs||0)+Math.round(performance.now()-screenStart);entry.previewMs=(entry.previewMs||0)+(trace.previewMs||0);entry.filterMs=(entry.filterMs||0)+(trace.filterMs||0);done++;processing()}
  };
  // All sites share the same four image workers. Rotate ready batches so a
  // large subscription cannot hold up the first pictures from a new site.
  const pending=[],workers=[];
  let free=4;
  async function worker(){
   free--;
   try{
    while(pending.length&&!signal.aborted){
     const batch=pending.shift(),job=batch.pop();
     if(batch.length)pending.push(batch);
     await screen(job);
    }
   }finally{free++}
  }
  const trusted=prefs.feeds.filter(f=>f.enabled&&f.trust);
  const actors=new Map(trusted.filter(f=>f.actor).map(f=>['https://bsky.app/profile/'+f.actor,f.actor]));
  const trustedBySite=new Map(),trustedMatches=new Map();
  for(const feed of trusted){
   if(!trustedBySite.has(feed.site))trustedBySite.set(feed.site,[]);
   trustedBySite.get(feed.site).push(feed);
  }
  function trustedFeed(item){
   const feeds=trustedBySite.get(item.site);
   if(!feeds)return;
   const key=item.site+'|'+item.profile;
   if(!trustedMatches.has(key))trustedMatches.set(key,feeds.find(f=>profileMatches(f.url,item.profile,item.site)));
   return trustedMatches.get(key);
  }
  const weight={skip:6,risk:5,draft:4,other:3,ok:2,unknown:1};
  // Post IDs are site URLs (Bluesky adds a picture index). Resolve all
  // overlapping pages of one site in plan order before inspecting its images.
  function schedule(group){
   if(signal.aborted)return;
   const jobs=new Map();
   for(const {source,index} of group){
    for(const item of batches[index]||[]){
     if(!source.review)item.source=source.id;
     if(item.site==='bsky'){
      if(actors.has(item.profile)){item.trusted=true;item.source=actors.get(item.profile)}
     }else if(item.profile){
      const feed=trustedFeed(item);
      if(feed){item.source=feed.id;item.trusted=true}
     }
     if(!item.id||item.site!==source.site||Priority.retired(item)||Priority.blockedOrigin(item)||AccountKey.blocked(item,prefs.muted)||Dismiss.skipped(item)){log[index].blocked++;continue}
     // A query page may contain unrelated suggestions. Do not download those
     // unless the optional vision pass can supply missing subject evidence.
     if(vision.focus&&(!model||item.site==='huaban')&&!vision.focus.matches(item)&&!old.has(item.id)){
      log[index].excluded++;continue;
     }
     const prior=jobs.get(item.id);
     if(source.legacy&&(prior||priorIds.has(item.id))){log[index].repeated++;continue}
     // inspect() judges each post. Only pre-judge if we must break a tie
     // or decide whether a prior rejection can be reviewed.
     const needsCheck=prior||priorIds.has(item.id)||['risk','vision'].includes(old.get(item.id)?.status)||supply&&old.has(item.id);
     const status=needsCheck?judge(item)[0]:'';
     if(prior&&!prior.status)prior.status=judge(prior.item)[0];
     if(priorIds.has(item.id)&&!['skip','risk','draft','other'].includes(status)){log[index].repeated++;continue}
     if(!prior||weight[status]>weight[prior.status]){
      if(prior)log[prior.index].repeated++;
      else order[index].push(item.id);
      jobs.set(item.id,{item,index,status});
     }else log[index].repeated++;
    }
   }
   if(!jobs.size)return;
   for(const [id,job] of jobs)queued.set(id,job.index);
   pending.push([...jobs.values()].reverse());
   while(free&&pending.length&&!signal.aborted)workers.push(worker());
  }
  const hosts=new Map();
  sources.forEach((source,index)=>{
   if(log[index].skipped)return;
   if(!hosts.has(source.site))hosts.set(source.site,[]);
   hosts.get(source.site).push({source,index});
  });
  const api=hosts.get('bsky')||[];
  hosts.delete('bsky');
  const bySize=[...hosts.values()].sort((a,b)=>{
   const tier=g=>g[0].source.site==='mihuashi'?2:g[0].source.mhsFrom?1:0;
   return tier(b)-tier(a)||b.length-a.length;
  });
  // Native pool: four hidden pages total, one page per web platform.
  // The public Bluesky API uses no hidden pages and keeps its existing cap.
  await Promise.all([
   parallel(api,3,read).then(()=>schedule(api)),
   parallel(bySize,4,async group=>{
    for(const task of group){if(signal.aborted)return;await read(task)}
    schedule(group);
   })
  ]);
  processing(true);
  await Promise.all(workers);
  signal.throwIfAborted();
  if(leading)for(const [key,entry] of memo.metrics)if(!entry.reusable)memo.metrics.delete(key);
  if(supply&&!supply.active())return null;
  if(supply&&!changes.size)return {ids:[],added:[],log,throttled:[...throttled]};
  if(!changes.size&&!first?.ids?.length&&log.every(e=>e.error)){
   recordRun(true);if(kind==='focus')emptyFocus();savePrefs();
   result=(kind==='focus'?'定向刷新未读到可用来源':'本轮没有可用来源，已保留原有画廊')+' · 详见刷新记录';
   return {ids:[],added:[],people,log:combined,kind,throttled:[...throttled]};
  }
  setProgress('正在保存结果',98);
  // Commit a complete refresh at once, keeping any favourites changed while loading.
  controller=null;
  const merged=new Map(rows.map(r=>[r.id,r]));
  const protect=new Set([...prefs.stars,...(prefs.boards||[]).flatMap(b=>b.ids||[]),...prefs.roundIds,...prefs.newIds]);
  if(supply){
   protect.add(selected);
   for(const id of TopSearch.snapshot?.scores?.keys()||[])protect.add(id);
   if(Refs.active)for(const r of rows)if(Refs.contains(r.id))protect.add(r.id);
  }
  for (const [id,r] of changes) {
   if (r.status==='skip') merged.delete(id);
   else if (!AccountKey.blocked(r,prefs.muted)&&!Dismiss.skipped(r)) merged.set(id,r);
  }
  let kept=0,rejected=0;
  const next=[...merged.values()].sort((a,b)=>Number(changes.has(b.id))-Number(changes.has(a.id))||(b.added-a.added)).filter(r=>protect.has(r.id)||currentResults.has(r.id)||(r.status==='ok'?kept++<240:rejected++<400));
  const ids=new Set(next.map(r=>r.id)),remove=rows.filter(r=>!ids.has(r.id)).map(r=>r.id);
  const updates=next.filter(r=>changes.has(r.id));
  const history=discoveryHistory(rows),seen=new Set(),admitted=[],added=[];
  const lookup=new Map(next.map(r=>[r.id,r]));
  for(const id of first?.ids||[]){
   const item=lookup.get(id);
   if(!item||hidden(item))continue;
   seen.add(item.fingerprint||id);admitted.push(id);
   if(priorAdded.has(id))added.push(id);
  }
  // Iterate in stable source order instead of the order downloads happened to finish.
  for(const id of order.flat()){
   if(!currentResults.has(id)||!ids.has(id))continue;
   const item=changes.get(id),fp=item.fingerprint||id,entry=log[queued.get(id)];
   if(hidden(item)){entry.blocked++;continue}
   if(seen.has(fp)){entry.repeated++;continue}
   seen.add(fp);admitted.push(id);entry.admitted++;
   const key=fp.slice(0,24);
   if(old.get(id)?.status!=='ok'&&!history.has(key))added.push(id);
   history.delete(key);history.add(key);
  }
  if (storageOK && (updates.length||remove.length)) {
   try {const saveStart=performance.now();await storeDB.put(updates,remove);run.saveMs=Math.round(performance.now()-saveStart)}
   catch {storageOK=false}
  }
  rows=next;
  if(supply){
   // The personal dialog updates its own queue and re-renders the gallery on
   // close. No changes to discovery history, queries, selection or navigation.
   response={ids:admitted,added,log,throttled:[...throttled]};
   return response;
  }
  prefs.seenPrints=[...history].slice(-1500);
  recordRun(!admitted.length);
  if(kind==='focus'&&!admitted.length)emptyFocus();
  if(!lookupOnly&&admitted.length){
   prefs.newIds=added;
   let ordered=arrangeDiscovery(admitted,lookup,new Set(added));
   if(kind==='daily'&&typeof Taste!=='undefined')ordered=Taste.order(ordered,rows);
   prefs.roundIds=['daily','focus'].includes(kind)?Priority.order(ordered,rows,new Set(added)):ordered;
   showRound();
  }
  response={ids:admitted,added,log:combined,kind,people,throttled:[...throttled]};
  prefs.refreshPerf={totalMs:Math.round(performance.now()-startedAt),saveMs:(vision.saveMs=(vision.saveMs||0)+(run.saveMs||0)),sourceMs:combined.reduce((a,e)=>a+(e.sourceMs||0),0),previewMs:combined.reduce((a,e)=>a+(e.previewMs||0),0),filterMs:combined.reduce((a,e)=>a+(e.filterMs||0),0)};
  savePrefs();
  const failures=combined.filter(r=>!r.skipped&&(r.error||r.failed)).length;
  const skipped=new Set(combined.filter(r=>r.skipped).map(r=>r.site)).size;
  result=(kind==='focus'?'定向 · '+phrase+' · ':'')+(!prefs.success?'未读到公开作品':lookupOnly?'筛选后 '+admitted.length+' 幅候选':kind==='focus'&&!admitted.length?'未匹配到指定作品或角色':('入选 '+admitted.length+' 幅 · 新增 '+added.length+' 幅'))+
   (prefs.lastRoundKept?' · 保留上次发现':'')+
   (skipped?' · 已跳过 '+skipped+' 个受限平台':'')+
   (failures?' · '+failures+' 个来源有异常，详见刷新记录':'')+(!storageOK?' · 本次仅在当前页面保留':'');
  meter.style.width='100%';
 } catch (e) {
  result=signal.aborted?'已取消刷新，保留原有画廊':'刷新中断 · '+message(e);
  if(!signal.aborted)controller?.abort();
 } finally {
  run.preview?.close();
  busy=false;controller=null;progress='';
  if(!supply)latestRun=null;
  if(!supply||response&&!supply.active()){
   const scroller=$('#scroll'),scrollBefore=scroller.scrollTop;
   if(page!=='stars'&&view.open&&(!stay||!rows.some(r=>r.id===selected&&!hidden(r,page==='stars'||page==='board'))))view.close();
   if(!supply)clearURLs();
   const drawStart=performance.now();render();
   if(!supply&&prefs.refreshPerf){prefs.refreshPerf.renderMs=Math.round(performance.now()-drawStart);savePrefs()}
   if(stay)scroller.scrollTop=scrollBefore;
   if(manager.open)drawPanel();
  }else if(!supply.active()){
   updateStatus();
   if(manager.open)drawPanel();
  }
  if(!supply&&result)toast(result);
 }
 return response;
}
