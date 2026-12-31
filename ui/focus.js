'use strict';
// A pinned subject is private to the main refresh button. It never mutates
// search prompts, topic rotation, the user's subscriptions or personal picks.
const ArtFocus=(()=>{
 function clean(x){
  if(typeof x!=='string')return '';
  const value=x.normalize('NFKC').replace(/[\u0000-\u001f\uD800-\uDFFF]+/gu,' ').replace(/^\s*#+/,'').replace(/\s+/g,' ').trim();
  const short=[...value].slice(0,48).join('');
  return /[\p{L}\p{N}]/u.test(short)?short:'';
 }
 function current(){
  const f=prefs.range?.focus,ip=clean(f?.ip),role=clean(f?.role);
  return ip||role?{ip,role,label:[ip,role].filter(Boolean).join(' · ')}:null;
 }
 const literal=s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
 function matcher(name){
  const info=IpTags.lookup(name),tests=info.aliases.filter(Boolean).map(word=>{
   const w=word.normalize('NFKC').toLowerCase();
   const tight=[...w].length<=1;
   const left=tight?'(?<![\\p{L}\\p{N}])':/^[a-z0-9]/.test(w)?'(?<![a-z0-9])':'';
   const right=tight?'(?![\\p{L}\\p{N}])':/[a-z0-9]$/.test(w)?'(?![a-z0-9])':'';
   return new RegExp(left+literal(w).replace(/[\s_·・:☆★–—-]+/g,'[ _·・:☆★–—-]*')+right,'u');
  });
  return {...info,test:(tags,text)=>tags.includes(info.tag)||tests.some(re=>re.test(text))};
 }
 function target({ip,role,label}){
  const title=ip&&matcher(ip),character=role&&matcher(role);
  const tied=!!(title&&character&&!character.weak&&character.parent===title.tag);
  const terms={};
  for(const lang of ['zh','ja','en','ko']){
   // A single native character tag is more productive on Pixiv for known pairs.
   terms[lang]=[title&&!(lang==='ja'&&tied)&&title[lang],character&&character[lang]].filter(Boolean).join(' ');
  }
  const tasks=Discovery.sources(prefs.range.sites,label,0,'any',true,terms)
   .map(r=>({...r,topic:label,styleRequest:'any'}));
  function matches(row){
   const tags=IpTags.infer(row);
   const raw=[row.title!==row.style?row.title:'',row.site==='bsky'?row.ipText:row.text,row.visualTags,...(Array.isArray(row.hashtags)?row.hashtags:[])];
   let text=raw.filter(Boolean).join('\n').normalize('NFKC').toLowerCase().replace(/(?:https?:\/\/|www\.)\S+|@[\w.\-\p{L}]+/gu,' ');
   for(const name of [row.author,row.accountHandle].map(clean))if(name.length>=2)text=text.replaceAll(name.toLowerCase(),' ');
   if(character&&!character.test(tags,text))return false;
   return !title||title.test(tags,text)||row.site!=='huaban'&&tied&&!tags.length;
  }
  return {tasks,matches,label};
 }
 const anatomy=new Set('人体 美术解剖 肌肉结构 骨骼结构 头部结构 躯干 胸腔 骨盆 肩部 手臂 腿部 手部 足部 手势 背部结构 腰部结构 手指 握拳'.split(' '));
 const pose=new Set('人体动态 动态姿势 动作设计 动作分解 战斗动作 动作参考 战斗姿势 奔跑 跳跃 出拳 飞踢 下蹲 弯腰 转身 站姿 坐姿 拔刀 挥剑 拔剑'.split(' '));
 const general=new Set('人体 美术解剖 人体动态 动态姿势 动作设计 动作分解 动作参考'.split(' '));
 const anatomyCue=/(?:人体|人體|艺用解剖|美術解剖|美术解剖|骨骼|骨架|胸廓|骨盆|肩胛|肌肉|解剖学|筋肉|骨格|人体デッサン|手の描き方|脚の描き方|인체|해부학|\b(?:anatomy|anatomical|figure drawing|gesture drawing|rib ?cage|muscle study|head construction)\b)/i;
 const poseCue=/(?:动作(?:参考|速写|设计|拆解|分解|练习|研究|设定)|姿势|姿态|动态(?:参考|速写|练习|研究)|人体动态|战斗动作|挥剑|拔刀|出拳|飞踢|奔跑|跳跃|转身|坐姿|站姿|アクション作画|ポーズ|動作分解|クロッキー|포즈|크로키|\b(?:gesture drawings?|poses?|action sequence|action study|combat animation|animation breakdown|keyframes?|running|sprinting|jumping|punching|kicking|sword swing)\b)/i;
 // Detect study requests only in 找参考. Keep exclusions local and remove
 // filler words before building multilingual, style-neutral site queries.
 function reference(raw){
  const original=Keywords.prepare(raw);
  const keys=original.wanted.map(t=>t.label);
  const kind=keys.some(k=>pose.has(k))||/动作|動作|姿势|姿勢|姿态|动态速写|gesture drawing|\bposes?\b|ポーズ/i.test(original.network)?'动作':
   keys.some(k=>anatomy.has(k))||anatomyCue.test(original.network)?'人体':'';
  if(!kind)return original;
  const network=original.network.replace(/(?:美术|美術|绘画|繪畫|艺用|藝術家用)\s*(?=人[体體])/g,'')
   .replace(/(动作|动态|姿势|姿态|動作|姿勢)\s*(?:参考|參考)[图圖]?/g,'$1参考')
   .replace(/(?<!动作|動作|动态|姿势|姿态|姿勢)参考图?|參考圖|知识|知識|教学|教程|怎么画|如何画|帮我找|请找/g,' ')
   .replace(/(?:人体解剖学|艺用解剖)/g,'美术解剖').replace(/人體結構/g,'人体结构')
   .replace(/(?:人体动态|动态速写|姿势|姿态|动作)图(?=$|\s)/g,s=>s.slice(0,-1))
   .replace(/^(?:动作|动态|姿势|姿态|動作|姿勢)$/,'动作参考')
   .replace(/\s+/g,' ').trim()||original.network;
  const plan=Keywords.prepare(network);
  const details=plan.wanted.filter(t=>(anatomy.has(t.label)||pose.has(t.label))&&!general.has(t.label));
  return {...plan,raw:original.raw,blocked:original.blocked,study:{kind,details}};
 }
 function studyMatch(study,hits,text){
  if(study.details.length)return study.details.some(t=>hits.includes(t.label));
  return study.kind==='人体'?anatomyCue.test(text):poseCue.test(text);
 }
 function studyAllowed(r){
  if(typeof Refs==='undefined'||!Refs.study||!Refs.active||!Refs.filtering)return false;
  // Other workflows can start while a reference result remains on screen.
  // An original-quality retry is busy too, but still belongs to the reference.
  const run=typeof latestRun==='undefined'?null:latestRun;
  if((run&&run.kind!=='ref')||(typeof Personal!=='undefined'&&Personal.active))return false;
  if(Refs.online&&run?.kind!=='ref'&&!Refs.contains(r.id))return false;
  const text=[r.title,r.site==='bsky'?r.ipText:r.text,r.visualTags,...(Array.isArray(r.hashtags)?r.hashtags:[])].join('\n').normalize('NFKC').toLowerCase();
  if(/未完成|半成品|未完稿|没画完|未画完|畫到一半|画到一半|制作途中|描きかけ|미완성|\b(?:w\.?i\.?p|unfinished|work[ -]in[ -]progress|not (?:yet )?(?:finished|done))\b/i.test(text))return false;
  const study=Refs.study;
  const hits=study.details.filter(t=>t.tests.some(x=>typeof x==='string'?text.includes(x):x.test(text))).map(t=>t.label);
  return studyMatch(study,hits,text);
 }
 function options(values){return values.map(s=>'<option value="'+esc(s)+'"></option>').join('')}
 function rangeHTML(){
  const {ip='',role=''}=current()||{};
  return '<section id="focusPanel" aria-label="IP 和角色定向刷新">'+
   '<div class="rangeTitle"><h3>定向刷新</h3><button type="button" class="link" id="focusClear">清除定向</button></div>'+
   '<div class="focusFields"><label>作品 / IP<input type="text" id="focusIP" list="focusIPs" placeholder="如 明日方舟" maxlength="48" autocomplete="off" value="'+esc(ip)+'"></label>'+
   '<label>角色<input type="text" id="focusRole" list="focusRoles" placeholder="如 阿米娅" maxlength="48" autocomplete="off" value="'+esc(role)+'"></label>'+
   '<button type="button" id="focusNow" class="secondary">定向刷新</button></div>'+
   '<datalist id="focusIPs">'+options(IpTags.options())+'</datalist><datalist id="focusRoles">'+options(IpTags.options(ip))+'</datalist>'+
   '<p>可只填一项，也可输入列表外的名称。自动记住，下次一键刷新只看匹配作品。随机发现、找参考和个性化不受影响。</p></section>';
 }
 function sync(){
  const pin=current(),refresh=$('#refresh'),scope=$('#rangeButton'),menu=$('#focusPicker');
  if(!scope||!refresh)return;
  if(menu)menu.title=pin?'当前定向 · '+pin.label:'按作品或角色刷新';
  scope.classList.toggle('pinnedSubject',!!pin&&!Refs.active&&!TopSearch.active);
  scope.title=pin?'定向刷新 · '+pin.label+'，点击更改或清除':'自定义刷新与找参考的范围';
  if(!pin)return;
  if(!busy){refresh.querySelector('span').textContent='定向刷新';refresh.title='仅刷新 · '+pin.label}
  if(!Refs.active&&!TopSearch.active)scope.querySelector('span').textContent='定向 · '+pin.label;
  if(!Refs.active&&page!=='stars')$('#run').textContent='定向刷新';
 }
 function init(){
  if(!EXT)return;
  const picker=document.createElement('button');
  picker.id='focusPicker';picker.className='sideBtn';picker.textContent='IP / 角色定向';
  $('#browseList [data-go-to="random"]').before(picker);
  picker.onclick=()=>{
   if(page==='stars')$('#browseMode').click();
   openPanel('range');$('#focusIP')?.focus();
  };
  function changed(){
   if(busy)return;
   const ip=clean($('#focusIP').value),role=clean($('#focusRole').value),previous=prefs.range.focus?.ip||'';
   if(ip||role)prefs.range.focus={ip,role};else delete prefs.range.focus;
   updateStatus();
   if(previous!==ip)$('#focusRoles').innerHTML=options(IpTags.options(ip));
  }
  const field=e=>e.target.id==='focusIP'||e.target.id==='focusRole';
  panel.addEventListener('input',e=>{if(field(e)&&!e.isComposing)changed()});
  panel.addEventListener('change',e=>{if(field(e)&&!busy){changed();savePrefs()}});
  panel.addEventListener('keydown',e=>{
   if(e.key!=='Enter'||!field(e)||e.isComposing||busy)return;
   e.preventDefault();$('#focusNow').click();
  });
  panel.addEventListener('click',e=>{
   if(busy)return;
   if(e.target.id==='focusClear'){
    $('#focusIP').value=$('#focusRole').value='';changed();savePrefs();$('#focusIP').focus();
   }else if(e.target.id==='focusNow'){
    changed();if(!current())return toast('请先填写作品名或角色名');
    savePrefs();manager.close();choose('gallery');refresh();
   }
  });
  sync();
 }
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
 return Object.freeze({current,target,reference,studyMatch,studyAllowed,rangeHTML,sync});
})();
