'use strict';
// A single-work viewer. Keep its queue separate from the gallery, search,
// reference results, bookmarks and the last manual refresh.
const Personal=(()=>{
 const key=r=>r.fingerprint||r.id;
 const lowWater=4,historyLimit=300;
 let dialog,session;
 const el=id=>dialog.querySelector('#pm'+id);
 const active=s=>s===session&&dialog.open;
 function init(){
  if(dialog)return;
  dialog=document.createElement('dialog');
  dialog.id='personalDialog';dialog.setAttribute('aria-labelledby','pmHeading');
  const action=(id,code,symbol,text,shortcut,tip)=>'<button id="pm'+id+'" data-response="'+code+'" title="'+tip+'" aria-keyshortcuts="'+shortcut+'">'+icon(symbol,18)+text+'<kbd aria-hidden="true">'+({ArrowLeft:'←',ArrowRight:'→',Space:'空格'})[shortcut]+'</kbd></button>';
  dialog.innerHTML='<div class="pmBar"><div class="pmBrand"><img src="brand.png" alt=""><b>绘迷咖</b><small>FOR YOU</small></div>'+
   '<div class="pmModes" role="group" aria-label="模式"><button data-mode="gallery">'+icon('big',15)+'刷图</button><strong id="pmHeading" aria-current="page">个性化</strong><button data-mode="stars">'+icon('heart',15)+'收藏</button></div>'+
   '<div class="pmTools"><span id="pmStatus" role="status"></span><button id="pmClose" title="返回之前的页面 · Esc" aria-label="退出个性化"><kbd>Esc</kbd>'+icon('close',18)+'</button></div></div>'+
   '<div id="pmStage" tabindex="-1"><div id="pmCanvas"></div><div id="pmNotice" hidden><h2 id="pmTitle"></h2><p id="pmHint"></p>'+
   '<div class="pmOptions"><button id="pmEnable">开启个性推荐</button><button id="pmRetry">再试一次</button><button id="pmReplay">回看已浏览作品</button></div></div></div>'+
   '<div class="pmDock"><div id="pmMeta"><b id="pmWork"></b><div><span id="pmArtist"></span><a id="pmSource" target="_blank" rel="noopener noreferrer" title="查看原帖"><span></span>'+icon('external',13)+'</a></div></div>'+
   '<div class="pmActions">'+action('No',-1,'minus','不感兴趣','ArrowLeft','隐藏这幅作品，减少同类推荐')+
   action('Skip',0,'right','略过','Space','只看下一张，不调整偏好')+action('Yes',1,'heart','喜欢','ArrowRight','多推荐相似作品，不加入收藏')+'</div>'+
   '<div class="pmProgress"><span id="pmCount"></span><span id="pmFeedback" aria-live="polite"></span></div></div>';
  document.body.append(dialog);
  const trigger=$('#personalMode');
  trigger.disabled=false;trigger.onclick=open;trigger.setAttribute('aria-haspopup','dialog');
  el('Close').onclick=close;
  dialog.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
   close();$(b.dataset.mode==='stars'?'#starMode':'#browseMode').click();
  });
  dialog.querySelectorAll('[data-response]').forEach(b=>b.onclick=()=>respond(+b.dataset.response));
  el('Enable').onclick=()=>{
   prefs.taste.enabled=true;savePrefs();begin();
  };
  el('Retry').onclick=()=>supply(session,true);
  el('Replay').onclick=()=>{
   const s=session;
   if(!s||s.pending)return;
   s.replay=true;s.seen.clear();s.feedback='';collect(s);next(s);
  };
  dialog.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.isComposing)return;
   const response={ArrowLeft:-1,ArrowRight:1,' ':0}[e.key];
   if(response===undefined)return;
   e.preventDefault();e.stopPropagation();if(!e.repeat)respond(response);
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  dialog.addEventListener('close',()=>{if(!dialog.open)finish()});
 }
 function open(){
  if(!dialog||dialog.open)return;
  dialog.showModal();el('Stage').focus({preventScroll:true});
  $('#personalMode').setAttribute('aria-pressed','true');
  begin();
 }
 function begin(){
  const recent=Array.isArray(prefs.personalSeen)?prefs.personalSeen.slice(-historyLimit):[];
  const s=session={seen:new Set(recent),failed:new Set(),queue:[],uses:new Map(),lastSite:'',artists:[],
   count:0,pending:false,tried:false,manual:false,replay:false,feedback:'',message:''};
  if(prefs.taste?.enabled===false){paint(s);return}
  collect(s);next(s);
 }
 function collect(s){
  const sites=new Set(prefs.range.sites.filter(k=>Discovery.sites.includes(k)));
  // listed applies the same hidden() checks as the gallery. Filter sites
  // before deduplication so a disabled source cannot mask an allowed copy.
  const pool=distinctArt(listed(false,'gallery',true,true).filter(r=>
   sites.has(r.site)&&r.site!=='prints'&&r.site!=='local'&&!r.disk&&r.status==='ok'&&!s.failed.has(key(r))));
  s.rows=rows;s.sites=sites.size;s.available=pool.length;s.profile=Taste.profile();
  s.queue=pool.filter(r=>!s.seen.has(key(r))&&key(r)!==s.current?.f.id)
   .map(r=>({r,f:Taste.describe(r),jitter:Math.random()}));
 }
 function pick(s){
  // Rotate across the least shown sources. Within a source, re-score after
  // each vote, with some exploration and a short break between repeat artists.
  const explore=Math.random()*100<(prefs.taste.explore??25);
  let winner=-1,best=-Infinity,visits=Infinity;
  for(let i=0;i<s.queue.length;i++){
   const {r,f,jitter}=s.queue[i],n=r.site===s.lastSite?Infinity:(s.uses.get(r.site)||0);
   if(n>visits)continue;
   const match=Taste.score(f,s.profile);
   const score=(explore&&match>=0?0:match)+jitter*1.5-(f.artist&&s.artists.includes(f.artist)?4:0);
   if(n<visits||score>best){visits=n;best=score;winner=i}
  }
  if(winner<0)return null;
  return s.queue.splice(winner,1)[0];
 }
 function next(s){
  if(!active(s))return;
  if(s.rows!==rows)collect(s);
  let item;
  do{item=pick(s)}while(item&&hidden(item.r));
  s.current=item;el('Canvas').replaceChildren();
  if(item){
   const r=item.r,img=new Image();
   img.alt=titleOf(r);img.decoding='async';
   img.onload=()=>{
    if(!active(s)||s.current!==item)return;
    item.ready=true;s.count++;s.lastSite=r.site;s.uses.set(r.site,(s.uses.get(r.site)||0)+1);
    if(item.f.artist)s.artists=[...s.artists,item.f.artist].slice(-5);
    img.classList.add('ready');paint(s);
   };
   img.onerror=()=>{
    if(!active(s)||s.current!==item)return;
    s.failed.add(key(r));s.available--;item.error=true;paint(s);
   };
   el('Canvas').append(img);img.src=workURL(r);
  }
  // A fill can put exactly five works in an empty queue. Showing the first
  // must not start another request before a real advance by the viewer.
  const advanced=s.fillCount===undefined||s.count>s.fillCount;
  if(s.queue.length<=lowWater&&advanced&&(!s.tried||!item&&s.more)&&!s.pending&&!s.replay&&s.sites)supply(s,false);
  else paint(s);
 }
 async function supply(s,manual){
  if(!s||!active(s)||s.pending||s.replay||(manual&&s.manual)||prefs.taste?.enabled===false)return;
  s.pending=s.tried=true;s.more=false;if(manual)s.manual=true;
  paint(s);
  let result;
  try{result=await PersonalSupply.fill({manual})}
  catch{result={message:'暂时无法连接平台，请稍后再试。'}}
  if(!active(s))return;
  s.pending=false;s.fillCount=s.count;s.message=result?.message||'';
  collect(s);
  s.more=!!s.queue.length&&result?.added>0;
  if(s.more)s.manual=false;
  if(s.queue.length>lowWater)s.tried=false;
  if(!s.current)next(s);else paint(s);
 }
 function remember(s,item){
  const id=key(item.r);s.seen.add(id);
  const recent=Array.isArray(prefs.personalSeen)?prefs.personalSeen:[];
  prefs.personalSeen=[...recent.filter(k=>k!==id),id].slice(-historyLimit);
 }
 function respond(sign){
  const s=session,item=s?.current;
  if(!item||!active(s)||(!item.ready&&sign!==0))return;
  const {r,f}=item;
  if(item.ready)remember(s,item);
  else s.seen.add(key(r));
  if(sign){
   // Use Taste's local vote format without the detail pane's toggle behavior.
   // A second like is idempotent and never writes to the user's collection.
   prefs.taste.votes=[...prefs.taste.votes.filter(v=>v.id!==f.id),{...f,sign}].slice(-500);
   if(sign<0&&!Dismiss.skipped(r)){
    const rec={id:r.id,file:r.fingerprint||'',kind:'one',site:r.site,name:String(r.author||'未署名').slice(0,65),
     artist:f.artist||'',title:String(titleOf(r)).slice(0,80)};
    prefs.disliked=[rec,...prefs.disliked];s.available--;
   }
   s.profile=Taste.profile();
  }
  s.feedback=sign>0?'已喜欢 · 多推荐同类':sign<0?'已隐藏 · 减少同类推荐':'已略过 · 偏好不变';
  if(item.ready)savePrefs();
  s.current=null;next(s);
 }
 function paint(s){
  const item=s.current,r=item?.r,off=prefs.taste?.enabled===false;
  el('Yes').disabled=el('No').disabled=!item?.ready;el('Skip').disabled=!item;
  el('Meta').hidden=!item;el('Canvas').hidden=!item||!!item.error;
  el('Status').classList.toggle('pending',s.pending);
  el('Status').textContent=off?'个性推荐已关闭':s.pending?'正在补充作品':s.replay?'回看模式':'范围 · '+s.sites+' 个平台';
  el('Count').textContent=s.count?'本轮已看 '+s.count+' 幅':'';
  el('Feedback').textContent=s.feedback||(!off&&item?'喜欢只调整推荐，不会自动收藏':'');
  if(item){
   el('Work').textContent=el('Work').title=titleOf(r);
   el('Artist').textContent=r.author||'未署名';
   const link=el('Source');
   link.querySelector('span').textContent=SITES[r.site].name;
   if(/^https:\/\//i.test(r.url))link.href=r.url;else link.removeAttribute('href');
  }
  el('Notice').hidden=!!item?.ready;
  el('Enable').hidden=!off;
  el('Retry').hidden=!!item||off||s.pending||s.manual||s.replay||!s.sites;
  el('Replay').hidden=!!item||off||s.pending||!s.available||s.replay;
  if(item?.ready)return;
  const text=off?['个性推荐已关闭','开启后，在你选定的平台和画风内推荐作品。偏好保存在本机。']:
   item?.error?['图片暂时无法显示','可以打开原帖查看，或略过这幅作品。']:
   item?['正在载入作品','']:!s.sites?['尚未选择来源','请返回刷图，在刷新范围里选择平台。']:
   s.pending?['正在为你找图','正在从所选平台补充作品，可以随时退出。']:
   s.replay?['已回看完毕','可以返回刷图或收藏。']:
   [s.available?'已看完这批作品':'暂时没有可推荐的作品',s.message||'稍后再来看看，或在刷图里调整刷新范围。'];
  el('Title').textContent=text[0];el('Hint').textContent=text[1];
 }
 function finish(){
  const s=session;if(!s)return;
  session=null;
  PersonalSupply.stop();
  if(s.current?.ready){remember(s,s.current);savePrefs()}
  el('Canvas').replaceChildren();$('#personalMode').setAttribute('aria-pressed','false');
  render();
 }
 function close(){if(dialog?.open)dialog.close();finish()}
 return Object.freeze({init,open,close,get active(){return !!dialog?.open},get remaining(){return session?.queue.length||0},get viewed(){return session?.count||0}});
})();
