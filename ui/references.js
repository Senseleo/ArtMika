'use strict';
const Refs=(()=>{
 const box=$('#refbox'),input=$('#prompt'),picker=$('#pick'),drop=$('#drop'),message=$('#matchInfo'),mode=$('#mode'),hints=$('#hintbar');
 const metrics={color:'配色',layout:'构图',texture:'纹理'};
 let online=true,active=false,executed=false,searching=false,refError='',job=0,termJob=0,loadJob=0;
 let reference=null,samples=[],visualHits=new Map(),imageTerm='',autoText='',photoController=null,plan=null;
 let automatic=false,round=new Set();
 const ranking=new Map(),vectors=new Map();
 const key=r=>r.fingerprint||r.id;
 const tray=document.createElement('div');tray.id='refTray';tray.hidden=true;$('#findForm').after(tray);
 const blend=select('refBlend','多图匹配方式',[['all','兼顾全部'],['primary','主图优先'],['any','最像任一']],tray);
 blend.hidden=true;picker.multiple=true;mode.add(new Option('内容优先','content'));
 metrics.content='内容';drop.title='添加参考图，最多 6 张';$('#removeImage').title='移除主图';
 const excludes=item=>samples.some(s=>s.id===item.id);
 function combine(values,kind=blend.value){
  const avg=values.reduce((a,b)=>a+b,0)/values.length;
  return kind==='any'?Math.max(...values):kind==='primary'?values[0]*.65+avg*.35:avg*.8+Math.min(...values)*.2;
 }
 function trayUI(){
  tray.replaceChildren();tray.hidden=!samples.length;blend.hidden=samples.length<2;
  samples.forEach((s,i)=>{
   const b=document.createElement('button'),remove=document.createElement('button'),img=new Image();
   b.type=remove.type='button';b.className='sample';b.title=i?'设为主图':'当前主图';
   img.src=s.url;b.append(img,i?'图 '+(i+1):'主图');b.onclick=()=>{if(!i||searching)return;samples.unshift(...samples.splice(i,1));update()};
   remove.textContent='×';remove.title='移除图 '+(i+1);remove.onclick=()=>discard(i);
   tray.append(b,remove);
  });
  const add=document.createElement('button');add.textContent='＋ 添加图片';add.type='button';add.disabled=samples.length>=6;add.onclick=()=>picker.click();tray.append(add,blend);
 }
 function discard(i){
  if(searching)return toast('请先结束本次搜索');
  const [s]=samples.splice(i,1);if(!s)return;if(!s.id)URL.revokeObjectURL(s.url);
  if(!samples.length){stop();resetImage();render()}else update();
 }
 function select(id,label,values,anchor){
  const field=document.createElement('select');field.id=id;field.title=label;field.setAttribute('aria-label',label);
  for(const [value,text] of values)field.append(new Option(text,value));
  anchor.before(field);return field;
 }
 const match=select('refMatch','提示词匹配方式',[['related','相关优先'],['all','全部命中'],['any','任一命中']],mode);
 const balance=select('refBalance','图文权重',[['auto','自动权重'],['0.8','图片 80%'],['0.5','图文各半'],['0.2','文字 80%']],$('#refReset'));
 const more=document.createElement('button');more.id='refLoosen';more.type='button';more.hidden=true;more.textContent='改为任一命中';
 message.after(more);message.setAttribute('role','status');
 mode.setAttribute('aria-label','图片匹配偏好');
 input.placeholder='试试「肩部 人体结构」或「挥剑 动作参考 -背影」';
 for(const term of ['手部结构','挥剑 动作参考']){
  const btn=document.createElement('button');btn.type='button';btn.textContent=term;hints.append(btn);
 }
 const prepare=raw=>typeof ArtFocus==='undefined'?Keywords.prepare(raw):ArtFocus.reference(raw);
 input.title='在词前加减号可排除该词，例如 -背影。词组可用双引号包起来。';
 const intro=()=>online?'只发送检索词，原图留在本机。用空格分词，输入 -背影 可排除背影。':'仅检索本机图库。用空格分词，输入 -背影 可排除背影。';
 function controls(){
  mode.hidden=balance.hidden=!reference;
  hints.hidden=!!reference||executed;
  input.readOnly=searching;
  match.disabled=mode.disabled=balance.disabled=searching;
  $('#goRef span').textContent=searching?'搜索中':online?(refError?'重新搜索':'联网搜索'):'本地匹配';
  for(const b of $$('#refRange button')){
   const on=(b.dataset.rangeMode==='web')===online;
   b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));
  }
  if(!executed||searching)more.hidden=true;
 }
 async function imageFor(row,id){
  const k=key(row);
  if(vectors.has(k)||id!==job)return;
  const img=new Image();img.src=workURL(row);await img.decode();
  if(id===job){
   const v=Visual.describe(img),deep=await Semantic.feature(row,img).catch(()=>null);
   if(id===job)vectors.set(k,{v,deep});
  }
 }
 function rank(pool){
  ranking.clear();$('#findRef').classList.toggle('sel',active);box.hidden=!active;
  if(!active)return pool;
  controls();
  if(!executed||searching||!plan)return [];
  const candidates=[];
  const hasWords=!!plan.wanted.length;
  const weight=!reference?0:!hasWords?1:balance.value==='auto'?(automatic ? .82 : .44):Number(balance.value);
  let excluded=0,miss=0,looser=0,unreadable=0;
  for(const item of pool){
   if(excludes(item)||online&&!round.has(item.id))continue;
   const result=Keywords.score(plan,{...item,extra:[Vault.tags(item).join(' '),prefs.tags[item.id]?.join(' '),prefs.notes[item.id],item.visualTags,item.colorTags].join(' ')});
   if(result.excluded){excluded++;continue}
   const vec=vectors.get(key(item));
   if(reference&&!vec){unreadable++;continue}
   // The locally estimated palette is a weak hint. Manual terms are positive constraints.
   const visual=visualHits.has(item.id)&&!(plan.study&&result.conflict);
   const accepted=!hasWords|| (match.value==='all'?result.all:match.value==='any'?!!result.hits.length:automatic||result.related||visual);
   if(!accepted){if(result.hits.length)looser++;miss++;continue}
   const reasons=[];if(visual)reasons.push('画面相关');
   if(result.studyHit)reasons.push(plan.study.kind+'参考');
   if(hasWords)reasons.push(result.hits.length+'/'+plan.wanted.length+' 词');
   let imageScore=0;
   if(reference){
    const scores=samples.map(s=>{
     const m=Visual.compare(s.v,vec.v);
     const deep=s.deep&&vec.deep;
     m.content=deep?Math.min(1,Math.max(0,(Semantic.dot(s.deep,vec.deep)-.3)/.7)):m.score;
     return mode.value==='score'?(deep?.62*m.content+.38*m.score:m.score):.78*m[mode.value]+.22*m.score;
    });
    imageScore=combine(scores);
    reasons.push((samples.length>1?samples.length+' 图 · ':'')+(metrics[mode.value]||'综合')+' '+Math.round(imageScore*100));
   }
   if(result.hits.length)reasons.push(result.hits.join('、'));
   if(!reasons.length)reasons.push('已排除指定词');
   candidates.push({item,score:(1-weight)*Math.max(result.score,visualHits.has(item.id)?.55+visualHits.get(item.id):0)+weight*imageScore,reasons});
  }
  candidates.sort((a,b)=>b.score-a.score);
  const top=candidates.slice(0,60);
  top.forEach((v,i)=>ranking.set(v.item.id,{...v,rank:i+1}));
  more.hidden=!(looser&&match.value!=='any'&&top.length<8&&!automatic);
  message.textContent=[online?'本轮联网':'本地图库',plan.study?plan.study.kind+'参考 · 包含相关练习稿':'',refError||('匹配 '+candidates.length+' 幅'+(candidates.length>60?'，展示前 60 幅':'')),
   reference&&hasWords?'图片 '+Math.round(weight*100)+'%':'',miss?'未命中 '+miss:'',excluded?'排除 '+excluded:'',unreadable?'图片不可用 '+unreadable:''].filter(Boolean).join(' · ');
  return top.map(r=>r.item);
 }
 function decorate(line,item){
  const m=ranking.get(item.id);
  if(!active||!m)return;
  const label=document.createElement('div');label.className='rank';
  label.title=label.textContent=('#'+m.rank+'  '+m.reasons.join(' · '));line.append(label);
 }
 function resetImage(){
  ++termJob;photoController?.abort();
  if(autoText&&input.value===autoText)input.value='';
  autoText=imageTerm='';$('#imageTerm').hidden=true;
  for(const s of samples)if(!s.id)URL.revokeObjectURL(s.url);
  samples=[];reference=null;trayUI();
  drop.querySelector('img').removeAttribute('src');drop.classList.remove('has');$('#removeImage').hidden=true;
 }
 function invalidate(){
  ++job;searching=executed=automatic=false;plan=null;visualHits.clear();refError='';round.clear();ranking.clear();
  message.textContent=intro();controls();
 }
 function open(){
  choose('gallery');active=true;$('#scroll').scrollTop=0;render();input.focus();
 }
 function stop(){
  ++loadJob;++termJob;photoController?.abort();
  if(latestRun?.kind==='ref')controller?.abort();
  invalidate();
 }
 function close(){if(active){stop();active=false}box.hidden=true;$('#findRef').classList.remove('sel')}
 function reset(){
  stop();resetImage();input.value='';match.value='related';balance.value='auto';mode.value='score';
  query.value='';tagFilter='';render();input.focus();
 }
 function edit(){
  if(!executed||searching)return;
  const updated=prepare(input.value);
  // Local exclusions never require a second web query.
  if(!refError&&plan?.network&&plan.network===updated.network)plan=updated;
  else invalidate();
  render();
 }
 async function run(fetchNew=true){
  if(!active)return;
  if(!fetchNew){if(executed&&!searching)render();return}
  if(busy||searching)return toast('正在读取，请先等候或停止');
  ++loadJob;
  const raw=input.value.trim(),parsed=prepare(raw);
  if(!raw&&!reference){reset();return}
  if(!reference&&!parsed.wanted.length&&(online||!parsed.blocked.size)){
   invalidate();render();input.focus();return toast('请填写要查找的主体或题材');
  }
  const request=parsed.network||(reference?imageTerm:'');
  if(online&&!request)return toast('请输入提示词或等待图片分析完成');
  const myJob=++job;plan=parsed;automatic=!!reference&&(!parsed.network||parsed.network===autoText.normalize('NFKC'));
  executed=searching=true;refError='';round.clear();
  selected='';query.value='';tagFilter='';$('#scroll').scrollTop=0;
  message.textContent=online?'正在跨站搜索 · '+request:'正在检索本机图库…';render();
  try{
   if(online){
    const batch=await refresh('ref',request);
    if(myJob!==job)return;
    round=new Set(batch?.ids||[]);
    if(!batch)refError='搜索已停止或未完成';
    else if(!round.size)refError='本轮没有通过筛选的候选';
   }
   visualHits.clear();
   if(!automatic&&hasPrompt()&&!refError){
    visualHits=await Semantic.match(listed(true),parsed.network,()=>job===myJob,(n,m)=>message.textContent='本机识图 '+n+' / '+m);
    if(job!==myJob)return;
   }
   function hasPrompt(){return parsed.wanted.length&&match.value==='related'}
   if(reference&&!refError){
    const pool=listed(true),keep=new Set(pool.map(key));
    if(vectors.size>400)for(const k of vectors.keys())if(!keep.has(k))vectors.delete(k);
    let done=0;const rowsToIndex=pool.filter(r=>!excludes(r)&&!vectors.has(key(r)));
    message.textContent='计算图片特征…';render();
    await parallel(rowsToIndex,3,async row=>{
     if(job!==myJob)return;
     try{await imageFor(row,myJob)}catch{}
     if(job===myJob)message.textContent='正在比对 '+(++done)+' / '+rowsToIndex.length;
    });
   }
  }catch{if(myJob===job){round.clear();refError='搜索未完成，请重试'}}
  finally{if(myJob===job){searching=false;render()}}
 }
 function update(){
  invalidate();++termJob;photoController?.abort();
  reference=samples[0];imageTerm=reference.estimate;
  if(!input.value.trim()||input.value===autoText){autoText=imageTerm;input.value=imageTerm}
  drop.querySelector('img').src=reference.url;drop.classList.add('has');$('#removeImage').hidden=false;
  $('#imageTerm').hidden=false;$('#imageTerm').textContent='主图线索 · '+imageTerm+'，可修改关键词。'+(online?'联网只发送检索词。':'');
  trayUI();render();
  if(!online)return run();
 }
 async function attach(img,url,sourceId,ticket){
  const v=Visual.describe(img),estimate=PhotoQuery.estimate(img);
  const deep=await Semantic.picture(img).catch(()=>null);
  if(ticket!==loadJob||!active||searching){if(!sourceId)URL.revokeObjectURL(url);return}
  samples.push({url,id:sourceId,v,deep,estimate});
  if(samples.length===1&&prefs.vision&&online){
   photoController=new AbortController();
   const result=await PhotoQuery.describe(img,photoController.signal).catch(()=>null);
   if(result?.term&&samples[0]?.url===url)samples[0].estimate=result.term;
  }
 }
 async function files(list){
  if(busy||searching)return toast('请先结束当前搜索');if(!active)open();
  const ticket=++loadJob;let added=false;
  for(const f of list){
   if(samples.length>=6){toast('最多兼顾 6 张图');break}
   if(!f||!/^image\/(png|jpeg|webp|avif|bmp|gif)$/i.test(f.type)||f.size>30*1024*1024){toast('请选择 30 MB 以内的常见图片格式');continue}
   let url='';
   try{
    const pic=await createImageBitmap(f);
    try{
     if(ticket!==loadJob||!active)return;
     url=URL.createObjectURL(f);await attach(pic,url,'',ticket);added=true;
    }finally{pic.close()}
   }catch{if(url&&!samples.some(s=>s.url===url))URL.revokeObjectURL(url);toast('图片解码失败，请换一张图试试')}
  }
  if(ticket===loadJob&&added&&samples.length)await update();
 }
 async function similar(row){
  if(busy||searching)return toast('请先结束当前搜索');
  const img=new Image();img.src=workURL(row);
  try{
   await img.decode();if(busy)return;
   if(!active){open();resetImage();input.value=''}
   if(samples.length>=6||excludes(row))return toast('请先移除重复或多余的参考图');
   const ticket=++loadJob;await attach(img,img.src,row.id,ticket);if(ticket===loadJob&&samples.length)await update();
  }catch{toast('无法读取所选图片')}
 }
 function init(){
  message.textContent=intro();controls();
  $('#findRef').onclick=()=>{if(!active){const q=query.value;open();if(q)input.value=q;if(!online&&(input.value||reference))run()}else input.focus()};
  $('#findForm').onsubmit=e=>{e.preventDefault();run()};
  picker.onchange=()=>{files(Array.from(picker.files));picker.value=''};
  drop.onclick=()=>picker.click();input.oninput=edit;
  $('#removeImage').onclick=()=>discard(0);
  $('#refReset').onclick=reset;
  for(const field of [mode,balance,match,blend])field.onchange=()=>run(false);
  more.onclick=()=>{match.value='any';run(false)};
  $$('#refRange button').forEach(b=>b.onclick=()=>{
   const next=b.dataset.rangeMode==='web';
   if(online===next)return;
   if(busy||searching)return toast('请等待本轮结束或停止');
   online=next;stop();
   if(!online&&(reference||input.value.trim()))run();else render();
  });
  hints.onclick=e=>{if(e.target.matches('button')&&!searching){input.value=e.target.textContent;edit();input.focus()}};
  for(const ev of ['dragenter','dragover'])document.addEventListener(ev,e=>{if(page!=='stars'&&!document.querySelector('dialog[open]')&&Array.from(e.dataTransfer.types).includes('Files')){e.preventDefault();drop.classList.add('hover')}});
  document.addEventListener('dragleave',()=>drop.classList.remove('hover'));
  document.addEventListener('drop',e=>{if(e.dataTransfer.files.length){e.preventDefault();drop.classList.remove('hover');if(page!=='stars'&&!document.querySelector('dialog[open]'))files(Array.from(e.dataTransfer.files))}});
  document.addEventListener('paste',e=>{const f=e.clipboardData.files[0];if(f&&page!=='stars'&&!document.querySelector('dialog[open]')){e.preventDefault();files(Array.from(e.clipboardData.files))}});
 }
 init();
 return {get active(){return active},get online(){return online},get filtering(){return executed},get study(){return !automatic&&plan?.study},contains(id){return round.has(id)},
  get explain(){
   if(searching)return online?'只在所选平台检索，参考图留在本机。':'正在比对已收录的作品。';
   if(refError)return '点击重新搜索，或在各平台记录中检查网络与登录状态。';
   if(executed&&match.value!=='any')return '尝试切换到「任一命中」，或减少关键词和排除词。';
   return online?(executed?'仅显示本轮搜索通过筛选且与检索条件相符的作品。':'可用图片生成搜索词，也可以直接输入文字。'):'仅比对本机已收录且通过筛选的作品。';
  },
  get hint(){return searching?(busy?'正在读取平台作品…':'正在比对…'):refError||(!executed?'输入关键词，或拖入一张参考图':'没有找到相符的作品')},
  close,reset,similar,rank,decorate,run,files,combine};
})();
