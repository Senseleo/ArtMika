// Return only a fixed state from visible website controls. Never inspect form values or browser storage.
function inspectSession(site,root=document,route=location.pathname){
 const excluded='article,footer,[role=article],.profile-header,.profile-info,.artist-info,.artwork-card,.comment,.artist-card,.user-card,[data-testid=tweet]';
 function visible(el){
  if(!el||el.closest(excluded+', [hidden], [aria-hidden="true"]'))return false;
  if(el.checkVisibility&&!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false;
  const r=el.getBoundingClientRect();
  return r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;
 }
 const has=sel=>Array.from(root.querySelectorAll(sel)).some(visible);
 const labels=el=>[el.getAttribute('aria-label'),el.getAttribute('title'),el.innerText].filter(Boolean).map(v=>v.trim().replace(/\s+/g,' '));
 if(/\/(?:captcha|verify|challenge|checkpoint)(?:\/|$)/i.test(route)||has('#challenge-stage,#challenge-running,.geetest_panel,.captcha-modal,.verify-modal,#captcha_container,iframe[src*="challenges.cloudflare.com"],iframe[title*="challenge" i]'))return 'verify';
 const dialog='[role=dialog], [aria-modal=true], .login-modal, .login-container, .login-dialog, .login-box, .login-panel, .login-mask, .login-form';
 let gate=false;
 for(const el of root.querySelectorAll(dialog+', [role=alert], h1, h2, .error-message, .verify-title, .captcha-title')){
  if(!visible(el))continue;
  const t=(el.innerText||'').slice(0,500);
  if(/安全验证|完成验证|滑块验证|人机验证|验证身份|安全校验|验证码已发送|输入验证码|verify (?:your identity|you are human)|security check|just a moment|本人確認|セキュリティチェック/i.test(t))return 'verify';
  if(/访问频繁|请求过多|操作频繁|too many requests|rate limit/i.test(t))return 'limited';
  if(/登录(?:状态)?已(?:过期|失效)|请重新登录|会话已过期|扫码登录|手机号登录|登录后继续|session (?:has )?expired|log in again|再度ログイン/i.test(t))gate=true;
 }
 const personal={
  x:'[data-testid="SideNav_AccountSwitcher_Button"],[data-testid="AppTabBar_Profile_Link"],[data-testid="SideNav_NewTweet_Button"],[data-testid="AppTabBar_DirectMessage_Link"]',
  pixiv:'header a[href*="/dashboard"],header a[href*="/manage/illusts"],header a[href*="/bookmark_new_illust"],[data-testid=user-menu-button],:is(header,nav,[class*="Header_"],[role=banner]) :is(a[href*="/manage/illusts"],a[href*="/bookmark_new_illust"],a[href*="/messages.php"],a[href*="/dashboard"],[aria-label="User menu"],[data-gtm-value="user-menu"])',
  xiaohongshu:'.side-bar .user.side-bar-component a[href*="/user/profile/"],.side-bar .user-avatar a[href*="/user/profile/"],.side-bar a.user[href*="/user/profile/"]',
  pinterest:'[data-test-id="header-profile"],[data-test-id="header-profile-button"],[data-test-id="header-accounts-options-button"],[data-test-id="header-profile-link"],[data-test-id="header-account-switcher"],[data-test-id="header-notifications-button"]',
  mihuashi:'.site-header .current-user-avatar,.navbar .user-menu .my-avatar,.mhs-header .user-menu .avatar,.header-bar :is(.header-bar__avatar,.header-bar__user-avatar,.user-menu .avatar,.user-avatar,.header-bar__user .mhs-avatar,a[href^="/me/"],a[href^="/account/"]),.header-bar__user-avatar',
  huaban:'#header .logged-in .avatar,#header .user-nav a[href*="/settings"],.header .user-menu .my-avatar,:is(nav,header,#header,.header) :is(.user-nav .avatar,.user-menu .avatar,a[href^="/settings/"],a[href^="/notifications/"],[data-testid="user-menu"])',
  artstation:'.navbar .current-user-menu,.navbar .user-menu .user-avatar,.navbar a[href^="/myartstation/"]'
 };
 if(!Object.hasOwn(personal,site))return 'unknown';
 const guests={
  x:'[data-testid=loginButton],[data-testid=login],[data-testid=LoginForm_Login_Button],a[href="/i/flow/login"]',
  xiaohongshu:'.side-bar .login-btn,.login-container .login-btn',
  pinterest:'[data-test-id=login-button],[data-test-id=simple-login-button],[data-test-id=login-button-container] button',
  pixiv:'a[href^="https://accounts.pixiv.net/login"],a[href^="https://accounts.pixiv.net/zh/login"],a[href^="https://accounts.pixiv.net/"][href*="/login"],[class*="SignupCard_signupForm"]'
 };
 let yes=has(personal[site]),no=gate||!!(guests[site]&&has(guests[site]));
 const nav='header,nav,[role=banner],[role=navigation],.navbar,.header,#header,.top-nav,.top-bar,.site-header,.app-header,.mhs-header,.user-menu,.account-menu,.side-bar,.header-container,.header-bar,.header-bar__nav,.header-wrapper,.main-menu-bar,[class*="Header_"],[class*="UserMenu_"],[data-test-id=header]';
 const positive=/^(?:退出登录|退出账号|安全退出|登出|我的主页|我的米画师|账号设置|账户设置|我的账号|我的头像|个人中心|我的收藏|我的作品|我的画板|我的关注|个人主页|个人设置|编辑个人资料|编辑资料|我的主页设置|用户菜单|管理作品|作品管理|ブックマーク|フォロー新着|プロフィールを編集|ユーザーメニュー|アカウントメニュー|user menu|your profile|account menu|view your profile|내 프로필|ログアウト|マイページ|作品管理|マイピク|アカウント設定|log ?out|sign out|my (?:profile|account|artwork|boards|bookmarks)|account settings|edit profile|switch accounts?)$/i;
 const negative=/^(?:(?:立即|请|去|用户|账号|手机|扫码)?登[录入](?:账号|或注册|\s*[|/·]\s*注册)?|注册\s*[|/·]\s*登录|sign ?in|log ?in|login \/ register|ログイン|로그인|登入或註冊|iniciar sesión|anmelden|se connecter)$/i;
 if(site==='x'&&/^\/(?:home\/?|i\/flow\/login\/?|)$/.test(route)&&!yes){
  const providers=new Set();
  for(const b of root.querySelectorAll('button,[role=button],a')){
   if(!visible(b))continue;
   for(const name of labels(b)){
    const option=name.match(/^(?:(?:继续使用|使用|continue with|sign up with|sign in with)\s*(Google|Apple|手机号|phone)(?:继续|登录)?|(Google|Apple|電話番号)で(?:続ける|登録|ログイン))$/i);
    if(option)providers.add((option[1]||option[2]).toLowerCase());
   }
  }
  if(providers.size>=2)no=true;
 }
 const onLogin=/\/(?:login|signin|sign_in|sign-in)\/?$/i.test(route);
 for(const el of root.querySelectorAll('button,a,[role=button],[role=menuitem],.login-btn,.login-button,.user-login,.header-bar__nav-href,:is(nav,header,.header-bar,.user-menu,.account-menu,#header,.header,[class*="Header_"]) :is(span,div[class*="login" i],li),[aria-label],[title],[data-testid=current-user-avatar],.current-user-avatar,.logged-in .user-avatar,.user-menu .my-avatar')){
  const bar=el.closest(nav);
  if(!bar&&!el.closest(dialog)&&!onLogin&&!el.matches('button,a,[role=button]'))continue;
  if(!visible(el))continue;
  const names=labels(el);
  if(bar&&(names.some(s=>positive.test(s))||el.matches('[data-testid=current-user-avatar],.current-user-avatar,.logged-in .user-avatar,.user-menu .my-avatar')))yes=true;
  if(site==='xiaohongshu'&&bar&&el.matches('a[href*="/user/profile/"]')&&names.includes('我'))yes=true;
  if(names.some(s=>negative.test(s))&&(bar||onLogin||el.closest(dialog)||el.getBoundingClientRect().top<110||el.matches('a[href*="/login"],a[href*="/signin"],a[href*="/users/sign_in"]')))no=true;
 }
 if(yes&&no)return 'unknown';
 return yes?'in':no?'out':'unknown';
}
