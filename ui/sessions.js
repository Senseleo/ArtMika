'use strict';
// The last conclusive result survives network failures and restarts. A button press proves nothing.
const Sessions=(()=>{
 const states={
  in:['已登录','打开','绘迷咖已识别到个人账号入口'],
  out:['未登录','去登录','该站显示登录入口'],
  expired:['登录已失效','重新登录','先前登录过，该站现在要求登录'],
  verify:['需验证','去验证','请在原站完成验证'],
  restricted:['访问受限','去查看','网站限制访问，登录状态待确认'],
  limited:['请求频繁','打开','网站暂时限流，稍后再试'],
  network:['连接失败','打开','未能连接到平台，请稍后重试'],
  unknown:['未识别','去查看','页面未显示明确的个人菜单或登录入口，可单站复查'],
  open:['登录窗口已开','返回窗口','关闭窗口后自动检查'],
  new:['尚未检查','打开','打开平台登录后自动检查']
 };
 const active=new Map(),pending=[],windows=new Set(),known=new Map(),seen=new Map(),notices=new Set();
 const interval=30*60*1000, minute=60000, pauseFor=10*minute;
 const reasons={login:'原站要求登录或验证',verify:'需验证',restricted:'访问受限',limited:'请求频繁'};
 const pauses=new Map();
 let auto=false,noticeTimer;
 const permitted=site=>loginSites.includes(site);
 const autoSites=()=>loginSites.filter(s=>s!=='huaban'||huabanEnabled());
 const visiblePanel=()=>manager.open&&sheet==='login';
 const localMode=()=>document.body.classList.contains('vaultMode');
 const last=site=>known.get(site)||{state:'new',confirmed:'',at:0};
 const stamp=ms=>new Date(ms).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
 const expired=()=>loginSites.filter(s=>last(s).confirmed==='expired');
 // An artwork wall is independent of the account state. The guest WebView
 // and the account WebView for 米画师 never inherit each other's restrictions.
 const route=(site,shared)=>site==='mihuashi'&&!shared?'mihuashi:guest':site;
 function pause(site,shared,code,fromCheck=false){
  if(!permitted(site)||!Object.hasOwn(reasons,code))return;
  pauses.set(route(site,shared),{code,at:Date.now(),fromCheck});
  prefs.artPauses=Object.fromEntries(pauses);
  void savePrefs();paint();
 }
 function resume(site,shared){
  if(!pauses.delete(route(site,shared)))return;
  prefs.artPauses=Object.fromEntries(pauses);
  void savePrefs();paint();
 }
 function skipReason(site){
  if(prefs.skipBlocked===false)return '';
  const rec=pauses.get(route(site,prefs.mhsSession===true));
  if(!rec||Date.now()-rec.at>=pauseFor||rec.at>Date.now()+minute)return '';
  return reasons[rec.code]+'，'+stamp(rec.at+pauseFor)+' 后重试';
 }
 function notice(site){
  notices.add(site);clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>{
   const names=[...notices].filter(s=>last(s).confirmed==='expired').map(s=>SITES[s].name);
   notices.clear();
   if(names.length)toast(names.join('、')+' 登录已失效，请到「平台登录」重新登录',6500);
  },350);
 }
 function commit(site,value){
  const prev=last(site).confirmed;
  let state=['in','out','limited','restricted','network','verify','unknown'].includes(value)?value:'unknown';
  if(state==='out'&&(prev==='in'||prev==='expired'))state='expired';
  const confirmed=['in','out','expired'].includes(state)?state:prev;
  known.set(site,{state,confirmed,at:Date.now()});
  prefs.siteSessions=Object.fromEntries(known);
  if(Object.hasOwn(reasons,state))pause(site,true,state,true);
  else if(pauses.get(site)?.fromCheck&&['in','out','expired'].includes(state))resume(site,true);
  else void savePrefs();
  if(state==='expired'&&prev==='in')notice(site);
 }
 function paint(){
  const list=expired(),badge=$('#expiryBadge');
  badge.hidden=!list.length;
  badge.textContent=list.length?list.length+' 失效':'';
  $('#platformLogin').title=list.length?'需重新登录 · '+list.map(s=>SITES[s].name).join('、'):'检查绘迷咖内的登录状态';
  if(sheet!=='login'||!$('#sessionSummary'))return;
  let online=0,out=0,checking=0,lost=0;
  for(const s of loginSites){
   const row=$('[data-session="'+s+'"]'),record=last(s),opened=windows.has(s);
   const loading=!opened&&(active.has(s)||pending.includes(s));
   const state=opened?'open':record.state;
   const [label,action,reason]=states[state];
   if(loading)checking++;
   if(state==='in')online++;
   if(state==='out')out++;
   if(state==='expired')lost++;
   row.dataset.state=state;
   row.classList.toggle('probing',loading);
   row.querySelector('.sessionLabel').textContent=loading&&state==='new'?'检查中':label;
   const hint=record.confirmed&&record.confirmed!==state?' · 上次确认'+states[record.confirmed][0]:'';
   const time=record.at?new Date(record.at).toLocaleString('zh-CN',{hour12:false}):'';
   const skip=skipReason(s);
   row.title=reason+hint+(time?' · '+time:'')+(skip?' · 自动跳过 · '+skip:'');
   row.querySelector('.sessionTime').textContent=opened?'关窗后更新':loading?'正在检查':skip?'暂时跳过':hint?'上次'+states[record.confirmed][0]:record.at?stamp(record.at)+' 检查':'';
   const btn=row.querySelector('button');
   btn.textContent=action;
   row.querySelector('.sessionRetry').disabled=opened||loading;
   btn.setAttribute('aria-label',SITES[s].name+' · '+label+' · '+action);
  }
  $('#sessionSummary').textContent=['已登录 '+online,'未登录 '+out,lost?'失效 '+lost:''].filter(Boolean).join('  ·  ');
  const btn=$('#checkLogins');
  btn.disabled=!!checking||windows.size===loginSites.length;
  btn.querySelector('span').textContent=checking?'检查中 '+checking:'刷新状态';
  const warning=$('#loginWarning');
  warning.hidden=!list.length;
  warning.textContent=list.length?list.map(s=>SITES[s].name).join('、')+' 需要重新登录。登录后关窗即可复查。':'';
 }
 function pump(){
  while(pending.length&&active.size<4){
   const site=pending.shift();
   if(windows.has(site)||active.has(site))continue;
   const ticket={controller:new AbortController()};
   active.set(site,ticket);
   const finish=value=>{
    if(active.get(site)!==ticket)return;
    active.delete(site);
    if(!ticket.controller.signal.aborted&&!windows.has(site)&&value!=='open')commit(site,value);
    pump();
   };
   Desktop.call('checkLogin',{site},ticket.controller.signal).then(finish,()=>finish('network'));
  }
  paint();
 }
 function queue(sites,first=false){
  for(const s of sites){
   if(!permitted(s)||windows.has(s)||pending.includes(s)||active.has(s)&&!active.get(s).controller.signal.aborted)continue;
   if(first)pending.unshift(s);else pending.push(s);
  }
  pump();
 }
 function opening(site){
  if(!permitted(site))return;
  windows.add(site);
  const i=pending.indexOf(site);if(i>=0)pending.splice(i,1);
  active.get(site)?.controller.abort();
  paint();
 }
 function closed(site,verified){
  if(!permitted(site))return;
  resume(site,true);
  windows.delete(site);
  if(verified==='in'){
   active.get(site)?.controller.abort();
   if(visiblePanel())$('#loginStatus').textContent='已从 '+SITES[site].name+' 窗口确认登录。';
   commit(site,'in');paint();return;
  }
  if(visiblePanel())$('#loginStatus').textContent='已关闭 '+SITES[site].name+' 窗口，状态将自动更新。';
  if(active.has(site)){
   active.get(site).controller.abort();
   setTimeout(()=>{if(!windows.has(site))queue([site],true)},100);
  }else queue([site],true);
  paint();
 }
 function retry(sites,first=false){
  for(const s of sites){
   resume(s,true);
   if(s==='mihuashi')resume(s,false);
  }
  queue(sites,first);
 }
 function checkAll(){retry(autoSites())}
 function background(start=false){
  if(!auto||document.hidden)return;
  if(visiblePanel()){
   queue(autoSites().filter(s=>Date.now()-last(s).at>=5*minute));
   return;
  }
  if(prefs.autoSessions===false||localMode()||busy)return;
  queue(autoSites().filter(s=>{
   const r=last(s);
   return r.confirmed==='in'&&Date.now()-r.at>=(start?3*minute:interval);
  }));
 }
 // A blocked artwork page requests an independent check. It never directly expires a login.
 function gate(site,shared){
  if(!auto||prefs.autoSessions===false||!permitted(site)||site==='mihuashi'&&!shared||
     last(site).confirmed!=='in'||localMode()||windows.has(site))return;
  if(Date.now()-(seen.get(site)||0)<2*minute)return;
  seen.set(site,Date.now());queue([site]);
 }
 function init(enable){
  auto=enable;
  for(const site of loginSites){
   const r=prefs.siteSessions?.[site];
   if(!r||!Object.hasOwn(states,r.state)||!['in','out','expired',''].includes(r.confirmed)||
      !Number.isFinite(r.at)||r.at<=0||r.at>Date.now()+minute)continue;
   known.set(site,{state:r.state,confirmed:r.confirmed,at:r.at});
  }
  for(const key of [...loginSites,'mihuashi:guest']){
   const prior=known.get(key);
   const rec=prefs.artPauses?.[key]??(!prefs.artPauses&&prior?{code:prior.state,at:prior.at,fromCheck:true}:null);
   if(rec&&Object.hasOwn(reasons,rec.code)&&Number.isFinite(rec.at)&&rec.at<=Date.now()+minute&&Date.now()-rec.at<pauseFor)
    pauses.set(key,{code:rec.code,at:rec.at,fromCheck:rec.fromCheck===true});
  }
  paint();
  if(!auto)return;
  window.chrome.webview.addEventListener('message',e=>{
   if(e.data?.kind==='loginClosed')closed(e.data.site,e.data.state);
  });
  setTimeout(()=>background(true),2500);
  setInterval(()=>background(),minute);
  document.addEventListener('visibilitychange',()=>background());
  window.addEventListener('online',()=>background());
 }
 function draw(){
  const rows=[...loginSites,'bsky'].map(s=>{
   const p=SITES[s],pub=s==='bsky';
   return '<div class="sessionRow" data-session="'+s+'" '+(pub?'data-state="public"':'')+'>'+
    '<i class="mark '+s+'">'+marks[s]+'</i><span class="sessionSite"><b>'+esc(p.name)+'</b><small>'+esc(p.host)+'</small></span>'+
    '<span class="sessionInfo"><span class="sessionLabel">'+(pub?'无需登录':'')+'</span><small class="sessionTime">'+(pub?'公开接口':'')+'</small></span>'+
    (pub?'<span class="sessionPublic">—</span>':'<button type="button" data-act="login:'+s+'"></button><button type="button" class="sessionRetry" aria-label="复查 '+esc(p.name)+'" title="仅复查 '+esc(p.name)+'" data-act="checkOne:'+s+'">'+icon('refresh',14)+'</button>')+'</div>';
  }).join('');
  panel.innerHTML='<div class="sessionHead"><b id="sessionSummary"></b><button id="checkLogins" data-act="checkLogins">'+icon('refresh',15)+'<span>刷新状态</span></button></div>'+
   '<div id="loginWarning" role="alert" hidden></div><div class="sessionRows">'+rows+'</div>'+
   '<p id="loginStatus" role="status">仅检查绘迷咖内的登录。Chrome 登录不会同步，请在这里登录一次。</p>'+
   '<label class="row"><div><b>自动跳过需验证的平台</b><p>遇到验证、登录拦截或访问限制，暂停该平台 10 分钟。可单站复查或只选该站重试。公开内容仍可读取。</p></div><input id="skipBlocked" type="checkbox" '+(prefs.skipBlocked!==false?'checked':'')+'></label>'+
   '<label class="row"><div><b>自动检查已登录的平台</b><p>启动和刷图期间每 30 分钟复查。失效时在绘迷咖内提醒。</p></div><input id="autoSessions" type="checkbox" '+(prefs.autoSessions!==false?'checked':'')+'></label>'+
   '<label class="row"><div><b>米画师使用登录窗口的会话</b><p>关闭后用独立游客窗口刷图，不会退出你的账号。</p></div><input id="mhsSession" type="checkbox" '+(prefs.mhsSession?'checked ':'')+(busy?'disabled':'')+'></label>'+
   '<div class="loginHint">'+icon('shield',18)+'<div><b>登录状态保留在本机</b><p>绘迷咖与日常浏览器分开保存登录。关窗后自动复查。网络、验证或网页变化可能使结果暂时无法确认。</p></div></div>';
  $('#skipBlocked').onchange=e=>{prefs.skipBlocked=e.target.checked;void savePrefs();paint()};
  paint();
  if(auto)queue(autoSites().filter(s=>Date.now()-last(s).at>=3*minute));
 }
 return {init,draw,opening,closed,checkAll,checkOne:site=>retry([site],true),gate,pause,resume,skipReason};
})();
