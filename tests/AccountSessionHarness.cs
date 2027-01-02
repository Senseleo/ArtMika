using System;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
internal static class Harness{
    static int exit=1;
    [STAThread] static int Main(string[] args){
        Application.EnableVisualStyles();
        using(var form=new Form{ShowInTaskbar=false,Opacity=0,Size=new Size(320,240)}){
            form.Shown+=async delegate{
                try{await Run(form,args);exit=0;}
                catch(Exception e){Console.WriteLine("FAIL: "+e);exit=1;}
                finally{form.Close();}
            };
            Application.Run(form);
        }
        return exit;
    }
    static WebView2 NewView(Form f){
        var v=new WebView2{Size=new Size(320,240),Visible=false};f.Controls.Add(v);return v;
    }
    static void Drop(Form f,WebView2 v){f.Controls.Remove(v);v.Dispose();}
    static async Task<string> Nav(WebView2 v,string url){
        var core=v.CoreWebView2;
        var t=new TaskCompletionSource<bool>();
        EventHandler<CoreWebView2NavigationCompletedEventArgs> h=(o,e)=>t.TrySetResult(e.IsSuccess);
        core.NavigationCompleted+=h;
        try{
            core.Navigate(url);
            if(await Task.WhenAny(t.Task,Task.Delay(10000))!=t.Task||!await t.Task)throw new Exception("navigation failed");
            return (await core.ExecuteScriptAsync("document.body.dataset.result + ':' + (localStorage.getItem('mockMarker')||'none')")).Trim('"');
        }finally{core.NavigationCompleted-=h;}
    }
    static void Expect(string actual,string expected){if(actual!=expected)throw new Exception("Expected "+expected+", observed "+actual);Console.WriteLine("PASS: "+expected);}
    static Task Attach(AccountBrowserSession account,WebView2 web,CoreWebView2Environment env){
        // Baseline branch uses exactly the V4.2.5 default initialization.
        return Environment.GetEnvironmentVariable("ARTMIKA_QA_V425")=="1"?web.EnsureCoreWebView2Async(env):account.EnsureAsync(web,env);
    }
    static async Task Run(Form form,string[] a){
        CoreWebView2Environment.SetLoaderDllFolderPath(AppDomain.CurrentDomain.BaseDirectory);
        var env=await CoreWebView2Environment.CreateAsync(null,a[1],null);
        string url=a[2];
        using(var account=new AccountBrowserSession(form,Color.Black)){
            var view=NewView(form);await Attach(account,view,env);
            if(a[0]=="write"){
                Expect(await Nav(view,url+"/login"),"ready:preserved");
                Drop(form,view);await Task.Delay(4000);
                view=NewView(form);await Attach(account,view,env);
                Expect(await Nav(view,url+"/status"),"persistent+session:preserved");
                var guest=NewView(form);
                var opts=env.CreateCoreWebView2ControllerOptions();opts.ProfileName="ShihuiMihuashiGuest";opts.IsInPrivateModeEnabled=true;
                await guest.EnsureCoreWebView2Async(env,opts);
                if(!guest.CoreWebView2.Profile.IsInPrivateModeEnabled)throw new Exception("guest isolation");
                Expect(await Nav(guest,url+"/status"),"guest:none");
                Drop(form,guest);
                Expect(await Nav(view,url+"/status"),"persistent+session:preserved");
            }else if(a[0]=="restart"){
                string result=await Nav(view,url+"/status");
                if(!result.StartsWith("persistent")||!result.EndsWith(":preserved"))throw new Exception("persistent login lost at process restart: "+result);
                Console.WriteLine("PASS: process restart retained persistent cookie/local storage (session-only policy observed: "+(result.Contains("+session")?"retained":"ended")+")");
                Expect(await Nav(view,url+"/revoked"),"revoked:preserved");
            }
            Drop(form,view);
        }
    }
}
