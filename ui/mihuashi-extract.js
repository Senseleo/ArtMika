// Self-contained DOM reader for the public gallery and artist pages of 米画师.
// Only visible artwork previews and explicit next-image controls are opened.
// No framework state, credentials or user account information is read.
function collectMihuashi(options={}) {
  const base='https://www.mihuashi.com';
  const items=[],artists=new Map(),seen=new Set();
  let signedIn=false,previewOpened=false;
  const result=(note='',blocked=false,advanced=false)=>({items,artists:[...artists.values()],signedIn,previewOpened,note,blocked,advanced});
  const limit=Math.max(1,Math.min(30,Number(options.limit)||30));
  const clean=s=>String(s||'').replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,'').replace(/\s+/g,' ').trim();
  const hidden='[hidden],[aria-hidden="true"],[inert],template,script,noscript,style';
  const visible=n=>!!n&&!n.closest(hidden)&&!!n.getClientRects().length&&
    (!n.checkVisibility||n.checkVisibility({visibilityProperty:true,opacityProperty:true}));
  function safe(value,local=false){
    if(!value||value.length>8192||/[\x00-\x1f\\]|%2f|%5c/i.test(value.split(/[?#]/)[0]))return null;
    try{
      const u=new URL(value,location.href);
      if(u.protocol!=='https:'||u.port||u.username||u.password)return null;
      if(local&&!/^(?:(?:www|m)\.)?mihuashi\.com$/i.test(u.hostname))return null;
      return u;
    }catch{return null}
  }
  function userLink(raw){
    const u=safe(raw,true);
    const match=u?.pathname.match(/^\/(profiles|users)\/([\w.-]{1,100})\/?$/);
    if(!match||!/^[a-zA-Z0-9_]/.test(match[2])||match[1]==='profiles'&&!/^[1-9]\d{0,21}$/.test(match[2]))return null;
    if(/^(?:profile|edit|me|self|signin|settings|login|logout|password|signup|account|admin|auth|messages?|drafts?|wallet|private|members?|orders?)$/i.test(match[2]))return null;
    return {id:match[2],name:'',profile:base+'/'+match[1]+'/'+match[2],externalProfiles:[]};
  }
  function postLink(raw){
    const key=safe(raw,true)?.pathname.match(/^\/artworks\/([1-9]\d{0,21})\/?$/);
    return key?base+'/artworks/'+key[1]:'';
  }
  const here=safe(location.href,true);
  if(!here||options.expected&&location.href.split('#')[0]!==options.expected)return result('米画师页面发生跳转，已停止读取',true);
  const owner=userLink(location.href),detail=postLink(location.href);
  if(!owner&&!detail&&!/^\/artworks\/?$/.test(here.pathname))return result('仅支持米画师公开画廊、作品和画师主页',true);
  const someVisible=q=>Array.from(document.querySelectorAll(q)).some(visible);
  const gate='iframe[src*="captcha"],iframe[src*="challenge"],[id*="captcha"],[class*="captcha"],[role="dialog"] input[type="password"],.login-container,.login-modal,.login-mask,.login-dialog,.verify-wrap,.geetest_panel';
  const banners=Array.from(document.querySelectorAll('h1,[role="alert"],[role="dialog"],[aria-modal="true"],.error-page,.error-message,.login-tips,.empty-state,.empty-tip')).filter(visible).slice(0,10).map(n=>clean(n.innerText).slice(0,360));
  banners.push(document.title||'');
  if(!document.querySelector('a[href*="/artworks/"]'))banners.push(clean(document.body?.innerText).slice(0,350));
  if(someVisible(gate)||banners.some(x=>/登录后(?:可|才|查看|继续|解锁)|请先登录|扫码登录|滑块验证|安全验证|验证身份|人机验证|sign in to|log in to|访问受限|无权访问|仅本人可见/i.test(x)))return result('米画师访问受限，需要登录或验证',true);
  if(banners.some(x=>/操作过于频繁|访问频繁|请求过多|too many requests|rate limit/i.test(x)))return result('米画师请求过多，请稍后再试',true);
  if(banners.some(x=>/仅好友可见|私密主页|付费(?:后|才能|可|查看|解锁)|会员专享|解锁后|禁止访问|暂不公开|不可查看/.test(x)))return result('米画师页面未公开，已停止读取',true);
  // A preference or saved session alone is not proof of login. Only inspect visible
  // site navigation controls. No storage, cookie, account name or account ID is read.
  const navigation='header,[role="banner"],nav,[role="navigation"],.navbar,.site-header,.app-header,.mhs-header,.header-bar,.user-menu,.account-menu';
  if(options.userSession===true){
    let positive=false,negative=false;
    for(const bar of document.querySelectorAll(navigation)){
      if(!visible(bar)||bar.closest('article,li.artwork-item,.profile-header,.profile-info,.user-info,.artist-info,.artwork-card,.artwork-detail,.comment,.artist-card,.user-card'))continue;
      for(const el of bar.querySelectorAll('button,a,[role="menuitem"],[role="button"],[aria-label],[title],.header-bar__nav-href,.login-btn,.header-bar__login')){
        if(!visible(el)||el.closest('article,.profile-header,.profile-info,.artist-info,.artwork-card,.comment,.artist-card,.user-card'))continue;
        const labels=[el.getAttribute('aria-label'),el.getAttribute('title')];
        if(el.matches('button,a,[role="button"],[role="menuitem"],.header-bar__nav-href,.login-btn,.header-bar__login'))labels.push(el.innerText);
        if(el.matches('button,a,[role="button"],[role="menuitem"]'))for(const span of el.querySelectorAll('span')){
          if(!span.children.length&&visible(span))labels.push(span.innerText);
        }
        for(const label of labels.map(clean)){
          if(/^(?:立即登录|登录|登录\s*[|/·]\s*注册|注册\s*[|/·]\s*登录|请登录|登录账号|去登录|登录或注册|sign in|log in)$/i.test(label))negative=true;
          if(/^(?:退出登录|退出账号|安全退出|登出|我的主页|个人中心|我的米画师|账号设置|账户设置|我的账号|我的头像|sign out|log out|my profile)$/i.test(label))positive=true;
        }
      }
      if(Array.from(bar.querySelectorAll('[data-testid="current-user-avatar"],.current-user-avatar,.logged-in .user-avatar,.user-menu .my-avatar,.header-bar .header-bar__avatar,.header-bar .user-menu,.header-bar .header-bar__user-avatar,.header-bar .user-avatar,.header-bar .header-bar__user .mhs-avatar,.mhs-header .user-menu .avatar')).some(el=>visible(el)&&!el.closest('article,.profile-header,.artist-info,.artwork-card,.comment,.artist-card,.user-card')))positive=true;
    }
    signedIn=positive&&!negative;
  }
  const ignore='nav,footer,form,[role="navigation"],[role="banner"],[role="dialog"],.navbar,.site-header,.app-header,.user-menu,.account-menu,.advertisement,.ad-card,.comment,.comments,.comment-list,[class*="comment-" i],.reply,.related,.related-works,.recommend,.recommend-list,.recommendations,.followers,.following,.friends,.repost,.forward,.quoted,.footer,.toolbar,[contenteditable="true"]';
  const restricted='.private,.private-artwork,.paywall,.vip-only,.paid-only,.premium-only,.locked,.lock-mask,.login-mask,.sponsored,[data-private="true"],[data-locked="true"],[data-paid="true"],[data-sponsored="true"],[data-ad-id],[aria-label="Locked"],[aria-label="Private"]';
  const cardSelector='.artwork,.artwork-card,.artwork-item,.artwork-detail,.artwork-box,[class*="ArtworkCard"],[class*="artwork-item"],[class*="artwork-card"],[class*="ArtworkItem"],article,[role="listitem"],li';
  const guarded=node=>!visible(node)||!!node.closest(ignore+','+restricted);
  const inaccessible=/(?:仅(?:本人|自己|好友|粉丝)可见|私密作品|关注后可见|付费(?:后|才能|可|查看|解锁)|(?:会员|粉丝)专享|需(?:要)?登录|登录后(?:可|才|查看|继续|解锁)|解锁后|禁止访问|暂不公开|不可查看|(?:作品|此内容)已隐藏|paid content|unlock this post|subscribers only|private post|members only|sign in to view|purchase to view)/i;
  const cachedLabels=new WeakMap();
  function visibleLabels(node){
    if(cachedLabels.has(node))return cachedLabels.get(node);
    const labels=[];
    for(const n of [node,...node.querySelectorAll('[title],[aria-label]')]){
      if(labels.length>=32)break;
      if(!guarded(n))labels.push(clean(n.getAttribute('title')).slice(0,128),clean(n.getAttribute('aria-label')).slice(0,128));
    }
    const text=labels.filter(Boolean).join(' ');
    cachedLabels.set(node,text);
    return text;
  }
  const unavailable=node=>!!node.closest(restricted)||Array.from(node.querySelectorAll(restricted)).some(visible)||
    inaccessible.test(clean(node.innerText).slice(0,3200))||inaccessible.test(visibleLabels(node));
  // Never use an account inferred from a display name or from the text of a post.
  function external(raw){
    if(!raw||!/^https:\/\//i.test(raw))return '';
    const u=safe(raw);if(!u)return '';
    const host=u.hostname.toLowerCase(),p=u.pathname.replace(/\/+$/,'');
    if(/\/(?:home|edit|i|share|accounts?|settings|explore|search|status|logout|login|intent|dm|help|about|terms|discovery|notifications?|privacy|messages?|invite|register|security|signup|register|support|redirect|auth|admin|tags|p|reel|api|explore|jobs|stories|gallery|post|artwork|projects|saved|create|marketplace|contact|store|download|following|pins?|boards?|discover|me|direct)(?:\/|$)/i.test(p))return '';
    let m;
    if(/^(?:www\.)?pixiv\.net$/.test(host)&&(m=p.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?users\/([1-9]\d*)(?:\/(?:artworks|illustrations|manga))?$/i)))return 'https://www.pixiv.net/users/'+m[1];
    if(/^(?:(?:mobile|www)\.)?(?:x|twitter)\.com$/.test(host)&&(m=p.match(/^\/([\w]{1,15})(?:\/media)?$/)))return 'https://x.com/'+m[1].toLowerCase();
    if(host==='bsky.app'&&/^\/profile\/(?:[a-z0-9-]+(?:\.[a-z0-9-]+)+|did:plc:[a-z2-7]{24})$/i.test(p))return 'https://bsky.app'+p.toLowerCase();
    if(/^(?:www\.)?xiaohongshu\.com$/.test(host)&&/^\/user\/profile\/[\w-]+$/.test(p))return 'https://www.xiaohongshu.com'+p;
    if(/^(?:www\.)?huaban\.com$/.test(host)&&(m=p.match(/^\/(?:user|people)\/([\w.-]+)$/)))return 'https://huaban.com/people/'+m[1];
    if(/^(?:www\.)?(?:pinterest|artstation)\.com$/.test(host)&&/^\/[\w.-]+$/.test(p))return 'https://www.'+host.replace(/^www\./,'')+p.toLowerCase();
    return '';
  }
  // Only a public artist page may declare external identities. A link from a
  // gallery tile, description of a commission, comment or recommendation is not evidence.
  const bioSelector='.profile-bio,.user-introduction .user-about,.profile-signature,.profile-intro,.profile-description,.profile-social,.profile-links,.user-bio,.user-signature,.user-intro,.user-description,.user-social,.social-links,.social-accounts,.artist-bio,.artist-intro,.artist-social,.artist-links,[data-profile-bio],[data-social-links],.profile-header .bio,.profile-header .signature,.profile-header .social,.profile-header .intro,.profile-header .description,.profile-header .links,.user-info .signature,.user-info .intro,.user-info .social,.artist-info .social,[class*="profile-bio" i],[class*="profile-intro" i],[class*="social-links" i],[class*="user-bio" i]';
  // Honor platform badges in a single artist's visible byline only. A nickname,
  // post, self-description, real-name check or business badge is not artist verification.
  const bylines='.modal-author,.profile-header,.user-profile,.profile-info,.artist-info,.user-info,.artist-card,.user-card,.painter-card,.illustrator-card,.artwork-author,.artwork-cell__author,.author-info,.author,.artist-badges';
  const badges='.artist-badges .mhs-badge,.mhs-badge,.artist-badges .badge-content,.avatar-wrapper__badge,.artist-badge,.verified-artist,.resident-artist,.artist-verified,.artist-resident,[data-artist-badge]';
  const excludedBadge=bioSelector+',.comment,.comments,.repost,.description,.artwork-description,.artwork-title,.signature,.recommend,.recommendations,.related,.user-about,.caption,.tags,.intro,.bio,blockquote,[contenteditable="true"]';
  function artistMarks(root,person){
    const marks={};
    if(!root)return marks;
    for(const el of root.querySelectorAll(badges)){
      if(!visible(el)||el.closest(excludedBadge))continue;
      if(owner&&root.matches('.profile-header,.user-profile,.profile-info,.user-info,.artist-info')&&el.closest('.artist-card,.user-card,.painter-card,.illustrator-card,.artwork-card,.artwork-item,.artwork-cell'))continue;
      const line=el.closest(bylines);
      if(!line&&!el.closest('a[href*="/profiles/"],a[href*="/users/"]'))continue;
      const area=el.closest('.modal-author,.profile-header,.user-profile,.artist-info,.artist-card,.user-card,.painter-card,.illustrator-card,.artwork-author,.artwork-cell__author,.author-info,.author')||root;
      if(person){
        const link=el.closest('a[href]'),linked=link&&userLink(link.href);
        if(linked&&linked.profile!==person.profile)continue;
        const links=[...area.querySelectorAll('a[href]')].filter(visible).map(a=>userLink(a.href)).filter(Boolean);
        if(links.some(a=>a.profile!==person.profile))continue;
        if(!linked&&!links.length&&owner?.profile!==person.profile)continue;
      }
      const labels=[el.innerText,...['title','aria-label','alt','data-artist-badge'].map(key=>el.getAttribute(key))];
      for(const name of labels.map(clean)){
        if(/^(?:米画师)?(?:官方)?优选画师$/.test(name))marks.mhsFeatured=true;
        if(/^(?:米画师)?(?:官方)?(?:已认证画师|认证画师|画师已认证|已通过画师认证)$/.test(name))marks.mhsVerified=true;
        if(/^(?:米画师)?(?:已入驻画师|入驻画师|画师已入驻|已入驻米画师)$/.test(name))marks.mhsResident=true;
      }
    }
    return marks;
  }
  function marksOf(person){
    const flags={};
    for(const key of ['mhsVerified','mhsFeatured','mhsResident'])if(person?.[key]===true)flags[key]=true;
    return flags;
  }
  const remember=entry=>{
    const old=artists.get(entry.profile);
    if(old){old.name||=entry.name;Object.assign(old,marksOf(entry));return old}
    if(artists.size>=limit)return entry;
    artists.set(entry.profile,entry);return entry;
  };
  const nameOf=a=>clean(a.innerText||a.title||a.getAttribute('aria-label')||a.querySelector('img')?.alt).slice(0,84);
  if(owner){
    const outsideTiles=node=>!guarded(node)&&!node.closest('.artwork-card,.artwork-item,.artwork-detail,.artwork,.gallery-card,.user-card,.artist-card,[data-artwork-id],[class*="work-card" i],[class*="artist-card" i],[class*="credit" i],[class*="recommend" i],[class*="friend" i],[class*="comment" i],blockquote');
    for(const node of document.querySelectorAll('.profile-header h1,.profile-header .name,.profile-name,.nickname,.user-name,.artist-name,.profile-info h1,.user-info h1,.artist-info h1,main h1,.user-profile h2.user-profile__name')){
      if(outsideTiles(node)&&!node.closest('article')){owner.name=nameOf(node);if(owner.name)break}
    }
    const links=new Set();
    const otherPerson=/(?:委托人|约稿方|感谢|合作|推荐|朋友|老师|鸣谢|致谢|搭档|原作者|图源|社团|工作室账号|credits?|thanks? to|friend|collab(?:oration)?)/i;
    for(const section of document.querySelectorAll(bioSelector)){
      if(!outsideTiles(section)||unavailable(section))continue;
      const header=section.closest('.profile-header,.user-info,.artist-info,.profile-info');
      if(!header&&section.matches('.social-links,.social-accounts,[data-social-links],[class*="social-links" i]'))continue;
      if(Array.from((header||section).querySelectorAll('a[href*="/profiles/"],a[href*="/users/"]')).some(a=>{const who=userLink(a.href);return who&&who.profile!==owner.profile&&outsideTiles(a)}))continue;
      for(const a of section.querySelectorAll('a[href]')){
        if(!outsideTiles(a)||otherPerson.test(clean(a.parentElement?.innerText)))continue;
        const url=external(a.href);if(url)links.add(url);
      }
      // Include URLs written as plain text, but never pick up a hidden anchor's destination.
      for(const n of [section,...section.querySelectorAll('p,span,div')].slice(0,48)){
        if(!outsideTiles(n)||n.closest('a')||otherPerson.test(clean(n.innerText)))continue;
        for(const t of n.childNodes){
          if(t.nodeType!==3)continue;
          for(const m of t.nodeValue.slice(0,2000).matchAll(/https:\/\/[a-z0-9.-]+\/[\w%@./=-]+/ig)){
            const url=external(m[0]);if(url)links.add(url);
          }
        }
      }
    }
    owner.externalProfiles=[...links].slice(0,14);
    for(const header of document.querySelectorAll('.profile-header,.user-profile,.profile-info,.user-info,.artist-info')){
      if(outsideTiles(header)&&!header.closest('article'))Object.assign(owner,artistMarks(header,owner));
    }
    if(owner.name||links.size||Object.keys(marksOf(owner)).length)remember(owner);
  }
  function cardFor(img){
    const boundary=img.closest(cardSelector);
    let best=null;
    for(let node=img.parentElement,i=0;node&&i<9;node=node.parentElement,i++){
      if(node.matches('body,html,main,#app,[role="main"],.gallery,.artworks,.artwork-list,.waterfall,.masonry'))break;
      const links=node.querySelectorAll('a[href]');
      if(links.length>45)break;
      let post='',who=null,mixed=false;
      for(const a of links){
        if(guarded(a))continue;
        const work=postLink(a.href),person=userLink(a.href);
        if(work&&post&&post!==work||person&&who&&person.profile!==who.profile){mixed=true;break}
        if(work)post=work;
        if(person){person.name=nameOf(a);if(!who||!who.name)who=person}
      }
      if(mixed){if(node===boundary)return null;break}
      if(node.matches('a[href]'))post=postLink(node.href)||post;
      if(!post&&detail&&node.matches('.artwork-detail,.artwork,article,figure'))post=detail;
      if(detail&&post&&post!==detail)return null;
      if(post){
        if(owner&&who&&owner.profile!==who.profile)return null;
        best={node,post,who:who||owner};
        if(who)break;
      }
      if(node===boundary)break;
    }
    return best;
  }
  // A larger size must be attached to this same image by the site. Keep
  // signed URLs intact, including resize parameters and watermark settings.
  function imageChoices(img,thumb,width){
    const sizes=new Map(),anchor=img.closest('a[href]'),picture=img.closest('picture');
    function add(raw,size){
      const u=safe(raw);
      if(!u||!/(^|\.)mihuashi\.com$/i.test(u.hostname)||!Number.isFinite(size)||size<=0)return;
      if(!/\.(?:avif|gif|jpe?g|png|webp)$/i.test(u.pathname)&&u.hostname!=='image-assets.mihuashi.com')return;
      if(/(?:^|\/)(?:profiles|users|accounts?|messages?|admin|auth|logout|login|orders?|settings|avatars?|icons?|placeholder|loading|banners?)(?:\/|$)/i.test(u.pathname))return;
      u.hash='';
      if(u.href===thumb)return;
      sizes.set(u.href,Math.max(size,sizes.get(u.href)||0));
    }
    // A direct full-image link or explicit original beats responsive renditions.
    if(anchor&&/\.(?:avif|gif|jpe?g|png|webp)$/i.test(safe(anchor.href)?.pathname||''))add(anchor.href,1e8);
    const responsive=[img,...(picture?picture.querySelectorAll('source'):[])];
    for(const node of [...responsive,picture,anchor].filter(Boolean)){
      for(const key of ['data-original-src','data-original-url','data-original','data-full-src','data-full-url','data-full','data-zoom-image','data-large']){
        const raw=node.getAttribute?.(key);
        if(raw&&/^(?:https:\/\/|\/)/i.test(raw))add(raw,1e8);
      }
    }
    for(const node of responsive){
      for(const key of ['srcset','data-srcset']){
        const choices=node.getAttribute?.(key)||'';
        for(const m of choices.matchAll(/(?:^|,)\s*(\S+)\s+(\d+(?:\.\d+)?)([wx])\s*(?=,|$)/ig)){
          const size=m[3].toLowerCase()==='w'?Number(m[2]):Number(m[2])*width;
          if(size>width||size>=500&&size<=1100)add(m[1],size);
        }
      }
    }
    const urls=[...sizes].filter(([,n])=>n>width).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([url])=>url);
    const previewSrc=[...sizes,[thumb,width]].filter(([,n])=>n>=500&&n<=1100)
     .sort((a,b)=>Math.abs(a[1]-800)-Math.abs(b[1]-800))[0]?.[0];
    return {image:urls.shift()||thumb,variants:urls,thumb,...(previewSrc?{previewSrc}:{})};
  }
  // The current public site renders virtual cards with no anchors. An ordinary
  // click on the artwork itself exposes /artworks/<id> and a visible byline.
  // Only that modal may be read, never the gallery hidden behind it.
  const key=Symbol.for('Shihui.publicArtworkPreview');
  const state=document[key]||null;
  const modal=Array.from(document.querySelectorAll('.el-dialog.artwork-modal .artwork-modal__modal')).find(visible);
  const imageKey=img=>{
    const u=safe(img?.currentSrc||img?.src);
    return u?.hostname==='image-assets.mihuashi.com'?u.pathname.split('!')[0]:'';
  };
  function openPreview(control,img,next){
    if(!options.advance||!visible(control)||!visible(img)||!img.complete||!img.naturalWidth||!imageKey(img))return false;
    if(control.closest('button,a,form,[role="button"],[disabled],.is-disabled,[aria-disabled="true"],'+restricted))return false;
    if(next){
      if(!state||state.count>=5||state.pending||state.last!==detail||!control.matches('i.artwork-modal__next-btn.el-icon-arrow-right')||control.parentElement!==modal)return false;
    }else{
      if(state||modal||detail||control!==img||!img.matches('img.artwork-cell__image,.user-artwork__image > img.mhs-img__img')||guarded(img))return false;
    }
    const oldPage=location.href,oldKey=imageKey(img);
    const session=state||{count:0,owner:owner?.profile||'',ownerMarks:marksOf(owner),seen:[]};
    session.count++;session.pending=true;session.clicked=false;session.time=Date.now();
    session.expect=next?'':oldKey;session.thumb=next?'':img.currentSrc||img.src;
    document[key]=session;
    previewOpened=true;
    // Let the host finish validating the current document before the SPA route changes.
    setTimeout(()=>{
      if(location.href!==oldPage||!control.isConnected||!visible(control)||imageKey(img)!==oldKey||
         control.closest('button,a,form,[role="button"],[disabled],.is-disabled,[aria-disabled="true"],'+restricted)||someVisible(gate))return;
      if(next?control.matches('i.artwork-modal__next-btn.el-icon-arrow-right')&&control.parentElement===modal:
         control===img&&img.matches('img.artwork-cell__image,.user-artwork__image > img.mhs-img__img')){
        session.clicked=true;
        control.click();
      }
    },150);
    return true;
  }
  if(state?.pending&&Date.now()-state.time>8000)return result('公开作品预览加载超时，已停止翻页',true);
  if(modal||state){
    if(!modal||!detail||state?.pending&&(!state.clicked||state.last===detail))return result('正在载入米画师公开作品');
    if(state&&!state.pending&&detail!==state.last)return result('已离开指定作品预览',true);
    const img=Array.from(modal.querySelectorAll('.artwork-modal__artwork-img img.mhs-img__img')).find(visible);
    const asset=imageKey(img);
    if(!asset||!img.complete||!img.naturalWidth||state?.pending&&(state.expect&&asset!==state.expect||state.seen.includes(asset)))return result('正在载入米画师公开配图');
    if(unavailable(modal))return result('米画师作品未公开，已停止读取',true);
    const owners=new Map();
    for(const a of modal.querySelectorAll('.modal-author a[href]')){
      if(!visible(a))continue;
      const person=userLink(a.href);if(!person)continue;
      person.name=clean(a.innerText).slice(0,84);
      if(!owners.has(person.profile)||person.name)owners.set(person.profile,person);
    }
    if(owners.size!==1)return result('画师身份暂未明确');
    const by=[...owners.values()][0];
    if(state?.owner&&by.profile!==state.owner)return result('账号不一致，已停止读取',true);
    if(state?.owner===by.profile)Object.assign(by,marksOf(state.ownerMarks));
    Object.assign(by,artistMarks(modal.querySelector('.modal-author'),by));
    const side=modal.querySelector('.artwork-modal__sidebar');
    const title=clean(side?.querySelector('h1,h2,h3,.artwork-title')?.innerText||img.alt||img.title).slice(0,140);
    let description=clean(side?.innerText);
    // Exclude only the site's own copyright notice from the author's text.
    // A repost disclosure in the caption, tags or image remains evidence.
    for(const notice of side?.querySelectorAll('p.border-none span.text-help.text-xs')||[]){
      const phrase=clean(notice.innerText);
      if(visible(notice)&&phrase.length<=96&&/版权.{0,16}作者.{0,16}未经.{0,12}授权.{0,16}转载.{0,24}版权/.test(phrase)){
        description=description.replace(phrase,' ');
      }
    }
    const labels=Array.from(modal.querySelectorAll('[title],[aria-label]')).filter(visible).slice(0,32)
      .map(n=>[n.getAttribute('title'),n.getAttribute('aria-label')].map(clean).join(' ').slice(0,128)).join(' ');
    const text=[title,description.slice(0,3200),labels].filter(Boolean).join(' ').slice(0,5500);
    if(inaccessible.test(text))return result('米画师作品未公开，已停止读取',true);
    const tags=Array.from(side?.querySelectorAll('ul li')||[]).filter(visible).map(n=>clean(n.innerText).replace(/^#/, '')).filter(s=>s&&s.length<=50);
    const hashtags=[...new Set([...tags,...[...text.matchAll(/#([\p{L}\p{N}_-]{1,70})/gu)].map(x=>x[1])])].slice(0,32);
    const choices=imageChoices(img,img.currentSrc||img.src,img.naturalWidth);
    if(state?.thumb&&state.thumb!==choices.thumb){
      if(choices.image!==choices.thumb)choices.variants.push(choices.thumb);
      choices.thumb=state.thumb;
    }
    remember(by);
    items.push({site:'mihuashi',url:detail,...choices,title,text,author:by.name||'米画师 '+by.id,profile:by.profile,artistId:by.id,...marksOf(by),externalProfiles:[],width:img.naturalWidth,height:img.naturalHeight,hashtags});
    if(state?.pending){
      state.last=detail;state.pending=false;state.seen.push(asset);
      const next=modal.querySelector('i.artwork-modal__next-btn.el-icon-arrow-right');
      if(next)openPreview(next,img,true);
    }
    return result('',false,previewOpened);
  }
  let first=null;
  for(const img of document.querySelectorAll('img,[style*="background-image"]')){
    if(items.length>=limit)break;
    if(guarded(img)||img.closest('[class*="avatar" i],.logo,.banner,.profile-cover,.profile-header,.user-face,.icon,.ad,.sponsor,.emoji,a[href*="/profiles/"],a[href*="/users/"]'))continue;
    const bg=img.style?.backgroundImage?.match(/^url\(["']?(https:\/\/[^'")]+)["']?\)$/i)?.[1];
    const src=safe(img.currentSrc||img.src||bg);
    if(!src||!/(^|\.)mihuashi\.com$/i.test(src.hostname)||/(?:avatar|profile-background|banner|emoji|logo|icon|placeholder|loading|default[-_]image|watermark)/i.test(src.pathname))continue;
    const rect=img.getBoundingClientRect();
    const width=img.naturalWidth||Math.round(rect.width),height=img.naturalHeight||Math.round(rect.height);
    if(!bg&&(!img.complete||!img.naturalWidth)||Math.min(rect.width,rect.height)<54||Math.min(width,height)<80||Math.max(width,height)<180)continue;
    const pair=cardFor(img);
    if(!pair||!pair.who||seen.has(pair.post)||unavailable(pair.node))continue;
    const tile=img.closest(cardSelector);
    if(tile&&tile!==pair.node&&unavailable(tile))continue;
    const titleNode=[...pair.node.querySelectorAll('h1,h2,h3,.artwork-title,.title,[class*="title" i]')].find(n=>!guarded(n));
    const title=clean(titleNode?.innerText||img.alt||img.title||'').slice(0,140);
    const caption=clean(pair.node.innerText).slice(0,3200);
    const text=[title,clean(img.alt),visibleLabels(pair.node),caption].filter(Boolean).join(' ').slice(0,5500);
    if(inaccessible.test(text)||/(?:^|\s)(?:广告|赞助商|sponsored|promoted by)(?:\s|$)/i.test(text))continue;
    Object.assign(pair.who,artistMarks(pair.node,pair.who));
    const by=remember(pair.who);
    const hashtags=[...new Set([...text.matchAll(/#([\p{L}\p{N}_-]{1,70})/gu)].map(x=>x[1]))].slice(0,32);
    src.hash='';
    items.push({site:'mihuashi',url:pair.post,...imageChoices(img,src.href,width),title,text,author:by.name||'米画师 '+by.id,profile:by.profile,artistId:by.id,...marksOf(by),externalProfiles:by.externalProfiles,width,height,hashtags});
    seen.add(pair.post);first||=img;
  }
  // Gallery search also returns artist cards with links but no loaded thumbnail yet.
  if(!owner&&!detail&&artists.size<limit){
    for(const a of document.querySelectorAll('.artist-card a[href],.user-card a[href],.painter-card a[href],.illustrator-card a[href],.artwork-card a[href],.artwork-item a[href]')){
      const person=userLink(a.href);
      if(!person||guarded(a)||unavailable(a.closest('.artist-card,.user-card,.painter-card,.illustrator-card,.artwork-card,.artwork-item')))continue;
      person.name=nameOf(a);
      if(person.name){
        Object.assign(person,artistMarks(a.closest('.artist-card,.user-card,.painter-card,.illustrator-card,.artwork-card,.artwork-item'),person));
        remember(person);
      }
      if(artists.size>=limit)break;
    }
  }
  if(!items.length&&!detail&&options.advance){
    const selector=owner?'.artworks-panel__artworks-wrapper .masonry-artwork.user-artwork .user-artwork__image > img.mhs-img__img':
      '.artworks-wrapper__main .virtual-list section.artwork-cell.masonry-artwork img.artwork-cell__image';
    const candidates=[];
    for(const img of document.querySelectorAll(selector)){
      const card=img.closest('.user-artwork,.artwork-cell');
      if(!card||unavailable(card)||card.querySelector('a[href]'))continue;
      // Prominence on a virtual tile only chooses the first preview. Read the
      // badge again against the modal byline before crediting a particular ID.
      if(owner){
        if(openPreview(img,img,false))return result('正在打开公开作品预览',false,true);
        continue;
      }
      const flags=artistMarks(card);
      candidates.push({img,rank:flags.mhsFeatured||flags.mhsVerified?2:flags.mhsResident?1:0});
      if(candidates.length>=limit)break;
    }
    for(const {img} of candidates.sort((a,b)=>b.rank-a.rank)){
      if(openPreview(img,img,false))return result('正在打开公开作品预览',false,true);
    }
  }
  let advanced=false;
  if(options.advance&&first&&items.length<limit&&!document.hasFocus()){
    let box=first.parentElement;
    while(box&&box!==document.body&&!(box.scrollHeight>box.clientHeight+40&&/auto|scroll/.test(getComputedStyle(box).overflowY)))box=box.parentElement;
    if(!box||box===document.body)box=document.scrollingElement;
    if(box&&box.scrollHeight>box.clientHeight+30){
      const prior=box.scrollTop;box.scrollTop+=Math.max(300,Math.round(box.clientHeight*.85));
      advanced=box.scrollTop>prior+5;
    }
  }
  return result(items.length?'':artists.size?'已识别公开画师主页':'页面暂无可识别的公开画师或配图',false,advanced);
}
