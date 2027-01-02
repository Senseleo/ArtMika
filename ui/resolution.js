'use strict';
// All candidates stay on the original platform. A signed thumbnail is never
// edited. A public srcset may include its own separately signed large file.
const Resolution=(()=>{
 const domains={ safebooru:/^(?:www\.)?safebooru\.org$/i, openverse:/^api\.openverse\.org$/i,
  pixiv:/^(?:[a-z\d-]+\.)*pximg\.net$/i,
  x:/^pbs\.twimg\.com$/i,
  xiaohongshu:/(?:^|\.)(?:xhscdn|xiaohongshu)\.com$/i,
  pinterest:/(?:^|\.)pinimg\.com$/i,
  huaban:/(?:^|\.)(?:huabanimg|huaban)\.com$/i,
  artstation:/(?:^|\.)artstation\.com$/i,
  mihuashi:/(?:^|\.)mihuashi\.com$/i,
  bsky:/^cdn\.bsky\.app$/i
 };
 const px=/\/(?:img-master|img-original|custom-thumb|img-zip-ugoira)\/((?:img\/\d{4}\/(?:\d\d\/){5})?(\d+)_(?:p\d+|ugoira\d*))(?:_[\w-]+)?\.(?:jpg|jpeg|png|webp|gif|avif)$/i;
 const xm=/^\/media\/([\w-]+)(?:\.(jpe?g|png|webp|gif))?(?::(?:orig|small|large|medium|thumb|\d+x\d+))?$/i;
 const pin=/^\/(?:originals|\d+x(?:\d+(?:_[a-z]+)?)?)\/([0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{2}\/[\w-]+)\.(jpe?g|png|webp|gif|avif)$/i;
 const art=/^(\/p\/assets\/(?:images|covers)\/images\/(?:\d+\/)+)(?:micro_square|smaller_square|small_square|small|medium|large|4k|original)(\/[^/]+\.(?:png|jpe?g|webp|gif|avif))$/i;
 const hb=/^\/([a-f0-9_-]{20,})_(?:fw|fwcrop|sq|blur)\d+(?:_[\w-]+)?(?:\/format\/(?:webp|jpg|png|avif))?$/i;
 function asset(site,raw,post){
  if(!Object.hasOwn(domains,site)||typeof raw!=='string'||!raw||raw.length>4096||/[\\\x00-\x20\x7f]/.test(raw))return null;
  let u;
  try{u=new URL(raw)}catch{return null}
  if(u.protocol!=='https:'||u.username||u.password||u.port||!domains[site].test(u.hostname))return null;
  u.hash='';
  const p=u.pathname;
  if(p==='/'||/%(?:2f|5c|00|0a|0d)/i.test(p)||/\/(?:avatar|profile_images?|user-profile|icons?|logos?|emoji|stickers?|badges?|placeholder|default_profile)(?:[\/_\-.]|$)/i.test(p))return null;
  let key=p,m;
  if(site==='pixiv'){
   m=px.exec(p);
   const id=String(post||'').match(/^https:\/\/(?:(?:www|m)\.)?pixiv\.net\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?artworks\/(\d+)\/?(?:[?#]|$)/i)?.[1];
   if(!id||!m||id!==m[2])return null;
   key=m[1];
  }else if(site==='x'){
   m=xm.exec(p);if(!m)return null;
   key=m[1];
  }else if(site==='pinterest')key=pin.exec(p)?.[1]||p;
  else if(site==='artstation'&&(m=art.exec(p)))key=m[1]+m[2];
  else if(site==='huaban')key=hb.exec(p)?.[1]||p.slice(1);
  else if(site==='xiaohongshu')key=p.split('!')[0];
  else if(site==='bsky')key=p.replace(/^\/img\/feed_(?:thumbnail|fullsize)\//,'/img/');
  else if(site==='mihuashi')key=p.split('!')[0];
  return {u,key};
 }
 // Read only the specific image, its enclosing link and its picture sources.
 // No neighbouring elements or hidden app data are used for a larger file.
 function visible(img,site,post,src,width){
  const base=asset(site,src,post);
  if(!base)return null;
  const sizes=new Map([[base.u.href,Number(width)||1]]);
  const add=(raw,score)=>{
   if(typeof raw!=='string'||!raw||raw.length>4096)return;
   let url;try{url=new URL(raw,base.u).href}catch{return}
   const file=asset(site,url,post);
   if(!file||file.key!==base.key||file.u.href===base.u.href&&score>=50000)return;
   sizes.set(file.u.href,Math.max(score,sizes.get(file.u.href)||0));
  };
  add(img.closest('a[href]')?.href,100000);
  for(const key of ['data-original','data-original-src','data-original-url','data-full','data-full-src','data-full-url','data-origin','data-origin-src','data-zoom-image','data-large','data-large-src','data-high-res-src','data-hd']){
   add(img.getAttribute?.(key),key.includes('large')?50000:90000);
  }
  // The fallback src can contain an original even when currentSrc is a small rendition.
  if(img.src!==src&&typeof img.src==='string'&&/\/img-original\/|\/originals\/|\/original\/|[?&]name=orig(?:&|$)/i.test(img.src))add(img.src,90000);
  const sources=[img];
  if(img.parentElement?.tagName==='PICTURE')sources.push(...Array.from(img.parentElement.querySelectorAll('source')).slice(0,8));
  for(const el of sources){
   for(const str of [el.srcset||el.getAttribute?.('srcset'),el.getAttribute?.('data-srcset')]){
    if(!str||str.length>24000)continue;
    for(const part of str.split(/,\s*(?=(?:https?:)?\/\/|\/)/i).slice(0,24)){
     const m=part.trim().match(/^(\S+)\s+(\d+(?:\.\d+)?)([wx])$/);
     if(!m)continue;
     const score=+m[2]*(m[3]==='x'?width:1);
     if(score>0&&score<=40000)add(m[1],score);
    }
   }
  }
  const thumb=base.u.href;
  const variants=[...sizes].filter(([url,n])=>url!==thumb&&n>=sizes.get(thumb))
    .sort((a,b)=>b[1]-a[1]).slice(0,4).map(v=>v[0]);
  // Keep the highest-quality links, but also retain one responsive source
  // for the feed even if the browser already chose a much larger image.
  const previewSrc=[...sizes].filter(([url,n])=>n>=500&&n<=1100&&!crop(url)&&!full(url))
    .sort((a,b)=>Math.abs(a[1]-800)-Math.abs(b[1]-800))[0]?.[0];
  return {image:variants[0]||thumb,variants:variants.slice(1),thumb,...(previewSrc?{previewSrc}:{})};
 }
 function crop(url){
  return /\/(?:custom-thumb|(?:micro|smaller|small)_square)\/|_(?:square|custom)\d+\.|\/(?:c\/)?(\d+)x\1(?:_[^/]*)?\/|_(?:fwcrop|sq|blur)\d+|[?&]name=thumb(?:&|$)|:thumb$/i.test(url);
 }
 function full(url){
  return /\/(?:img-original|originals|original|4k|large|feed_fullsize)\/|[?&]name=orig(?:&|$)|:orig$/i.test(url);
 }
 function preview(item){
  const {site,url,image,thumb,previewSrc}=item;
  const base=asset(site,thumb||image,url);
  if(!base)return '';
  const hint=asset(site,previewSrc,url);
  if(hint&&(hint.key===base.key||site==='mihuashi')&&!crop(hint.u.href)&&!full(hint.u.href))return hint.u.href;
  const u=base.u,p=u.pathname;
  // Reuse platform-supplied URLs exactly, including signatures. Only use
  // known public resize routes when their parameters carry no signature.
  if(site==='artstation'){
   if(/\/medium\//i.test(p))return u.href;
   const m=art.exec(p);
   if(m&&(!u.search||/^\?\d+$/.test(u.search)))return u.origin+m[1]+'medium'+m[2]+u.search;
  }
  if(site==='x'){
   if(/[?&]name=(?:small|medium|(?:[6-9]\d\d|1000)x\d+)(?:&|$)|:(?:small|medium)$/i.test(u.href))return u.href;
   const m=xm.exec(p);
   if(m&&[...u.searchParams.keys()].every(k=>k==='format'||k==='name')&&
      u.searchParams.getAll('name').length<=1&&u.searchParams.getAll('format').length<=1){
    const ext=u.searchParams.get('format')||m[2]||'jpg';
    if(/^(?:jpg|jpeg|png|webp|gif)$/i.test(ext))return u.origin+'/media/'+m[1]+'?format='+ext+'&name=small';
   }
  }
  if(site==='bsky'){
   if(p.startsWith('/img/feed_thumbnail/'))return u.href;
   if(!u.search&&p.startsWith('/img/feed_fullsize/'))return u.href.replace('/img/feed_fullsize/','/img/feed_thumbnail/');
  }
  if(site==='pixiv'){
   if(/\/img-master\/.*_master1200\.jpg$/i.test(p)&&!crop(p)&&!/^\/c\/[1-4]\d\dx/.test(p))return u.href;
   const id=px.exec(p)?.[1];
   if(!u.search&&u.hostname==='i.pximg.net'&&id?.startsWith('img/')&&/_p\d+$/.test(id))
    return u.origin+'/img-master/'+id+'_master1200.jpg';
  }
  if(site==='pinterest'&&pin.test(p)){
   if(/^\/(?:564|736|800|1000)x\//.test(p))return u.href;
   if(!u.search&&u.hostname==='i.pinimg.com')return u.origin+p.replace(/^\/[^/]+\//,'/736x/');
  }
  if(site==='huaban'&&hb.test(p)){
   if(/_fw[5-9]\d\d(?:$|[\/_])/.test(p))return u.href;
   if(!u.search)return u.origin+'/'+hb.exec(p)[1]+'_fw658';
  }
  if(full(u.href)||crop(u.href))return '';
  const size=Math.max(+item.width||0,+item.height||0);
  if(size>480&&size<=1150||(!size&&thumb&&image!==thumb))return u.href;
  return '';
 }
 // Generate only recognized, unsigned size forms of the same CDN asset.
 function larger(site,u){
  const p=u.pathname;
  if(site==='x'){
   const m=xm.exec(p);
   if(!m||[...u.searchParams.keys()].some(k=>k!=='format'&&k!=='name')||
      u.searchParams.getAll('name').length>1||u.searchParams.getAll('format').length>1)return [];
   const ext=u.searchParams.get('format')||m[2]||'jpg';
   if(!/^(?:jpg|jpeg|png|webp|gif)$/i.test(ext)||u.searchParams.get('name')==='orig'||/:orig$/i.test(p))return [];
   return [u.origin+'/media/'+m[1]+'?format='+ext+'&name=orig'];
  }
  if(site==='artstation'&&(!u.search||/^\?\d+$/.test(u.search))){
   const m=art.exec(p);
   if(m&&!/\/(?:original|4k)\//i.test(p)){
    return (/\/large\//.test(p)?['4k']:['4k','large']).map(size=>u.origin+m[1]+size+m[2]+u.search);
   }
  }
  if(u.search)return [];
  if(site==='pixiv'&&u.hostname==='i.pximg.net'&&/\/(?:img-master|custom-thumb)\//.test(p)){
   const name=px.exec(p)?.[1];
   if(name?.startsWith('img/')&&/_p\d+$/.test(name)){
    const file=u.origin+'/img-original/'+name;
    return [file+'.jpg',file+'.png',u.origin+'/img-master/'+name+'_master1200.jpg'];
   }
  }
  if(site==='pinterest'&&u.hostname==='i.pinimg.com'&&pin.test(p)&&!p.startsWith('/originals/')){
   return [u.origin+p.replace(/^\/[^/]+\//,'/originals/')];
  }
  if(site==='huaban'&&hb.test(p))return [u.origin+'/'+hb.exec(p)[1]];
  return [];
 }
 function candidates(item){
  const {site,url,image,thumb,variants}=item;
  const base=asset(site,thumb||image,url);
  if(!base)return [];
  const seen=new Set();
  // Mihuashi's public artwork card can link to a separate original path.
  // Other sites expose alternate resolutions with a common CDN identity.
  const same=file=>file&&(file.key===base.key||site==='mihuashi');
  const lead=asset(site,image,url),best=same(lead)?lead:base;
  for(const raw of [...larger(site,best.u),image,...(Array.isArray(variants)?variants.slice(0,12):[])]){
   const file=asset(site,raw,url);
   if(!same(file)||file.u.href===base.u.href)continue;
   seen.add(file.u.href);
  }
  seen.add(base.u.href);
  return [...seen];
 }
 return Object.freeze({visible,candidates,preview,crop});
})();
