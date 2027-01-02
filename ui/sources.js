'use strict';
const EXT = Desktop.available;
const SITES = {
 safebooru:{name:'Safebooru',host:'safebooru.org',desc:'匿名二次元参考（个人用途，来源待核实）'},
 openverse:{name:'Openverse',host:'openverse.org',desc:'开放许可参考（许可需核实）'},
 local:{name:'本地图片',host:'本机',archived:true},
 bsky:{name:'Bluesky',host:'bsky.app',sample:'https://bsky.app/',desc:'画师公开帖'},
 pixiv:{name:'pixiv',host:'pixiv.net',sample:'https://www.pixiv.net/tags/オリジナル/artworks',desc:'插画、漫画与画师页',cdn:['pximg.net']},
 x:{name:'X',host:'x.com',sample:'https://x.com/search?q=%23illustration&f=media',desc:'先尝试公开读取，媒体搜索可能要求登录',cdn:['twimg.com']},
 xiaohongshu:{name:'小红书',host:'xiaohongshu.com',sample:'https://www.xiaohongshu.com/search_result?keyword=手绘插画',desc:'画师图文笔记',cdn:['xhscdn.com']},
 huaban:{name:'花瓣',host:'huaban.com',sample:'https://huaban.com/search?q=手绘插画',desc:'画板与采集',cdn:['huabanimg.com']},
 pinterest:{name:'Pinterest',host:'pinterest.com',sample:'https://www.pinterest.com/search/pins/?q=illustration%20sketchbook',desc:'画板与 Pin',cdn:['pinimg.com']},
 ...ExtraSites.sites,
 ...Object.fromEntries(Object.entries({douyin:'抖音',weibo:'微博',bilibili:'哔哩哔哩',instagram:'Instagram',postype:'POSTYPE',lofter:'LOFTER',zcool:'站酷'}).map(([k,v])=>[k,{name:v+' · 旧版收藏',archived:true}])),
 behance:{name:'Behance · 旧版收藏',archived:true},foriio:{name:'foriio · 旧版收藏',archived:true},
 prints:{name:'经典图册',desc:'随附历史作品'}
};
for(const site of ["pixiv","xiaohongshu","mihuashi","x","pinterest","huaban","artstation"])SITES[site].archived=true;
const wait = ms=>new Promise(r=>setTimeout(r,ms));
const trimPath = s=>s.trim().replace(/\/+$/,'').toLowerCase();
function siteOf(host){
 if(/^(?:(?:www|m|[a-z]{2}(?:-[a-z]{2})?)\.)?pinterest\.(?:com|ca|co\.uk|de|fr|es|it|jp|com\.au|com\.mx|pt|ch|co\.kr|at|se|ph|cl|nz|ie|dk|ru|nl|com\.br)$/i.test(host))return 'pinterest';
 return Object.keys(SITES).find(k=>k!=='pinterest'&&SITES[k].host && (host===SITES[k].host || host.endsWith('.'+SITES[k].host)));
}
function scopes(site){
 const info=SITES[site];return [info.host,...info.cdn].map(h=>'https://*.'+h+'/*');
}
function parseSource(raw) {
 let input=raw.trim();
 if(!input) throw Error('请先填入画师账号或页面地址');
 if(/^@?[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(input) && !siteOf(input))input='https://bsky.app/profile/'+input.replace(/^@/,'');
 if(!/^https:\/\//i.test(input)) input='https://'+input;
 let url;try{url=new URL(input)}catch{throw Error('地址格式不正确，请复制完整页面地址')}
 if(url.port||url.username||url.password||url.protocol!=='https:')throw Error('仅支持平台的 HTTPS 页面');
 if(['twitter.com','www.twitter.com'].includes(url.hostname)) url.hostname='x.com';
 const site=siteOf(url.hostname);
 if(site!=='bsky')throw Error('仅 Bluesky 提供自动画师订阅；其他旧平台仅保留来源链接');
 if(ExtraSites.owns(site)){
  if(!ExtraSites.accepts(site,url))throw Error('请核对作品、搜索或画师主页地址');
  url.hash='';
  for(const k of [...url.searchParams.keys()])if(!['q','keyword','word','query'].includes(k))url.searchParams.delete(k);
  return {id:url.href,site,url:url.href,enabled:true,name:SITES[site].name+' · '+([ ...url.searchParams.values()][0]||decodeURIComponent(url.pathname)).slice(0,72)};
 }
 if(!site||!['www.'+SITES[site].host,SITES[site].host,'m.'+SITES[site].host].includes(url.hostname) && site!=='pinterest')throw Error('请使用支持的站点网址，短链接需先在原站展开');
 const [first,second]=url.pathname.slice(1).split('/');
 if(site==='bsky'){
  if(first!=='profile'||!second||!/^([a-z\d-]+(\.[a-z\d-]+)+|did:plc:[a-z2-7]{24})$/i.test(second))throw Error('请输入完整的 Bluesky 画师账号或主页链接');
  let actor=second.toLowerCase(), preset=ARTISTS.find(a=>a.handle===actor||a.did===actor);
  return {id:preset?.did||actor,site,name:preset?.name||actor,actor:preset?.did||actor,url:'https://bsky.app/profile/'+actor,enabled:true};
 }
 if(!EXT)throw Error('请从绘迷咖桌面程序添加来源');
 const legal={
  x:/^\/(?:search|explore|[a-z0-9_]{1,15}(?:\/media|\/status\/\d+)?)\/?$/i,
  pixiv:/^\/(?:(?:[a-z]{2}(?:-[a-z]{2})?)\/)?(?:users\/\d+|artworks\/\d+|tags\/[^/]+|ranking\.php|discovery)(?:\/.*)?$/i,
  xiaohongshu:/^\/(?:explore|search_result|discovery\/item|user\/profile)(?:\/.*)?$/,
  huaban:/^\/(?:pins|boards|search|people|user|discovery|explore|favorite|find|[a-z\d_-]+)(?:\/.*)?$/i,
  pinterest:/^\/(?:pin|search|ideas|[a-z\d_.-]+)(?:\/.*)?$/i
 };
 if(!legal[site].test(url.pathname)||/\/(account|messages?|settings|signin|login|notifications|inbox|direct|compose|admin|oauth|help|drafts|i|password|security|chat|orders|checkout|payment|auth|logout|privacy|business|creator)(\/|$)/i.test(url.pathname))throw Error('请提供画师主页、画板、作品或搜索结果页');
 url.hash='';
 for(let key of [...url.searchParams.keys()])if(!['q','keyword','f','type','sort','mode','tag','word','order','s_mode','content'].includes(key))url.searchParams.delete(key);
 const target=url.href;
 return {id:target,site,url:target,enabled:true,name:SITES[site].name+' · '+(url.searchParams.get('q')||url.searchParams.get('keyword')||decodeURIComponent(url.pathname)).slice(0,72)};
}
function profileMatches(raw,profile,site){
 if(!raw||!profile||['huaban','pinterest'].includes(site)) return false;
 try{
  const a=new URL(raw),b=new URL(profile);
  if(siteOf(a.hostname)!==site||siteOf(b.hostname)!==site) return false;
  const clean=p=>trimPath(p.replace(/^\/(?:[a-z]{2}(?:-[a-z]{2})?)\/users\//i,'/users/')).replace(/\/(?:media|artworks|illustrations|manga)$/,'');
  return clean(a.pathname)===clean(b.pathname);
 }catch{return false}
}
function readFeed(feed,source) {
 if(!Array.isArray(feed))throw Error('订阅返回格式异常');
 const result=[],seen=new Set(),person=ARTISTS.find(a=>a.did===source.actor);
 let unavailable=false;
 for(const block of feed) {
  const p=block.post, user=p?.author;
  if(!user||block.reason||p.record?.reply||p.record?.embed?.record||p.embed?.record)continue;
  if(user.did!==source.actor && (source.actor.startsWith('did:')||user.handle!==source.actor))continue;
  const labels=[...(p.labels||[]),...(user.labels||[]),...(p.record.labels?.values||[])].map(t=>String(t.val).toLowerCase());
  if(labels.some(l=>l==='!no-unauthenticated')){unavailable=true;continue}
  if(labels.some(l=>/porn|sexual|nudity|gore|adult|graphic-media|!hide|!warn|!takedown|!no-promote|spam|nsfw/.test(l)))continue;
  const pics=p.embed?.images, key=String(p.uri||'').split('/').pop();
  if(!Array.isArray(pics)||!key||!/^[a-z0-9.:~-]+$/i.test(key)||!/^did:(?:plc|web):[a-z0-9.:%-]+$/i.test(user.did))continue;
  const profile='https://bsky.app/profile/'+user.did;
  const caption=String(p.record.text||'').trim();
  const context=[user.displayName,user.handle,caption,...labels,...pics.flatMap(v=>[v.alt,...(v.labels||[]).map(x=>x.val)]),...(p.record.tags||[])].join(' ');
  for(const [ix,pic] of pics.entries()){
   if(!/^https:\/\/cdn\.bsky\.app\//.test(pic.fullsize||pic.thumb))continue;
   const url=profile+'/post/'+key,id=url+'#'+ix;
   if(seen.has(id))continue;
   seen.add(id);
   result.push({site:'bsky',id,url,profile,author:person?.name||user.displayName||user.handle,image:pic.fullsize||pic.thumb,thumb:pic.thumb||pic.fullsize,accountHandle:user.handle,
    ipText:[caption,pic.alt].join(' ').slice(0,4096),title:(caption||pic.alt||person?.style||'未题名').slice(0,140),text:context.slice(0,9000),style:person?.style||'',hashtags:Array.isArray(p.record.tags)?p.record.tags.filter(tag=>typeof tag==='string').slice(0,40):[],
    claim:person?.explicit&&person.did===user.did?person.note:'',trusted:source.trust===true && user.did===source.actor,
    width:pic.aspectRatio?.width,height:pic.aspectRatio?.height,date:Date.parse(p.record.createdAt)||0});
  }
  if(result.length>=9)break;
 }
 if(unavailable)throw Error('画师仅向登录用户展示内容');
 return result.slice(0,9);
}
async function fromBsky(source,signal){
 const res=await Desktop.fetch('https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor='+encodeURIComponent(source.actor)+'&filter=posts_with_media&limit=20',{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(14000)]):AbortSignal.timeout(14000),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
 if(!res.ok)throw Error(res.status===429?'请求过多，稍后再试':'画师接口返回 '+res.status);
 const items=readFeed((await res.json()).feed,source);
 return {items,note:items.length?'':'暂未读到公开原创图片'};
}
// Accept harmless canonical redirects only. The query must still describe the requested search.
function sameArtPage(site,wanted,current) {
 const normalize=u=>{
  if(u.protocol!=='https:'||u.port||u.username||u.password||siteOf(u.hostname)!==site)return null;
  if(site!=='pinterest'&&![SITES[site].host,'www.'+SITES[site].host,'m.'+SITES[site].host,wanted.hostname].includes(u.hostname))return null;
  let p;
  try{
   p=u.pathname.split('/').map(part=>{
    const value=decodeURIComponent(part);
    if(/[\\/\x00-\x1f]/.test(value))throw Error();
    return value.normalize('NFC');
   }).join('/').replace(/\/+$/,'');
  }catch{return null}
  if(site==='pixiv')p=p.replace(/^\/[a-z]{2}(?:-[a-z]{2})?(?=\/(?:tags|users|artworks|ranking\.php|discovery)\/?)/i,'')
    .replace(/^(\/tags\/[^/]+)\/artworks$/,'$1');
  if(site==='x')p=p.toLowerCase();
  if(ExtraSites.owns(site)&&(!ExtraSites.accepts(site,u)||u.hostname.replace(/^www\./,'')!==wanted.hostname.replace(/^www\./,'')))return null;
  return p||'/';
 };
 const path=normalize(wanted);
 if(!path||normalize(current)!==path)return false;
 for(const key of ['q','keyword','word','tag','query']){
  const value=wanted.searchParams.get(key);
  if(value!==null && (current.searchParams.getAll(key).length!==1 ||
    value.normalize('NFC')!==current.searchParams.get(key)?.normalize('NFC')))return false;
 }
 return true;
}
function waitForArtPage(ms,signal) {
 return new Promise((resolve,reject)=>{
  signal.throwIfAborted();
  const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve()},ms);
  function stop(){clearTimeout(timer);reject(signal.reason)}
  signal.addEventListener('abort',stop,{once:true});
 });
}
async function fromPage(source,signal) {
 throw Error('免登录模式已关闭后台网页采集；请手动浏览原站');
 if(!EXT)throw Error('请从绘迷咖桌面程序刷新来源');
 signal?.throwIfAborted();
 const checked=parseSource(source.url);
 const target=new URL(checked.url);
 if(!SITES[source.site]?.cdn||checked.site!==source.site||!sameArtPage(source.site,target,target))throw Error('请核对来源页面地址');
 const userSession=source.site==='mihuashi'&&prefs.mhsSession===true;
 const mhs=source.site==='mihuashi',owner=mhs?AccountKey.of({site:'mihuashi',profile:target.href}):'';
 const attempts=mhs||source.site==='pixiv'||source.site==='artstation'?29:17;
 let token,cleaning,signedIn=false,mhsPreview=false,artGate='';
 // Only an actual navigation error, challenge route or blocked DOM result
 // can pause a platform. Informational notes and private works never do.
 function blocked(message){
  const note=String(message||'').slice(0,220);
  const code=/429|请求过多|操作频繁|过于频繁|请求频繁/.test(note)?'limited':
   /限制(?:游客)?访问|访问受限/.test(note)?'restricted':
   /人机验证|安全验证|验证码|滑块验证|需验证/.test(note)?'verify':
   /要求登录|完成登录|请先登录|登录后可见|需要登录|需登录/.test(note)?'login':'';
  if(code&&!/已跳转或|或已跳转|私密|未公开|仅本人/.test(note)){
   artGate=note;
   Sessions.pause(source.site,userSession,code);
  }
  if(/登录|验证/.test(note))Sessions.gate(source.site,userSession);
  return Object.assign(Error(note),{artGate});
 }
 const session=new AbortController();
 const stop=AbortSignal.any([session.signal,AbortSignal.timeout(attempts===29?38500:24000),...(signal?[signal]:[])]);
 // Never reuse the caller's aborted signal to close a hidden source window.
 const cleanup=()=>{
  if(typeof token!=='string'||!token)return;
  return cleaning||=Desktop.call('close',{token}).catch(()=>{});
 };
 const leave=()=>{session.abort(Error('已离开画廊'));void cleanup()};
 try{
  globalThis.addEventListener?.('pagehide',leave,{once:true});
  token=await Desktop.call('open',{site:source.site,url:target.href,userSession},stop);
  if(!token||typeof token!=='string')throw Error('无法打开来源页面');
  const pool=new Map(),artists=new Map();
  let note=source.site==='mihuashi'?'米画师页面载入超时':'页面载入超时，请检查登录状态与网络', advances=0,settle=0;
  const discovery=source.discover===true;
  let navigating=true;
  for(let i=0;i<attempts && pool.size<30;i++){
   const delay=i===0?700:pool.size?800:950;
   // Status reads only the local WebView navigation flag. Probe once mid-wait
   // during navigation, without advancing pages or shortening DOM settle waits.
   const probe=navigating&&i>0&&i<=4;
   await waitForArtPage(probe?450:delay,stop);
   let current=await Desktop.call('status',{token},stop);
   if(probe&&!current?.error&&(current?.status==='loading'||!current?.url||current.url==='about:blank')){
    await waitForArtPage(delay-450,stop);
    current=await Desktop.call('status',{token},stop);
   }
   stop.throwIfAborted();
   navigating=current?.status==='loading'||current?.url==='about:blank';
   if(current?.error)throw blocked(current.error);
   if(!current||!['loading','complete'].includes(current.status))throw Error('来源页面状态异常');
   if(!current.url||current.url==='about:blank'){
    if(i>1&&current.status==='complete')throw Error('来源页面为空，请检查登录状态与网络');
    continue;
   }
   const u=new URL(current.url);
   if(/\/(?:login|signin|auth|i\/flow|passport|verify|captcha|challenge|checkpoint|security)(?:\/|$)/i.test(u.pathname))
    throw blocked('原站要求登录或验证，请在原站完成后重试');
   const preview=mhs&&mhsPreview&&u.origin===target.origin&&!u.username&&!u.password&&/^\/artworks\/[1-9]\d+\/?$/.test(u.pathname);
   if(!preview&&!sameArtPage(source.site,target,u))throw Error('原站发生跳转，请先在原站核对地址');
   if(current.status!=='complete'&&i<4)continue;
   const opts={token,site:source.site,expected:u.href.split('#')[0],advance:mhs?(discovery||!!owner||target.pathname.replace(/\/$/,'')==='/artworks')&&advances<5&&i<attempts-1:discovery&&advances<2&&i<attempts-1,limit:30};
   navigating=false;
   const data=await Desktop.call('collect',opts,stop);
   stop.throwIfAborted();
   if(!data||!Array.isArray(data.items))throw Error('来源页面未返回作品列表');
   if(userSession&&data.signedIn===true)signedIn=true;
   if(data.blocked){
    note=data.note||'原站访问受限';
    if(data.note)blocked(note);
    break;
   }
   if(!data.items.length&&/登录|验证|受限|频繁/.test(data.note||'')){
    note=data.note;break;
   }
   if(source.site==='mihuashi')for(const a of data.artists||[]){
    if(a.profile&&a.id&&artists.size<60&&(!owner||owner===a.profile)){
     const prior=artists.get(a.profile);
     if(!prior)artists.set(a.profile,a);
     else if(prior.id===a.id){
      if(a.name)prior.name=a.name;
      if(a.externalProfiles?.length)prior.externalProfiles=a.externalProfiles;
      for(const k of ['mhsVerified','mhsFeatured','mhsResident'])if(a[k]===true)prior[k]=true;
     }
    }
   }
   const before=pool.size;
   for(const it of data.items){
    if(!it.url||it.site!==source.site||owner&&it.profile!==owner)continue;
    const key=it.url,old=pool.get(key);
    if(!old){if(pool.size<30)pool.set(key,it);continue}
    if(it.variants?.length)old.variants=[...new Set([...(old.variants||[]),...it.variants])].slice(0,12);
    if(it.image&&it.image!==old.image&&it.width*it.height>old.width*old.height){old.image=it.image;old.width=it.width;old.height=it.height}
    // Virtual lists can recycle a card while labels or its byline are still arriving.
    if(it.pixivAI===true)old.pixivAI=true;
    if(it.site==='pixiv'){
     for(const key of ['xRestrict','likeCount','bookmarkCount']){
      if(Number.isSafeInteger(it[key])&&it[key]>(old[key]||0))old[key]=it[key];
     }
     if(it.illustType===1)old.illustType=1;
    }
    if(mhs&&it.profile&&old.profile===it.profile&&it.artistId&&it.artistId===old.artistId)
     for(const k of ['mhsVerified','mhsFeatured','mhsResident'])if(it[k]===true)old[k]=true;
    if(it.text && !(old.text||'').includes(it.text))old.text=[old.text,it.text].filter(Boolean).join('\n');
    if(Array.isArray(it.hashtags)&&it.hashtags.length)old.hashtags=[...new Set([...(old.hashtags||[]),...it.hashtags])].slice(0,40);
    if(!old.ambiguous && it.profile){
     if(old.profile&&old.profile!==it.profile){
      old.ambiguous=true;old.profile='';old.author='';
      if(mhs){delete old.artistId;delete old.mhsVerified;delete old.mhsFeatured;delete old.mhsResident}
     }else{old.profile=it.profile;old.author||=it.author}
    }
    if(it.title&&!old.title)old.title=it.title;
   }
   note=pool.size?'':data.note;
   if(mhs&&data.previewOpened===true&&opts.advance){mhsPreview=true;advances++;settle=0;continue}
   if(mhsPreview&&!data.items.length&&i<attempts-2&&settle++<3)continue;
   if(pool.size>=30||source.site==='mihuashi'&&!discovery&&artists.size&&(pool.size||i>=2))break;
   if(!pool.size){if(i>=attempts-2)break;continue}
   if(!discovery){
    if(pool.size<9&&i<attempts-2&&settle++<2)continue;
    break;
   }
   if(data.advanced){advances++;settle=0;continue}
   if(++settle>=2||pool.size>before&&advances===2)break;
  }
  stop.throwIfAborted();
  const now=Date.now();
  if(userSession&&!signedIn&&!note)note='未确认米画师登录状态，按常规规则筛选';
  if(pool.size&&!artGate)Sessions.resume(source.site,userSession);
  return {signedIn,artGate,artists:[...artists.values()],items:Array.from(pool.values(),(it,i)=>({...it,id:it.url,date:now-i,...(it.site==='mihuashi'?{signedIn}:{}),
    trusted:!discovery&&source.trust===true&&profileMatches(source.url,it.profile,it.site)})),note};
 }finally{
  globalThis.removeEventListener?.('pagehide',leave);
  await cleanup();
 }
}
