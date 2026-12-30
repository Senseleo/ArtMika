'use strict';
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
  const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  return group==='style'?JSON.parse(new TextDecoder().decode(b)):b.length===1024?new Int16Array(b.buffer):null;
 }
 const b=group==='style'?new TextEncoder().encode(JSON.stringify(arg)):new Uint8Array(arg.buffer);
 return send('put',hash,btoa(String.fromCharCode(...b)));
};
const Semantic=(()=>{
 const mem=new Map(),texts=new Map(),pending=new Map();
 let enabled=false,ticket=0,timer,localHits=new Map(),term='',notice;
 const key=r=>r.fingerprint||r.cacheFile||r.file||r.id;
 const decode=s=>new Int16Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
 function dot(a,b){
  if(!a||!b)return 0;let n=0;for(let i=0;i<a.length;i++)n+=a[i]*b[i];return n/(32767**2);
 }
 function prompt(s){
  s=s.normalize('NFKC').trim().replace(/(^|\s)-\S+/g,'').trim();
  if(!s||s.includes('#'))return '';
  const p=s.replace(/明日方舟|アークナイツ|arknights/ig,' Arknights, black jacket, animal ears, tactical gear, anime game illustration ')
   .replace(/原神|げんしん|genshin( impact)?/ig,' Genshin Impact, Klee in red, Paimon, Lumine, fantasy costumes, anime game illustration ')
   .replace(/(?:美术)?人体(?:知识|解剖|肌肉|结构|学习|教学|参考|比例)?|解剖学?|肌肉结构/g,' human anatomy study for artists, labeled diagram of muscles and bones ')
   .replace(/怪物设计|怪设/g,' monster creature concept art ').replace(/动作设计|动态速写/g,' gesture drawing, dynamic action poses ')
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
  if(!texts.has(value)){
   const vec=decode(await Desktop.call('embedText',{value}));
   if(texts.size>=100)texts.delete(texts.keys().next().value);texts.set(value,vec);
  }
  return texts.get(value);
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
  let n=0,fail=0;
  for(const r of list){
   if(!live())break;
   try{
    const v=await feature(r),sim=dot(vec,v),delta=other?sim-dot(other,v):0;
    const support=anchors.some(a=>a!==v&&dot(a,v)>.77);
    if(game?sim>=.235&&(delta>.003||support):sim>=.23)hits.set(r.id,sim+delta+(support?.05:0));
   }catch{fail++}
   if(live()&&progress)progress(++n,list.length,hits);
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
   const hits=await match(list,term,live,(n,total,partial)=>{
    notice.textContent='识图 '+n+' / '+total;
    if(n%25===0&&!view.open){localHits=partial;render()}
   });
   if(live()){notice.hidden=true;localHits=hits;render()}
  },delay);
 }
 function hit(r){return page==='stars'&&query.value.trim()===term&&localHits.has(r.id)}
 function init(on){
  enabled=on;
  notice=document.createElement('span');notice.id='clipStatus';notice.hidden=true;$('#period').after(notice);
 }
 return {init,clear,local,hit,match,prompt,embed,picture,feature,dot,get on(){return enabled}};
})();
