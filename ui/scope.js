'use strict';
const Scope=(()=>{
 const language={jp:'日系二次元',kr:'韩系二次元',any:'不限画风'};
 const standardSites=()=>[...AnonymousSources.defaults];
 const initial=()=>({sites:standardSites(),styles:['jp','kr'],topics:Discovery.topics.map((_,i)=>i),custom:[],enabledCustom:[],extra:true,edition:38,keepSubjects:true,pixivOpen:false,peopleFirst:true,finishedOnly:true,huabanConsent:false,topicCount:Discovery.topics.length});
 if(!prefs.range){prefs.range=initial();prefs.prints=false}
 prefs.range.enabledCustom??=[...prefs.range.custom];
 const cfg=()=>prefs.range;
 function upgrade(){
  const old=prefs.range.sites||[];
  const migrated=prefs.range.anonymousEdition!==1;
  if(migrated){prefs.range.previousSources=old.slice();prefs.range.sites=[...AnonymousSources.defaults];prefs.range.anonymousEdition=1;prefs.autoSessions=false;prefs.mhsSession=false;}
  prefs.range.sites=(prefs.range.sites||[]).filter(s=>AnonymousSources.isAuto(s)&&(s!=='safebooru'||prefs.range.safebooruConsent===true));
  if(!prefs.range.sites.length)prefs.range.sites=[...AnonymousSources.defaults];
  let changed=upgradeRange();
  prefs.range.sites=(prefs.range.sites||[]).filter(s=>AnonymousSources.isAuto(s)&&(s!=="safebooru"||prefs.range.safebooruConsent===true));if(!prefs.range.sites.length)prefs.range.sites=[...AnonymousSources.defaults];changed=changed||migrated;
  const c=cfg();
  // 4.2 enabled this provider by default. Require one explicit opt-in for
  // the new unverified mode, without touching other site preferences.
  if(c.huabanConsent!==true&&c.sites.includes('huaban')){
   c.sites=c.sites.filter(x=>x!=='huaban');
   if(!c.sites.length)c.sites=standardSites();
   changed=true;
  }
  if(c.topics.length===19&&!c.topicCount&&Array.from({length:19},(_,i)=>i).every(i=>c.topics.includes(i))){
   c.topics=initial().topics;changed=true;
  }
  if(!c.topicCount){c.topicCount=Discovery.topics.length;changed=true}
  return changed;
 }
 function upgradeRange(){
  const c=cfg();
  if(c.edition>=38)return;
  if(c.edition===35){
   // Extend only a previously full selection. Preserve custom topics, restrictions and site switches.
   if(c.topics.length===16&&Array.from({length:16},(_,i)=>i).every(i=>c.topics.includes(i)))c.topics=initial().topics;
   c.edition=38;return true;
  }
  const current=Discovery.sites,active=f=>current.includes(f.site);
  const retired=prefs.feeds.filter(f=>!active(f));
  if(retired.length)prefs.retiredFeeds=[...(prefs.retiredFeeds||[]),...retired];
  prefs.feeds=prefs.feeds.filter(active);
  prefs.log=prefs.log.filter(active);
  prefs.success=prefs.log.filter(r=>!r.error&&r.read).length;
  if(prefs.dailyPicks)prefs.dailyPicks=Object.fromEntries(Object.entries(prefs.dailyPicks).filter(([site])=>current.includes(site)));
  for(const a of prefs.priority?.artists||[]){
   a.links=Priority.cleanLinks(a.links||[]);
   a.candidates=Priority.cleanLinks(a.candidates||[]);
  }
  const selected=current.filter(k=>c.sites.includes(k));
  const oldAll=!(c.edition>=33)&&c.sites.length===7&&['bsky','pixiv','x','xiaohongshu','huaban','pinterest'].every(k=>selected.includes(k));
  c.sites=oldAll||!selected.length?[...current]:selected;
  const prevCount=c.edition>=33?13:10;
  if(c.topics.length===prevCount&&Array.from({length:prevCount},(_,i)=>i).every(i=>c.topics.includes(i)))c.topics=initial().topics;
  c.custom??=[];c.enabledCustom??=[...c.custom];c.keepSubjects??=true;
  c.pixivOpen=false;c.peopleFirst=true;c.finishedOnly=true;c.edition=38;
  return true;
 }
 // Only consider engagement counters attached to a work, never the artist's
 // follower totals, number of views, or an unrelated number in its title.
 function popularPixiv(r){
  return r.site==='pixiv'&&[r.likeCount,r.bookmarkCount].some(v=>Number.isSafeInteger(v)&&v>=1000);
 }
 const commission=/约稿|約稿|稿件|委[托託]|依頼(?:絵|品|募集|受付)|ご依頼|リクエスト(?:絵|募集|受付)|(?:^|[^a-z])(?:skeb|commissions?|commissioned)(?![a-z])/i;
 const background=/(?:背景|[场場]景|[风風]景)(?:[练練][习習]|[临臨]摹|習作|美[术術]|練習|速写)|\b(?:background|environment|landscape) (?:practice|sketch(?:es)?|stud(?:y|ies))\b/i;
 function publication(r){
  if(r.site!=='pixiv'&&r.site!=='xiaohongshu')return '';
  if(r.ambiguous||AccountKey.blocked(r,prefs.muted))return '';
  const px=r.site==='pixiv',site=px?'pixiv':'小红书';
  if(popularPixiv(r))return 'pixiv · 单幅作品获赞或收藏达千次';
  const account=nativeAuthor(r);
  const work=[r.title,r.text,...(Array.isArray(r.hashtags)?r.hashtags:[])].join('\n');
  if(commission.test(work)||px&&commission.test(r.author||''))return site+' · '+(account?'站内账号 · ':'')+'约稿或委托线索';
  if(!px&&background.test(work))return '小红书 · '+(account?'站内账号 · ':'')+'背景练习';
  if(account)return site+' · 已定位站内作者主页';
  if(px&&/^https:\/\/(?:(?:www|m)\.)?pixiv\.net\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?artworks\/[1-9]\d*\/?(?:[?#]|$)/i.test(r.url||''))return 'pixiv · 已定位原站作品页';
  return '';
 }
 function relaxed(r){return r.site==='huaban'||Priority.known(r)||r.site==='pixiv'&&cfg().pixivOpen===true||!!publication(r)}
 // A site's own byline is sufficient for style and hand-drawing evidence.
 // This never promotes a same-name cross-site match or weakens AI screening.
 function nativeAuthor(r){
  if(!['pixiv','xiaohongshu','mihuashi'].includes(r.site)||!r.profile)return false;
  const id=AccountKey.of(r);
  if(!id||AccountKey.blocked(r,prefs.muted))return false;
  if(r.site==='mihuashi')return !!r.artistId&&id.endsWith('/'+r.artistId);
  return true;
 }
 function subject(r){
  if(cfg().keepSubjects===false||r.site==='prints'||r.site==='huaban')return '';
  const label=Subject.label(r);
  if(!label||['二次元创作','原画设计'].includes(label)&&cfg().styles.length===1&&!cfg().styles.includes('any'))return '';
  return label;
 }
 function styles(){const a=cfg().styles;return a.length===2?'二次元优先':language[a[0]]+(a[0]==='any'?'':'优先')}
 function sites(){return cfg().sites.length===Discovery.sites.length?'全平台':cfg().sites.length+' 个平台'}
 function caption(){return sites()+' · '+styles()}
 function styleOf(item){
  if(item.site==='prints')return 'other';
  const t=[item.title,item.text,item.visualTags].join(' ').normalize('NFKC').toLowerCase();
  if(/(?:非二次元|非日系|非韩系|欧美风|欧美画风|美漫风|真人实拍|写真摄影|风光摄影|人像摄影|真人照片|超写实|写实风|拟真风格|美式卡通|西方油画|实拍照片|照片分享|写真撮影|実写|실사풍|극사실주의|미국만화|western (?:comic|cartoon|style)|realistic portrait|photorealis|hyperrealis|realism\b|oil painting|stock photo|cosplay|cosplayer)/.test(t))return 'other';
  if(['jp','kr','anime','other','unknown'].includes(item.visualStyle))return item.visualStyle;
  const kr=/(?:韩系|韓系|韩式|韓式|韩风|韓風|韩漫|韓漫|韩游|韩国插画|韓国イラスト|한국풍|한국식|웹툰|만화풍|서브컬처|미소녀일러스트|미소녀게임|manhwa|korean[- ]?(?:anime|illustration|style|game art|webtoon)|webtoon|nikke|胜利女神|승리의여신|블루아카이브|에픽세븐|명일방주)/.test(t);
  const jp=/(?:日系|日式|日风|日漫|日韓風|日本动画|日系插画|和风插画|일본풍|일본애니|재패니메이션|日本アニメ|漫画絵|マンガ絵|アニメ塗り|アニメ風|アニメ絵|二次元イラスト|japanese[- ]?(?:anime|illustration|style|manga)|japanimation|\bmanga(?:art)?\b|touhou|東方project|东方project|ウマ娘|艦これ|プリキュア|初音ミク|vocaloid|ボカロ|ミクの日|プロセカ|ホロライブ)/.test(t);
  if(jp&&kr)return 'anime';
  if(kr)return 'kr';
  if(jp)return 'jp';
  if(/(?:二次元|动漫插画|动漫风|动漫人物|番剧|赛璐璐|萌系|美少女|乙女向|兽耳娘|漫画风|動漫|漫画イラスト|キャラ絵|アニメ|萌え絵|女の子イラスト|美少年イラスト|ブルアカ|学マス|東方イラスト|애니메이션|애니풍|미소녀|원신|붕괴|젠레스 존 제로|アークナイツ|原神|崩坏|崩壊|崩鐵|崩铁|绝区零|絶区零|ゼンゼロ|ゼンレスゾーンゼロ|明日方舟|碧蓝档案|蔚蓝档案|鸣潮|鳴潮|碧蓝航线|崩壞|少女前线|genshin|honkai|arknights|blue ?archive|wuwa|wuthering ?waves|zenless|azur ?lane|fate ?grand ?order|\bfgo\b|\banime\w*|#anime|vtuber|live2d)/.test(t))return 'anime';
  return 'unknown';
 }
 // Style is a discovery and ranking preference, never an admission rule.
 function styleBias(item){
  if(item.site==='huaban')return 0;
  const selected=cfg().styles;
  if(selected.includes('any'))return 0;
  const k=styleOf(item);
  if(selected.includes(k)||k==='anime'&&selected.length===2)return 2;
  return subject(item)?1:0;
 }
 function styleLabel(item){const design=Subject.categories(item);if(design.length)return design.filter(s=>['游戏原画','原画设计','动作设计'].includes(s)&&!(s==='原画设计'&&design.includes('游戏原画'))).join(' · ')||design[0];const extra=subject(item);if(extra)return extra;const tag=styleOf(item);return language[tag]||({anime:'二次元 · 未细分',other:'其他画风',unknown:'暂无明确线索'})[tag]}
 function activeSubscriptions(){
  return subscriptions().filter(s=>cfg().sites.includes(s.site));
 }
 // A shuffled rotation covers every selected theme on each site before
 // repeating. A coprime stride also spreads consecutive rounds across themes.
 function rotation(chosen,allTopics){
  const signature=JSON.stringify([chosen,allTopics]),n=allTopics.length;
  const prior=prefs.topicRotation,order=Array.from({length:n},(_,i)=>i);
  if(prior?.signature===signature&&Array.isArray(prior.order)&&prior.order.length===n&&
     new Set(prior.order).size===n&&prior.order.every(i=>Number.isInteger(i)&&i>=0&&i<n)&&
     Number.isInteger(prior.offset)&&prior.offset>=0&&prior.offset<n)return prior;
  for(let i=n-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1));
   [order[i],order[j]]=[order[j],order[i]];
  }
  return {signature,order,offset:0,style:Math.floor(Math.random()*2)};
 }
 function advance(deck,count){
  const n=deck.order.length;
  const gcd=(a,b)=>b?gcd(b,a%b):a;
  let stride=count%n||1;
  while(stride<n&&gcd(stride,n)!==1)stride++;
  const offset=(deck.offset+stride)%n;
  // Alternate JP/KR, avoiding a permanent pairing when n is even.
  const style=offset===0&&n%2===0?deck.style:1-deck.style;
  return {...deck,offset,style};
 }
 function plan(kind,phrase='',supplySites=[]){
  const webSearch=kind==='search',supply=kind==='personal';
  const {sites,styles:looks,topics,enabledCustom,extra}=cfg(),tasks=[];
  const chosen=webSearch?Discovery.searchSites():sites.filter(k=>AnonymousSources.isAuto(k));
  if(webSearch)kind='ref';
  if(kind==='subscriptions')return activeSubscriptions();
  const allTopics=[...new Set([...topics.filter(i=>Discovery.topics[i]),...(enabledCustom||[])])];
  if(!allTopics.length&&kind!=='ref')throw Error('请先选择一个题材');
  const personal=(kind==='daily'||supply)&&typeof Taste!=='undefined';
  const deck=kind==='ref'||personal?null:rotation(chosen,allTopics);
  const dailyPicks={},bags=new Map();
  // Rotate the character slots across sites so each platform can still surface other subjects.
  const people=personal&&cfg().peopleFirst!==false?allTopics.filter(t=>Quality.topic(t)):[];
  const others=allTopics.filter(t=>!people.includes(t));
  const split=people.length&&others.length;
  const slots=Math.round(chosen.length*.7),offset=(prefs.peopleOffset||0)%Math.max(chosen.length,1);
  const start=deck?deck.style:Math.floor(Math.random()*looks.length);
  for(const [n,site] of chosen.entries()){
   let selected=deck?allTopics[deck.order[(deck.offset+n)%allTopics.length]]:0;
   if(personal){
    const pool=!split?allTopics:(n+offset)%chosen.length<slots?people:others;
    let bag=bags.get(pool);
    if(!bag?.length){bag=pool.slice();bags.set(pool,bag)}
    const previous=prefs.dailyPicks?.[site];
    const available=bag.length>1?bag.filter(t=>t!==previous):bag.slice();
    const idx=Taste.pick(available);
    selected=available[idx]??available[0];
    bag.splice(bag.indexOf(selected),1);
    dailyPicks[site]=selected;
   }
   const topic=typeof selected==='number'?selected:0;
   const prompt=kind==='ref'?phrase:typeof selected==='string'?selected:'';
   let style=looks[(start+n)%looks.length];
   if(looks.length===2){
    if(/韩系|韩式|韩风|韩漫|韓系|韓風|웹툰|manhwa|korean/i.test(prompt))style='kr';
    else if(/日系|日式|日漫|日风|japanese|manga/i.test(prompt))style='jp';
   }
   const [source]=Discovery.sources([site],prompt,topic,style,webSearch);
   if(!source)continue;
   tasks.push({...source,styleRequest:style,topic:kind==='ref'?phrase:prompt||Discovery.topics[topic].zh});
  }
  if(!supply){
   if(deck)prefs.topicRotation=advance(deck,chosen.length);
   if(personal)prefs.dailyPicks=dailyPicks;
   if(split)prefs.peopleOffset=(offset+1)%Math.max(chosen.length,1);
  }
  if(kind==='daily'&&extra)tasks.push(...activeSubscriptions());
  return [...new Map(tasks.map(x=>[x.id,x])).values()];
 }
 function grant(){return Promise.resolve(true)}
 function draw(){
  const c=cfg(),list=(key,entries)=>'<div class="rangeTags">'+entries.map(([value,label])=>'<button data-rangekey="'+key+'" data-value="'+esc(value)+'" aria-pressed="'+c[key].includes(value)+'">'+(c[key].includes(value)?'✓ ':'')+esc(label)+'</button>').join('')+'</div>';
  panel.innerHTML='<div class="rangeTitle"><h3>刷新和找参考的平台</h3><button class="link" data-range="all">全选平台</button></div>'+
   list('sites',Discovery.sites.map(k=>[k,SITES[k].name]))+
   '<p>自动来源仅匿名公开 API：Bluesky 画师、Openverse 开放许可参考（由 Openverse 提供索引，非官方背书）、可选 Safebooru 个人参考。旧平台仅保留收藏和来源外链；不访问账号会话。</p>'+
   (typeof ArtFocus!=='undefined'?ArtFocus.rangeHTML():'')+
   '<h3>作品偏好</h3>'+
   '<label class="row"><div><b>优先角色和人物</b><p>一键刷新时，约七成平台搜索已选的人物题材。只选场景等其他题材时，仍按你的选择刷新。</p></div><input id="peopleFirst" type="checkbox" '+(c.peopleFirst!==false?'checked':'')+'></label>'+
   '<label class="row"><div><b>过滤低完成度作品</b><p>根据可用线索跳过草稿、未完成稿等作品。完成度判断可能有误，可在这里关闭。</p></div><input id="finishedOnly" type="checkbox" '+(c.finishedOnly!==false?'checked':'')+'></label>'+
   '<h3>画风偏好</h3><p>只影响搜索词和推荐顺序。其他画风和未标画风的作品也会保留。</p>'+list('styles',Object.entries(language))+
   '<label class="row"><div><b>优先 IP、怪物、游戏原画与动作设计</b><p>优先推荐这些题材，关闭后仍能看到相关作品。</p></div><input id="keepSubjects" type="checkbox" '+(c.keepSubjects!==false?'checked':'')+'></label>'+
   '<div class="rangeTitle"><h3>刷新题材</h3><button class="link" data-range="topics">全部题材</button></div>'+
   '<div class="rangeSolo"><label for="onlyTopic">只刷一个题材</label><select id="onlyTopic"><option value="-1">切换到单个题材…</option>'+[...Discovery.topics.map(t=>t.zh),...c.custom].map((x,i)=>'<option value="'+i+'">'+esc(x)+'</option>').join('')+'</select></div>'+
   list('topics',Discovery.topics.map((t,i)=>[i,t.zh]))+
   '<form id="customTopic"><input type="text" maxlength="60" placeholder="自定义题材，例如白发骑士、雪夜城堡"><button class="secondary" type="submit">添加</button></form>'+
   '<div class="rangeTags">'+c.custom.map((v,i)=>'<span><button data-rangekey="enabledCustom" data-value="'+esc(v)+'" aria-pressed="'+c.enabledCustom.includes(v)+'">'+(c.enabledCustom.includes(v)?'✓ ':'')+esc(v)+'</button> <button data-del="'+i+'" title="删除题材">×</button></span>').join('')+'</div>'+
   '<p>随机发现时，题材打乱后逐站轮换。仅选一个题材时所有平台搜索同一主题。「找参考」使用你的检索词，不占用随机题材。</p>'+
   '<label class="row"><div><b>一键刷新同时更新订阅</b><p>随机发现和找参考只用平台搜索。已关闭平台的订阅会跳过。</p></div><input type="checkbox" id="extraSources" '+(c.extra?'checked':'')+'></label>'+
   '<div class="tools"><button class="link" data-range="reset">恢复默认</button><button class="link" data-range="shuffle">按此范围随机刷新</button></div>';
  if(busy)panel.querySelectorAll('input,button').forEach(x=>x.disabled=true);
  for(const k of ['keepSubjects','peopleFirst','finishedOnly'])$('#'+k).onchange=e=>{if(!busy){c[k]=e.target.checked;update()}};
  $('#onlyTopic').disabled=busy;
  $('#onlyTopic').onchange=e=>{
   const i=+e.target.value;if(i<0||busy)return;
   c.topics=i<Discovery.topics.length?[i]:[];
   c.enabledCustom=i<Discovery.topics.length?[]:[c.custom[i-Discovery.topics.length]];
   update();
  };
  $('#extraSources').onchange=e=>{if(!busy){c.extra=e.target.checked;savePrefs();drawPanel()}};
 }
 function update(){
  savePrefs();render();const y=panel.scrollTop;drawPanel();panel.scrollTop=y;
 }
 panel.addEventListener('click',e=>{
  if(sheet!=='range'||busy)return;
  const b=e.target.closest('button');if(!b)return;
  const key=b.dataset.rangekey,op=b.dataset.range,c=cfg();
  if(op==='shuffle'){manager.close();refresh('random');return}
  if(op==='reset'){prefs.range={...initial(),custom:c.custom,anonymousEdition:1};if(chip==='huaban')chip='all'}
  else if(op==='all'){

   c.sites=[...AnonymousSources.defaults,...(c.safebooruConsent===true?["safebooru"]:[])];
  }
  else if(op==='topics'){c.topics=initial().topics;c.enabledCustom=[...c.custom]}
  else if(b.dataset.del!==undefined){
   const keep=c.enabledCustom.filter(v=>v!==c.custom[+b.dataset.del]);
   if(!keep.length&&!c.topics.length)return toast('请至少保留一个题材');
   c.enabledCustom=keep;
   c.custom.splice(+b.dataset.del,1);
  }else if(key){
   const v=key==='topics'?+b.dataset.value:b.dataset.value;
   if(key==='sites'&&v==='safebooru'&&!c.sites.includes(v)&&c.safebooruConsent!==true){Screening.askSafebooru(c,()=>{if(prefs.range!==c||busy)return;c.safebooruConsent=true;c.sites=[...new Set([...c.sites,v])];update()});return;}
   let next=c[key].includes(v)?c[key].filter(x=>x!==v):[...c[key],v];
   if(key==='styles'&&next.includes('any'))next=v==='any'?['any']:next.filter(x=>x!=='any');
   if(!next.length&&!(key==='topics'&&c.enabledCustom.length)&&!(key==='enabledCustom'&&c.topics.length))return toast('这组至少保留一项');
   c[key]=next;
   if(key==='sites'&&!next.includes('huaban')){
    c.huabanConsent=false;
    if(chip==='huaban')chip='all';
   }
  }else return;
  update();
 });
 panel.addEventListener('submit',e=>{
  if(e.target.id!=='customTopic')return;
  e.preventDefault();if(busy)return;
  const c=cfg(),v=e.target.querySelector('input').value.trim();
  if(!v||c.custom.includes(v))return toast('请填写新的题材');
  if(c.custom.length>=24)return toast('已添加 24 个题材，请先移除一项');
  c.custom.push(v);c.enabledCustom.push(v);update();
 });
 return {upgrade,relaxed,popularPixiv,publication,nativeAuthor,subject,plan,grant,draw,styleBias,styleLabel,caption,sites,styles,activeSubscriptions};
})();
