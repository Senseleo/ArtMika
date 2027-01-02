'use strict';
const Discovery=(()=>{
 const sites=AnonymousSources.sites;
 const searchSites=()=>sites.filter(k=>prefs.range?.sites?.includes(k));
 const topics=[
  {zh:'游戏插画',ja:'ゲームイラスト',en:'game illustration'},
  {zh:'角色设计',ja:'キャラクターデザイン',en:'character design'},
  {zh:'动画背景',ja:'背景美術',en:'background art'},
  {zh:'二次元插画',ja:'オリジナルイラスト',en:'anime art'},
  {zh:'像素画',ja:'ドット絵',en:'pixelart'},
  {zh:'哥特插画',ja:'ゴシック',en:'gothic art'},
  {zh:'插画构图',ja:'イラスト構図',en:'composition study'},
  {zh:'动态速写',ja:'ポーズ練習',en:'gesture drawing'},
  {zh:'绘画过程',ja:'イラストメイキング',en:'art process'},
  {zh:'场景原画',ja:'風景イラスト',en:'environment concept art'},
  {zh:'怪物设计',ja:'モンスターデザイン',en:'monster design',ko:'몬스터 디자인'},
  {zh:'卡牌原画',ja:'カードイラスト',en:'card art',ko:'카드 일러스트'},
  {zh:'机甲设计',ja:'メカデザイン',en:'mecha design',ko:'메카 디자인'},
  {zh:'人物插画',ja:'人物イラスト',en:'character illustration',ko:'인물 일러스트'},
  {zh:'角色立绘',ja:'立ち絵',en:'full body character art',ko:'캐릭터 전신 일러스트'},
  {zh:'人物肖像',ja:'ポートレートイラスト',en:'portrait illustration',ko:'인물화'},
  {zh:'游戏原画',ja:'ゲーム原画',en:'game concept art',ko:'게임 원화'},
  {zh:'原画设计',ja:'コンセプトアート',en:'concept art',ko:'컨셉 아트'},
  {zh:'动作设计',ja:'アクション作画',en:'action design',ko:'액션 디자인'},
  {zh:'漫画',ja:'漫画',en:'manga',ko:'만화'}
 ];
 // Translate a small art vocabulary locally. Keep unknown names, hashtags and
 // quoted expressions intact, and never send a prompt to a translation service.
 const vocabulary=`
漫画|漫画|manga|漫畫|コミック|マンガ|comics|만화
游戏素材|ゲーム素材|game assets|遊戲素材
边框|飾り枠|decorative frame|邊框
界面设计|UIデザイン|UI design|介面設計
人体结构|人体構造|anatomy|人体結構|인체 구조
人体动态|ポーズ練習|gesture drawing|人體動態|인체 포즈
人体|人体デッサン|figure drawing|人體|human figure|인체 드로잉
躯干|胴体|torso|軀幹|몸통
手部|手の描き方|hand drawing|手部结构|손 그리기
足部|足の描き方|foot drawing|脚部结构|발 그리기
日系游戏插画|ゲームイラスト|Japanese game illustration
日系插画|日本のイラスト|Japanese illustration
游戏美术|ゲームアート|game art|游戏艺术
游戏原画|ゲーム原画|game concept art
游戏场景|ゲーム背景|game environment
游戏插画|ゲームイラスト|game illustration
游戏角色|ゲームキャラクター|game character
人物插画|人物イラスト|character illustration|人物插畫|인물 일러스트
角色立绘|キャラクター立ち絵|full body character art|人物立绘|角色立繪|캐릭터 전신 일러스트
人物肖像|ポートレートイラスト|portrait illustration|肖像插画|인물화
角色设计|キャラクターデザイン|character design|角色设定|人物设定|人设|キャラデザ|角色設計
角色原画|キャラクター原画|character concept art
角色|キャラクター|character|人物|キャラ
立绘|立ち絵|character art|立繪
风景插画|風景イラスト|landscape illustration
场景原画|背景イラスト|environment concept art|场景设计
风景|風景|landscape|景色|风光
场景|背景美術|environment|場景
动画背景|アニメ背景|anime background
二次元插画|アニメイラスト|anime illustration
二次元|アニメ|anime|动漫|动画|動漫
日系|和風|Japanese|日式|和风
韩系|韓国風|Korean|韩式|韩风
游戏|ゲーム|game|遊戲
插画|イラスト|illustration|插畫|插图
美术|アート|art|美術
原画|原画|concept art|概念设计|概念艺术
手绘|手描き|hand drawn|手繪
绘画过程|メイキング|drawing process|绘制过程|作画过程|绘画步骤|绘画教程
线稿|線画|line art|線稿
草稿|ラフ|sketch|草图|速写
构图|構図|composition|构图参考
动态速写|ポーズ練習|gesture drawing
动作|アクション|action|动态|動作
姿势|ポーズ|pose|姿态
像素游戏|ドット絵ゲーム|pixel art game
像素画|ドット絵|pixel art|像素风|像素|pixelart|ピクセルアート
哥特|ゴシック|gothic|哥特风|哥特式
奇幻|ファンタジー|fantasy|幻想风
暗黑|ダーク|dark|黑暗
古风|中華風|Chinese fantasy
赛博朋克|サイバーパンク|cyberpunk
科幻|SF|sci-fi
三渲二|セルルック|cel shading|赛璐璐
同人|ファンアート|fan art|fanart
原创|オリジナル|original
水彩|水彩|watercolor
油画|油絵|oil painting
厚涂|厚塗り|painterly
美少女|美少女|anime girl
少女|女の子|girl|女生|女孩
少年|男の子|boy|男孩
女性|女性|woman
男性|男性|man
魔法师|魔法使い|mage|法师
魔女|魔女|witch
骑士|騎士|knight
女骑士|女騎士|female knight|女騎士
武士|侍|samurai
剑士|剣士|swordsman
持剑|剣を持つ|holding sword|持劍|手持长剑|手持剑|握剑|拿剑|holding a sword
持刀|刀を持つ|holding katana|手持刀|握刀|拿刀|holding a katana
挥剑|剣を振る|sword swing|挥砍|揮劍
拔剑|抜剣|drawing sword|拔劍
拔刀|抜刀|drawing katana
双刀|二刀流|dual wield
长剑|長剣|longsword
长枪|槍|spear
弓箭|弓矢|bow and arrow
跳跃|ジャンプ|jumping|跳起|跃起
奔跑|走る|running|跑步
回头|振り向き|looking back|回眸
站姿|立ち姿|standing pose
坐姿|座り姿|sitting pose
盔甲|鎧|armor|铠甲
重甲|重装|heavy armor
大剑|大剣|greatsword
斗篷|マント|cloak|披风
裙摆|スカートの裾|skirt hem
翅膀|翼|wings|羽翼
制服|制服|uniform
礼服|ドレス|gown
女仆|メイド|maid
和服|着物|kimono
长发|長髪|long hair
短发|短髪|short hair
白发|白髪|white hair
银发|銀髪|silver hair
黑发|黒髪|black hair
蓝发|青髪|blue hair
红发|赤髪|red hair
金发|金髪|blonde
双马尾|ツインテール|twintails
背景|背景|background
城堡|城|castle|古堡
教堂|教会|cathedral
城市|都市|city
街道|街並み|street
森林|森|forest|树林
樱花|桜|sakura
花海|花畑|flower field
海浪|大波|waves|巨浪
海边|海辺|seaside|海滩|海岸
大海|海|ocean|海洋
雪山|雪山|snowy mountain
富士山|富士山|Mount Fuji
天空|青空|sky|蓝天
白云|白い雲|clouds
月亮|月光|moon
满月|満月|full moon|圆月
月夜|月夜|moonlit night|月光下|月色
雪夜|雪の夜|snowy night
雨夜|雨の夜|rainy night
薄雾|薄霧|mist
尖塔|尖塔|spire
夜景|夜景|night scene|夜晚
夜空|夜空|night sky
黄昏|夕焼け|sunset|夕阳|晚霞
雨天|雨の日|rain
雪景|雪景色|snow
红叶|紅葉|autumn leaves|枫叶
白猫|白猫|white cat
黑猫|黒猫|black cat
猫咪|猫|cat|小猫
侧脸|横顔|profile view
全身|全身|full body
半身|バストアップ|half body
背影|後ろ姿|back view
特写|クローズアップ|close up
俯视|俯瞰|high angle
仰视|アオリ|low angle
逆光|逆光|backlight
蓝色|青色|blue
红色|赤色|red
黑色|黒色|black
白色|白色|white
绿色|緑色|green
粉色|ピンク|pink
紫色|紫色|purple
金色|金色|golden
橙色|オレンジ|orange
黄色|黄色|yellow
黑白|モノクロ|monochrome`.trim().split('\n').map(line=>line.split('|'));
 const variants=new Map(),subjects=new Set(typeof Keywords!=='undefined'?Keywords.subjects:[]);
 for(const row of [...subjects,...vocabulary])for(const word of row)if(!variants.has(word.toLowerCase()))variants.set(word.toLowerCase(),row);
 const words=[...variants.keys()].sort((a,b)=>b.length-a.length);
 const pattern=new RegExp('「[^」]*」|“[^”]*”|"[^"]*"|[@#][^\\s，,]+|'+
   words.map(word=>/^[a-z]/.test(word)?'(?<![a-z0-9_])'+word+'(?![a-z0-9_])':
    word.length===1?'(?<![\\p{L}])'+word+'(?![\\p{L}])':word).join('|'),'giu');
 function translate(input,lang) {
  const col={zh:0,ja:1,en:2}[lang];
  const parts=[];
  let pos=0;
  function extra(piece){
   const v=piece.replace(/^[\s,，、。]+|[\s,，、。]+$/gu,'');
   if(v && !/^(?:的|和|与|以及|风格的|风格|里的|下的|中的|背景下的|を|と|の|and|with|of)$/i.test(v)) parts.push(v);
  }
  for(const m of input.matchAll(pattern)){
   extra(input.slice(pos,m.index));
   const raw=m[0],term=variants.get(raw.toLowerCase());
   parts.push(!term?raw:lang==='ko'?(subjects.has(term)?term[3]:krTerms.get(term[0])||term[2]):term[col]);
   pos=m.index+raw.length;
  }
  extra(input.slice(pos));
  return parts.join(' ') || input;
 }
 const urls={
  bsky:q=>'https://bsky.app/search?q='+q,
  pixiv:q=>'https://www.pixiv.net/tags/'+q+'/artworks?s_mode=s_tag',
  x:q=>'https://x.com/search?q='+q+'&f=media',
  xiaohongshu:q=>'https://www.xiaohongshu.com/search_result?keyword='+q,
  huaban:q=>'https://huaban.com/search?q='+q,
  pinterest:q=>'https://www.pinterest.com/search/pins/?q='+q
 };
 // Tag-oriented sites AND multiple query terms. For each theme use one
 // native tag; the selected visual style is reviewed separately after search.
 const jpTags=['ゲームイラスト','キャラクターデザイン','背景美術','イラスト','ドット絵','ゴシック','構図','ポーズ練習','イラストメイキング','風景イラスト','モンスターデザイン','カードイラスト','メカデザイン','人物イラスト','立ち絵','ポートレートイラスト','ゲーム原画','コンセプトアート','アクション作画','漫画'];
 const krTags=['게임일러스트','캐릭터디자인','배경미술','일러스트','픽셀아트','고딕','구도','크로키','그림과정','배경원화','몬스터디자인','카드일러스트','메카디자인','인물일러스트','캐릭터전신','인물화','게임원화','컨셉아트','액션디자인','만화'];
 const bskyTags=['gameart','characterdesign','背景美術','animeart','pixelart','gothicart','composition','gesturedrawing','イラストメイキング','風景イラスト','creaturedesign','cardart','mechadesign','characterart','fullbodyart','portraitart','gameconceptart','conceptart','actiondesign','manga'];
 const krTerms=new Map(Object.entries({
  '漫画':'만화','人体':'인체 드로잉','人体动态':'인체 포즈','人体结构':'인체 구조','躯干':'몸통','手部':'손 그리기','足部':'발 그리기',
  '白发':'백발','长发':'장발','银发':'은발','黑发':'흑발','月夜':'달밤','蓝色':'파란색','夜景':'야경','暖色':'따뜻한 색감','红色':'빨간색','雪景':'설경','猫咪':'고양이','花':'꽃','制服':'교복','盔甲':'갑옷','全身':'전신','半身':'반신','女骑士':'여기사','侧脸':'옆모습',
  '持剑':'검을 든','持刀':'칼을 든','挥剑':'검 휘두르기','拔剑':'발검','拔刀':'발도','双刀':'쌍검','长剑':'장검','长枪':'장창','弓箭':'활과 화살','大剑':'대검','剑士':'검사','武士':'무사','重甲':'중갑','姿势':'포즈','动作':'액션',
  '跳跃':'점프','奔跑':'달리기','回头':'돌아보기','站姿':'서 있는 포즈','坐姿':'앉은 포즈','斗篷':'망토','裙摆':'치맛자락','翅膀':'날개','礼服':'드레스','女仆':'메이드',
  '雪夜':'눈 내리는 밤','雨夜':'비 오는 밤','薄雾':'안개','尖塔':'첨탑','月亮':'달','夜空':'밤하늘','教堂':'성당','森林':'숲','黄昏':'노을','白色':'흰색','蓝发':'청발','红发':'적발','金发':'금발','短发':'단발','双马尾':'트윈테일','背影':'뒷모습','俯视':'부감','仰视':'앙각','逆光':'역광',
  '游戏插画':'게임일러스트','游戏':'게임','美术':'미술','游戏美术':'게임아트','游戏场景':'게임배경','游戏角色':'게임캐릭터',
  '游戏原画':'게임원화','角色':'캐릭터','角色设计':'캐릭터디자인','角色立绘':'캐릭터 전신 일러스트','人物插画':'인물 일러스트','人物肖像':'인물화','角色原画':'캐릭터원화',
  '背景':'배경','动画背景':'배경미술','场景':'배경','风景':'풍경','场景原画':'배경원화','二次元':'애니','插画':'일러스트',
  '韩系':'한국','二次元插画':'일러스트','像素画':'픽셀아트','哥特':'고딕','奇幻':'판타지','绘画过程':'그림과정',
  '构图':'구도','手绘':'손그림','线稿':'선화','动态速写':'크로키','少女':'소녀','少年':'소년','美少女':'미소녀',
  '魔女':'마녀','魔法师':'마법사','骑士':'기사','城堡':'성','满月':'보름달','海浪':'파도','天空':'하늘'
 }));
 function compactTerm(site,style,index,terms,custom){
  if(custom){
   if(site==='pixiv')return terms.ja;
   if(style==='kr')return terms.ko;
   return site==='x'?terms.ja:terms.en;
  }
  if(site==='pixiv')return style==='kr'&&index===3?'韓国イラスト':jpTags[index];
  if(style==='kr')return '#'+krTags[index];
  if(style==='any')return terms.en;
  return '#'+(site==='x'?jpTags:bskyTags)[index];
 }
 function withStyle(text,lang,style){
  if(style==='any')return text;
  const korean=style==='kr';
  if(lang==='zh'){
   const tag=korean?'韩系':'日系';
   const prefix=(text.includes(tag)?'':tag)+(/二次元|动漫|动画/.test(text)?'':'二次元');
   return [prefix,text].filter(Boolean).join(' ');
  }
  if(lang==='ja'){
   const tag=korean?'韓国風':'';
   return [tag && !text.includes(tag)?tag:'',text.includes('アニメ')?'':korean?'アニメ':'アニメ風',text].filter(Boolean).join(' ');
  }
  const country=korean?'Korean':'Japanese';
  return [new RegExp('\\b'+country+'\\b','i').test(text)?'':country,/\banime\b/i.test(text)?'':'anime',text].filter(Boolean).join(' ');
 }
 function sources(enabled=searchSites(),prompt='',topicIndex=0,style='jp',literal=false,namedTerms=null){
  const n=Number.isFinite(topicIndex)?Math.trunc(topicIndex):0,index=(n%topics.length+topics.length)%topics.length,topic=topics[index];
  const input=String(prompt??'');
  const raw=(input.toWellFormed?.()??input).normalize('NFKC').replace(/\s+/g,' ').trim();
  const searchText=raw.replace(/(游[戏戯]王|遊[戲戯]王)\s*(?:那种|那样|那类|风格)?的?\s*([龙龍竜])(?=$|[\s，,。]|插画|原画|设计)/g,'$1 $2 ');
  // Treat explicit names as units. E.g. the character 雪月花 is not three scene terms.
  const terms=namedTerms||(raw?{zh:translate(searchText,'zh'),en:translate(searchText,'en'),ja:translate(searchText,'ja'),ko:translate(searchText,'ko')}:{...topic,ko:topic.ko||krTags[index]});
  // Do not narrow an explicit subject to a region. Results are still reviewed by Scope.
  const specific=raw?Array.from(raw.matchAll(pattern)).some(m=>subjects.has(variants.get(m[0].toLowerCase())))||
   (typeof Subject!=='undefined'&&/(?:IP|怪物|卡牌|机甲|龙|原画|动作设计)/i.test(Subject.label({title:raw}))):index>=10&&index<=12||index>=16;
  return [...new Set(enabled)].filter(site=>sites.includes(site)).map(site=>{
   if(site==='safebooru'||site==='openverse'){const term=String(terms.en||terms.zh||raw||'illustration');return {id:'discover:'+site,name:SITES[site].name+' · '+term,site,term,url:AnonymousSources.query(site,term),discover:true};}
   const lang=site==='pinterest'?'en':'zh';
   const external=!Object.hasOwn(urls,site);
   const term=['bsky','x','pixiv'].includes(site)?compactTerm(site,style,index,terms,!!raw):
    external?ExtraSites.termFor(site,terms):site==='huaban'||specific||literal?terms[lang]:withStyle(terms[lang],lang,style);
   const pathSite=site==='pixiv';
   // A slash in a prompt must not create an extra route component.
   const safeTerm=pathSite?term.replace(/[/\\]+/g,' ').replace(/\s+/g,' ').trim():term;
   if(!safeTerm||pathSite&&/^\.{1,2}$/.test(safeTerm))throw Error('请填写具体搜索词');
   const encoded=encodeURIComponent(safeTerm);
   const url=external?ExtraSites.search(site,terms,style,index,raw):urls[site](encoded);
   return {id:'discover:'+site,name:SITES[site].name+' · '+safeTerm,site,term:safeTerm,url,discover:true};
  });
 }
 const api='https://public.api.bsky.app/xrpc/app.bsky.';
 async function request(path,params,signal){
  signal?.throwIfAborted();
  const timeout=AbortSignal.timeout(14000);
  const res=await Desktop.fetch(api+path+'?'+params,{credentials:'omit',cache:'no-store',redirect:'error',
   referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,timeout]):timeout});
  const denied='Bluesky 暂不允许匿名搜索，可继续使用画师订阅';
  if([401,403].includes(res.status))throw Error(denied);
  if(res.status===429)throw Error('Bluesky 请求过多，请稍后重试');
  let data;
  try{data=await res.json()}catch{signal?.throwIfAborted();throw Error('Bluesky 返回了非预期内容 · '+res.status)}
  if(/auth|token|unauthorized|forbidden/i.test(data?.error||''))throw Error(denied);
  if(!res.ok||data?.error)throw Error('Bluesky 接口错误 · '+res.status);
  return data;
 }
 async function searchBsky(source,signal){
  const term=String(source.term||'').trim();
  if(!term) throw Error('请先填写搜索词');
  const data=await request('feed.searchPosts',new URLSearchParams({q:term,sort:'latest',limit:20}),signal);
  if(!Array.isArray(data?.posts))throw Error('Bluesky 搜索结果格式异常');
  const pending=[],seen=new Set(),authors=new Set();
  for(const post of data.posts){
   const actor=post?.author?.did;
   if(!/^did:(?:plc:[a-z2-7]{24}|web:[\w.-]+(?:%3A\d+)?(?::[\w.-]+)*)$/.test(actor))continue;
   if(!post.record||!post.uri?.startsWith('at://'+actor+'/app.bsky.feed.post/')||post.uri.split('/').length!==5)continue;
   if(!post.embed?.images?.length || post.reason || post.record.reply)continue;
   if([...post.author.labels||[],...post.labels||[]].some(l=>l.val==='!no-unauthenticated'))continue;
   let pictures;
   try {pictures=readFeed([{post}],{actor,trust:false})}
   catch {continue}
   for(const item of pictures){
    if(seen.has(item.id)||Signals.check(item.text).unsafe)continue;
    seen.add(item.id);authors.add(actor);
    pending.push({actor,item,description:post.author.description});
    if(pending.length>=25)break;
   }
   if(pending.length>=25)break;
  }
  // Public search often carries only a basic author object. Fetch bios in one
  // bounded request. Associate them by DID, never display name or result order.
  const bios=new Map();let note='';
  if(authors.size){
   const params=new URLSearchParams();
   for(const did of authors)params.append('actors',did);
   try{
    const {profiles}=await request('actor.getProfiles',params,signal);
    if(!Array.isArray(profiles))throw Error();
    for(const p of profiles)if(authors.has(p.did))bios.set(p.did,p);
   }catch(e){
    signal?.throwIfAborted();
    note='暂未取得完整画师简介，按已公开的帖子信息筛选';
   }
  }
  signal?.throwIfAborted();
  const items=[];
  for(const {actor,item,description} of pending){
   const author=bios.get(actor);
   if(author?.labels?.some(l=>/!no-unauthenticated|!hide|!warn|!takedown|!no-promote|spam|porn|sexual|nudity|gore|adult|graphic-media|nsfw/i.test(l.val)))continue;
   const bio=String(author?.description??description??'').slice(0,3000);
   const flags=Signals.check(bio);
   if(flags.unsafe)continue;
   if(flags.risk){item.claim='';item.fileRisk='画师简介 · '+flags.risk}
   else if(flags.repost){item.claim='';item.text+='\n'+bio}
   else if(flags.hand)item.claim='画师简介自述手绘或未使用生成式 AI';
   items.push(item);
  }
  if(!items.length)note='本次搜索未找到可公开查看的原创图片';
  return {items,note};
 }
 return Object.freeze({translate,sites,searchSites,topics,sources,searchBsky});
})();
