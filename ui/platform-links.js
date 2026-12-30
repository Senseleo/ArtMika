'use strict';
// These are explicit browser links. Do not add them to the feed or login lists.
const PlatformLinks=(()=>{
 const search=[
  ['pixiv','角色与插画标签','https://www.pixiv.net/tags/'],
  ['小红书','人物插画与绘画笔记','https://www.xiaohongshu.com/search_result?keyword='],
  ['X','画师发布的图片','https://x.com/search?q='],
  ['Bluesky','画师公开帖','https://bsky.app/search?q='],
  ['米画师','作品和画师主页','https://www.mihuashi.com/artworks?keyword='],
  ['ArtStation','概念设计与游戏原画','https://www.artstation.com/search?query='],
  ['Pinterest','创作者与灵感图','https://www.pinterest.com/search/pins/?q='],
  ['花瓣','画板与采集','https://huaban.com/search?q=']
 ];
 const sites=search;
 const normalize=s=>String(s||'').normalize('NFKC').trim().replace(/^#+|#+$/g,'').trim().replace(/\s+/g,' ');
 const valid=s=>s.length>0&&s.length<=64&&/[\p{L}\p{N}]/u.test(s)&&/^[\p{L}\p{N}\p{M} _-]+$/u.test(s)&&!/[\uD800-\uDFFF]/.test(s);
 function destination(i,term){
  const [name,,base]=sites[i];
  if(i>=search.length)return base;
  if(!valid(term))return '';
  if(name==='pixiv')return base+encodeURIComponent(term)+'/artworks';
  if(name==='X')return base+encodeURIComponent(term)+'&f=media';
  return base+encodeURIComponent(term);
 }
 function group(items,offset){
  return '<div class="directoryGrid">'+items.map(([name,desc],n)=>
   '<a data-destination="'+(offset+n)+'" target="_blank" rel="noopener noreferrer"><span><b>'+name+'</b><small>'+desc+'</small></span>'+icon('external',14)+'</a>'
  ).join('')+'</div>';
 }
 function open(seed=''){
  const dialog=Studio.openDialog('浏览器打开原站',
   '<p class="directoryNote">以下是直达原站的快捷方式。使用顶部「刷新」可在绘迷咖内读取和筛选，系统浏览器中的页面单独显示。</p>'+
   '<div class="directoryField"><label>'+icon('tag',16)+'<input type="search" id="platformTerm" maxlength="64" autocomplete="off" placeholder="输入标签或关键词" aria-label="原站搜索词"></label><button type="button" class="secondary" id="platformCopy">复制搜索词</button></div>'+
   '<div class="directoryExamples">'+['插画','东方Project','イラスト','일러스트','pixel art'].map(v=>'<button type="button">'+v+'</button>').join('')+'</div>'+
   '<h3>带词搜索 <small id="directoryHint" role="status"></small></h3>'+group(search,0),
   'platformDialog');
  const input=dialog.querySelector('#platformTerm'),copy=dialog.querySelector('#platformCopy'),hint=dialog.querySelector('#directoryHint');
  const links=[...dialog.querySelectorAll('[data-destination]')];
  input.value=normalize(seed)||'插画';
  function update(){
   const term=normalize(input.value),ok=valid(term);
   copy.disabled=!term;
   hint.textContent=!term?'输入一个标签后再搜索':!ok?'请用 1–64 个文字、数字、空格、下划线或连字符':'仅向点选的平台发送搜索词';
   hint.classList.toggle('invalid',!ok);
   links.forEach((a,i)=>{
    const url=destination(i,term);
    if(url){a.href=url;a.removeAttribute('aria-disabled')}
    else{a.removeAttribute('href');a.setAttribute('aria-disabled','true')}
    a.title=url?decodeURI(url):'请先输入有效的搜索词';
   });
  }
  input.oninput=update;
  dialog.querySelectorAll('.directoryExamples button').forEach(b=>b.onclick=()=>{input.value=b.textContent;update();input.focus();input.select()});
  copy.onclick=async()=>{
   const term=normalize(input.value);
   if(!term)return;
   try{await navigator.clipboard.writeText(term);if(dialog.open&&input.isConnected)toast('已复制搜索词',1400)}
   catch{input.focus();input.select();toast('已选中搜索词，请按 Ctrl+C 复制',2500)}
  };
  update();input.focus();input.select();
  return dialog;
 }
 return {open};
})();
