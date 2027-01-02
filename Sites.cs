using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Drawing;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed partial class Desk {
    sealed class Page {
        public WebView2 Browser;
        public string Site,Error="";
        public bool Complete,UserSession;
        public long Ticket;
    }
    readonly Dictionary<string,Page> pool=new Dictionary<string,Page>();
    readonly Dictionary<string,Form> logins=new Dictionary<string,Form>();
    static readonly Dictionary<string,string[]> LoginPages=new Dictionary<string,string[]>{
        {"pixiv",new[]{"pixiv","https://www.pixiv.net/"}},
        {"xiaohongshu",new[]{"小红书","https://www.xiaohongshu.com/explore"}},
        {"mihuashi",new[]{"米画师","https://www.mihuashi.com/"}},
    };
    AccountBrowserSession accountBrowser;
    Task EnsureAccountWebView(WebView2 web,CoreWebView2Environment env){
        if(accountBrowser==null)accountBrowser=new AccountBrowserSession(pages,Ink);
        return accountBrowser.EnsureAsync(web,env);
    }
    static void Isolate(CoreWebView2 browser,bool visible){
        var s=browser.Settings;
        s.AreHostObjectsAllowed=false;s.IsWebMessageEnabled=false;s.IsPasswordAutosaveEnabled=false;
        s.IsGeneralAutofillEnabled=false;s.IsStatusBarEnabled=visible;s.AreDevToolsEnabled=false;
        s.AreDefaultScriptDialogsEnabled=visible;s.AreBrowserAcceleratorKeysEnabled=visible;
        s.AreDefaultContextMenusEnabled=visible;
        browser.IsMuted=!visible;
        browser.DownloadStarting+=delegate(object sender,CoreWebView2DownloadStartingEventArgs e){e.Cancel=true;};
        browser.PermissionRequested+=delegate(object sender,CoreWebView2PermissionRequestedEventArgs e){e.State=CoreWebView2PermissionState.Deny;};
    }
    async Task<string> OpenPage(string site,string url,CancellationToken ct,bool userSession=false){
        if(!Transport.AllowedPage(site,url))throw new Exception("仅可读取支持平台的作品页或搜索页");
        if(pool.Count>=4)throw new Exception("正在读取其他来源，请稍后再试");
        var ticket=Guid.NewGuid().ToString("N");
        var page=new Page{Site=site,UserSession=site=="mihuashi"&&userSession,Browser=new WebView2{DefaultBackgroundColor=Ink,Size=new Size(1360,930),TabStop=false}};
        bool anonymous=site=="mihuashi"&&!page.UserSession;
        pool.Add(ticket,page);pages.Controls.Add(page.Browser);
        try{
            var env=await NetworkEnvironment();ct.ThrowIfCancellationRequested();
            if(exiting||page.Browser.IsDisposed)throw new OperationCanceledException();
            if(anonymous){
                var guest=env.CreateCoreWebView2ControllerOptions();
                guest.ProfileName="ShihuiMihuashiGuest";
                guest.IsInPrivateModeEnabled=true;
                await page.Browser.EnsureCoreWebView2Async(env,guest);
                var p=page.Browser.CoreWebView2.Profile;
                if(!p.IsInPrivateModeEnabled || !String.Equals(p.ProfileName,guest.ProfileName,StringComparison.OrdinalIgnoreCase))
                    throw new Exception("米画师游客隔离未启用，已停止读取");
                Program.Record("Guest profile verified");
            }else await EnsureAccountWebView(page.Browser,env);
            ct.ThrowIfCancellationRequested();
            if(exiting||page.Browser.IsDisposed)throw new OperationCanceledException();
            var core=page.Browser.CoreWebView2;Isolate(core,false);
            core.NewWindowRequested+=delegate(object sender,CoreWebView2NewWindowRequestedEventArgs e){e.Handled=true;};
            core.NavigationStarting+=delegate(object sender,CoreWebView2NavigationStartingEventArgs e){
                page.Ticket=unchecked((long)e.NavigationId);
                if(!Transport.AllowedPage(site,e.Uri)){
                    e.Cancel=true;page.Error=anonymous?"米画师已跳转或要求登录，仅获取游客公开作品":"原站要求登录、验证或已跳转。请先从左下角打开平台登录。";return;
                }
                page.Complete=false;
            };
            core.NavigationCompleted+=delegate(object sender,CoreWebView2NavigationCompletedEventArgs e){
                if(unchecked((long)e.NavigationId)!=page.Ticket)return;
                page.Complete=true;
                if(!String.IsNullOrEmpty(page.Error))return;
                if(e.HttpStatusCode==429)page.Error="原站请求过多，请稍后再试";
                else if(e.HttpStatusCode==401||e.HttpStatusCode==403)page.Error=anonymous?"米画师限制游客访问":"原站限制访问，请检查平台登录";
                else if(e.HttpStatusCode>=400)page.Error="平台页面返回 "+e.HttpStatusCode;
                else if(!e.IsSuccess)page.Error="页面加载失败 · "+e.WebErrorStatus;
            };
            core.Navigate(url);
            return ticket;
        }catch{ClosePage(ticket);throw;}
    }
    Page Resolve(string key){
        Page p;
        if(!pool.TryGetValue(key,out p)||p.Browser.IsDisposed||p.Browser.CoreWebView2==null)
            throw new Exception("该来源窗口已关闭");
        return p;
    }
    object Status(string key){
        Page page=Resolve(key);
        var raw=page.Browser.CoreWebView2.Source;
        if(!String.IsNullOrEmpty(raw)&&raw!="about:blank"&&!Transport.AllowedPage(page.Site,raw))
            return new{url="",status="complete",error="请先在平台登录窗口检查登录或验证状态"};
        return new {url=raw,status=page.Complete?"complete":"loading",error=page.Error};
    }
    async Task<object> Collect(string key,string site,string expected,bool advance,CancellationToken ct){
        var page=Resolve(key);var core=page.Browser.CoreWebView2;
        if(!String.IsNullOrEmpty(page.Error))throw new Exception(page.Error);
        if(page.Site!=site||!Transport.AllowedPage(site,expected)||core.Source.Split('#')[0]!=expected)
            throw new Exception("页面已发生跳转，未读取跳转后的内容");
        var opts=Json().Serialize(new{expected,advance,limit=30,userSession=page.UserSession});
        string call=site=="mihuashi"?"(function(){'use strict';\n"+guestReader+"\nreturn collectMihuashi("+opts+");})()":
            "(function(){'use strict';\n"+scraper+"\nreturn collectVisibleArt("+Json().Serialize(site)+","+opts+");})()";
        string result=await core.ExecuteScriptAsync(call);
        ct.ThrowIfCancellationRequested();
        if(!pool.ContainsKey(key)||core.Source.Split('#')[0]!=expected)throw new Exception("来源页已改变");
        if(String.IsNullOrWhiteSpace(result)||result=="null"||result.Length>1800000)throw new Exception("页面未能提供作品列表");
        var obj=Json().Deserialize<Dictionary<string,object>>(result);
        if(obj==null||!obj.ContainsKey("items"))throw new Exception("页面暂时无法读取");
        if(site=="mihuashi"&&!page.UserSession)obj["signedIn"]=false;
        return obj;
    }
    void ClosePage(string key){
        Page p;
        if(!pool.TryGetValue(key,out p))return;
        pool.Remove(key);
        pages.Controls.Remove(p.Browser);
        p.Browser.Dispose();
    }
    void ClosePages(){
        foreach(string key in pool.Keys.ToArray())ClosePage(key);
        foreach(var f in logins.Values.ToArray())if(!f.IsDisposed)f.Close();
        if(accountBrowser!=null){accountBrowser.Dispose();accountBrowser=null;}
    }
    async Task Login(string site,CancellationToken ct){
        string[] address;
        AnonymousPolicy.RequireManualLogin(site);
        if(!LoginPages.TryGetValue(site,out address))throw new Exception("平台暂不支持此登录方式");
        Form f;
        if(logins.TryGetValue(site,out f)&&!f.IsDisposed){
            if(f.WindowState==FormWindowState.Minimized)f.WindowState=FormWindowState.Normal;
            f.Activate();return;
        }
        f=new Form{Text="绘迷咖  ·  "+address[0]+"  |  平台登录",Icon=Icon,BackColor=Ink,ForeColor=Color.WhiteSmoke,
            StartPosition=FormStartPosition.CenterParent,Size=new Size(Math.Min(1180,Width),Math.Min(840,Height)),MinimumSize=new Size(700,490)};
        var bar=new Panel{Height=52,Dock=DockStyle.Top,BackColor=Color.FromArgb(39,41,46),Padding=new Padding(16,9,16,9)};
        var siteName=new Label{AutoEllipsis=true,TextAlign=ContentAlignment.MiddleLeft,Dock=DockStyle.Fill,
           Font=new Font("Microsoft YaHei UI",10),Text="正在打开 "+address[0]+" 官网…"};
        var back=new Button{Dock=DockStyle.Right,Text="返回",Width=65,FlatStyle=FlatStyle.Flat,BackColor=Color.FromArgb(50,53,59)};
        var done=new Button{Dock=DockStyle.Right,Text="关闭浏览窗口",Width=146,FlatStyle=FlatStyle.Flat,BackColor=Color.FromArgb(55,115,214)};
        back.FlatAppearance.BorderSize=done.FlatAppearance.BorderSize=0;
        bar.Controls.Add(siteName);bar.Controls.Add(back);bar.Controls.Add(done);
        var web=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=Ink};
        f.Controls.Add(web);f.Controls.Add(bar);
        Func<string> status=()=>"";
        logins[site]=f;done.Click+=delegate{f.Close();};
        f.FormClosed+=delegate{
            logins.Remove(site);
            if(!exiting&&!screen.IsDisposed&&screen.CoreWebView2!=null&&screen.CoreWebView2.Source==Home)
                screen.CoreWebView2.PostWebMessageAsJson(Json().Serialize(new{kind="loginClosed",site,state=status()}));
        };
        f.Show(this);Theme(f);
        try{
            var env=await NetworkEnvironment();ct.ThrowIfCancellationRequested();
            if(f.IsDisposed||exiting)return;
            await EnsureAccountWebView(web,env);ct.ThrowIfCancellationRequested();
            if(f.IsDisposed||exiting)return;
            var core=web.CoreWebView2;
            Isolate(core,true);
            // User-initiated visible browsing only. No DOM/account-state inspection.
            back.Click+=delegate{if(core.CanGoBack)core.GoBack();else core.Navigate(address[1]);};
            core.NavigationStarting+=delegate(object sender,CoreWebView2NavigationStartingEventArgs e){
                Uri u;
                if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out u)||u.Scheme!="https"||!u.IsDefaultPort||!String.IsNullOrEmpty(u.UserInfo)||!(Transport.SiteHost(site,u.IdnHost)||site=="pixiv"&&u.IdnHost=="accounts.pixiv.net")){
                    e.Cancel=true;siteName.Text="仅在 HTTPS 官方页面完成登录";return;
                }
                siteName.Text="https://"+u.IdnHost+"     ·     请核对域名后再登录";
            };
            core.NavigationCompleted+=delegate(object sender,CoreWebView2NavigationCompletedEventArgs e){
                if(!e.IsSuccess&&e.WebErrorStatus!=CoreWebView2WebErrorStatus.OperationCanceled)
                    siteName.Text="暂时无法打开平台，请检查网络后点返回重试";
            };
            core.NewWindowRequested+=delegate(object sender,CoreWebView2NewWindowRequestedEventArgs e){
                e.Handled=true;Uri u;
                if(e.IsUserInitiated&&Uri.TryCreate(e.Uri,UriKind.Absolute,out u)&&u.Scheme=="https"&&u.IsDefaultPort&&String.IsNullOrEmpty(u.UserInfo)&&(Transport.SiteHost(site,u.IdnHost)||site=="pixiv"&&u.IdnHost=="accounts.pixiv.net"))
                    core.Navigate(u.AbsoluteUri);
            };
            core.Navigate(address[1]);
        }catch{if(!f.IsDisposed)f.Close();throw;}
    }
}
