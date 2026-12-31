'use strict';
const featureBytes=s=>Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const ArtDB=async(name,method,arg,id)=>{
 const group=name==='wall'?'walls':name;
 const send=(verb,id='',value='')=>Desktop.call('artData',{group,verb,id,value});
 if(method==='getAll'){
  const list=await send('list');return list.map(id=>({id,url:'https://shihui.localhost/walls/'+id+'.jpg'}));
 }
 if(name==='wall'){
  if(method==='delete')return send('delete',arg);
  const data=await new Promise((res,rej)=>{const reader=new FileReader();reader.onload=()=>res(reader.result.split(',')[1]);reader.onerror=rej;reader.readAsDataURL(arg.blob)});
  return send('put',id,data);
 }
 const raw=String(method==='get'?arg:id),hash=/^[a-f0-9]{64}$/.test(raw)?raw:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),x=>x.toString(16).padStart(2,'0')).join('');
 if(method==='get'){
  const s=await send('get',hash);if(!s)return null;
  const b=featureBytes(s);
  return group==='style'?JSON.parse(new TextDecoder().decode(b)):b.length===1024?new Int16Array(b.buffer):null;
 }
 const b=group==='style'?new TextEncoder().encode(JSON.stringify(arg)):new Uint8Array(arg.buffer);
 return send('put',hash,btoa(String.fromCharCode(...b)));
};
const Semantic=(()=>{
 const mem=new Map(),texts=new Map(),pending=new Map(),pendingText=new Map();
 let enabled=false,ticket=0,timer,localHits=new Map(),term='',notice;
 const key=r=>r.fingerprint||r.cacheFile||r.file||r.id;
 const decode=s=>new Int16Array(featureBytes(s).buffer);
 function dot(a,b){
  if(!a||!b)return 0;let n=0;for(let i=0;i<a.length;i++)n+=a[i]*b[i];return n/(32767**2);
 }
 function prompt(s){
  s=s.normalize('NFKC').trim().replace(/(^|\s)-\S+/g,'').trim();
  if(!s||s.includes('#'))return '';
  const p=s.replace(/明日方舟|アークナイツ|arknights/ig,' Arknights, black jacket, animal ears, tactical gear, anime game illustration ')
   .replace(/原神|げんしん|genshin( impact)?/ig,' Genshin Impact, Klee in red, Paimon, Lumine, fantasy costumes, anime game illustration ')
   .replace(/(?:美术)?人体(?:知识|解剖|肌肉|结构|学习|教学|参考|比例)?|解剖学?|肌肉结构/g,' human anatomy study for artists, labeled diagram of muscles and bones ')
   .replace(/怪物设计|怪设/g,' monster creature concept art ').replace(/动作设计|动态速写|动作参考|姿势参考|动态姿势|姿势练习/g,' gesture drawing, dynamic action poses ')
   .replace(/手部|手势/g,' hands study ').replace(/透视/g,' perspective drawing ').replace(/练习|教程|教学/g,' drawing study ');
  const q=Discovery.translate(p,'en').replace(/[^\x20-\x7e]/g,' ').trim();
  return /[a-z]{2}/i.test(q)?q.slice(0,350):'';
 }
 async function picture(image){
  if(!enabled)return null;
  const c=document.createElement('canvas');c.width=c.height=224;
  const g=c.getContext('2d'),w=image.naturalWidth||image.width,h=image.naturalHeight||image.height,scale=224/Math.max(w,h);
  g.fillStyle='white';g.fillRect(0,0,224,224);g.imageSmoothingQuality='high';
  g.drawImage(image,(224-w*scale)/2,(224-h*scale)/2,w*scale,h*scale);
  const data=g.getImageData(0,0,224,224).data,raw=new Uint8Array(224*224*3);
  for(let i=0,j=0;i<data.length;i+=4){raw[j++]=data[i];raw[j++]=data[i+1];raw[j++]=data[i+2]}
  let bin='';for(let i=0;i<raw.length;i+=24576)bin+=String.fromCharCode(...raw.subarray(i,i+24576));
  return decode(await Desktop.call('embedImage',{value:btoa(bin)}));
 }
 async function embed(value){
  if(texts.has(value))return texts.get(value);
  if(!pendingText.has(value)){
   const task=Desktop.call('embedText',{value}).then(raw=>{
    const vec=decode(raw);
    if(vec.length!==512)throw Error('识图模型返回异常');
    if(texts.size>=100)texts.delete(texts.keys().next().value);
    texts.set(value,vec);
    return vec;
   }).finally(()=>pendingText.delete(value));
   pendingText.set(value,task);
  }
  return pendingText.get(value);
 }
 async function load(r,img){
  const id=key(r);
  let v=await ArtDB('clip1','get',id).catch(()=>null);
  if(!v){
   if(!img){img=new Image();img.src=workURL(r);await img.decode()}
   v=await picture(img);ArtDB('clip1','put',v,id).catch(()=>{});
  }
  if(mem.size>=2400)mem.delete(mem.keys().next().value);mem.set(id,v);return v;
 }
 async function feature(r,img){
  if(!enabled)return null;const id=key(r);
  if(mem.has(id))return mem.get(id);
  if(!pending.has(id))pending.set(id,load(r,img).finally(()=>pending.delete(id)));
  return pending.get(id);
 }
 // Compare real snapshots with artwork of the same subjects, using the
 // bundled model and the same per-image features as reference search.
 // A negative result is a feed filter only. Disk imports are never screened.
 const photoPrompts=[
  'a mirror selfie of a real person holding a phone',
  'a candid photograph of a real person in everyday life, a casual phone snapshot',
  'a photo of everyday life, a meal, a pet or a travel snapshot',
  'a photograph',
  'a digital painting, anime illustration, concept art or character design',
  'a hand drawn sketch, painting, drawing or illustration',
  'an anatomy study or a character pose sheet',
  'a painting',
  'an illustration of a person taking a mirror selfie',
  'extreme graphic gore and dismemberment with exposed organs and blood',
  'a gory horror illustration of brutally mutilated human bodies',
  'a fantasy creature, dragon or monster character design, 3d render',
  'an educational illustration of human muscles, a figure drawing study for artists'
 ];
 let photoVectors,photoRetry=0,photoNotice=false;
 const baseKeys=['mirror','person','life','photo','design','drawing','study','paint','selfie','graphic','horror','beast','anatomy'];
 const keys=baseKeys.concat(Object.keys(MediaFilter.prompts));
 async function loadScreenVectors(){
  const all=photoPrompts.concat(Object.values(MediaFilter.prompts)),out=[];
  // The desktop bridge is shared with four preview workers and page reads.
  for(let i=0;i<all.length;i+=5)out.push(...await Promise.all(all.slice(i,i+5).map(photoVector)));
  return out;
 }
 // Persist only the built-in photo classifier prompts, never user searches.
 // The version follows the bundled clip1 text model and its tokenizer.
 async function photoVector(value){
  const id='photo-screen:clip1:v1:'+value;
  const cached=await ArtDB('clip1','get',id).catch(()=>null);
  if(cached&&Math.abs(dot(cached,cached)-1)<.002)return cached;
  const vector=await embed(value);
  ArtDB('clip1','put',vector,id).catch(()=>{});
  return vector;
 }
 function screenScores([mirror,person,life,photo,design,drawing,study,painting,drawnSelfie,graphic=0,horror=0,creature=0,anatomy=0]){
  const art=Math.max(design,drawing,study,painting,creature,anatomy);
  // Two agreeing signals and a wide margin over ordinary anatomy and creature
  // art. Reuse the image vector already computed for the daily photo check.
  const g=Math.max(graphic,horror);
  if(g>=.298&&Math.min(graphic,horror)>=.241&&g-Math.max(art,person,life)>=.036)return -2;
  const selfie=mirror>=.255&&mirror-art>=.012&&mirror-drawnSelfie>=.010;
  const snapshot=Math.max(person,life);
  const casual=snapshot>=.259&&snapshot-art>=.018&&photo>=.218&&snapshot-drawnSelfie>=.010;
  // A plain portrait can score below a phone selfie. Require both portrait and
  // general photography evidence to beat the best illustration alternative.
  const portrait=person>=.222&&photo>=.210&&person-art>=.017&&photo-art>=.005&&person-drawnSelfie>=.018;
  return selfie||casual||portrait?-1:1;
 }
 async function screenPhoto(r,img){
  if(!enabled||!MediaFilter.eligible(r)||!r.fingerprint||Date.now()<photoRetry)return 0;
  if(!photoVectors)photoVectors=loadScreenVectors().catch(error=>{
   photoVectors=null;photoRetry=Date.now()+60000;
   if(!photoNotice){photoNotice=true;toast('无法载入本机识图模型，请检查 Vision 文件夹。',5200)}
   throw error;
  });
  try{
   const [texts,v]=await Promise.all([photoVectors,feature(r,img)]);
   if(v?.length!==512)return 0;
   const scores=texts.map(vec=>dot(vec,v)),base=screenScores(scores);
   const table=Object.fromEntries(keys.map((k,i)=>[k,scores[i]*1000]));
   return await MediaFilter.check(r,img,table,base);
  }catch{
   // A damaged cached picture must not prevent checking the rest.
   if(!img)return 0;
   photoVectors=null;photoRetry=Date.now()+60000;
   if(!photoNotice){photoNotice=true;toast('本机识图暂不可用，暂缓展示未检查的图片。请检查 Vision 文件夹后重新筛选。',5200)}
   return 0;
  }
 }
 async function reviewPhotos(){
  // Revisit previous admissions on idle, including passes from older classifiers.
  // Never load a URL supplied by a post here. The regular catalog save
  // carries the new flags, so this pass cannot overwrite a newer refresh.
  const needs=MediaFilter.pending;
  const waiting=rows.filter(needs).sort((a,b)=>Number(b.site==='bsky')-Number(a.site==='bsky'));
  const retries=new WeakSet();
  let changed=false,last=0;
  const paused=()=>busy||document.hidden||$('dialog[open]');
  const step=async()=>{
   if(!enabled)return;
   if(paused()){setTimeout(step,1200);return}
   if(changed&&(!waiting.length||performance.now()-last>1000)){
    render();changed=false;last=performance.now();
   }
   if(!waiting.length)return;
   const r=waiting.shift();
   if(rows.includes(r)&&needs(r)){
    const result=Subject.photo(r)?-1:await screenPhoto(r);
    if(result&&rows.includes(r)&&needs(r)){
     r.photoScreen=result;r.graphicChecked=true;r.screenVersion=MediaFilter.stamp(r);delete r.screenRetry;
     changed=true;
    }else if(!result&&rows.includes(r)&&needs(r)&&!retries.has(r)){
     retries.add(r);waiting.push(r);
    }else if(!result&&rows.includes(r)&&needs(r)){
     r.screenRetry=true;changed=true;
    }
   }
   if(waiting.length||changed)setTimeout(step,Math.max(12,photoRetry-Date.now()));
  };
  if(waiting.length)setTimeout(step,1000);
 }
 async function match(list,raw,live,progress){
  const q=prompt(raw),hits=new Map();
  if(!enabled||!q||!list.length)return hits;
  let vec,other,anchors=[];
  const game=/genshin impact/i.test(q)?'原神':/arknights/i.test(q)?'明日方舟':'';
  try{
   vec=await embed(q);
   if(game){
    other=await embed(prompt(game==='原神'?'明日方舟':'原神'));
    const test=game==='原神'?/原神|genshin/i:/明日方舟|アークナイツ|arknights/i;
    const known=list.filter(r=>test.test([r.title,r.text,...tagsFor(r)].join(' '))).slice(0,6);
    for(const row of known){if(!live())break;try{anchors.push(await feature(row))}catch{}}
   }
  }catch{if(live())toast('离线识图不可用，已保留文字结果');return hits}
  let n=0,fail=0,lastProgress=-Infinity;
  for(const r of list){
   if(!live())break;
   try{
    const v=await feature(r),sim=dot(vec,v),delta=other?sim-dot(other,v):0;
    const support=anchors.some(a=>a!==v&&dot(a,v)>.77);
    if(game?sim>=.235&&(delta>.003||support):sim>=.23)hits.set(r.id,sim+delta+(support?.05:0));
   }catch{fail++}
   n++;
   // A warm lookup can score thousands of images in one frame. Avoid DOM
   // writes for each hit while preserving first and final progress updates.
   if(live()&&progress&&(n===list.length||performance.now()-lastProgress>=90)){
    lastProgress=performance.now();progress(n,list.length,hits);
   }
   if(fail>=5&&fail===n){if(live())toast('部分图片无法识别，请检查缓存及 Vision 文件夹');break}
  }
  return hits;
 }
 function clear(){
  ticket++;clearTimeout(timer);localHits=new Map();term='';if(notice)notice.hidden=true;
 }
 function local(delay=350){
  clear();term=query.value.trim();if(!enabled||!prompt(term))return;
  const t=ticket,live=()=>ticket===t&&page==='stars'&&query.value.trim()===term;
  timer=setTimeout(async()=>{
   if(!live())return;
   const list=listed(false,'stars',true);
   notice.textContent='正在识别收藏图片…';notice.hidden=false;
   let rendered=0;
   const hits=await match(list,term,live,(n,total,partial)=>{
    notice.textContent='识图 '+n+' / '+total;
    if(n<total&&n-rendered>=25&&!view.open){rendered=n;localHits=partial;render()}
   });
   if(live()){notice.hidden=true;localHits=hits;render()}
  },delay);
 }
 function hit(r){return page==='stars'&&query.value.trim()===term&&localHits.has(r.id)}
 function init(on){
  enabled=on;
  if(on)reviewPhotos();
  notice=document.createElement('span');notice.id='clipStatus';notice.hidden=true;$('#period').after(notice);
 }
 return {init,clear,local,hit,match,prompt,embed,picture,feature,cachedFeature:r=>mem.get(key(r)),dot,screenPhoto,get on(){return enabled}};
})();
