'use strict';
const loginSites=['pixiv','xiaohongshu','x','mihuashi','huaban','pinterest','artstation'];
async function openLogin(site,button){
  if(!EXT)return toast('请双击 ArtMika.exe');
  if(!loginSites.includes(site)||button.disabled)return;
  const name=SITES[site].name,status=$('#loginStatus');
  button.disabled=true;
  status.classList.remove('error');
  status.textContent='正在打开 '+name+'…';
  try{
    Sessions.opening(site);
    if(!await Desktop.call('login',{site}))throw Error('未能打开登录窗口');
    if(site==='mihuashi'){prefs.mhsSession=true;savePrefs();render();if($('#mhsSession'))$('#mhsSession').checked=true}
    status.textContent='请在 '+name+' 官方页面完成登录或验证，关窗后会自动检查。';
  }catch{
    Sessions.closed(site);
    status.classList.add('error');
    status.textContent='未能打开 '+name+' 登录窗口，请稍后重试。';
  }finally{button.disabled=false}
}
async function openSystemBrowser(site,button){
  if(!EXT){toast('请双击 ArtMika.exe');return false;}
  if(!['x','pinterest'].includes(site)||button.disabled)return false;
  const status=$('#systemBrowserStatus'),name=SITES[site].name;
  button.disabled=true;
  status.classList.remove('error');
  status.textContent='正在向默认浏览器发送 '+name+' 的官方页面…';
  try{
    const result=await Desktop.call('openSystemBrowser',{site});
    if(!result?.opened||result.appLoginEstablished!==false||result.mode!=='external-browser')throw Error('无效的浏览器结果');
    status.textContent='已发送到默认浏览器：'+name+'。可使用浏览器已有账号；绘迷咖内的登录状态没有改变。';
    return true;
  }catch{
    status.classList.add('error');
    status.textContent='未能打开 '+name+'。请检查默认浏览器设置，或手动在浏览器打开官网。';
    return false;
  }finally{button.disabled=false}
}
function drawLogin(){Sessions.draw()}
function openPanel(tab='range'){
  sheet=tab;
  drawPanel();
  if(!manager.open)manager.showModal();
  panel.scrollTop=0;
}
function drawPanel(){
  $$('.sheetTabs [data-tab]').forEach(b=>b.classList.toggle('current',b.dataset.tab===sheet));
  $('#enabled').textContent=Scope.caption();
  $('#panelTitle').textContent=({artists:'优先画师与订阅',range:'刷新与检索范围',login:'平台登录',log:'各平台记录',rules:'作品筛选'})[sheet]||'管理来源';
  if(!EXT){panel.innerHTML='<p>请双击 ArtMika.exe</p>';return}
  if(sheet==='range'){Scope.draw();return}
  if(sheet==='login'){drawLogin();return}
  const toggle=(key,val,title)=>`<input type="checkbox" data-setting="${key}" aria-label="${esc(title)}" ${val?'checked':''} ${busy?'disabled':''}>`;
  const row=(name,note,actions)=>`<div class="row"><div><b>${name}</b><p>${note}</p></div>${actions}</div>`;
  const button=(key,label)=>`<button class="link" data-act="${key}">${label}</button>`;
  const reference=(url,name)=>link(url,esc(name)+' '+icon('external',13));
  if(sheet==='feeds'){
    const sites=Object.keys(SITES).filter(k=>SITES[k].cdn);
    panel.innerHTML=`<h3>添加固定订阅</h3><p>全平台搜索无需添加网址。这里可以额外关注特定画师主页和画板。</p>
      <p>粘贴画师主页、画板或搜索结果页，也可以填入 Bluesky 账号。</p>
      <form id="newFeed"><input type="text" aria-label="订阅地址" maxlength="2048" required autocomplete="off" placeholder="粘贴完整网址或 @账号.bsky.social"><button class="primary" ${busy?'disabled':''}>${icon('plus',16)}添加</button></form>
      <p id="feedResult" role="status"></p>
      <div class="tools">${sites.map(k=>button('sample:'+k,SITES[k].name)).join('')}</div>
      <p>点击站名填入示例。需要登录或验证时，可前往 <button data-panel="login" class="link">平台登录</button>。</p>
      <h3>我的订阅 · ${prefs.feeds.length}</h3>`+
      (prefs.feeds.length?prefs.feeds.map((f,i)=>row(reference(f.url,f.name),
        esc(SITES[f.site].desc)+(canTrustFeed(f)?`<br><label class="check">${toggle('trust:'+i,f.trust,'信任该画师')}我已确认这是画师本人的原创作品主页</label>`:''),
        toggle('feed:'+i,f.enabled,'启用 '+f.name)+button('remove:'+i,'移除'))).join(''):
        '<p>还没有自定义订阅。'+button('artists','查看预设画师')+'</p>')+
      '<p>只在画师身份和帖子署名一致时使用你的确认。搜索页、画板及转载不享受这项信任。</p>';
  }else if(sheet==='artists'){
    panel.innerHTML=Priority.panel()+row('经典图册','需在范围中选择不限画风，才会显示随附的历史作品。',toggle('prints',prefs.prints,'显示经典图册'))+
      `<h3>Bluesky 画师 · ${ARTISTS.filter(a=>!prefs.off.includes(a.did)).length} / ${ARTISTS.length}</h3>
       <p>默认开启 ${ARTISTS.filter(a=>a.explicit).length} 位在简介中声明手绘或标注 No AI 的画师。仅禁止 AI 学习的画师仍需逐帖判断。</p>
       <div class="tools">${button('preset','恢复默认')}${button('all','全部开启')}${button('none','全部关闭')}</div>`+
      ARTISTS.map((a,i)=>row(reference('https://bsky.app/profile/'+a.did,a.name),esc(a.style+' · '+a.note),toggle('artist:'+i,!prefs.off.includes(a.did),'订阅 '+a.name))).join('');
  }else if(sheet==='rules'){
    panel.innerHTML=`<div class="box"><b>画风与署名</b><p>画风和可核对的作者主页用于推荐排序。未标画风、没有署名、没写创作过程或非 AI 声明，都可以入选。</p></div>
      <p>默认筛除疑似 AI 作品和明确转载。画师主页、热度和约稿信息有助于判断作品，不能证明创作方式。ArtStation 接收未署名的插画和 3D 渲染。</p>
      <h3>全平台作品筛选</h3><p>过滤文字帖、创作日记、书刊宣传、告示、路线图、大字教程封面，以及摄影、生活随拍、健身、城市街景、展会周边和实体卡牌实拍。单独检查粗网点头像和大面积灰底的粗略像素小稿。普通配文、黑白画风、尺寸小或像素风本身都不会触发过滤。</p><p>优先画师和花瓣也适用，关闭 AI 模糊仍会生效。旧图会在空闲时复查，可在「拦截记录」查看原因。已有收藏和参考集保留。</p><h3>内容保护</h3><p>按平台分级、标签和画面线索过滤 R18-G、血腥猎奇内容。关闭 AI 模糊也保留这项保护。定向找人体结构或动作参考时，可保留相关练习图和速写。</p>
      <p>花瓣默认关闭。花瓣平台无AI模糊，无来源追溯，开启后请自行审评。</p>
      <h3>本机视觉复筛</h3>`+
      `<p>将缩小副本交给本机 Ollama 复核，结果不确定或未完成的作品将隐藏。自动识别可能误判或漏判。</p>
        ${prefs.vision?row('已启用',esc(prefs.vision),button('stop','停用')):''}
        <form id="newVision"><input type="text" required maxlength="96" aria-label="本机视觉模型名称" placeholder="本机已安装的视觉模型全名" value="${esc(prefs.vision)}"><button class="primary" ${busy?'disabled':''}>检测并启用</button></form><p id="visionResult" role="status"></p>`+
      `<h3>已屏蔽 · ${prefs.muted.length}</h3>`+(prefs.muted.map((v,i)=>row(esc(v.name),'已从推荐和检索中隐藏，保留已保存的作品',button('unmute:'+i,'解除屏蔽'))).join('')||'<p>暂无屏蔽的画师。</p>');
  }else{
    panel.innerHTML=statsPanel()+'<div class="rangeTitle"><h3>'+(busy?'正在刷新…':prefs.last?'最近刷新 · '+esc(clock(prefs.last)):'还没有刷新记录')+'</h3><button data-panel="login" class="link">平台登录 '+icon('right',14)+'</button></div>'+
      (prefs.refreshPerf?'<p class="loginHint">本轮耗时 '+(Number(prefs.refreshPerf.totalMs||0)/1000).toFixed(1)+' 秒 · 来源/解析累计 '+(Number(prefs.refreshPerf.sourceMs||0)/1000).toFixed(1)+' 秒 · 图片读取累计 '+(Number(prefs.refreshPerf.previewMs||0)/1000).toFixed(1)+' 秒 · 图像筛选累计 '+(Number(prefs.refreshPerf.filterMs||0)/1000).toFixed(1)+' 秒 · 保存 '+(Number(prefs.refreshPerf.saveMs||0)/1000).toFixed(1)+' 秒 · 渲染 '+(Number(prefs.refreshPerf.renderMs||0)/1000).toFixed(2)+' 秒（并行任务累计时间不等于总时长）</p>':'')+prefs.log.map(l=>row(l.url?reference(l.url,l.name):esc(l.name),`<span class="${l.error?'error':''}">${esc(l.error||l.note||SITES[l.site]?.name||'')}</span>`,
        l.error?'':`<span>读取 ${+l.read||0} · 入选 ${+l.admitted||0}${l.failed?' · 失败 '+Number(l.failed):''}</span>`)).join('');
  }
}
function canTrustFeed(f){
  if(f.site==='bsky')return /^did:(plc|web):/.test(f.actor);
  const paths={x:/^\/(?!search\/?$|explore\/?$)[\w]{1,15}(?:\/media)?\/?$/i,
    pixiv:/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?users\/\d+(?:\/(?:artworks|illustrations))?\/?$/i,
    xiaohongshu:/^\/user\/profile\/[a-z0-9_-]+\/?$/i};
  return !!paths[f.site]?.test(new URL(f.url).pathname)&&profileMatches(f.url,f.url,f.site);
}
function panelSaved(){
  const y=panel.scrollTop;
  savePrefs();render();drawPanel();panel.scrollTop=y;
}
$('.sheetTabs').addEventListener('click',e=>{
  const b=e.target.closest('[data-tab]');if(b)openPanel(b.dataset.tab);
});
panel.addEventListener('change',e=>{
  if(e.target.id==='autoSessions'){prefs.autoSessions=e.target.checked;savePrefs();return}
  if(e.target.id==='mhsSession'){if(!busy){prefs.mhsSession=e.target.checked;panelSaved()}return}
  if(!e.target.dataset.setting)return;
  if(busy){drawPanel();return}
  const [action,i]=e.target.dataset.setting.split(':'),on=e.target.checked;
  if(action==='prints')prefs.prints=on;
  if(action==='artist'){
    const did=ARTISTS[i].did;
    prefs.off=prefs.off.filter(v=>v!==did);if(!on)prefs.off.push(did);
  }
  if(action==='feed')prefs.feeds[i].enabled=on;
  if(action==='trust'&&canTrustFeed(prefs.feeds[i]))prefs.feeds[i].trust=on;
  panelSaved();
});
panel.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const [action,i]=b.dataset.act.split(':');
  if(action==='checkLogins')return Sessions.checkAll();
  if(action==='checkOne')return Sessions.checkOne(i);
  if(action==='login')return openLogin(i,b);
  if(action==='systemBrowser')return openSystemBrowser(i,b);
  if(action==='artists')return openPanel('artists');
  if(action==='sample'){
    const input=$('#newFeed input');input.value=SITES[i].sample;input.focus();$('#feedResult').textContent='已填入示例，点击添加即可订阅。';return;
  }
  if(busy)return toast('请等待本次刷新完成');
  if(action==='stop')prefs.vision='';
  if(action==='remove')prefs.feeds.splice(Number(i),1);
  if(action==='unmute')prefs.muted.splice(Number(i),1);
  if(['preset','all','none'].includes(action))prefs.off=ARTISTS.filter(a=>action==='none'||(action==='preset'&&!a.explicit)).map(a=>a.did);
  panelSaved();
});
panel.addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy)return;
  if(e.target.id==='customTopic')return;const form=e.target,model=form.id==='newVision',input=form.querySelector('input').value.trim();
  const msg=$(model?'#visionResult':'#feedResult'),btn=form.querySelector('button');
  if(btn.disabled)return;
  btn.disabled=true;msg.className='';msg.textContent='正在检查…';
  let notice='';
  try{
    if(model){
      const name=await checkVision(input);
      if(!form.isConnected||busy)return;
      prefs.vision=name;
    }else{
      const f=parseSource(input);
      if(f.site==='bsky'&&!f.actor.startsWith('did:')){
        const res=await Desktop.fetch('https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor='+encodeURIComponent(f.actor),
          {credentials:'omit',signal:AbortSignal.timeout(12000),redirect:'error'});
        if(!res.ok)throw Error('没有找到该画师，请核对账号后重试');
        const data=await res.json();
        if(!/^did:(?:plc|web):[a-z0-9.:%-]+$/i.test(data.did)||data.handle?.toLowerCase()!==f.actor)throw Error('画师身份未核实，请检查账号');
        f.actor=f.id=data.did;f.name=String(data.displayName||data.handle).slice(0,80);f.url='https://bsky.app/profile/'+f.actor;
      }
      if(!form.isConnected||busy)return;
      const artist=ARTISTS.find(a=>a.did===f.id),existing=prefs.feeds.find(a=>a.id===f.id);
      if(artist){prefs.off=prefs.off.filter(v=>v!==artist.did);notice='已启用预设画师 '+artist.name}
      else if(existing){existing.enabled=true;notice='订阅已存在，已启用'}
      else{prefs.feeds.unshift(f);notice='订阅已添加，点击下方按钮刷新。'}
    }
    panelSaved();
    if(notice&&$('#feedResult'))$('#feedResult').textContent=notice;
  }catch(err){
    msg.className='error';
    msg.textContent=err.name==='TimeoutError'?'连接超时，请稍后重试':err.message==='Failed to fetch'?(model?'无法连接本机 Ollama，请检查服务是否已启动。':'无法连接 Bluesky，请检查网络。'):err.message;
  }finally{btn.disabled=false}
});
