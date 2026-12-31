// Self-contained reader for public artwork cards. No native bridge is exposed to sites.
function collectVisibleArt(site, options = {}) {
  const rules = {
    pinterest: {
      host: /^(?:(?:www|m|[a-z]{2}(?:-[a-z]{2})?)\.)?pinterest\.(com|ca|co\.uk|de|fr|es|it|jp|com\.au|com\.mx|pt|ch|co\.kr|at|se|ph|cl|nz|ie|dk|ru|nl|com\.br)$/i,
      cdn: /(^|\.)pinimg\.com$/i, post: /^\/pin\/(?:[^/]+--)?(\d+)\/?$/i,
      link: 'a[href*="/pin/"]', card: '[data-test-id="pin"],[data-test-id="pinWrapper"],[data-test-id="pin-wrapper"],[data-grid-item],[role="listitem"]',
      detail: '[data-test-id="closeup-container"],[data-test-id="pin-closeup"]',
      title: '[data-test-id="pinTitle"],[data-test-id="pin-title"],[data-test-id="pinDescription"],h1',
      author: '[data-test-id="original-creator"] a[href],a[data-test-id="original-creator"],[data-test-id="pin-original-creator"] a[href],a[data-test-id="pin-original-creator"]',
      profile: /^\/[\w.-]{1,80}(?:\/_created)?\/?$/i
    },
    huaban: {
      host: /(^|\.)huaban\.com$/i, cdn: /(^|\.)(huaban|huabanimg)\.com$/i,
      post: /^\/pins\/(\d+)\/?$/, link: 'a[href*="/pins/"]',
      card: '.pin,.pin-item,.pin-card,[data-pin-id],[class*="pinCard"],[class*="PinCard"],[class*="pin-card"],[class*="pinItem"]',
      detail: '.pin-view,.pin-detail,[class*="pinDetail"]', title: '.description,.pin-description,.title,h1',
      author: '.original-author a[href],a.original-author[href]',
      profile: /^\/(?:user\/|people\/)?[\w.-]+\/?$/
    },
    xiaohongshu: {
      host: /(^|\.)xiaohongshu\.com$/i, cdn: /(^|\.)(xhscdn|xiaohongshu)\.com$/i,
      post: /^\/(?:explore|discovery\/item|search_result|user\/profile\/[\w-]+)\/([a-f\d]{16,32})\/?$/i,
      link: 'a[href*="/explore/"],a[href*="/discovery/item/"],a[href*="/search_result/"],a[href*="/user/profile/"],a.cover[href]',
      card: 'section.note-item,.note-item,.note-card,[data-note-id]', detail: '#noteContainer,.note-container,.note-detail',
      title: '#detail-title,.note-content .title,.footer .title,.title',
      author: '.author-wrapper a[href*="/user/profile/"],.author a[href*="/user/profile/"],a.author[href*="/user/profile/"],.footer a[href*="/user/profile/"],.author-info a[href*="/user/profile/"],a.user-name[href*="/user/profile/"]',
      profile: /^\/user\/profile\/[\w-]+\/?$/
    },
    x: {
      host: /(^|\.)(x|twitter)\.com$/i, cdn: /^pbs\.twimg\.com$/i,
      post: /^\/([\w]{1,15})\/status\/(\d+)(?:\/photo\/\d+)?\/?$/,
      link: 'a[href*="/status/"]', card: 'article[data-testid="tweet"],article[role="article"]',
      title: '[data-testid="tweetText"]'
    },
    pixiv: {
      host: /(^|\.)pixiv\.net$/i, cdn: /(^|\.)pximg\.net$/i,
      post: /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?artworks\/(\d+)\/?$/i, link: 'a[href*="/artworks/"],a[href*="member_illust.php?"]',
      card: 'li,article,[role="listitem"],.ranking-item,[data-gtm-value][data-gtm-entity-id]', detail: 'main figure,main article',
      title: 'figcaption h1,h1,a[href*="artworks/"][title]',
      author: 'a[href*="/users/"]', profile: /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?users\/\d+\/?$/i
    },
    artstation: {
      host:/^(?:www\.)?artstation\.com$/i,cdn:/(^|\.)artstation\.com$/i,
      card:'.gallery-grid-item,.gallery-grid-slice-item,.project-card,.project,.project-thumbnail,.artwork-item,[class*="ProjectCard"]',
      link:'a[href*="/artwork/"]',title:'.title,.project-title,[class*="title"]',
      author:'a[href]'
    }
  };
  const station=site==='artstation';
  const items = [], seen = new Set(), rule = Object.hasOwn(rules, site) && rules[site];
  if (!rule || location.protocol !== 'https:' || !rule.host.test(location.hostname) ||
      (options.expected && location.href.split('#')[0] !== options.expected)) {
    return { items, blocked:true, note: '页面发生跳转，已停止读取' };
  }
  if (/\/(?:messages?|inbox|direct|chat|settings|notifications?|account|login|signin|auth|oauth|i\/flow|compose|drafts?|publish|checkout|orders?|payment|security|privacy|dm|creator-center)(?:\/|$)/i.test(location.pathname)) {
    return { items, blocked:true, note: '已跳过登录、私信或账号管理页面' };
  }

  const clean = s => String(s || '').replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
  const visible = el => !!el && !!el.getClientRects().length &&
    (!el.checkVisibility || el.checkVisibility({visibilityProperty: true, opacityProperty: true}));
  // Read neither credentials nor challenge material. A visible access gate stops the page.
  const login = '请在原站完成登录或验证，再刷新';
  if(station&&(/\/(?:accounts|forgot|passport|join|signup|verify|challenge|checkpoint|dm|compose|private|friends|password|subscription|membership|profile-edit|creator|edit|publish|payment|checkout|drafts?|tickets|wallet|bookmarks|collections|message|library|dashboard|upload)(?:\/|$)/i.test(location.pathname)||
    /^(?:accounts?|admin|passport|my|mail|chat|private|login|auth|user|settings|manage|pay|creator|api|upload)\./i.test(location.hostname)))return {items,blocked:true,note:login};
  const gate = 'iframe[src*="captcha"],iframe[src*="challenge"],[id*="captcha"],[class*="captcha"],[role="dialog"] input[type="password"],.login-container,.login-modal,.login-mask,[data-e2e="login-modal"],[data-testid="ocfEnterTextTextInput"]';
  if (Array.from(document.querySelectorAll(gate)).some(visible)) return {items,blocked:true,note:login};
  const banners = Array.from(document.querySelectorAll('[role="alert"],[role="dialog"],[aria-modal="true"],[data-testid="error-detail"],.error-page,.error-message,.verify-wrap,h1'))
    .filter(visible).slice(0,8).map(el => clean(el.innerText).slice(0,500));
  banners.push(document.title || '');
  if (!document.querySelector(rule.link)) banners.push(clean(document.body?.innerText).slice(0,400));
  if (banners.some(s => /rate limit|too many requests|429\s|请求过多|过于频繁|操作频繁|访问受限|请求频繁|リクエストが多|アクセスが集中/i.test(s)))
    return {items,blocked:true,note:'原站访问受限，请稍后重试'};
  if (banners.some(s => /请先登录|登录后(?:查看更多|才能|继续)|扫码登录|登录后可见|安全验证|滑块验证|异常访问|访问验证|人机验证|verification required|verify (?:that )?you are (?:a )?human|sign in to continue|log in to (?:see|continue|x\b)|ログインしてください|ログインが必要/i.test(s)))
    return {items,blocked:true,note:login};
  if(station&&(banners.some(s=>/登录后查看|请登录后|登录后再|扫码验证|ログインが必要|로그인 (?:후|필요|하고)|로그인이 필요|인증이 필요|log in (?:to|or)|sign in (?:to|or)|private account|this account is private/i.test(s))||
    Array.from(document.querySelectorAll('input[type="password"],[role="dialog"] form[action*="login"],[class*="LoginModal"],[class*="login-box"]')).some(visible)))return {items,blocked:true,note:login};
  const skip = 'nav,aside,[role="navigation"],[hidden],[aria-hidden="true"],[contenteditable="true"],form,' +
    '[data-testid="placementTracking"],[data-testid="promotedIndicator"],[data-test-id="ad-pin"],' +
    '.avatar,.user-avatar,.comment,.comments,.comments-container,.reply,.recommend-list,.related-works,' +
    '[data-testid="UserAvatar-Container"],[data-test-id="relatedPins"],[data-e2e*="comment"]';
  function secure(raw, domain) {
    try {
      if (!raw) return null;
      const u = new URL(raw, location.href);
      return u.protocol === 'https:' && !u.username && !u.password && !u.port && domain.test(u.hostname) ? u : null;
    } catch { return null; }
  }
  const excludedAccount=/^(?:www|m|s|index|homepage|space|static|feed|home|login|join|signup|support|private|portfolio|assets|artist|project|projects|search|explore|discover|discovery|following|settings|profile|about|store|marketplace|user|users|tags?|topics?|posts?|jobs|albums?|gallery|works|artworks?|p|reels?|tv|threads|notifications|messages?|direct|groups|accounts?|shop|subscriptions?|pricing|schools?|live|blog|api|help|contact|editor|business|learning|education|pro|hire|teams|services|categories|admin|auth|app|apps|design|all|community|challenges|photos|collection|register|collections|tools)$/i;
  function stationPost(u) {
    if(!u||!/^\/artwork\/[\w-]+\/?$/.test(u.pathname))return null;
    const url='https://www.artstation.com'+u.pathname.replace(/\/$/,'');
    return {id:url,url};
  }
  function stationPerson(u){
    if(!u)return '';
    const path=u.pathname.replace(/\/$/,'');
    const user=path.slice(1);
    if(!/^[\w.-]{1,80}$/.test(user)||excludedAccount.test(user))return '';
    return 'https://www.'+site+'.com'+'/'+user;
  }
  function getPost(raw) {
    const u = secure(raw, rule.host);
    if(station)return stationPost(u);
    if (site === 'pixiv' && u?.pathname === '/member_illust.php') {
      const id = u.searchParams.get('illust_id');
      if (/^\d+$/.test(id || '')) return {id,url:u.origin + '/artworks/' + id};
    }
    const m = u && u.pathname.match(rule.post);
    if (!m) return null;
    if (site === 'x') return m[1] === 'i' ? null : { id:m[2], url:'https://x.com/' + m[1] + '/status/' + m[2], handle:m[1] };
    const paths = {pixiv:'/artworks/', pinterest:'/pin/', huaban:'/pins/', xiaohongshu:'/explore/'};
    const owner=site==='xiaohongshu'&&u.pathname.match(/^\/user\/profile\/([a-f\d]{16,32})\/[a-f\d]{16,32}\/?$/i)?.[1];
    return { id:m[1], url:u.origin + paths[site] + m[1] + (site === 'pinterest' ? '/' : ''),
      ...(owner?{ownerProfile:'https://www.xiaohongshu.com/user/profile/'+owner.toLowerCase()}:{}) };
  }
  const detailPost = getPost(location.href);
  const first = (container, selector) => Array.from(container.querySelectorAll(selector))
    .find(el => visible(el) && !el.closest(skip));
  const label = el => el ? clean(el.innerText || el.getAttribute('title') || el.getAttribute('aria-label')) : '';
  // Keep text inside the same card and omit replies, controls and hidden markup.
  function evidence(card) {
    const parts = new Set();
    const walker = document.createTreeWalker(card, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
        if (node.matches(skip + ',script,style,noscript,template,textarea,select,input,[role="textbox"]')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    for (let n = walker.nextNode(), count = 0; n && count++ < 800; n = walker.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) {
        if (clean(n.nodeValue) && visible(n.parentElement)) parts.add(clean(n.nodeValue));
      } else if (n.matches('[aria-label],[title],img[alt]') && visible(n)) {
        for (const attr of ['title','alt','aria-label']) if (n.hasAttribute(attr)) parts.add(clean(n.getAttribute(attr)));
      } else if (n.matches('svg') && visible(n)) {
        const title = n.querySelector('title');
        if (title) parts.add(clean(title.textContent));
      }
    }
    return [...parts].filter(Boolean).join(' ').slice(0, 5000);
  }
  const busyCard='[data-private="true"],[data-paid="true"],[data-locked="true"],[data-sponsored="true"],[data-ad-id],.paywall,.locked,.premium-only,.sponsored,.repost,.card-comment,.card-forward,.forward-content,.retweeted,.quote-tweet,button[aria-label*="avatar" i],[class*="Avatar"],[class*="avatar"],[class*="profilePic"],[class*="userpic"],[class*="user-face"],[class*="comment-"],[class*="Comment-"]';
  const stationRoot='html,body,main,section,ol,ul,[role="grid"],[role="list"],[role="feed"],[role="main"]';
  function stationSource(img,direct,post) {
    if(img.closest(busyCard)||direct&&stationPerson(secure(direct.href,rule.host)))return null;
    if(direct&&!post&&!secure(direct.href,rule.host)&&!secure(direct.href,rule.cdn))return null;
    const boundary=img.closest(rule.card+',article,[role="article"],li,[role="listitem"],[data-testid="project-card"]')||
      detailPost&&img.closest('figure,[class*="artwork-detail"],[class*="project-module"],.project-asset,.asset-image,[data-asset-id],artstation-project-asset');
    if(detailPost&&!post&&!boundary)return null;
    let best=null;
    for(let n=img.parentElement,depth=0;n&&depth<10;n=n.parentElement,depth++){
      if(n.matches(stationRoot))break;
      const anchors=n.querySelectorAll('a[href]');
      if(anchors.length>55)break;
      let candidate=post,who=false,mixed=false;
      for(const a of anchors){
        if(a.closest(skip)||!visible(a))continue;
        const u=secure(a.getAttribute('href'),rule.host);
        if(!u)continue;
        const ref=stationPost(u);
        if(ref){
          if(candidate&&candidate.id!==ref.id){mixed=true;break}
          candidate=ref;
        }else if(stationPerson(u)&&a.matches(rule.author))who=true;
      }
      if(mixed)break;
      const single=candidate||(detailPost&&n===boundary?detailPost:null);
      if(single){
        if(post&&post.id!==single.id)break;
        // Do not let a sibling tile supply a missing caption or attribution.
        if(n!==boundary&&n.querySelectorAll(rule.card+',article,li,[role="listitem"]').length>1)break;
        best={card:n,post:single};
        if(who&&!boundary)break;
      }
      if(n===boundary)break;
    }
    if(!best)return null;
    const {card}=best;
    if(card.matches('[data-private="true"],[data-paid="true"],[data-locked="true"]')||
       card.querySelector('.card-forward,.forward-content,.retweeted,.paywall,.paid-only,[data-locked="true"],[data-private="true"],[data-paid="true"],[data-sponsored="true"],[aria-label="Locked"],[aria-label="Private"]'))return null;
    return best;
  }
  function stationCredit(card,post){
    const found=new Map();
    for(const a of card.querySelectorAll(rule.author)){
      if(a.closest(skip)||!visible(a))continue;
      const profile=stationPerson(secure(a.getAttribute('href'),rule.host));
      if(!profile||post.profile&&post.profile.toLowerCase()!==profile.toLowerCase())continue;
      const name=label(a).replace(/^@/,'').trim().slice(0,90);
      if(!found.has(profile)||!found.get(profile))found.set(profile,name);
    }
    if(found.size>1)return {author:'',profile:''};
    const profile=[...found.keys()][0]||post.profile||'';
    return {profile,author:found.get(profile)||post.name||(profile?profile.slice(profile.lastIndexOf('/')+1):'')};
  }
  // pixiv's dedicated work badge is separate from captions, ordinary tags and
  // policy statements (e.g. "AI学習禁止"). Never infer a badge from prose.
  function pixivBadge(card){
    const isAI=s=>/^(?:AI生成(?:作品|イラスト)?|AI(?:-| )generated(?: (?:work|artwork|illustration|content|image))?|AI ?생성(?: ?작품)?|AI生成的作品)$/i.test(clean(s).normalize('NFKC'));
    const badge='[data-ai-generated="true"],[data-ai-generated="1"],[data-illust-ai-type="2"],[data-ai-type="2"]';
    if(card.matches(badge))return true;
    for(const node of card.querySelectorAll('[data-ai-generated],[data-illust-ai-type],[data-ai-type],[title],[aria-label],[data-testid*="badge" i],[class*="badge" i],[class*="label" i],svg,span')){
      if(node.closest(skip+',figcaption h1,h1,h2,h3,p,[role="heading"],a[href*="/tags/"],a[href*="/users/"]')||!visible(node))continue;
      if(node.matches(badge))return true;
      if(!node.matches('a,img')&&['title','aria-label'].some(attr=>isAI(node.getAttribute(attr))))return true;
      if(node.matches('svg')&&isAI(node.querySelector('title')?.textContent))return true;
      if(node.matches('[data-testid*="badge" i],[class*="badge" i],[class*="label" i],span')&&isAI(node.innerText))return true;
    }
    return false;
  }
  // Only read on-card artwork metadata. Never infer popularity from numbers in
  // a caption, the size of a gallery or an artist's profile counters.
  function pixivInfo(card,hashtags){
    const info={pixivAI:pixivBadge(card)};
    const count=raw=>{
      if(!raw||raw.length>40)return 0;
      const m=clean(raw).normalize('NFKC').replace(/,/g,'').match(/^(\d{1,9}(?:\.\d+)?)\s*([k万萬千]?)\+?$/i);
      return m?Math.round(+m[1]*(/[万萬]/.test(m[2])?10000:m[2]?1000:1)):0;
    };
    const fields='[data-x-restrict],[data-xrestrict],[data-illust-type],[data-like-count],[data-bookmark-count],[data-testid*="bookmark" i],[data-testid*="like" i],.likes-count,.bookmark-count,[title],[aria-label]';
    const nodes=[card,...card.querySelectorAll(fields)];
    for(const node of nodes){
      if(node!==card&&(!visible(node)||node.closest(skip+',a[href*="/users/"]')))continue;
      const rating=node.getAttribute('data-x-restrict')||node.getAttribute('data-xrestrict');
      if(rating==='2'||rating==='1'&&!info.xRestrict)info.xRestrict=Number(rating);
      if(/^(?:1|manga)$/i.test(node.getAttribute('data-illust-type')||''))info.illustType=1;
      const likes=node.getAttribute('data-like-count'),bookmarks=node.getAttribute('data-bookmark-count');
      const counter=(key,n)=>{if(n)info[key]=Math.max(info[key]||0,n)};
      counter('likeCount',count(likes));
      counter('bookmarkCount',count(bookmarks));
      for(const raw of [node.getAttribute('title'),node.getAttribute('aria-label')]){
        const word=clean(raw).normalize('NFKC');
        if(/^r[\s-]?18[\s-]?g$/i.test(word))info.xRestrict=2;
        else if(!info.xRestrict&&/^r[\s-]?18$/i.test(word))info.xRestrict=1;
        if(/^(?:漫画|漫畫|マンガ|manga)$/i.test(word))info.illustType=1;
        const unit=/likes?|bookmarks?|いいね|ブックマーク(?:数)?|点赞|讚|赞|收藏(?:数)?/i.exec(word);
        if(!unit)continue;
        const value=word.replace(unit[0],'').replace(/[:：]/g,'').trim();
        const n=count(value||node.innerText);
        counter(/bookmark|ブックマーク|收藏/i.test(unit[0])?'bookmarkCount':'likeCount',n);
      }
      if(node.matches('.likes-count,[data-testid*="like" i]'))counter('likeCount',count(node.innerText));
      if(node.matches('.bookmark-count,[data-testid*="bookmark" i]'))counter('bookmarkCount',count(node.innerText));
    }
    if(/\/(?:users\/\d+|tags\/[^/]+)\/manga\/?$/i.test(location.pathname))info.illustType=1;
    if(info.illustType===1)hashtags.add('漫画');
    if(info.xRestrict)hashtags.add(info.xRestrict===2?'R-18G':'R-18');
    return info;
  }
  function sourceFor(img) {
    const direct = img.closest('a[href]');
    let post = getPost(direct?.href);
    if(station)return stationSource(img,direct,post);
    if (site === 'x') {
      const card = img.closest(rule.card);
      // The media search grid can have standalone photo links without a tweet body.
      if (!card && post && /\/photo\/\d+\/?$/.test(direct.pathname) &&
          img.closest('[data-testid="cellInnerDiv"],[data-testid="mediaGrid"],[role="listitem"]') &&
          !img.closest('[data-testid="quoteTweet"],[data-testid="card.wrapper"],[data-testid="socialContext"]')) {
        return {card:direct, post};
      }
      if (!card || card.querySelector('[data-testid="quoteTweet"],[data-testid="replyingTo"],[data-testid="promotedIndicator"],[data-testid="card.wrapper"]')) return null;
      const social = label(card.querySelector('[data-testid="socialContext"]'));
      if ((social && !/^(pinned|置顶|釘選|置頂|固定)$/i.test(social)) ||
        /replying to|回复\s*@|回覆\s*@|返信先|に返信|轉發了|转发了|reposted/i.test(card.innerText)) return null;
      const original = getPost(card.querySelector('a[href*="/status/"] time')?.closest('a')?.href);
      if (post && original && post.id !== original.id) return null;
      post ||= original;
      if (!post || !img.closest('[data-testid="tweetPhoto"],a[href*="/photo/"]') || img.closest('[role="link"]:not(a)')) return null;
      return {card, post};
    }
    const detail = detailPost && img.closest(rule.detail);
    if (detail && !post && !img.closest('a[href*="/users/"],a[href*="/user/"]')) {
      if (site === 'pixiv' && !img.src.includes('/' + detailPost.id + '_')) return null;
      return {card:detail, post:detailPost};
    }
    let card = img.closest(rule.card);
    if (!card && post) {
      card = direct.parentElement;
      if (!card || card.matches('body,main,section,ul,ol') || card.querySelectorAll(rule.link).length > 4) card = direct;
      if (site === 'pixiv' && card !== direct) {
        // Find only a bounded, single-work wrapper, never the entire results grid.
        for (let j=0;j<3 && !card.querySelector(rule.author);j++) {
          const parent = card.parentElement;
          if (!parent || parent.matches('body,main,section,ul,ol') || parent.querySelectorAll(rule.link).length !== 1) break;
          card = parent;
        }
      }
    }
    if (!card) return null;
    // Never pair a picture with a neighbouring card's author or link.
    for (const a of card.querySelectorAll(rule.link)) {
      const other = getPost(a.href);
      if (!other || a.closest(skip)) continue;
      if (post && post.id !== other.id) {
        if (!direct || !getPost(direct.href)) return null;
        return {card:direct, post:getPost(direct.href)};
      }
      if(!post?.ownerProfile)post = other;
    }
    return post && {card,post};
  }
  // Only the first, explicitly identified artwork list of a numeric artist page
  // may supply a missing byline. Names alone never establish account identity.
  const pixivLists='ul,ol,[role="list"],[role="grid"],[data-testid="user-artworks"],[data-testid="user-works"]';
  const pixivSecondary='aside,nav,dialog,[role="dialog"],[class*="recommend" i],[class*="related" i],[class*="similar" i],[class*="bookmark" i],[data-testid*="recommend" i],[data-testid*="related" i],[data-testid*="bookmark" i],[data-gtm-value*="recommend" i]';
  function pixivGallery(){
    if(site!=='pixiv'||!/^(?:(?:www|m)\.)?pixiv\.net$/i.test(location.hostname))return null;
    const galleryPath=/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?users\/([1-9]\d*)\/(artworks|illustrations|manga)\/?$/i;
    const owner=location.pathname.match(galleryPath)?.[1];
    if(!owner||location.search&&!/^\?p=[1-9]\d*$/.test(location.search))return null;
    let main=first(document,'main,[role="main"]');
    const modern=!main;
    if(modern){
      // New public artist galleries have no <main>. Require a canonical owner
      // on the same route before attributing the single artwork grid.
      const canonical=secure(document.querySelector('link[rel="canonical"]')?.href,rule.host);
      if(!canonical||canonical.hostname!==location.hostname||
         canonical.pathname.match(galleryPath)?.[1]!==owner)return null;
      main=first(document,'#__next');
      if(!main)return null;
    }
    const links=[...main.querySelectorAll(rule.link)].filter(a=>visible(a)&&!a.closest(skip)&&getPost(a.href));
    const list=links.find(a=>a.closest(pixivLists))?.closest(pixivLists);
    if(!list||list.closest(pixivSecondary)||!main.contains(list))return null;
    let area=list.closest('section,[role="region"]')||main;
    if(modern){
      const lists=new Set(links.map(a=>a.closest(pixivLists)).filter(Boolean));
      if(lists.size!==1)return null;
      // Restrict heading evidence to the artwork section, without relying
      // on generated CSS classes or topics elsewhere on the page.
      area=list.parentElement;
      while(area&&area!==main&&![...area.querySelectorAll('h2,[role="heading"]')].some(h=>!list.contains(h)&&visible(h)))area=area.parentElement;
      if(!area||area===main)return null;
    }
    if(!main.contains(area))return null;
    const secondary=/推荐|推薦|相关|關聯|相關|可能喜欢|可能喜歡|其他(?:用户|用戶|画师|作者)|收藏|书签|書籤|おすすめ|関連|他の(?:ユーザー|作家)|ブックマーク|추천|관련|다른 작가|북마크|recommend|related|similar|you may|other (?:users|artists)|bookmark|discovery/i;
    let identified=false,name='',ownerLink=false,artTitle=false;
    for(let el=list;el&&el!==main;el=el.parentElement){
      const marker=['aria-label','data-testid','data-test-id','data-gtm-value','id'].map(k=>el.getAttribute(k)).join(' ');
      if(secondary.test(marker)||['data-user-id','data-artist-id'].some(k=>el.hasAttribute(k)&&el.getAttribute(k)!==owner))return null;
      if(/user[-_ ]?(?:artworks|works)|artist[-_ ]?(?:works|gallery)/i.test(marker))identified=true;
    }
    for(const h of area.querySelectorAll('h1,h2,h3,h4,[role="heading"]')){
      if(!visible(h)||h.closest(skip)||h.closest(rule.card))continue;
      const heading=label(h);
      if(secondary.test(heading))return null;
      if(/^(?:作品(?:一覧|列表)?|插画|插畫|漫画|漫畫|マンガ|イラスト|artworks?|illustrations?|manga|works|작품|일러스트|만화)(?:$|[\s\d（(・·＆&/])/i.test(heading)){
        identified=true;
        if(!list.contains(h))artTitle=true;
      }
    }
    for(const a of main.querySelectorAll('a[href*="/users/"],a[href*="/member.php"]')){
      if(!visible(a)||a.closest(skip)&&!a.matches('[aria-current="page"],[aria-selected="true"]'))continue;
      const u=secure(a.href,rule.host);
      const m=u?.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?users\/([1-9]\d*)(?:\/|$)/i);
      const id=m?.[1]||(u?.pathname==='/member.php'&&u.searchParams.get('id'));
      if(id!==owner){
        if(area.contains(a)||a.closest('header,h1,[role="heading"]'))return null;
        continue;
      }
      if(list.contains(a))continue;
      if(area.contains(a)&&galleryPath.test(u.pathname))ownerLink=true;
      if(rule.profile.test(u.pathname)&&a.closest('header,h1,[role="heading"]')){
        identified=true;
        name||=label(a).slice(0,90);
      }
      if(galleryPath.test(u.pathname)&&a.matches('[aria-current="page"],[aria-selected="true"]'))identified=true;
    }
    for(const el of list.querySelectorAll('[data-user-id],[data-artist-id]')){
      if([el.getAttribute('data-user-id'),el.getAttribute('data-artist-id')].some(id=>id&&id!==owner))return null;
    }
    if(modern){
      if(!ownerLink||!artTitle)return null;
      const headings=[...main.querySelectorAll('h1')].filter(h=>visible(h)&&!h.closest(skip)&&!h.closest(rule.card));
      if(headings.length===1)name||=label(headings[0]).slice(0,90);
    }
    return identified?{list,profile:'https://www.pixiv.net/users/'+owner,author:name||'pixiv '+owner}:null;
  }
  const gallery=pixivGallery();
  function credit(card, post) {
    if(station)return stationCredit(card,post);
    if (site === 'x') {
      if (card.tagName === 'A') return {author:'@'+post.handle,profile:'https://x.com/'+post.handle};
      const name = label(first(card,'[data-testid="User-Name"] a span'));
      return {author:name || '@' + post.handle, profile:'https://x.com/' + post.handle};
    }
    let author = '', profile = post.ownerProfile||'';
    for (const a of card.querySelectorAll(rule.author)) {
      if (a.closest(skip) || !visible(a)) continue;
      const u = secure(a.href, rule.host);
      if (!u || !rule.profile.test(u.pathname)) continue;
      // A saved-by user or board owner is not evidence of authorship.
      const handle=u.pathname.split('/')[1];
      if(site==='pinterest'&&/^(?:search|home|explore|settings|messages|notifications|help|login|logout|signup|accounts?|business|compose|auth|i|privacy|about|admin|advertise|terms|user|people|boards?|pins?|discovery|discover|favorite|find|ideas|topics|today|categories|_saved|_created|create|shop|watch|shopping|me|profile|following|followers|inbox|saved|invite|widgets|businesses)$/i.test(handle))continue;
      let href = site==='pinterest'?'https://www.pinterest.com/'+handle.toLowerCase():u.origin + u.pathname.replace(/\/$/, '');
      if(site==='xiaohongshu'&&/^\/user\/profile\/[a-f\d]{16,32}\/?$/i.test(u.pathname))href='https://www.xiaohongshu.com'+u.pathname.toLowerCase().replace(/\/$/,'');
      if (profile && href !== profile) return {author:'',profile:''};
      profile = href;
      author ||= clean(a.querySelector('.name,.username,.nickname')?.innerText || label(a)).slice(0,90);
    }
    if(!profile&&gallery&&card.closest(pixivLists)===gallery.list&&!card.closest(pixivSecondary)&&
       !card.querySelector('a[href*="/users/"],a[href*="/member.php"]')){
      return {author:gallery.author,profile:gallery.profile};
    }
    if (!author && site === 'pinterest' && profile) author=profile.split('/').pop();
    if (!author && site === 'xiaohongshu') author = label(first(card,'.author .name,.author-wrapper .username')).slice(0,90);
    if (!author && profile && (site==='pixiv'||site==='xiaohongshu')) author=(site==='pixiv'?'pixiv ':'小红书 ')+profile.split('/').pop();
    return {author,profile};
  }
  const media='img'+(station||site==='huaban'||site==='xiaohongshu'?',[style*="background-image"]':'');
  let sample = null;
  for (const img of document.querySelectorAll(media)) {
    if (items.length >= 30) break;
    if (img.closest(skip+',.paywall,[data-locked="true"],[data-private="true"],[data-paid="true"]') || !visible(img) || img.complete && !img.naturalWidth) continue;
    const bg = img.style?.backgroundImage?.match(/^url\(["']?(https:\/\/[^'")]+)["']?\)$/i)?.[1];
    const src = secure(img.currentSrc || img.src || bg, rule.cdn);
    if (!src || /\/(?:avatar|profile_images?|user-profile|icons?|logos?|emoji|stickers?|badges?|placeholder|default_profile)(?:[\/_\-.]|$)/i.test(src.pathname)) continue;
    if (site === 'x' && !src.pathname.startsWith('/media/')) continue;
    if (site === 'pixiv' && !/\/(?:img-master|img-original|custom-thumb|img-zip-ugoira)\//.test(src.pathname)) continue;
    const rect = img.getBoundingClientRect();
    const width = img.naturalWidth || Math.round(rect.width);
    const height = img.naturalHeight || Math.round(rect.height);
    if (Math.min(rect.width,rect.height) < 54 || Math.min(width,height) < 80 || Math.max(width,height) < 140) continue;
    const result = sourceFor(img);
    if (!result) continue;
    const {card,post} = result;
    const itemKey=post.id;
    if (seen.has(itemKey) || detailPost && detailPost.id !== post.id) continue;
    if (site === 'pixiv' && !src.pathname.includes('/' + post.id + '_')) continue;
    if (card.querySelector('[data-testid="promotedIndicator"],[data-test-id="ad-label"],[data-e2e="ad-tag"]')) continue;
    const context = evidence(card);
    if (/(?:^|\s)(?:广告|廣告|赞助商|贊助商|sponsored|promoted by|プロモーション)(?:\s|$)/i.test(context)) continue;
    if(/(?:付费可见|私密作品|仅自己可见|仅粉丝可见|会员专享|粉丝专享|好友可见|此内容已隐藏|仅好友可见|멤버십 전용|구매 후|유료 포스트|유료분|비공개|보호된 글|paid content|unlock this post|subscribers only|private post|members only|sign in to view|purchase to view|有料記事|会員限定)/i.test(context))continue;
    const {author,profile} = credit(card,post);
    const title=(label(first(card,rule.title))||clean(img.alt||img.title)).slice(0,140);
    const text = [title,clean(img.alt),context].filter(Boolean).join(' ').slice(0,5500);
    src.hash = '';
    const hashtags=new Set();
    // Keep visible, on-card topic links, including pixiv labels written without a leading #.
    for(const a of card.querySelectorAll('a[href*="/tags/"],a[href*="/hashtag/"],a[href*="/topic/"],a[href*="/tag/"]')){
      if(hashtags.size>=32)break;
      if(a.closest(skip)||!visible(a))continue;
      const u=secure(a.getAttribute('href'),rule.host);
      if(!u||!/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:tags|hashtag|topic|tag)\/[^/]+/i.test(u.pathname))continue;
      const word=clean(a.innerText).replace(/^#+|#+$/g,'').trim();
      if(word.length<=72&&/^[\p{L}\p{N}_][\p{L}\p{N}\p{M}_ -]*$/u.test(word))hashtags.add(word);
    }
    // The source element owns both the thumbnail and the larger representations.
    const files=typeof Resolution==='undefined'?{image:src.href,thumb:src.href}:Resolution.visible(img,site,post.url,src.href,width);
    if(!files)continue;
    const metadata=site==='pixiv'?pixivInfo(card,hashtags):{};
    items.push({site,url:post.url,...files,title,text,author,profile,width,height,hashtags:[...hashtags],...metadata});
    seen.add(itemKey);
    sample ||= card;
  }
  let advanced = false;
  if (options.advance && sample && !detailPost && items.length < (options.limit || 30) && !document.hasFocus()) {
    let scroll = sample.parentElement;
    while (scroll && scroll !== document.scrollingElement) {
      if (scroll.clientHeight >= 240 && scroll.scrollHeight > scroll.clientHeight + 8 &&
          /^(auto|scroll)$/.test(getComputedStyle(scroll).overflowY)) break;
      scroll = scroll.parentElement;
    }
    scroll ||= document.scrollingElement;
    if (scroll && scroll.scrollHeight > scroll.clientHeight + scroll.scrollTop + 8) {
      const before = scroll.scrollTop;
      scroll.scrollBy({top:Math.min(innerHeight,scroll.clientHeight,1200)*.85, behavior:'instant'});
      advanced = scroll.scrollTop > before;
    }
  }
  return {items,advanced,note:items.length ? '' : '未找到已显示的作品，可能还在加载或页面布局已变'};
}
