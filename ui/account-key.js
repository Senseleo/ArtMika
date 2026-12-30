'use strict';
// Identity comes from an account URL, never the visible name on a card.
// Keep canonical URLs as keys so 3.1 feedback and mute entries still work.
const AccountKey=(()=>{
 const domains={
  pixiv:/^(?:www\.|m\.)?pixiv\.net$/,
  x:/^(?:(?:www|m|mobile)\.)?(?:x|twitter)\.com$/,
  xiaohongshu:/^(?:www\.|m\.)?xiaohongshu\.com$/,
  huaban:/^(?:www\.|m\.)?huaban\.com$/,
  pinterest:/^(?:(?:www|m|[a-z]{2}(?:-[a-z]{2})?)\.)?pinterest\.(?:com|ca|co\.uk|de|fr|es|it|jp|com\.au|com\.mx|pt|ch|co\.kr|at|se|ph|cl|nz|ie|dk|ru|nl|com\.br)$/,
  bsky:/^(?:www\.)?bsky\.app$/
 };
 const reserved=/^(?:search|home|explore|settings|messages|notifications|help|login|logout|signup|account|accounts|business|compose|auth|i|privacy|about|admin|advertise|terms)$/i;
 const boardRoutes=/^(?:user|people|boards?|pins?|discovery|discover|favorite|find|ideas|topics|today|categories|_saved|_created|create|shop|watch|shopping|me|profile|following|followers)$/i;
 function bskyActor(actor){
  if(!actor||actor.length>253)return '';
  const name=actor.toLowerCase();
  if(/^did:plc:[a-z2-7]{24}$/.test(name))return name;
  if(/^did:web:[a-z0-9.-]+(?::[a-z0-9.%-]+)*$/i.test(actor)){
   // Web DIDs may have case-sensitive path components after the domain.
   return actor.replace(/^did:web:[^:]+/i,value=>value.toLowerCase());
  }
  if(name.endsWith('.invalid')||!name.includes('.'))return '';
  return name.split('.').every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))?name:'';
 }
 function canonical(site,raw,postOnly=false){
  if(typeof ExtraSites!=='undefined'&&ExtraSites.owns(site))return ExtraSites.profile(site,raw);
  if(!Object.hasOwn(domains,site)||typeof raw!=='string'||!raw||raw.length>4096)return '';
  let url,path;
  try{
   url=new URL(raw);
   if(url.protocol!=='https:'||url.port||url.username||url.password||!domains[site].test(url.hostname))return '';
   if(/%2f|%5c/i.test(url.pathname))return '';
   path=decodeURIComponent(url.pathname).replace(/\/+$/,'');
  }catch{return ''}
  if(postOnly&&!((site==='x'&&/\/status\/\d/.test(path))||
    (site==='bsky'&&path.includes('/post/'))))return '';
  let m;
  switch(site){
   case 'pixiv': {
    m=path.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?users\/(\d+)(?:\/(?:artworks|illustrations|manga|novels))?$/i);
    const uid=m?m[1]:path==='/member.php'&&url.searchParams.getAll('id').length===1?url.searchParams.get('id'):'';
    if(/^[1-9]\d*$/.test(uid))return 'https://www.pixiv.net/users/'+uid;
    break;
   }
   case 'x':
    m=path.match(/^\/(\w{1,15})(?:\/(?:media|status\/\d+(?:\/photo\/\d+)?))?$/i);
    if(m&&!reserved.test(m[1]))return 'https://x.com/'+m[1].toLowerCase();
    break;
   case 'xiaohongshu':
    m=path.match(/^\/user\/profile\/([\w-]+)(?:\/[a-f\d]{16,32})?$/i);
    if(m&&!/^(?:me|self)$/i.test(m[1]))return 'https://www.xiaohongshu.com/user/profile/'+(/^[a-f\d]{16,32}$/i.test(m[1])?m[1].toLowerCase():m[1]);
    break;
   case 'huaban':
    m=path.match(/^\/(?:(?:user|people)\/)?([\w.-]+)$/);
    if(m&&!reserved.test(m[1])&&!boardRoutes.test(m[1]))return 'https://huaban.com/people/'+m[1];
    break;
   case 'pinterest':
    m=path.match(/^\/([\w.-]+)(?:\/_(?:created|saved))?$/i);
    if(m&&!reserved.test(m[1])&&!boardRoutes.test(m[1]))return 'https://www.pinterest.com/'+m[1].toLowerCase();
    break;
   case 'bsky': {
    m=path.match(/^\/profile\/([^/]+)(?:\/post\/[a-z0-9.:~-]+)?$/i);
    const actor=m&&bskyActor(m[1]);
    if(actor)return 'https://bsky.app/profile/'+actor;
    break;
   }
  }
  return '';
 }
 // Gallery rendering and the refresh pipeline can check the same objects
 // repeatedly. Revalidate if any identity field changes, including legacy ids.
 const cache=new WeakMap();
 function key(r,site,raw,postOnly=false){
  const old=cache.get(r);
  if(old&&old.site===site&&old.raw===raw&&old.postOnly===postOnly)return old.id;
  const id=canonical(site,raw,postOnly);
  cache.set(r,{site,raw,postOnly,id});
  return id;
 }
 function of(r){
  if(!r||typeof r!=='object')return '';
  // Only these post URL formats contain the account itself. A search result,
  // pin, or generic artwork URL is never a substitute for a credited account.
  if(!r.profile&&(r.site==='x'||r.site==='bsky'))return key(r,r.site,r.url,true);
  return key(r,r.site,r.profile);
 }
 function blocked(r,muted){
  if(!r||!Array.isArray(muted)||!muted.length)return false;
  // 3.1's bundled prints had no URLs, but their curated author field is fixed.
  if(r.site==='prints'&&/^print-/.test(r.id)&&r.author)return muted.some(m=>m?.id==='prints:'+r.author);
  const id=of(r);
  return !!id&&muted.some(m=>m&&typeof m==='object'&&(!m.site||m.site===r.site)&&
    (m.id===id||key(m,r.site,m.id)===id));
 }
 function entry(r){
  const id=of(r);
  if(!id)return null;
  const name=String(r.author||'').trim().slice(0,90)||id.slice(id.lastIndexOf('/')+1);
  return {id,site:r.site,name};
 }
 return {of,blocked,entry};
})();
