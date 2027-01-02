'use strict';
const TagSearch=(()=>{
 const clean=s=>String(s??'').normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'').replace(/\s+/g,' ').trim().replace(/^#+\s*|\s*#+$/g,'');
 const key=s=>clean(s).toLowerCase();
 const unique=list=>{const set=new Map();for(const raw of list){const t=clean(raw);if(t&&!set.has(key(t)))set.set(key(t),t)}return [...set.values()]};
 const sourceCache=new WeakMap();
 function fromPost(r){
  const cached=sourceCache.get(r),own=r.site==='bsky'&&typeof r.ipText==='string'?r.ipText:r.text,raw=Array.isArray(r.hashtags)?r.hashtags:[];
  if(cached&&cached.title===r.title&&cached.text===own&&cached.raw.length===raw.length&&cached.raw.every((v,i)=>v===raw[i]))return cached.tags;
  const text=[r.title,own].join(' ').normalize('NFKC').replace(/(?:https?:\/\/|www\.|\b(?:[\w-]{1,63}\.)+[a-z]{2,12}[\/#])[^\s<>",。]*/gi,' ');
  const candidates=raw.filter(x=>typeof x==='string');
  // Preserve Unicode words and adjacent tags. Ignore ordinary URL fragments and colour literals.
  for(const m of text.matchAll(/#([\p{L}\p{N}_][\p{L}\p{N}\p{M}_]*(?:-[\p{L}\p{N}\p{M}_]+)*)/gu))candidates.push(m[1]);
  const tags=unique(candidates).filter(t=>{
   if(t.length>72||!/\p{L}/u.test(t)||/^#|[\/:?#]/.test(t))return false;
   if(/^(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(t)&&!/^(?:ff\d{1,2}|[23]d)$/i.test(t))return false;
   const n=(t.match(/\p{N}/gu)||[]).length;
   return n<3||n/t.length<.75;
  }).slice(0,48);
  sourceCache.set(r,{title:r.title,text:own,raw:[...raw],tags});return tags;
 }
 const canonical=v=>key(IpTags.norm(clean(v)));
 // Recheck the raw list so edits, automatic tags and exclusions take effect
 // immediately even if the catalog keeps using the same row object.
 const tagCache=new WeakMap(),savedTags=new WeakMap(),tagOrder=new Intl.Collator('zh-CN');
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 function tagData(r){
  // A shelf row can also appear as a search result or a reconstructed disk row.
  // Key it by its saved record, checking the three editable lists before reuse.
  const saved=Vault.lookup(r),prev=saved?savedTags.get(saved):tagCache.get(r);
  if(saved&&prev&&same(saved.manual,prev.manual)&&same(saved.auto,prev.auto)&&same(saved.excluded,prev.excluded))return prev;
  const raw=Vault.tags(r);
  if(!saved&&prev&&same(raw,prev.raw))return prev;
  const keys=new Set(),names=[];
  for(const t of unique(raw)){
   const k=canonical(t);if(keys.has(k))continue;
   keys.add(k);names.push(t);
  }
  const data={keys,names};
  if(saved)savedTags.set(saved,Object.assign(data,{manual:saved.manual.slice(),auto:saved.auto.slice(),excluded:saved.excluded.slice()}));
  else tagCache.set(r,Object.assign(data,{raw}));
  return data;
 }
 function tags(r){return tagData(r).names.slice()}
 function has(r,word){const k=canonical(word);return !!k&&tagData(r).keys.has(k)}

 // Compile exact tags once per query. Free text is normalized lazily and is
 // discarded with the tags or when any searchable field (including notes) changes.
 function localFilter(terms){
  const tests=terms.map(q=>{
   const neg=q.startsWith('-')&&q.length>1,part=neg?q.slice(1):q;
   const tag=part.startsWith('#');
   return {neg,part,tag,k:tag&&part.length>1?canonical(part):null};
  });
  return r=>{
   const data=tagData(r);
   let text;
   for(const {neg,part,tag,k} of tests){
    if(k===null&&text===undefined){
     const fields=[r.title,r.author,r.style,r.site==='bsky'&&typeof r.ipText==='string'?r.ipText:r.text,r.reason,r.colorTags,r.visualTags,Vault.lookup(r)?.note||prefs.notes[r.id],SITES[r.site]?.name];
     if(!data.fields||!same(fields,data.fields)){
      data.fields=fields;
      data.text=[...fields.slice(0,7),data.names.join(' '),...fields.slice(7)].join(' ').normalize('NFKC').toLowerCase();
     }
     text=data.text;
    }
    const found=k===null?text.includes(part):!!k&&data.keys.has(k);
    if(neg?found:!found&&(tag||!Semantic.hit(r)))return false;
   }
   return true;
  };
 }

 // Existing callers set a plain tag. Only combinations require an internal representation.
 const prefix='\u001eT:';
 function pack(yes,no=[],any=false){
  if(!yes.length&&!no.length)return '';
  if(yes.length===1&&!no.length&&!any&&!yes[0].startsWith(prefix))return yes[0];
  return prefix+JSON.stringify([yes,no,!!any]);
 }
 function unpack(value){
  if(value.startsWith(prefix))try{
   const [a,b,c]=JSON.parse(value.slice(prefix.length));
   if(Array.isArray(a)&&Array.isArray(b)&&a.concat(b).every(x=>typeof x==='string'))return {yes:a,no:b,any:!!c};
  }catch{}
  return {yes:value?[value]:[],no:[],any:false};
 }
 let previous,filter;
 function match(r,value){
  if(!value)return true;
  if(value!==previous){
   previous=value;const f=unpack(value);
   filter={yes:f.yes.map(canonical),no:f.no.map(canonical),any:f.any};
  }
  const own=tagData(r).keys;
  return !filter.no.some(k=>own.has(k))&&(!filter.yes.length||filter.yes[filter.any?'some':'every'](k=>own.has(k)));
 }
 function counts(pool){
  const all=new Map();
  for(const r of pool)for(const t of tagData(r).names){
   const k=canonical(t);
   if(!all.has(k))all.set(k,{name:IpTags.norm(t),k,ids:new Set()});
   all.get(k).ids.add(r.fingerprint||r.id);
  }
  return Array.from(all.values(),v=>({name:v.name,k:v.k,n:v.ids.size})).sort((a,b)=>b.n-a.n||tagOrder.compare(a.name,b.name));
 }
 function words(input){
  const t=clean(input).replace(/(^|[\s,、;])[-−]#/gu,'$1-');
  if(!t)return [];
  const full=exact.get(canonical(t));
  const parts=full?[full.name]:t.split(/[\s,，、;；]+|(?=#)/u);
  return parts.map(v=>({word:clean(v.replace(/^[-−]/,'')),minus:/^[-−]/.test(v)})).filter(x=>x.word);
 }
 function network(f){
  const parts=(arr,minus)=>arr.flatMap(t=>t.split(/[\s,#，、;；]+/).map(w=>w.replace(/^[-−]+/,'')).filter(Boolean).map(w=>minus?'-'+w:w));
  return [...parts(f.yes,false),...parts(f.no,true)].join(' ');
 }
 const exact=new Map();
 let trigger,menu,input,results,index=[],cursor=-1,options=[],limit=60,draftAny=false;
 function close(focus=false){menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus()}
 function anchor(){
  if(menu.hidden)return;
  const parent=menu.offsetParent;
  menu.style.left=Math.max(8,Math.min(trigger.offsetLeft,parent.clientWidth-menu.offsetWidth-8))+'px';
  menu.style.top=(trigger.offsetTop+trigger.offsetHeight+5)+'px';
 }
 function sync(scope){
  const f=unpack(tagFilter),total=f.yes.length+f.no.length;
  const title=[f.yes.join(f.any?' 或 ':' + '),f.no.length?'排除 '+f.no.join('、'):''].filter(Boolean).join(' · ');
  trigger.querySelector('span').textContent=total>1?'标签 '+total:title||'标签';
  trigger.classList.toggle('active',!!total);
  trigger.title=title||'按标签筛选';trigger.setAttribute('aria-label',trigger.title);
  if(page==='filtered')close();
  if(!menu.hidden){
   index=counts(listed(true,page,false,true,true,scope));
   exact.clear();
   for(const item of index){const k=canonical(item.name);if(!exact.has(k))exact.set(k,item)}
   draw();anchor();
  }
 }
 function apply(f){
  draftAny=f.any;tagFilter=pack(f.yes,f.no,f.any);cursor=-1;render();$('#scroll').scrollTop=0;
 }
 function pick(f,t,minus,toggle=false){
  const k=canonical(t),arr=minus?f.no:f.yes,selected=arr.some(s=>canonical(s)===k);
  f.yes=f.yes.filter(s=>canonical(s)!==k);f.no=f.no.filter(s=>canonical(s)!==k);
  if(!toggle||!selected)(minus?f.no:f.yes).push(t);
 }
 function selected(includeInput){
  const f=unpack(tagFilter);
  if(!tagFilter)f.any=draftAny;
  if(includeInput)for(const {word,minus} of words(input.value))pick(f,word,minus);
  return f;
 }
 function chooseTag(t,minus=false,toggle=false){
  const f=selected(!t);if(t)pick(f,t,minus,toggle);
  input.value='';apply(f);input.focus();
 }
 function draw(){
  const f=selected(false),pending=selected(true),search=key(input.value.replace(/^[-−]/,''));
  const yes=f.yes.map(key),no=f.no.map(key);
  const chips=(list,minus)=>list.map((t,i)=>'<button class="'+(minus?'tsExclude':'tsInclude')+'" data-chip="'+i+'" data-minus="'+(+minus)+'" title="移除 '+esc(t)+'"><span>'+esc((minus?'− ':'')+t)+'</span>'+icon('close',12)+'</button>').join('');
  $('#tagPicks').innerHTML=chips(f.yes,false)+chips(f.no,true);
  $('#tagAny').setAttribute('aria-pressed',String(f.any));$('#tagAll').setAttribute('aria-pressed',String(!f.any));
  $('#tagClear').disabled=!tagFilter&&!input.value;
  const matched=[],prefixes=[],others=[];
  for(const item of index){
   if(item.k===search)matched.push(item);
   else if(item.k.startsWith(search))prefixes.push(item);
   else if(item.k.includes(search))others.push(item);
  }
  const total=matched.length+prefixes.length+others.length;
  options=matched.concat(prefixes,others).slice(0,limit);
  if(cursor>=options.length)cursor=-1;
  const start=results.scrollTop;
  results.innerHTML=options.map(({name,k,n},i)=>{
   const excluded=no.includes(k),included=yes.includes(k);
   return '<div class="tsLine'+(i===cursor?' tsFocus':'')+'" data-row="'+i+'"><button data-pick-tag="'+i+'" aria-pressed="'+included+'" title="'+esc(name)+'"><i>'+(included?'✓':excluded?'−':'#')+'</i><span>'+esc(name)+'</span><small>'+n+'</small></button><button data-exclude-tag="'+i+'" title="排除 '+esc(name)+'" aria-label="排除 '+esc(name)+'" aria-pressed="'+excluded+'">'+icon('minus',15)+'</button></div>';
  }).join('')+(total>limit?'<button id="tagMore">显示更多 · 还有 '+(total-limit)+' 个标签</button>':'')||
   '<p>'+(search?'本地无匹配标签，可直接联网搜索。':'这里还没有标签。可输入关键词联网找参考。')+'</p>';
  results.scrollTop=start;
  $('#tagAdd').disabled=!words(input.value).length;
  const q=network(pending);
  $('#tagOnline').disabled=busy||!pending.yes.length||!q||q.length>160;
  $('#tagOnline').title='以关键词联网找参考，排除词仅在本机生效';
  $('#tagCount').textContent=q.length>160?'请缩短到 160 字内':pending.no.length&&!pending.yes.length?'联网需包含正向标签':busy?'正在刷新…':'当前显示 '+shown.length+' 幅';
 }
 function init(){
  trigger=$('#tags');menu=$('#tagMenu');
  trigger.setAttribute('aria-controls','tagMenu');trigger.setAttribute('aria-expanded','false');
  menu.setAttribute('role','region');menu.setAttribute('aria-label','标签筛选');
  menu.innerHTML='<div class="tsHead"><b>标签筛选</b><div><button id="tagAll">全部符合</button><button id="tagAny">任一符合</button></div><button id="tagClear">清空</button></div>'+
   '<div class="tsSearch">'+icon('search',15)+'<input id="tagLookup" type="search" autocomplete="off" maxlength="160" aria-label="查找或输入标签" placeholder="输入标签，回车添加，减号排除"><button id="tagAdd" title="加入筛选" aria-label="加入筛选">'+icon('plus',15)+'</button></div>'+
   '<div id="tagPicks"></div><div id="tagOptions"></div><div class="tsFoot"><span id="tagCount" aria-live="polite"></span><button id="tagOnline">'+icon('search',14)+'联网搜标签</button><button id="tagDone">完成</button></div>';
  input=$('#tagLookup');results=$('#tagOptions');
  trigger.onclick=()=>{
   if(!menu.hidden){close(true);return}
   menu.hidden=false;trigger.setAttribute('aria-expanded','true');
   input.value='';cursor=-1;limit=60;draftAny=false;sync();results.scrollTop=0;input.focus();
  };
  menu.addEventListener('click',e=>{
   e.stopPropagation();
   const btn=e.target.closest('button');if(!btn||btn.disabled)return;
   const d=btn.dataset,f=selected(false);
   if('chip' in d){(d.minus==='1'?f.no:f.yes).splice(+d.chip,1);apply(f);input.focus()}
   else if('pickTag' in d||'excludeTag' in d)chooseTag(options[+(d.pickTag??d.excludeTag)].name,'excludeTag' in d||/^[-−]/.test(input.value),true);
   else if(btn.id==='tagClear'){input.value='';apply(unpack(''));input.focus()}
   else if(btn.id==='tagAdd')chooseTag();
   else if(btn.id==='tagMore'){limit+=60;draw()}
   else if(btn.id==='tagDone'){if(words(input.value).length)chooseTag();close(true)}
   else if(btn.id==='tagOnline'){const q=network(selected(true));close();searchTagsOnline(q)}
   else if(btn.id==='tagAny'||btn.id==='tagAll'){f.any=btn.id==='tagAny';apply(f)}
  });
  input.oninput=()=>{cursor=-1;limit=60;draw();results.scrollTop=0};
  menu.addEventListener('keydown',e=>{
   e.stopPropagation();if(e.isComposing)return;
   if(e.key==='Escape'){e.preventDefault();close(true);return}
   if(e.target!==input)return;
   if(e.key==='Enter'){e.preventDefault();if(cursor>=0)chooseTag(options[cursor].name,/^[-−]/.test(input.value));else if(input.value.trim())chooseTag();else close(true)}
   if(options.length&&['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();cursor=cursor<0?(e.key==='ArrowUp'?options.length-1:0):(cursor+options.length+(e.key==='ArrowUp'?-1:1))%options.length;
    results.querySelector('.tsFocus')?.classList.remove('tsFocus');
    const row=results.querySelector('[data-row="'+cursor+'"]');row.classList.add('tsFocus');row.scrollIntoView({block:'nearest'});
   }
  });
  document.addEventListener('click',e=>{if(!e.target.closest('#tagMenu,#tags'))close()});
  window.addEventListener('resize',anchor);
 }
 return Object.freeze({init,sync,tags,fromPost,match,has,key,clean,pack,canonical,localFilter});
})();
