'use strict';
// Public artwork and search routes. Each record has a separate allowlist for author identity.
const ExtraSites=(()=>{
 const specs={
  mihuashi:['米画师','mihuashi.com','画师作品与个人主页',['mihuashi.com'],'米','zh','https://www.mihuashi.com/artworks?keyword='],
  artstation:['ArtStation','artstation.com','概念设计与游戏美术',['artstation.com'],'A','en','https://www.artstation.com/search?query='],
 };
 const keys=Object.keys(specs);
 const owns=site=>Object.hasOwn(specs,site);
 const marks=Object.fromEntries(keys.map(k=>[k,specs[k][4]]));
 function termFor(site,terms){
  const lang=specs[site][5];
  let s=String(terms[lang]||terms.en||terms.zh||'').normalize('NFKC').replace(/[/\\?#\u0000-\u001f]+/g,' ').replace(/\s+/g,' ').trim();
  return !s||/^\.+$/.test(s)?({en:'illustration',ja:'イラスト',ko:'일러스트',zh:'插画'})[lang]:s;
 }
 function search(site,terms){
  return specs[site][6]+encodeURIComponent(termFor(site,terms));
 }
 const sites=Object.fromEntries(keys.map(k=>{
  const [name,host,desc,cdn]=specs[k];
  const sample=search(k,{en:'illustration',ja:'イラスト',ko:'일러스트',zh:'插画'});
  return [k,{name,host,desc,cdn,sample}];
 }));
 function profile(site,raw){
  if(!owns(site)||!raw||typeof raw!=='string')return '';
  try{
   const u=new URL(raw),h=u.hostname,p=decodeURIComponent(u.pathname).replace(/\/+$/,'');
   if(u.protocol!=='https:'||u.username||u.password||u.port||/%2f|%5c/i.test(u.pathname))return '';
   const root=sites[site].host;
   if(h!==root&&!h.endsWith('.'+root))return '';
   const blog=h===root?'':h.slice(0,-root.length-1);
   if(!['www','m',''].includes(blog))return '';
   const base='https://www.'+root;
   if(site==='mihuashi'&&/^\/(?:profiles|users)\/[\w.-]+$/.test(p))return base+p;
   if(site==='artstation'&&/^\/[\w.-]+$/.test(p)&&
     !/^\/(?:[.]+|account|api|i|p|reel|reels|explore|direct|messages|search|accounts|notifications|settings|login|auth|about|terms|stories|users-lp|works-lp|users|works|store|artwork|gallery|projects|marketplace|discover|jobs|help|blog|live|assets|collections|create|portfolio|tags)$/i.test(p))return base+p.toLowerCase();
  }catch{}
  return '';
 }
 function accepts(site,url){
  if(!owns(site)||url.protocol!=='https:'||url.port||url.username||url.password)return false;
  if(profile(site,url.href))return true;
  const host=url.hostname;
  let path;
  try{path=decodeURIComponent(url.pathname)}catch{return false}
  if(/[\\\u0000-\u001f]|\/\/|%[0-9a-f]{2}/i.test(path))return false;
  const root=sites[site].host;
  if(![root,'www.'+root].includes(host))return false;
  return ({
   mihuashi:/^\/artworks(?:\/\d+)?\/?$/,
   artstation:/^\/(?:search|artwork\/[\w-]+)\/?$/,
  })[site]?.test(path)||false;
 }
 return {sites,marks,keys,owns,search,profile,accepts,termFor};
})();
