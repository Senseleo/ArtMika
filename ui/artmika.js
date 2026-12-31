'use strict';
const ArtMika=(()=>{
 const dialog=(id,code,name,body)=>{
  const d=document.createElement('dialog');d.id=id;d.className='amDialog';d.setAttribute('aria-label',name);
  d.innerHTML='<div class="amHeading"><div><small>'+code+'</small><h2>'+name+'</h2></div><button aria-label="关闭" title="关闭">×</button></div>'+body;
  d.querySelector('.amHeading button').onclick=()=>d.close();document.body.append(d);return d;
 };
 const themes=[
 ['深海','101217','191d24','8ed9ff','296cc2'],
 ['石墨','151719','24272b','dce6f1','50637a'],
 ['青松','101f20','1c3132','85ead7','247869'],
 ['暮紫','191624','2b253b','c4b0ff','7152bd']
 ];
 const d=dialog('amStyle','01   /   APPEARANCE','主题和背景',
 '<div id="amThemes"></div><div class="amLine"><strong>本地背景</strong><button id="amPick">＋ 选择图片</button><input hidden type="file" accept="image/png,image/jpeg,image/webp,image/bmp,image/avif" multiple id="wallFiles"></div>'+
 '<div id="wallStrip"></div><div class="amLine"><button id="wallOff">隐藏背景</button><button id="wallNext">下一张</button><select id="amInterval" aria-label="背景轮换"><option value="0">固定图片</option><option value="30">每 30 秒</option><option value="300">每 5 分钟</option><option value="900">每 15 分钟</option><option value="3600">每小时</option></select></div>'+
 [['alpha','面板透明度',0,85],['light','背景亮度',10,100],['blur','背景模糊',0,24]].map(([id,name,min,max])=>'<label class="amLine">'+name+'<input type="range" min="'+min+'" max="'+max+'" id="am'+id+'"><output></output></label>').join('')+
 '<p>最多保留 12 张背景副本。点缩略图设为当前背景，移除只删除软件内的副本。</p><div class="amLine"><button id="amReset">恢复默认外观</button><button id="amDone">完成</button></div>');
 const defaults={scheme:0,alpha:18,light:66,blur:0,interval:0,off:false,chosen:''};
 let opt={...defaults},walls=[],rotation;
 let write=Promise.resolve();
 const back=document.createElement('div');back.id='amWall';document.body.prepend(back);
 function apply(save=true){
  const el=document.documentElement,style=el.style,[,base,surface,accent,blue]=themes[opt.scheme]||themes[0];
  const wall=walls.find(w=>w.id===opt.chosen)||walls[0];
  const on=!!wall&&!opt.off;
  for(const [name,str] of Object.entries({bg:base,paper:surface,accent,blue,red:accent}))style.setProperty('--'+name,'#'+str);
  style.setProperty('--opacity',(100-opt.alpha)+'%');
  el.classList.toggle('hasWall',on);
  back.style.backgroundImage=on?'url("'+wall.url+'")':'none';back.style.filter='brightness('+opt.light+'%) blur('+opt.blur+'px)';
  for(const id of ['alpha','light','blur']){
   const range=$('#am'+id);range.value=opt[id];range.nextSibling.textContent=opt[id]+(id==='blur'?' px':'%');
  }
  $$('#amThemes button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===opt.scheme)));
  $('#amInterval').value=String(opt.interval);$('#amInterval').disabled=walls.length<2;
  $('#wallNext').disabled=walls.length<2;$('#wallOff').disabled=!wall;$('#wallOff').textContent=opt.off?'显示背景':'隐藏背景';
  $$('#wallStrip .wall').forEach(b=>b.classList.toggle('on',on&&b.dataset.id===wall.id));
  clearInterval(rotation);if(on&&walls.length>1&&opt.interval)rotation=setInterval(next,opt.interval*1000);
  if(save){const value={...opt};write=write.then(()=>ArtDB('style','put',value,'look')).catch(()=>toast('外观设置暂时无法保存'))}
 }
 function next(){opt.chosen=walls[(walls.findIndex(w=>w.id===opt.chosen)+1)%walls.length]?.id||'';opt.off=false;apply()}
 function strip(){
  const box=$('#wallStrip');box.replaceChildren();
  if(!walls.length)box.textContent='选择一张或多张图片，开启背景轮换';
  for(const w of walls){
   const cell=document.createElement('div'),b=document.createElement('button'),x=document.createElement('button'),img=new Image();
   b.dataset.id=w.id;b.className='wall';img.src=w.url;b.append(img);b.title='设为当前背景';b.onclick=()=>{opt.chosen=w.id;opt.off=false;apply()};
   x.title='移除背景';x.textContent='×';x.onclick=async()=>{
    try{await ArtDB('wall','delete',w.id)}catch{return toast('移除失败')}
    walls=walls.filter(v=>v!==w);if(opt.chosen===w.id)opt.chosen=walls[0]?.id||'';strip();apply();
   };
   cell.append(b,x);box.append(cell);
  }
 }
 let ready;
 function init(){return ready=Promise.all([ArtDB('wall','getAll'),ArtDB('style','get','look')]).then(([all,config])=>{
  walls=all;Object.assign(opt,config||{});strip();apply(false);
 }).catch(()=>{strip();apply(false);toast('背景读取失败，请检查本地目录')})}
 async function add(files){
  await ready;$('#amPick').disabled=true;let first='';
  for(const file of files){
   if(walls.length>=12){toast('最多保留 12 张背景');break}
   let pic;
   try{
    if(!/^image\/(png|jpeg|webp|avif|bmp)$/i.test(file.type)||file.size>40*1024*1024)throw Error();
    pic=await createImageBitmap(file);const c=document.createElement('canvas'),scale=Math.min(1,2560/Math.max(pic.width,pic.height));
    c.width=Math.max(1,Math.round(pic.width*scale));c.height=Math.max(1,Math.round(pic.height*scale));
    c.getContext('2d').drawImage(pic,0,0,c.width,c.height);
    const blob=await new Promise(res=>c.toBlob(res,'image/jpeg',.92));if(!blob)throw Error();
    const id=Date.now()+'-'+crypto.randomUUID();await ArtDB('wall','put',{blob,id},id);
    walls.push({id,url:'https://shihui.localhost/walls/'+id+'.jpg'});if(!first)first=id;
   }catch{toast('背景读取失败，请检查磁盘空间和图片格式，单张上限 40 MB')}finally{pic?.close()}
  }
  if(first){opt.chosen=first;opt.off=false}strip();apply();$('#amPick').disabled=false;
 }
 themes.forEach(([name,base,surface,accent],i)=>{
  const b=document.createElement('button');b.textContent=name;b.style.background='#'+surface;b.style.color='#'+accent;b.onclick=()=>{opt.scheme=i;apply()};$('#amThemes').append(b);
 });
 for(const id of ['alpha','light','blur'])$('#am'+id).oninput=e=>{opt[id]=Number(e.target.value);apply()};
 $('#appearance').onclick=()=>d.showModal();$('#amDone').onclick=()=>d.close();
 $('#amReset').onclick=()=>{opt={...defaults,off:true};apply()};
 $('#amPick').onclick=()=>$('#wallFiles').click();$('#wallFiles').onchange=e=>{add([...e.target.files]);e.target.value=''};
 $('#wallOff').onclick=()=>{opt.off=!opt.off;apply()};$('#wallNext').onclick=next;$('#amInterval').onchange=e=>{opt.interval=+e.target.value;apply()};
 strip();apply(false);

 const cal=dialog('amCal','02   /   DAILY SELECTION','推荐日历',
 '<div class="amCalendar"><section><div class="amLine"><button id="calBack" aria-label="上个月">‹</button><b id="calMonth"></b><button id="calNext" aria-label="下个月">›</button><button id="calToday">今天</button><button id="calAny">全部日期</button></div><div id="calGrid"></div><p>按首次收录日回看现有作品，独立收藏按收藏日补入。日期下方显示数量。</p></section>'+
 '<section><div class="amLine"><button id="calFor">为你推荐</button><button id="calAll">全部作品</button><button id="calMix">换一组</button></div><h3 id="calLabel"></h3><div id="calRows"></div></section></div>');
 let date,month,grouped,all,personal,seed;
 const monthOf=n=>new Date(n.getFullYear(),n.getMonth(),1);
 function picks(pool){
  const p=Taste.profile(),on=prefs.taste?.enabled!==false;
  const bag=pool.map(r=>{
   const f=Taste.describe(r),score=on?Taste.score(f,p):0,jitter=dailyKey(seed+'-'+r.id)/4294967296;
   const topic=f.cues.find(c=>p.tags.get(c)>0),reason=!on?'每日轮换':p.artists.get(f.artist)>0?'偏好画师':topic?'偏好 · '+topic:score>0?'符合你的偏好':'探索作品';
   return {r,f,score,jitter,reason};
  }).filter(v=>v.score>-100);
  const used=new Map(),results=[];
  const explore=Number(prefs.taste?.explore??20)/100;
  for(let i=0;i<12&&bag.length;i++){
   const fresh=Math.floor((i+1)*explore)>Math.floor(i*explore);
   const weight=x=>x.jitter*(seed?5:1.5)+(fresh&&!p.artists.has(x.f.artist)&&x.score>=0?15:x.score)-3*(used.get(x.f.artist)||0);
   let best=0;for(let j=1;j<bag.length;j++)if(weight(bag[j])>weight(bag[best]))best=j;
   const v=bag.splice(best,1)[0];if(v.f.artist)used.set(v.f.artist,(used.get(v.f.artist)||0)+1);
   results.push(v);
  }
  return results;
 }
 function paint(){
  const grid=$('#calGrid');grid.replaceChildren();
  const y=month.getFullYear(),m=month.getMonth(),today=day(Date.now());
  $('#calMonth').textContent=y+' / '+String(m+1).padStart(2,'0');
  $('#calNext').disabled=month>=monthOf(new Date());
  for(const n of '一二三四五六日'){const t=document.createElement('small');t.textContent=n;grid.append(t)}
  for(let i=0;i<(month.getDay()+6)%7;i++)grid.append(document.createElement('span'));
  for(let n=1;n<=new Date(y,m+1,0).getDate();n++){
   const id=day(new Date(y,m,n)),b=document.createElement('button'),set=grouped.get(id)||[];
   b.setAttribute('aria-label',id+' 收录 '+set.length+' 幅');b.classList.toggle('today',id===today);
   b.classList.toggle('chosen',id===date);b.disabled=id>today;
   if(set.length){const img=new Image();img.src=workURL(set[0]);img.alt='';b.append(img)}
   const label=document.createElement('b');label.textContent=n;b.append(label);
   if(set.length){const count=document.createElement('small');count.textContent=set.length;b.append(count)}
   b.onclick=()=>{date=id;seed=0;paint()};grid.append(b);
  }
  $('#calAny').classList.toggle('chosen',!date);
  const pool=date?grouped.get(date)||[]:all,items=personal?picks(pool):pool.map(r=>({r,reason:SITES[r.site]?.name||'本机'}));
  $('#calFor').classList.toggle('chosen',personal);$('#calAll').classList.toggle('chosen',!personal);
  $('#calMix').hidden=!personal||items.length<2;
  $('#calLabel').textContent=(date||'全部日期')+'   /   '+items.length+' 幅';
  const pane=$('#calRows');pane.replaceChildren();pane.scrollTop=0;
  if(!items.length){
   const b=document.createElement('button');
   b.textContent=pool.length?'查看全部作品':all.length?'当天没有收录，查看全部日期':'全平台刷新';
   b.onclick=()=>{if(pool.length)personal=false;else if(all.length)date='';else{cal.close();choose('gallery');$('#refresh').click();return}paint()};pane.append(b);
  }
  for(const {r,reason} of items){
   const b=document.createElement('button'),img=new Image(),line=document.createElement('span'),title=document.createElement('b'),sub=document.createElement('small');
   img.loading='lazy';img.alt='';img.src=workURL(r);title.textContent=titleOf(r);sub.textContent=[reason,r.author].filter(Boolean).join(' · ');
   line.append(title,sub);b.append(img,line);pane.append(b);b.onclick=()=>{
    cal.close();if(r.disk)$('#starMode').click();else choose('gallery');
    const i=shown.findIndex(a=>a.id===r.id||a.fingerprint&&a.fingerprint===r.fingerprint);
    if(i<0)return toast('作品已移出当前图库');selectItem(i);openView(i);
   };
  }
 }
 $('#dayPicks').onclick=()=>{
  // A saved HD copy may have a different fingerprint from the rejected preview.
  const held=new Set();
  for(const r of rows)if(r.contentHold||r.photoScreen<0||r.status==='other'||PostFilter.reason(r)||MediaFilter.pending(r)){
   held.add(r.id);if(r.fingerprint)held.add(r.fingerprint);
  }
  const shelf=listed(false,'stars',true).filter(r=>r.disk&&(r.site!=='huaban'||huabanEnabled())&&!violentContent(r)&&!Dismiss.reason(r)&&!Priority.blockedOrigin(r)&&
    (r.site==='local'||(!held.has(r.id)&&!held.has(r.fingerprint)&&!PostFilter.reason({...r,disk:false}))));
  all=distinctArt([...listed(false,'gallery',true),...shelf]).filter(r=>r.added&&r.site!=='prints').sort((a,b)=>b.added-a.added);
  grouped=new Map();for(const r of all){const k=day(r.added);if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(r)}
  month=monthOf(new Date());date=grouped.has(day(Date.now()))?day(Date.now()):'';personal=true;seed=0;paint();cal.showModal();
 };
 for(const [id,step] of [['calBack',-1],['calNext',1]])$('#'+id).onclick=()=>{
  month=new Date(month.getFullYear(),month.getMonth()+step,1);
  date=[...grouped.keys()].find(k=>k.slice(0,7)===day(month).slice(0,7))||day(month);paint();
 };
 $('#calToday').onclick=()=>{month=monthOf(new Date());date=day(Date.now());paint()};
 $('#calAny').onclick=()=>{date='';paint()};
 $('#calFor').onclick=()=>{personal=true;paint()};$('#calAll').onclick=()=>{personal=false;paint()};
 $('#calMix').onclick=()=>{seed++;paint()};
 return {init,get ready(){return ready},add};
})();
