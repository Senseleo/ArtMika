'use strict';
// The category tree indexes the same approved rows as the author tree. A work
// can belong to multiple categories; the count in each is by distinct image.
globalThis.Categories=(()=>{
 const kinds=[
  {id:'kind:elements',name:'元素',glyph:'small',prompt:'a collection of separate decorative graphic design elements, stickers and icons on a sheet',
   re:/(?:^|[^\p{L}\p{N}])(?:元素|素材元素|elements)(?![\p{L}\p{N}])|(?:[设設][计計]|装[饰飾]|裝飾|平面|[视視][觉覺]|手[绘繪]|[图圖]形|插[画畫]|矢量|[创創]意|花[纹紋])元素|元素(?:素材|合集|[设設][计計]|[图圖][标標])|[图圖][标標]|小物素材|装[饰飾]素材|[贴貼][纸紙]素材|アイコン素材|装飾素材|디자인 요소|아이콘|\b(?:(?:graphic|design|decorative|vector|ornamental|ui|floral) elements?|icons?|iconset|icon pack|clip ?art|sticker (?:pack|sheet)s?)\b/u},
  {id:'kind:frames',name:'边框',glyph:'smallPic',prompt:'a design of an empty ornamental border, a decorative card frame with blank space in the middle',
   re:/[边邊]框|[边邊][饰飾]|[边邊]角花[纹紋]|卡[牌片]框|头像框|頭像框|[画畫]框素材|相框素材|飾り枠|装飾枠|フレーム素材|테두리|장식 프레임|\b(?:borders?|frames?|frameset) (?:designs?|decorations?|assets?|sets?|packs?|templates?|ornaments?)\b|\b(?:ornate|decorative|ornamental|golden|floral|gothic|card|avatar|ui|game|fantasy|art nouveau) (?:frames?|borders?)\b|(?:^|[\s#])borders?(?=$|[\s#])/},
  {id:'kind:assets',name:'游戏素材',glyph:'masonry',prompt:'a video game assets sprite sheet of tiles, collectible items, equipment and props arranged in a grid',
   re:/(?:[游遊][戏戲]|手[游遊]|像素[画畫]?)(?:美[术術])?(?:素材|资源包|資源包|[资資][产產]|道具|[图圖][标標]|[场場]景切片|特效|[贴貼][图圖])|(?:武器|道具|技能|装[备備]|裝備|物品)[图圖][标標]|精[灵靈][图圖表]|瓦片(?:集|素材|地[图圖])|[图圖][块塊]集|[动動][画畫]序列[帧幀]|ゲーム(?:用)?素材|ドット絵素材|タイルセット|スプライトシート|게임 ?(?:에셋|소재|리소스)|\b(?:(?:video ?game|game|pixel art|2d|3d|rpg|environment) ?(?:assets?|props?|asset packs?|tiles|sprites?|icons?|vfx)|sprite ?sheets?|tile ?sets?|tile ?maps?|asset packs?|(?:skill|inventory|item|weapon|loot) icons?)\b/},
  {id:'kind:ui',name:'UI',glyph:'side',prompt:'a video game user interface showing menus with buttons, navigation panels, icons, health bars and a HUD',
   re:/界面(?:[设設][计計]|[视視][觉覺]|[练練][习習]|布局|素材|交互|美[术術])|介面設計|(?:游[戏戲]|遊戲|手游|操作|用[户戶]|主|背包|登[录錄]|[选選][单單]|[战戰]斗)界面|交互[设設][计計]|ユーザーインターフェース|インターフェイス|인터페이스|\b(?:(?:game|mobile|app|web|ux)?(?:ui|gui|hud)(?:kit|design|art|ux|assets?|designer|interface)?|ux design|(?:user|game|app|mobile) interface|interface design|heads? up display|in game menu)\b/},
  {id:'kind:comics',name:'漫画',glyph:'big',prompt:'a printed manga or a comic strip page with several illustrated panels, dialogue balloons and speech bubbles',
   re:/漫[画畫](?![风風絵师師]|家|式)|[条條]漫|[短四]漫|[四4]格(?![图圖]片|[边邊]框|[视視][图圖])|コミック|マンガ(?!風|絵|家)|まんが|[四4]コマ|만화|웹툰|\b(?:manga|manhwa|manhua|comics?|web ?comics?|webtoons?|comic ?strips?|comic ?pages?)(?![a-z0-9]| (?:style|inspired|con|artist)\b)/}
 ];
 const index=new Map(kinds.map((kind,i)=>[kind.id,{...kind,bit:1<<i}]));
 const textCache=new WeakMap(),visual=new Map();
 const flat=x=>Array.isArray(x)?x.join('\n'):typeof x==='string'?x:'';
 function textMask(row){
  // Author profiles, search seeds and default platform styles describe many
  // different works; only inspect metadata belonging to this particular post.
  const own=typeof prefs==='undefined'?'':prefs.tags?.[row.id];
  const fields=[row.title,row.text,row.caption,row.description,flat(row.hashtags),flat(row.tags),
   flat(row.visualTags),flat(row.manual),flat(row.auto),flat(own),row.illustType,row.site];
  const old=textCache.get(row);
  if(old&&fields.every((value,i)=>value===old.fields[i]))return old.mask;
  const text=fields.slice(0,-2).map(flat).join('\n').normalize('NFKC').toLowerCase()
   .replace(/(?:https?:\/\/|www\.)\S+|@[\p{L}\p{N}_.-]+/gu,' ')
   .replace(/[\p{Cf}]/gu,'').replace(/[_‐‑–—-]+/g,' ').replace(/[ \t]+/g,' ');
  let mask=row.site==='pixiv'&&String(row.illustType)==='1'?index.get('kind:comics').bit:0;
  for(const kind of index.values())if(kind.re.test(text))mask|=kind.bit;
  textCache.set(row,{fields,mask});return mask;
 }
 const maskFor=row=>textMask(row)||visual.get(row.fingerprint)||0;
 const label=id=>index.get(id)?.name||'';
 const matches=(row,id)=>index.has(id)&&!!(maskFor(row)&index.get(id).bit);
 function labels(row){
  const mask=maskFor(row);
  return kinds.filter((k,i)=>mask&(1<<i)).map(k=>k.name);
 }

 // Reuse only the local CLIP vectors from photo screening. Never fetch a new
 // preview, reopen the original, or run the image encoder for this sidebar.
 const prompts=kinds.map(k=>k.prompt).concat([
  'a detailed character illustration, portrait or concept art',
  'a beautiful landscape painting or environment art',
  'a drawing or sketch of a human pose, an anatomy reference sheet',
  'a vintage poster, fine art print or woodblock illustration of people, animals, flowers or nature'
 ]);
 let vectors=[],pending=[],cursor=0,scheduled=false,dirty=false,refreshAt=0;
 function classifyVisual(vec){
  const scores=vectors.map(v=>Semantic.dot(v,vec));
  let best=0;
  for(let i=1;i<scores.length;i++)if(scores[i]>scores[best])best=i;
  // An illustration with ornate margins can resemble an empty frame. Demand
  // stronger separation for this class than for ordinary artwork.
  if(best>=kinds.length||scores[best]<(best===1?.275:.26))return 0;
  const distance=scores[best]-Math.max(...scores.filter((_,i)=>i!==best));
  return distance>=(best===1?.026:.020)?1<<best:0;
 }
 function schedule(delay){
  if(scheduled||(!dirty&&cursor>=pending.length))return;
  scheduled=true;
  setTimeout(()=>('requestIdleCallback' in globalThis?requestIdleCallback(step,{timeout:900}):step()),delay);
 }
 async function step(){
  try{
   if(!Semantic.on||document.hidden||busy||page!=='gallery'||Refs.active||TopSearch.active||$('dialog[open]'))return;
   if(cursor<pending.length&&vectors.length<prompts.length){
    vectors.push(await Semantic.embed(prompts[vectors.length]));
    return;
   }
   // Limit each idle slice, including asynchronous reads of cached vectors.
   const stop=performance.now()+5;
   for(let i=0;i<16&&cursor<pending.length&&!busy&&performance.now()<stop;i++){
    const r=pending[cursor++],key=r.fingerprint;
    if(visual.has(key))continue;
    const v=Semantic.cachedFeature?.(r)||await ArtDB('clip1','get',key).catch(()=>null);
    const mask=v?.length===512?classifyVisual(v):0;
    visual.set(key,mask);
    if(mask)dirty=true;
   }
   if(dirty&&(cursor===pending.length||performance.now()>=refreshAt)){
    dirty=false;refreshAt=performance.now()+900;
    if(label(chip))render();else updateCounts(currentRows);
   }
  }catch{
   // Optional offline model missing. Text labels and navigation still work.
   pending=[];cursor=0;dirty=false;
  }finally{
   scheduled=false;
   if(Semantic.on)schedule(document.hidden||busy||page!=='gallery'||Refs.active||TopSearch.active||$('dialog[open]')?1200:45);
  }
 }

 let tree,buttons,currentRows=[];
 function mount(){
  tree=document.createElement('details');tree.id='categoryTree';tree.className='tree';tree.open=true;
  tree.innerHTML='<summary title="按作品信息和已有画面特征自动归类，结果仅供参考"><i>'+icon('tag')+'</i>作品分类<i>'+icon('right')+'</i></summary>'+
   '<div id="categories">'+kinds.map(k=>rowButton(k.id,k.name,0,icon(k.glyph,16),false,'kind')).join('')+'</div>';
  $('#artistTree').after(tree);
  buttons=[...tree.querySelectorAll('button')];
  for(const button of buttons){
   button.onclick=()=>choose('gallery',chip===button.dataset.kind?'all':button.dataset.kind);
  }
  // Keep the gallery's Space and arrow shortcuts from stealing keyboard focus.
  tree.addEventListener('keydown',e=>{
   if(e.key===' '||e.key==='Enter')e.stopPropagation();
   if(!['ArrowUp','ArrowDown'].includes(e.key)||!buttons.includes(e.target))return;
   e.preventDefault();e.stopPropagation();
   buttons[(buttons.indexOf(e.target)+(e.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length].focus();
  });
 }
 function updateCounts(list){
  const counts=kinds.map(()=>new Set());
  for(const r of list){
   const mask=maskFor(r);if(!mask)continue;
   for(let i=0;i<counts.length;i++)if(mask&(1<<i))counts[i].add(r.fingerprint||r.id);
  }
  buttons.forEach((b,i)=>{
   const active=page==='gallery'&&chip===b.dataset.kind;
   if(active&&!b.classList.contains('sel'))tree.open=true;
   b.classList.toggle('sel',active);
   b.setAttribute('aria-pressed',String(active));
   const n=b.querySelector('small'),value=String(counts[i].size);
   if(n.textContent!==value)n.textContent=value;
  });
 }
 function renderTree(list){
  if(!tree)mount();
  currentRows=list;
  updateCounts(list);
  if(!Semantic.on||busy||page!=='gallery'||Refs.active||TopSearch.active){pending=[];cursor=0;return}
  if(visual.size>Math.max(1024,list.length*2)){
   const live=new Set(list.map(r=>r.fingerprint));
   for(const key of visual.keys())if(!live.has(key))visual.delete(key);
  }
  pending=list.filter(r=>r.photoScreen===1&&/^[a-f0-9]{64}$/.test(r.fingerprint)&&!visual.has(r.fingerprint)&&!textMask(r));
  cursor=0;schedule(280);
 }
 return Object.freeze({matches,label,labels,render:renderTree});
})();
