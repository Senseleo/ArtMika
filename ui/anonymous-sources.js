'use strict';
const AnonymousSources=(()=>{
 const sites=['bsky','openverse','safebooru'];
 const defaults=['bsky','openverse'];
 const manual=['pixiv','xiaohongshu','mihuashi'];
 const isAuto=s=>sites.includes(s);
 const isManual=s=>manual.includes(s);
 const trustedSource=raw=>{
  if(typeof raw!=='string'||raw.length>1200||/[\s\\]/.test(raw))return '';
  try{
   const u=new URL(raw);if(u.protocol!=='https:'||u.port||u.username||u.password||u.hash)return '';
   if(u.hostname==='twitter.com')u.hostname='x.com';
   const p=u.pathname;
   const ok=(u.hostname==='x.com'&&/^\/[a-z0-9_]{1,15}\/status\/\d+\/?$/i.test(p))||
    (['www.pixiv.net','pixiv.net'].includes(u.hostname)&&/^\/(?:[a-z]{2}\/)?artworks\/\d+\/?$/.test(p))||
    (u.hostname==='bsky.app'&&/^\/profile\/[a-z0-9.:%_-]+\/post\/[a-z0-9.:~-]+\/?$/i.test(p))||
    (u.hostname==='www.flickr.com'&&/^\/photos\/[a-z0-9@_.-]+\/\d+\/?$/i.test(p))||
    (u.hostname==='commons.wikimedia.org'&&(/^\/wiki\/File:/.test(p)||/^\/wiki\/Special:Redirect\/page\/\d+\/?$/.test(p)))||
    (u.hostname==='www.artstation.com'&&/^\/artwork\/[\w-]+\/?$/.test(p))||
    (['www.pinterest.com','pinterest.com'].includes(u.hostname)&&/^\/pin\/\d+\/?$/.test(p));
   if(!ok)return '';u.search='';return u.href;
  }catch{return ''}
 };
 const unsafe=/(?:^|[\s_,-])(?:ai[_ -]?(?:generated|assisted|art)|generative[_ -]?ai|stable[_ -]?diffusion|midjourney|novelai|pixai|nsfw|nude|nudity|explicit|porn|sexual|gore|graphic[_ -]?violence|r18)(?:$|[\s_,-])/i;
 const bad=s=>unsafe.test(String(s||'').normalize('NFKC'))||/AI生成|AI绘画|AI制作|AI作品|人工智能生成/i.test(String(s||''));
 function safeBooruImage(raw){
  try{const u=new URL(raw);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&['safebooru.org','www.safebooru.org'].includes(u.hostname)&&/^\/(?:images|thumbnails|samples)\/\d+\/[a-z0-9_.-]+\.(?:jpg|jpeg|png|webp|gif)$/i.test(u.pathname))return u.href}catch{}
  return '';
 }
 function booru(data){
  if(!Array.isArray(data))return [];
  const seen=new Set(),out=[];
  for(const p of data){
   if(!p||p.rating!=='safe'||String(p.status||'active')!=='active'||!Number.isFinite(+p.width)||!Number.isFinite(+p.height)||Math.min(+p.width,+p.height)<650||bad(p.tags)||bad(p.source))continue;
   const url=trustedSource(p.source),full=safeBooruImage(p.file_url),thumb=safeBooruImage(p.sample_url)||safeBooruImage(p.preview_url)||full,image=thumb;
   const unique=String(p.md5||p.id);
   if(!url||!image||!thumb||seen.has(unique)||!/^\d+$/.test(String(p.id)))continue;
   seen.add(unique);
   out.push({site:'safebooru',id:'safebooru:'+p.id,url,sourceLink:url,providerLink:'https://safebooru.org/index.php?page=post&s=view&id='+p.id,author:'作者待核实',profile:'',title:'二次元参考 · '+String(p.tags||'').split(/\s+/).slice(0,5).join(' '),text:String(p.tags||'').slice(0,5000),image,thumb,width:+p.width,height:+p.height,score:+p.score||0,license:'个人参考；未获得商用授权',provenance:'转载库提供的来源链接，未核实版权及作者',date:Number(p.change)*1000||0});
   if(out.length>=8)break;
  }
  return out;
 }
 const allowedLicense=new Set(['by','by-sa','by-nc','by-nc-sa','by-nd','by-nc-nd','cc0','pdm']);
 function openverse(data){
  if(!Array.isArray(data?.results))return [];
  const seen=new Set(),out=[];
  for(const p of data.results){
   const id=String(p.id||''),title=String(p.title||''),creator=String(p.creator||''),description=[title,creator,...(Array.isArray(p.tags)?p.tags.map(t=>t.name):[])].join(' ');
   if(!/^[0-9a-f-]{36}$/i.test(id)||seen.has(id)||!title||!creator||p.mature!==false||bad(description)||!allowedLicense.has(p.license)||Math.min(+p.width||0,+p.height||0)<600)continue;
   if(p.unstable__sensitivity?.is_sensitive===true||p.unstable__sensitivity?.sensitive===true)continue;
   if(/(?:photograph|photography|stock photo|cosplay|portrait photo)/i.test(description))continue;
   const url=trustedSource(p.foreign_landing_url);
   const thumb='https://api.openverse.org/v1/images/'+id+'/thumb/';
   if(!url||p.thumbnail!==thumb||typeof p.license_url!=='string'||!/^https:\/\/creativecommons\.org\/(?:licenses|publicdomain)\//.test(p.license_url))continue;
   seen.add(id);
   out.push({site:'openverse',id:'openverse:'+id,url,sourceLink:url,providerLink:'https://openverse.org/image/'+id,author:creator,profile:'',creatorUrl:typeof p.creator_url==='string'?p.creator_url:'',title,text:description.slice(0,5000),image:thumb,thumb,width:+p.width,height:+p.height,license:p.license,licenseUrl:p.license_url,attribution:String(p.attribution||'').slice(0,600),provenance:'Openverse 索引授权需回原站核实；仅预览，不自动获取原站原图',date:Date.parse(p.indexed_on)||0});
   if(out.length>=8)break;
  }
  return out;
 }
 function query(site,term){
  const clean=String(term||'illustration').normalize('NFKC').replace(/[\u0000-\u001f\\]/g,' ').trim().slice(0,160);
  if(site==='safebooru'){
   // Only tag terms, never user-supplied metatags or arbitrary URL.
   const aliases={touhou:'touhou',genshin:'genshin_impact',arknights:'arknights',honkai:'honkai_(series)',miku:'hatsune_miku',illustration:'original'};
   let tag=Object.keys(aliases).find(k=>clean.toLowerCase().includes(k));tag=tag?aliases[tag]:'original';
   const words=tag+' rating:safe -ai_generated -ai-assisted';
   return 'https://safebooru.org/index.php?'+new URLSearchParams({page:'dapi',s:'post',q:'index',json:'1',limit:'10',tags:words});
  }
  if(site==='openverse')return 'https://api.openverse.org/v1/images/?'+new URLSearchParams({q:clean+' illustration',page_size:'10'});
  throw Error('不支持此匿名图源');
 }
 const cache=new Map(),cacheMs=6*60*60*1000;
 async function read(source,signal){
  const url=query(source.site,source.term);
  const old=cache.get(url);
  if(old&&Date.now()-old.at<cacheMs)return {items:old.items.map(r=>({...r})),note:'匿名接口缓存（6小时）'};
  const r=await Desktop.fetch(url,{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal});
  if(!r.ok)throw Error(r.status===429?'匿名接口限流，停止本轮访问':([401,403].includes(r.status)?'公开接口暂不允许访问，停止本轮':'图源接口返回 '+r.status));
  const data=await r.json(),items=source.site==='safebooru'?booru(data):openverse(data);
  cache.set(url,{at:Date.now(),items:items.map(r=>({...r}))});while(cache.size>100)cache.delete(cache.keys().next().value);
  return {items,note:items.length?'匿名公开接口 · 来源链接仅供手动查看':'没有符合来源/安全/尺寸条件的作品'};
 }
 return Object.freeze({sites,defaults,manual,isAuto,isManual,trustedSource,booru,openverse,query,read});
})();
