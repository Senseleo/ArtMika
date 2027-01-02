'use strict';
const Sessions=(()=>{
 const windows=new Set(),paused=new Map();
 const names={pixiv:'Pixiv',xiaohongshu:'小红书',mihuashi:'米画师'};
 function paint(){if(sheet!=='login'||!$('#sessionSummary'))return;
  $('#sessionSummary').textContent='免登录采集 · 3 个可选手动浏览入口';
  for(const site of Object.keys(names)){
   const row=$('[data-session="'+site+'"]');if(!row)continue;
   row.querySelector('.sessionLabel').textContent=windows.has(site)?'浏览窗口已开':'仅手动浏览';
   row.querySelector('button').textContent=windows.has(site)?'显示窗口':'打开原站';
  }
 }
 function opening(site){if(!Object.hasOwn(names,site))return;windows.add(site);paint()}
 function closed(site){windows.delete(site);paint();if(sheet==='login'&&$('#loginStatus'))$('#loginStatus').textContent='浏览窗口已关闭。不会检查、读取或同步账号状态。'}
 function init(enable){if(enable&&window.chrome?.webview)window.chrome.webview.addEventListener('message',e=>{if(e.data?.kind==='loginClosed')closed(e.data.site)});paint()}
 function draw(){
  const list=Object.entries(names).map(([s,n])=>'<div class="sessionRow" data-session="'+s+'"><span class="sessionSite"><b>'+n+'</b></span><span class="sessionInfo"><span class="sessionLabel"></span></span><button data-act="login:'+s+'">打开原站</button></div>').join('');
  panel.innerHTML='<div class="sessionHead"><b id="sessionSummary"></b></div><p>自动刷图只连接匿名公开 API，不访问任何账号会话。以下三个平台仅供用户主动登录浏览；未接入获准采集接口，不参与自动刷新。旧账号资料未删除。</p><div class="sessionRows">'+list+'</div><p id="loginStatus" role="status">手动访问请遵守原站规则，登录不表示自动采集权限。</p><div class="systemBrowserPanel"><b>匿名图源</b><p>Bluesky 官方公开 API / Openverse（开放许可需核实） / 可选 Safebooru（个人参考）。X、Pinterest 等旧收藏原链接仍可手动打开，不再自动采集。</p></div>';
  paint();
 }
 function pause(site,shared,code){if(AnonymousSources.isAuto(site))paused.set(site,{code,at:Date.now()})}
 function resume(site){paused.delete(site)}
 function skipReason(site){const r=paused.get(site);return r&&Date.now()-r.at<600000?'图源暂缓（限流或限制）':''}
 return {init,draw,opening,observed:()=>{},closed,checkAll:()=>{},checkOne:()=>{},gate:()=>{},pause,resume,skipReason};
})();
