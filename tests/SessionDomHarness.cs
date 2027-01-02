using System;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
internal static class SessionDomHarness{
 static int result=1;
 [STAThread] static int Main(string[] a){
  Application.EnableVisualStyles();
  using(var f=new Form{ShowInTaskbar=false,Opacity=0,Size=new Size(1100,720)}){
   f.Shown+=async delegate{
    try{
     CoreWebView2Environment.SetLoaderDllFolderPath(AppDomain.CurrentDomain.BaseDirectory);
     var env=await CoreWebView2Environment.CreateAsync(null,a[0],null);
     var v=new WebView2{Dock=DockStyle.Fill};f.Controls.Add(v);await v.EnsureCoreWebView2Async(env);
     string js=File.ReadAllText(a[1]);
     await Test(v,js,"pixiv avatar+notification and unrelated visitor CTA","pixiv","/en/artworks/123","<div role=banner><button aria-label='プロフィール'><img alt='' width=24 height=24></button><button aria-label='通知'>4</button></div><main><a href='https://accounts.pixiv.net/login'>Log in</a></main>","in");
     await Test(v,js,"account logout portal","pixiv","/en/","<div role=menu><button role=menuitem>ログアウト</button></div>","in");
     await Test(v,js,"ordinary visitor CTA not explicit logout","pixiv","/en/","<main><a href='https://accounts.pixiv.net/login'>Log in</a></main>","unknown");
     await Test(v,js,"explicit login form","pixiv","/login","<main><form><input type=text><input type=password><button>Log in</button></form></main>","out");
     await Test(v,js,"active verification required","pixiv","/en/","<div role=banner><button aria-label='プロフィール'><img alt='' width=24 height=24></button><button aria-label='通知'>4</button></div><div role=dialog>安全验证</div>","verify");
     await Test(v,js,"artwork author card not account proof","pixiv","/en/","<article><button aria-label='プロフィール'><img width=24 height=24></button><button aria-label='通知'>4</button></article>","unknown");
     await Test(v,js,"actual Pixiv anonymous icon-only header semantics","pixiv","/","<div><button title='投稿'>投稿</button><button aria-label='消息'>消息</button><button aria-label='通知'>4</button><button><img width=24 height=24></button></div>","in");
     await Test(v,js,"Mihuashi official account dashboard","mihuashi","/dashboard/projects","<header id='header-bar'><button>账户菜单</button></header><aside><a>我的企划</a><a>我的订单</a><a>我创作的稿件</a><a>画师收藏</a></aside>","in");
     await Test(v,js,"Mihuashi public marketing text not dashboard proof","mihuashi","/","<main><a>我的企划</a><a>我的订单</a><a>我创作的稿件</a></main>","unknown");
     await Test(v,js,"Mihuashi current exact account tab IDs with icon prefix","mihuashi","/dashboard/projects","<div role='tablist'><div role='tab' id='tab-我的企划'>&#xe601;我的企划</div><div role='tab' id='tab-我的订单'>&#xe602;我的订单</div><div role='tab' id='tab-我创作的稿件'>&#xe603;我创作的稿件</div></div>","in");
     await Test(v,js,"Mihuashi account IDs on public route do not prove login","mihuashi","/","<div role='tab' id='tab-我的企划'>我的企划</div><div role='tab' id='tab-我的订单'>我的订单</div><div role='tab' id='tab-我创作的稿件'>我创作的稿件</div>","unknown");
     await Test(v,js,"Pinterest current explicit unauth shell","pinterest","/","<header><button>登录</button><button>注册</button></header><main id='mweb-unauth-container'><button>我已有账户</button><button>免费加入 Pinterest</button></main>","out");
     await Test(v,js,"Pinterest lone public CTA is unknown","pinterest","/","<button>登录</button>","unknown");
     await Test(v,js,"ArtStation current explicit guest navigation pair","artstation","/","<nav id='main-nav'><a href='/registration/signup'>Sign up</a><a href='/users/sign_in'>Sign In</a></nav>","out");
     await Test(v,js,"ArtStation single sign-in CTA is unknown","artstation","/","<nav id='main-nav'><a href='/users/sign_in'>Sign In</a></nav>","unknown");
     result=0;
    }catch(Exception e){Console.WriteLine(e.Message);}
    finally{f.Close();}
   };Application.Run(f);
  }
  return result;
 }
 static async Task Test(WebView2 v,string js,string name,string site,string route,string html,string expected){
  var t=new TaskCompletionSource<bool>();EventHandler<CoreWebView2NavigationCompletedEventArgs> h=(o,e)=>t.TrySetResult(e.IsSuccess);
  v.CoreWebView2.NavigationCompleted+=h;v.CoreWebView2.NavigateToString("<!doctype html><html><body>"+html+"</body></html>");
  if(await Task.WhenAny(t.Task,Task.Delay(8000))!=t.Task||!await t.Task)throw new Exception("Navigation failed");
  v.CoreWebView2.NavigationCompleted-=h;
  string actual=(await v.CoreWebView2.ExecuteScriptAsync("(function(){"+js+";return inspectSession('"+site+"',document,'"+route+"')})()")).Trim('"');
  if(actual!=expected)throw new Exception(name+": expected "+expected+", got "+actual);
  Console.WriteLine("PASS "+name);
 }
}
