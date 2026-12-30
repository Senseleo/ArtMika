'use strict';
// Only topic keys already enabled by the user ever reach Scope.plan. Preferences and feedback stay local.
const Taste=(()=>{
 const initial=()=>({enabled:true,learn:true,explore:25,boost:[],votes:[]});
 const cfg=()=>prefs.taste??=initial();
 const labels=()=>Discovery.topics.map(t=>t.zh);
 const topics=()=>[...prefs.range.topics.map(i=>Discovery.topics[i]?.zh).filter(Boolean),...prefs.range.enabledCustom];
 const matchers=[
  /游戏插画|同人|ゲーム|手游|原神|崩铁|绝区零|東方project|fanart|game ?art|game illustration|게임|블루아카이브/i,
  /角色|人物|立绘|人设|衣装|设定|キャラ|character|캐릭터|原创女|女騎士|oc\b/i,
  /动画背景|动漫背景|背景美術|anime background|アニメ背景|배경미술/i,
  /二次元|动漫|美少女|アニメ|anime|少女|만화|manga|イラスト|애니|일러스트/i,
  /像素|ドット絵|pixel|픽셀|ドットアート/i,
  /哥特|哥德|ゴシック|gothic|고딕|尖塔|古堡|恶魔城|吸血鬼|vampire/i,
  /构图|構図|构成|composition|구도|透视|俯视|仰视/i,
  /动态|动作|速写|姿势|姿态|持剑|挥剑|pose|gesture|ポーズ|크로키|액션|战斗|打斗/i,
  /绘制过程|绘画过程|线稿|草稿|步骤|メイキング|making|process|wip\b|sketch|그림과정/i,
  /风景|场景|街道|城堡|环境|風景|背景イラスト|landscape|forest|environment|배경원화|풍경/i,
  /怪物|怪兽|怪獣|异兽|魔兽|龙|龍|ドラゴン|モンスター|dragon|monster|creature|몬스터|드래곤/i,
  /卡牌|卡图|卡面|遊戯王|游戏王|カードイラスト|card art|card illustration|tcg|카드 일러스트/i,
  /机甲|機甲|机体|高达|ガンダム|メカ|mecha|gundam|메카/i,
  /人物插[画畫]|角色插[画畫]|人物イラスト|キャラクターイラスト|character\s*(?:illustration|art)|인물\s*일러스트/i,
  /立绘|立繪|全身(?:像|图|圖)|立ち絵|full[- ]?body(?:\s*character)?(?:\s*art)?|캐릭터\s*전신/i,
  /肖像|头像|頭像|半身像|ポートレート|portrait|인물화|초상화/i
 ];
 const other=[
 ['黑白',/黑白|线稿|線画|monochrome|line ?art|흑백/i],['逆光',/逆光|backlight|역광/i],['厚涂',/厚涂|厚塗|painterly/i],
 ['水彩',/水彩|watercolou?r|수채화/i],['赛璐璐',/赛璐璐|セル塗|セルルック|cel shad/i],['奇幻',/奇幻|fantasy|ファンタジー|판타지/i],
 ['夜景',/夜景|月夜|夜晚|夜空|星空|night|야경/i],['白发',/白发|银发|白髪|銀髪|white hair|silver hair|백발/i],['盔甲',/重甲|铠甲|盔甲|骑士|騎士|armor|knight|기사/i]
 ];
 const key=r=>r.fingerprint||r.id;
 function describe(r){
  const text=[r.title,r.style,r.text,r.visualTags].join(' ').normalize('NFKC');
  const cues=labels().filter((t,i)=>matchers[i]?.test(text));
  cues.push(...Subject.categories(r));
  for(const t of prefs.range.custom)if(text.toLowerCase().includes(t.toLowerCase()))cues.push(t);
  for(const [name,exp] of other)if(exp.test(text))cues.push(name);
  const tones=String(r.colorTags||'').split(/\s+/).filter(t=>/^(冷色|暖色|暗调|明亮|[蓝紫青粉红金黄]色)$/.test(t));
  return {id:key(r),artist:r.author?mutedId(r):'',cues:[...new Set(cues)],tones:tones.slice(0,3)};
 }
 function profile(pool=rows){
  const t=cfg(),artists=new Map(),tags=new Map(),tones=new Map(),votes=new Map();
  function inc(m,k,v){if(k)m.set(k,(m.get(k)||0)+v)}
  function put(f,v){
   inc(artists,f.artist,v);
   for(const name of f.cues)inc(tags,name,v);
   for(const tone of f.tones)inc(tones,tone,v*.48);
  }
  for(const f of t.votes){votes.set(f.id,f.sign);put(f,f.sign*2)}
  if(t.learn){
   const positive=new Set([...prefs.stars,...prefs.boards.flatMap(b=>b.ids)]);
   const counted=new Set(votes.keys());
   for(const r of pool)if(positive.has(r.id)&&!counted.has(key(r))&&r.status==='ok'&&!hidden(r)){
    put(describe(r),1);counted.add(key(r));
   }
  }
  for(const topic of t.boost)inc(tags,topic,4);
  for(const f of prefs.disliked||[])if(f.kind==='quality'&&f.artist)inc(artists,f.artist,-4);
  return {artists,tags,tones,votes};
 }
 const bound=n=>Math.max(-5,Math.min(n||0,5));
 function score(f,p){
  let value=bound(p.artists.get(f.artist))*1.35;
  for(const tag of f.cues)value+=bound(p.tags.get(tag));
  for(const tone of f.tones)value+=bound(p.tones.get(tone))*.5;
  const pin=p.votes.get(f.id);
  return pin===-1?-100:pin===1?value+5:value;
 }
 function pick(bag){
  if(bag.length<2)return 0;
  const t=cfg();
  const any=()=>Math.floor(Math.random()*bag.length);
  if(!t.enabled||Math.random()<t.explore/100)return any();
  const {tags}=profile();
  const weights=bag.map(v=>Math.exp(bound(tags.get(typeof v==='number'?Discovery.topics[v]?.zh:v))*.55));
  let roll=Math.random()*weights.reduce((a,b)=>a+b,0);
  for(let i=0;i<bag.length;i++){roll-=weights[i];if(roll<0)return i}
  return bag.length-1;
 }
 function sorted(pool,explore=false,all=rows){
  const t=cfg();if(!t.enabled)return pool.slice();
  const p=profile(all);
  const candidates=pool.map(r=>{const f=describe(r);return {r,f,score:score(f,p)}}).sort((x,y)=>y.score-x.score);
  if(!explore||!candidates.length)return candidates.map(x=>x.r);
  const taken=new Map(),out=[];
  // Select one artist at a time within the current freshness group.
  const batch=candidates;
   while(batch.length){
    const guess=out.length&&Math.random()<t.explore/100;
    let best=-Infinity,at=0;
    for(let i=0;i<batch.length;i++){
     const {f,score:s}=batch[i],a=f.artist;
     const value= (guess&&s>=0?Math.random()*20:s) - Math.min(taken.get(a)||0,8)*2.8;
     if(value>best){best=value;at=i}
    }
    const k=batch.splice(at,1)[0];out.push(k.r);if(k.f.artist)taken.set(k.f.artist,1+(taken.get(k.f.artist)||0));
   }
  return out;
 }
 function order(ids,pool){
  if(!cfg().enabled)return ids.slice();
  const map=new Map(pool.map(r=>[r.id,r]));
  const fresh=new Set(prefs.newIds);
  function rank(arr){return sorted(arr.map(id=>map.get(id)).filter(Boolean),true,pool).map(r=>r.id)}
  return rank(ids.filter(id=>fresh.has(id))).concat(rank(ids.filter(id=>!fresh.has(id))),ids.filter(id=>!map.has(id)));
 }
 function controls(item){
  if(item.site==='prints')return '';
  const t=cfg(),f=describe(item),current=t.votes.find(v=>v.id===f.id)?.sign;
  if(!t.enabled)return '<button class="tasteLink" data-tune>开启个性化刷图</button>';
  const p=profile(),why=[];
  if(p.artists.get(f.artist)>0)why.push('常看画师');
  why.push(...f.cues.filter(x=>p.tags.get(x)>0),...f.tones.filter(x=>p.tones.get(x)>0));
  return '<div class="feedback"><button data-vote="1" aria-pressed="'+(current===1)+'">'+icon('plus',14)+'多看这类</button><button data-vote="-1" aria-pressed="'+(current===-1)+'">'+icon('minus',14)+'少看这类</button></div><button class="tasteLink" data-tune>'+esc(current===-1?'已降低相似作品的排序':why.length?'偏好匹配 · '+why.slice(0,3).join('、'):'调整刷图偏好')+icon('right',12)+'</button>';
 }
 function vote(r,sign){
  const t=cfg(),f=describe(r),old=t.votes.find(x=>x.id===f.id);
  t.votes=t.votes.filter(x=>x.id!==f.id);
  if(old?.sign!==sign)t.votes.push({...f,sign});
  t.votes=t.votes.slice(-500);
  savePrefs();details();
  toast(old?.sign===sign?'已撤回反馈':sign===1?'下次优先推荐这类作品':'下次减少这类作品，仍可在图库查看',1700);
 }
 function open(){
  const t=cfg(),p=profile(),items=topics(),more=[...p.tags].filter(([k,v])=>v>0&&!t.boost.includes(k)).sort((a,b)=>b[1]-a[1]).slice(0,6);
  const dialog=Studio.openDialog('个性化刷图',
   '<label class="preferenceRow"><div><b>按偏好刷新</b><p>在选定的平台、画风和题材内挑选搜索词，再为通过筛选的作品排序。</p></div><input type="checkbox" id="tasteOn" '+(t.enabled?'checked':'')+'></label>'+
   '<div id="preferenceBody" '+(!t.enabled?'hidden':'')+'><h3>更想看什么</h3><div class="rangeTags">'+items.map((v,i)=>'<button data-topic="'+i+'" aria-pressed="'+t.boost.includes(v)+'">'+esc(v)+'</button>').join('')+'</div>'+
   '<label class="preferenceRow"><div><b>参考收藏和参考集</b><p>同时参考你标记的「多看」和「少看」。</p></div><input type="checkbox" id="tasteLearn" '+(t.learn?'checked':'')+'></label>'+
   '<div class="exploreHead"><b>探索新内容</b><output id="exploreValue">'+t.explore+'%</output></div><input id="explore" type="range" min="0" max="100" step="5" value="'+t.explore+'" aria-label="探索新内容的概率"><div class="exploreHead muted"><span>偏向熟悉题材</span><span>更多随机探索</span></div>'+
   '<div class="learned"><b>已记录 '+t.votes.length+' 条反馈</b><p>'+esc(more.length?'偏好线索 · '+more.map(x=>x[0]).join('、'):'选中作品后，点右侧「多看这类」或「少看这类」。')+'</p></div></div>'+
   '<p class="modalMsg">偏好只存于本机。随机发现与找参考不使用个性排序。可在「范围」里添加自定义题材。</p>'+
   '<div class="dialogButtons"><button class="link" id="clearTaste">重置偏好</button><button class="secondary" id="finishTaste">完成</button><button class="primary" id="tryTaste" '+(busy?'disabled':'')+'>现在刷新</button></div>', 'prefsDialog');
  const changed=()=>{savePrefs();render()};
  $('#tasteOn').onchange=e=>{t.enabled=e.target.checked;if(!t.enabled&&prefs.sort===3)prefs.sort=0;changed();open()};
  if($('#tasteLearn'))$('#tasteLearn').onchange=e=>{t.learn=e.target.checked;changed();open()};
  dialog.querySelectorAll('[data-topic]').forEach(btn=>btn.onclick=()=>{
   const word=items[+btn.dataset.topic];t.boost=t.boost.includes(word)?t.boost.filter(x=>x!==word):[...t.boost,word];btn.setAttribute('aria-pressed',String(t.boost.includes(word)));changed();
  });
  $('#explore').oninput=e=>{$('#exploreValue').textContent=(t.explore=+e.target.value)+'%'};$('#explore').onchange=changed;
  $('#clearTaste').onclick=e=>{
   if(!e.target.dataset.confirm){e.target.dataset.confirm='true';e.target.textContent='确认清除反馈与手选偏好';return}
   prefs.taste=initial();changed();open();toast('已重置，原有收藏和参考集仍保留');
  };
  $('#finishTaste').onclick=()=>dialog.close();$('#tryTaste').onclick=()=>{dialog.close();if(!busy)refresh()};
 }
 function init(){
  document.addEventListener('click',e=>{
   if(e.target.closest('[data-tune]'))return open();
   const btn=e.target.closest('#details [data-vote]'),r=btn&&shown.find(x=>x.id===selected);
   if(r)vote(r,+btn.dataset.vote);
  });
 }
 return {init,open,controls,order,pick,score,sorted,profile,describe,vote};
})();
