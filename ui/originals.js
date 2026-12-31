'use strict';
// The persistent catalog owns previews. Keep larger files as compressed Blobs,
// never decoded bitmaps, with a byte limit as well as a count limit. Each
// consumer owns its display URL, so eviction cannot blank the active viewer.
const Originals=(()=>{
 const cache=new Map(),running=new Map();
 const budget=96*1024*1024,limit=16;
 let bytes=0;
 const key=r=>JSON.stringify([r.site,r.id,r.fingerprint,r.image,r.resolvedImage,r.profile,r.thumb,r.variants,aiFilterOn(),prefs.vision,!!Scope.relaxed(r)]);
 const remote=r=>!!r&&!r.disk&&r.status==='ok'&&r.site!=='prints'&&r.site!=='local'&&
  r.imageTier!=='原图链接'&&/^https:\/\//.test(r.image||'')&&!Priority.retired(r);
 function needed(r){return remote(r)&&(r.previewOnly===true||Math.max(r.width,r.height)<=480)}
 function drop(k){
  const item=cache.get(k);
  if(!item)return;
  bytes-=item.size;cache.delete(k);
 }
 function remember(k,value){
  drop(k);
  const size=value?.blob?.size||0;
  cache.set(k,{value,size,until:Date.now()+(size?15*60*1000:30000)});bytes+=size;
  while(bytes>budget||cache.size>limit)drop(cache.keys().next().value);
 }
 function purge(){
  const now=Date.now();
  for(const [k,rec] of cache)if(rec.until<=now)drop(k);
 }
 setInterval(purge,60000);
 function usable(r){
  return !hidden(r)&&!Dismiss.skipped(r)&&!AccountKey.blocked(r,prefs.muted)&&!Priority.blockedOrigin(r);
 }
 function retained(r){
  if(!remote(r))return null;
  const k=key(r),hit=cache.get(k);
  if(!hit)return null;
  if(hit.until<=Date.now()){drop(k);return null}
  if(!hit.value||!usable(r))return null;
  cache.delete(k);cache.set(k,hit);
  return {...r,...hit.value,cacheFile:undefined};
 }
 async function fetchBest(r,signal){
  const model=prefs.vision&&r.site!=='huaban'&&!Scope.relaxed(r)?await checkVision(prefs.vision,signal):'';
  const media=await bestImage({...r},r,model,signal,null,true);
  signal.throwIfAborted();
  if(media.status||media.fileRisk||Quality.unfinished({...r,...media})||media.aiWarning&&aiFilterOn(r))throw Error('大图未通过筛选');
  if(!media.blob||media.fingerprint===r.fingerprint||media.width*media.height<r.width*r.height)return null;
  const candidate={...r,...media,cacheFile:undefined};
  if(!usable(candidate))throw Error('大图未通过筛选');
  return media;
 }
 async function obtain(r,signal){
  signal?.throwIfAborted();
  if(!needed(r)||!usable(r))return r;
  const k=key(r),saved=retained(r);
  if(saved)return saved;
  if(cache.has(k)||Sessions.skipReason(r.site))return r;
  let job=running.get(k);
  if(!job){
   const abort=new AbortController();
   job={abort,users:0};
   running.set(k,job);
   job.task=fetchBest(r,abort.signal).then(value=>{
    abort.signal.throwIfAborted();
    if(k!==key(r))throw Error('筛选条件已变更');
    remember(k,value);return value;
   }).finally(()=>{if(running.get(k)===job)running.delete(k)});
  }
  job.users++;
  let released=false;
  const release=()=>{
   if(released)return;
   released=true;
   if(--job.users===0&&running.get(k)===job){running.delete(k);job.abort.abort()}
  };
  signal?.addEventListener('abort',release,{once:true});
  try{
   const media=await job.task;
   signal?.throwIfAborted();
   if(!usable(r))throw Error('作品已被隐藏');
   return media?{...r,...media,cacheFile:undefined}:r;
  }finally{signal?.removeEventListener('abort',release);release()}
 }
 function reset(){
  for(const job of running.values())job.abort.abort();
  running.clear();cache.clear();bytes=0;
 }
 return {needed,obtain,retained,reset};
})();
