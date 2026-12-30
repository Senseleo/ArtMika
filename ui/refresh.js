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
  if(Priority.retired(item)||!enabled.has(item.site)||!active.has(item.source)||!item.image||Dismiss.reason(item))continue;
  if(!['unknown','style','vision','risk','failed','other','draft'].includes(item.status))continue;
  if(item.status==='risk'&&!canRecheckRisk(item))continue;
  if(item.status==='vision'&&(!Scope.relaxed(item)||/^可能不是绘画/.test(item.reason||'')))continue;
  if(item.status==='failed'&&!item.retryReview)continue;
  if(Scope.styleBlock(item))continue;
  if(judge(item)[0]!=='ok')continue;
  if(!bySite.has(item.site))bySite.set(item.site,{site:item.site,name:SITES[item.site].name+' · 重新筛选',review:[]});
  bySite.get(item.site).review.push({...item});
 }
 return [...bySite.values()];
}
async function refresh(kind='daily',phrase='') {
 if(busy||!EXT||!['daily','artist'].includes(kind))return refreshRound(kind,phrase);
 let all,lead;
 try{
  all=kind==='daily'?Scope.plan(kind,phrase):[];
  lead=kind==='artist'?[Priority.manual(phrase)]:Priority.lead(all);
 }catch(e){toast(e.message);return null}
 if(!lead.length)return refreshRound(kind,phrase,all);
 const first=await refreshRound(kind,phrase,lead,null,true);
 if(!first)return null;
 const next=Priority.targets(first.people,kind==='artist');
 const queue=[...next,...all.filter(s=>!lead.includes(s)&&!next.some(t=>t.url===s.url)&&!lead.some(t=>t.priority&&t.site===s.site&&(t.url===s.url||t.actor&&t.actor===s.actor)))];
 return queue.length?refreshRound(kind,phrase,queue,first):first;
}
async function refreshRound(kind,phrase,planned,first=null,leading=false) {
 if (busy) {
  if (controller) {
   progress='正在取消…';
   controller.abort();
   updateStatus();
  }
  return;
 }
 if(!EXT){openPanel('log');return null}
 const startedInRefs=Refs.active,lookupOnly=kind==='ref'||kind==='search';
 let sources;try{sources=planned||(kind==='review'?recheckGroups(listed(true,'filtered',false,true)):Scope.plan(kind,phrase))}catch(e){toast(e.message);return null}
 if (!sources.length) {
  if(kind==='review'){toast('没有符合新规则的待复查作品');return}
  if (!manager.open) openPanel('feeds');
  toast('请先启用画师或添加订阅页面');
  return;
 }
 if (manager.open) manager.close();
 busy=true;
 controller=new AbortController();
 const {signal}=controller;
 const log=sources.map(({name,site,discover,url,topic,styleRequest})=>({name,site,discover:!!discover,url,topic,styleRequest,error:'',note:'',read:0,admitted:0,failed:0,excluded:0,blocked:0,repeated:0}));
 const combined=first?[...first.log,...log]:log;
 const people=[];
 const meter=$('#meter div');
 const setProgress=(label,pct)=>{
  if (signal.aborted) return;
  progress=(leading?'优先画师 · ':first?'跨站刷新 · ':'')+label;
  meter.style.width=Math.round(pct)+'%';
  updateStatus();
 };
 const message=e=>e?.name==='TimeoutError'?'连接超时，请稍后重试':
  /failed to fetch|networkerror|load failed/i.test(e?.message)?'无法连接，请检查网络或平台登录状态':String(e?.message||'读取失败').slice(0,120);
 let result='',response=null,stay=true;
 const recordRun=kept=>{
  prefs.log=combined;prefs.lastKind=kind;prefs.last=Date.now();
  prefs.success=combined.filter(r=>!r.error&&r.read).length;
  prefs.lastRoundKept=!!(!lookupOnly&&kept&&prefs.roundIds.length);
 };
 latestRun={kind,log:combined};
 if(kind==='search')renderRound();
 try {
  setProgress('正在打开平台来源',1);
  signal.throwIfAborted();
  let model='';
  if (prefs.vision&&sources.some(s=>!Scope.relaxed(s))) {
   setProgress('正在检查本机视觉模型',1);
   try {model=await checkVision(prefs.vision,signal)}
   catch (e) {
    signal.throwIfAborted();
    const error='视觉复筛未就绪 · '+message(e);
    if(sources.some(s=>Scope.relaxed(s))){
     sources.forEach((s,i)=>{if(!Scope.relaxed(s))log[i].error=error});
    }else{
     log.forEach(r=>{r.done=true;r.error=error});
     recordRun(true);savePrefs();result=error;return;
    }
   }
  }
  signal.throwIfAborted();
  let finished=0;
  const batches=[],throttled=new Set(first?.throttled||[]);
  setProgress('正在读取 0 / '+sources.length,2);
  const read=async ({source,index})=>{
   if (signal.aborted) return;
   const entry=log[index];
   try {
    if(entry.error){entry.done=true;finished++;return}
    if(throttled.has(source.site))throw Error('原站请求过多，已暂停本轮的后续读取');
    const reader=source.site==='bsky'?(source.discover?Discovery.searchBsky:fromBsky):fromPage;
    const batch=source.review?{items:source.review,note:'按新规则复查旧记录'}:await reader(source,signal);
    if(!source.review){
     Priority.refine(batch,source);
     if(leading&&source.site==='mihuashi'&&!source.priority)people.push(...await Priority.capture(batch,source,signal,kind==='artist'));
    }
    entry.read=batch.items.length;entry.note=batch.note||'';
    if (!entry.read && /登录|验证|超时|失败|权限|受限/.test(entry.note)) {
     entry.error=entry.note;entry.note='';
    }
    batches[index]=batch.items;
   } catch(e){entry.error=message(e);}
   if(/429|请求过多|操作频繁|过于频繁/.test(entry.error||entry.note))throttled.add(source.site);
   entry.done=true;finished++;renderRound();
   setProgress('正在读取 '+finished+' / '+sources.length,2+38*finished/sources.length);
  };
  const tasks=sources.map((source,index)=>({source,index}));
  const web=new Map();
  for(const task of tasks){
   const key=task.source.site;
   if(key==='bsky')continue;
   if(!web.has(key))web.set(key,[]);
   web.get(key).push(task);
  }
  // Three hidden views at most. Serialize subscriptions to the same host.
  const bySize=[...web.values()].sort((a,b)=>{
   const tier=g=>g[0].source.site==='mihuashi'?2:g[0].source.mhsFrom?1:0;
   return tier(b)-tier(a)||b.length-a.length;
  });
  await Promise.all([parallel(tasks.filter(t=>t.source.site==='bsky'),3,read),
                     parallel(bySize,3,async group=>{for(const task of group)await read(task)})]);
  signal.throwIfAborted();
  const queued=new Map(),old=new Map(rows.map(r=>[r.id,r]));

  // Resolve overlapping pages before fetching images. An explicit warning wins.
  const weight={skip:6,risk:5,draft:4,other:3,ok:2,unknown:1};
  batches.forEach((items,index)=>{
   for (const item of items) {
    if(!sources[index].review)item.source=sources[index].id;
    if(item.profile&&item.site!=='bsky'&&prefs.feeds.some(f=>f.enabled&&f.trust&&f.site===item.site&&profileMatches(f.url,item.profile,item.site))) {const f=prefs.feeds.find(f=>f.enabled&&f.trust&&f.site===item.site&&profileMatches(f.url,item.profile,item.site));item.source=f.id;item.trusted=true}
    if(item.site==='bsky'&&prefs.feeds.some(f=>f.enabled&&f.trust&&f.actor&&item.profile==='https://bsky.app/profile/'+f.actor)){item.trusted=true;item.source=item.profile.slice(item.profile.lastIndexOf('/')+1)}
    if (!item.id || Priority.retired(item)||Priority.blockedOrigin(item)|| AccountKey.blocked(item,prefs.muted)||Dismiss.skipped(item)){log[index].blocked++;continue}
    const status=judge(item)[0], prior=queued.get(item.id);
    if(first?.ids.includes(item.id)&&!['skip','risk','draft'].includes(status)){log[index].repeated++;continue}
    if (!prior || weight[status]>weight[prior.status]){
     if(prior)log[prior.index].repeated++;
     queued.set(item.id,{item,index,status});
    }else log[index].repeated++;
   }
  });
  const changes=new Map(),currentResults=new Set(),memo={images:new Map(),metrics:new Map()};
  let done=0,lastDraw=0;
  const processing=()=>{
   const now=Date.now();
   if(done&&done!==queued.size&&now-lastDraw<80)return;
   lastDraw=now;
   setProgress((model?'正在复筛 ':'正在筛选 ')+done+' / '+queued.size,40+55*done/Math.max(queued.size,1));
  };
  processing();
  await parallel([...queued.values()],4,async ({item,index,status})=>{
   if (signal.aborted) return;
   const previous=old.get(item.id),entry=log[index];
   try {
    // Signed CDN links change. Keep past rejections tied to the post, not its URL.
    if (status!=='skip' && ((previous?.status==='risk'&&!canRecheckRisk(previous)) || (previous?.status==='vision'&&!Scope.relaxed(item) && model && previous.vision===model && status!=='risk'))){
     entry.blocked++;
     return;
    }
    const next=await inspect(item,previous,model,signal,memo);
    if(next.status==='draft'&&previous?.status==='ok'&&(prefs.stars.includes(item.id)||(prefs.boards||[]).some(b=>b.ids.includes(item.id)))){
     changes.set(item.id,{...previous,finishState:'draft'});entry.blocked++;return;
    }
    if (next.status==='failed') {
     if(kind==='review')next.retryReview=true;
     entry.failed++;
     if (!entry.note) entry.note=next.reason;
     if(previous?.blob||previous?.cacheFile)return;
    } else if (next.status==='ok'&&!hidden(next)){delete next.retryReview;currentResults.add(next.id)}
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
   } finally {done++;processing()}
  });
  signal.throwIfAborted();
  setProgress('正在保存结果',98);
  // Commit a complete refresh at once, keeping any favourites changed while loading.
  controller=null;
  const merged=new Map(rows.map(r=>[r.id,r]));
  const protect=new Set([...prefs.stars,...(prefs.boards||[]).flatMap(b=>b.ids||[]),...prefs.roundIds,...prefs.newIds]);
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
   if(first.added.includes(id))added.push(id);
  }
  // Iterate in stable source order instead of the order downloads happened to finish.
  for(const [id,{index}] of queued){
   if(!currentResults.has(id)||!ids.has(id))continue;
   const item=changes.get(id),fp=item.fingerprint||id,entry=log[index];
   if(hidden(item)){entry.blocked++;continue}
   if(seen.has(fp)){entry.repeated++;continue}
   seen.add(fp);admitted.push(id);entry.admitted++;
   const key=fp.slice(0,24);
   if(old.get(id)?.status!=='ok'&&!history.has(key))added.push(id);
   history.delete(key);history.add(key);
  }
  if (storageOK && (updates.length||remove.length)) {
   try {await storeDB.put(updates,remove)}
   catch {storageOK=false}
  }
  rows=next;
  prefs.seenPrints=[...history].slice(-1500);
  recordRun(!admitted.length);
  if(!lookupOnly&&admitted.length){
   prefs.newIds=added;
   let ordered=arrangeDiscovery(admitted,lookup,new Set(added));
   if(kind==='daily'&&typeof Taste!=='undefined')ordered=Taste.order(ordered,rows);
   prefs.roundIds=kind==='daily'?Priority.order(ordered,rows,new Set(added)):ordered;
   if(startedInRefs&&Refs.active)Refs.close();
   if(!Refs.active&&page!=='stars'){
    TopSearch.clear();stay=false;page='gallery';chip='round';query.value='';sideAuthor='';tagFilter='';selected='';$('#scroll').scrollTop=0;
   }
  }
  response={ids:admitted,added,log:combined,kind,people,throttled:[...throttled]};
  savePrefs();
  const failures=combined.filter(r=>r.error||r.failed).length;
  result=(!prefs.success?'未读到公开作品':lookupOnly?'筛选后 '+admitted.length+' 幅候选':('入选 '+admitted.length+' 幅 · 新增 '+added.length+' 幅'))+
   (prefs.lastRoundKept?' · 保留上次发现':'')+
   (failures?' · '+failures+' 个来源有异常，详见刷新记录':'')+(!storageOK?' · 本次仅在当前页面保留':'');
  meter.style.width='100%';
 } catch (e) {
  result=signal.aborted?'已取消刷新，保留原有画廊':'刷新中断 · '+message(e);
 } finally {
  busy=false;controller=null;progress='';latestRun=null;
  const scroller=$('#scroll'),scrollBefore=scroller.scrollTop;
  if(page!=='stars'&&view.open&&(!stay||!rows.some(r=>r.id===selected&&!hidden(r,page==='stars'||page==='board'))))view.close();
  clearURLs();render();
  if(stay)scroller.scrollTop=scrollBefore;
  if (manager.open) drawPanel();
  if (result) toast(result);
 }
 return response;
}
