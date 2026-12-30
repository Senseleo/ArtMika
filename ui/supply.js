'use strict';
// Personal browsing replenishes a small queue on demand. There is no timer
// or background task after the dialog closes.
const PersonalSupply=(()=>{
 const cooldown=10*60*1000,lowWater=4,siteLimit=3;
 let flight=null,continueAfter=null;
 const idle=message=>({added:0,message});
 // The dialog can also be entered explicitly from the shelf. No network
 // request starts from the underlying shelf or the normal gallery itself.
 const open=()=>typeof Personal!=='undefined'&&Personal.active&&prefs.taste?.enabled!==false;
 function stop(){
  continueAfter=null;
  if(!flight)return Promise.resolve();
  flight.controller.abort();
  return flight.promise;
 }
 async function collect(job,state,manual){
  try{
   const batch=await refresh('personal','',job);
   if(!job.active())return idle('');
   state.retry=!manual&&!batch?.ids?.length;
   for(const site of batch?.throttled||[])state.paused[site]=Date.now()+cooldown;
   savePrefs();
   if(!batch)return idle('本次补图未完成');
   if(batch.error)return idle(batch.error);
   const added=batch.ids.length;
   if(added){
    // Only a real advance through this batch permits another automatic fill.
    // The next picture may be loading but not counted as viewed yet.
    continueAfter=Personal.viewed+Math.max(1,added-lowWater-1);
    return {added,message:'新补充 '+added+' 幅作品'+(storageOK?'':' · 仅本次可用')};
   }
   if(batch.log.every(r=>r.error||r.failed&&!r.admitted))return idle('来源暂时受限，请检查网络或平台登录状态');
   return idle('本轮没有新的合适作品');
  }catch{
   return idle(job.active()?'本次补图未完成':'');
  }finally{
   if(flight===job)flight=null;
  }
 }
 function fill({manual=false}={}){
  if(!open())return Promise.resolve(idle(''));
  if(flight)return flight.promise;
  if(Personal.remaining>lowWater)return Promise.resolve(idle(''));
  if(!EXT||busy||manager.open)return Promise.resolve(idle('当前有其他任务，暂不补图'));
  const state=prefs.personalSupply??={};
  const now=Date.now(),elapsed=now-(Number(state.last)||0);
  const recent=state.last&&elapsed>=0&&elapsed<cooldown;
  // A deliberate retry is offered once after an empty batch. Rate-limited
  // platforms stay paused even if the user retries from another opening.
  const continuing=continueAfter!==null&&Personal.viewed>=continueAfter;
  if(recent&&!continuing&&!(manual===true&&state.retry===true)){
   const minutes=Math.ceil((cooldown-elapsed)/60000);
   return Promise.resolve(idle('刚刚补过图，'+minutes+' 分钟后可再试'));
  }
  const enabled=[...new Set(prefs.range.sites.filter(k=>Discovery.sites.includes(k)))];
  if(!enabled.length)return Promise.resolve(idle('请先在范围中选择来源平台'));
  const paused=Object.fromEntries(Discovery.sites.filter(k=>state.paused?.[k]>now&&state.paused[k]<=now+cooldown).map(k=>[k,state.paused[k]]));
  const start=Number.isSafeInteger(state.offset)&&state.offset>=0?state.offset%enabled.length:0;
  const retrySite=manual&&enabled.length===1?enabled[0]:'';
  // Apply gates before taking three slots or starting the ten-minute timer.
  // One site remaining after rotation is not an explicit user retry.
  const sites=enabled.slice(start).concat(enabled.slice(0,start))
   .filter(k=>!paused[k]&&(k===retrySite||!Sessions.skipReason(k))).slice(0,siteLimit);
  if(!sites.length)return Promise.resolve(idle('所选平台暂时受限，请稍后再试或到「平台登录」复查'));
  let sources;
  try{sources=Scope.plan('personal','',sites)}
  catch(e){return Promise.resolve(idle(e.message||'请检查已选范围'))}
  if(!sources.length)return Promise.resolve(idle('当前范围没有可用来源'));
  const job={sources,retrySite,controller:new AbortController()};
  job.active=()=>flight===job&&!job.controller.signal.aborted&&open();
  flight=job;continueAfter=null;
  // Persist the attempt at launch, so closing/reopening cannot trigger a loop.
  Object.assign(state,{last:now,retry:false,paused,offset:(enabled.indexOf(sites.at(-1))+1)%enabled.length});
  savePrefs();
  job.promise=collect(job,state,manual);
  return job.promise;
 }
 return Object.freeze({fill,stop,get pending(){return !!flight}});
})();
