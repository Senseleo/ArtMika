'use strict';
// Search state is deliberately separate from reference images, daily picks and the local shelf.
const TopSearch=(()=>{
 const form=$('#query'),bar=$('#onlineBar'),button=$('#queryGo');
 let current=null,composing=false;
 function clear(){
  Semantic.clear();const previous=current;current=null;
  if(previous?.loading&&latestRun?.kind==='search')controller?.abort();
 }
 function exit(){
  if(!current)return;
  choose('gallery');query.focus();
 }
 function restore(result){
  if(result?.complete)current=result;
 }
 function filter(pool){
  return pool.filter(r=>current.scores.has(r.id)).sort((a,b)=>current.scores.get(b.id)-current.scores.get(a.id));
 }
 function sync(){
  const local=page==='stars',label=local?'搜索本地收藏':'全平台搜索';
  form.classList.toggle('localQuery',local);
  document.body.classList.toggle('searchResults',!!current);
  form.title=local?'本机识别画面内容，同时检索作品、画师、备注和 #标签':'按回车搜索全部 '+Discovery.searchSites().length+' 个平台，支持 -排除词';
  button.title=local?'聚焦收藏搜索框':'全平台搜索 · 回车';
  button.setAttribute('aria-label',button.title);
  query.setAttribute('aria-label',label);
  query.placeholder=local?'搜本地收藏或 #标签':'全平台搜索，回车确认';
  bar.hidden=!current;
  if(!current)return;
  $('#onlineTitle').textContent='“'+current.term+'”';
  $('#onlineTitle').title=current.term;
  $('#onlineStatus').textContent=current.loading?'正在搜索 '+Discovery.searchSites().length+' 个平台…':current.error||
    (Discovery.searchSites().length+' 个平台 · '+shown.length+' 幅'+(current.restricted?' · '+current.restricted+' 站受限':''));
  $('#exitOnline').textContent=current.loading?'取消搜索':'退出搜索';
 }
 async function submit(){
  if(composing)return;
  if(page==='stars'){Semantic.local(0);query.focus();return}
  const raw=query.value.trim();
  if(!raw){exit();query.focus();return}
  if(busy||current?.loading)return toast('正在读取，请先停止当前任务或等待完成');
  const plan=Keywords.prepare(raw);
  const phrase=plan.network.replace(/(^|[\s，,、])#+(?=[\p{L}\p{N}])/gu,'$1').trim();
  if(!phrase||!/[\p{L}\p{N}]/u.test(phrase))return toast('请输入作品、画师或题材，排除词前加减号');
  choose('gallery');query.value=raw;
  const session=current={term:raw,loading:true,complete:false,error:'',restricted:0,scores:new Map()};
  render();
  try{
   const batch=await refresh('search',phrase);
   if(current!==session)return;
   if(!batch){session.error='搜索已停止或未完成';return}
   session.restricted=new Set(batch.log.filter(x=>x.error).map(x=>x.site)).size;
   // The platforms may match images without repeating the keywords in the caption.
   // Rank explicit matches first and enforce negative terms locally.
   const index=new Map(rows.map(r=>[r.id,r]));
   for(const id of batch.ids){
    const row=index.get(id);if(!row)continue;
    const result=Keywords.score(plan,{...row,extra:[Vault.tags(row).join(' '),row.visualTags,row.colorTags].join(' ')});
    if(!result.excluded)session.scores.set(id,result.score);
   }
   session.complete=true;
   if(Semantic.on&&Semantic.prompt(phrase)&&!raw.includes('#')){
    const pool=[...session.scores.keys()].map(k=>index.get(k)).filter(x=>x&&!hidden(x));
    session.loading=false;render();
    const hits=await Semantic.match(pool,phrase,()=>current===session,(n,m)=>{$('#onlineStatus').textContent='本机识图 '+n+' / '+m});
    if(current!==session)return;
    session.hits=hits;
    for(const [id,v] of hits)session.scores.set(id,session.scores.get(id)+v*1.3);
   }
  }catch{if(current===session)session.error='搜索未完成，请重试'}
  finally{
   if(current===session){session.loading=false;render();$('#scroll').scrollTop=0}
  }
 }
 function edit(){
  if(composing)return;
  if(page==='stars'){Semantic.local();render();$('#scroll').scrollTop=0;return}
  if(!query.value.trim()&&current)exit();
 }
 function init(){
  $('#exitOnline').onclick=exit;
  button.onclick=submit;
  form.onclick=e=>{if(!e.target.closest('button'))query.focus()};
  query.addEventListener('compositionstart',()=>{composing=true});
  query.addEventListener('compositionend',()=>{composing=false;edit()});
  query.onblur=()=>{composing=false};
  query.oninput=e=>{if(!e.isComposing)edit()};
  query.onkeydown=e=>{
   if(composing||e.isComposing||e.keyCode===229)return;
   if(e.key==='Enter'){
    e.preventDefault();if(!e.repeat)submit();
   }else if(e.key==='Escape'&&(current||query.value)){
    e.preventDefault();query.value='';edit();
   }
  };
 }
 function empty(){
  if(current.loading)return ['正在搜索全部平台…','结果会按现有画风、AI 和完成度规则筛选。','取消搜索'];
  if(tagFilter)return ['没有符合当前标签的结果','可以清除标签，查看本轮的其他作品。','清除标签'];
  if(current.error)return [current.error,'按回车重试，或换一个关键词。','退出搜索'];
  return ['本次搜索没有可显示的作品','换个关键词，或点上方平台查看读取和筛选记录。','退出搜索'];
 }
 return {init,sync,clear,exit,filter,empty,restore,hit:r=>current?.hits?.has(r.id),get active(){return !!current},get complete(){return !!current?.complete},get snapshot(){return current?.complete?current:null}};
})();
