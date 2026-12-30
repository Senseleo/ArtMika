using System;
using System.Drawing;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed partial class Desk {
    readonly string sessionCheck=ReadText("session-check.js");
    static bool SessionPage(string site,string raw){
        Uri url;
        if(!Uri.TryCreate(raw,UriKind.Absolute,out url)||url.Scheme!="https"||!url.IsDefaultPort||
            !String.IsNullOrEmpty(url.UserInfo))return false;
        if(site=="pixiv"&&url.IdnHost=="accounts.pixiv.net")return System.Text.RegularExpressions.Regex.IsMatch(url.AbsolutePath,@"\A/(?:[a-z]{2}(?:-[a-z]{2})?/)?login/?\z",System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        if(!Transport.SiteHost(site,url.IdnHost))return false;
        return System.Text.RegularExpressions.Regex.IsMatch(url.AbsolutePath,
            @"\A/(?:[a-z]{2}(?:-[a-z]{2})?/)?(?:home|explore|discover|discovery|following|feed|feeds|artworks|artists|dashboard|login|signin|sign-in|i/flow/login|auth/login|users/sign_in|passport/login|welcome|index(?:\.html)?)?/?\z",
            System.Text.RegularExpressions.RegexOptions.IgnoreCase);
    }
    readonly SemaphoreSlim probes=new SemaphoreSlim(4,4);
    string ProbeScript(string site){
        return "(function(){'use strict';\n"+sessionCheck+"\nreturn inspectSession("+Json().Serialize(site)+");})()";
    }
    // Observe account controls in the actual site window. Never use the Done button as evidence.
    Func<string> WatchLogin(string site,CoreWebView2 core,System.Windows.Forms.Form form,System.Windows.Forms.Label label){
        var poll=new System.Windows.Forms.Timer{Interval=550};
        var clock=Stopwatch.StartNew();
        string script=ProbeScript(site),here=null;
        int streak=0;
        long stamp=-10000,revision=0;
        bool reading=false;
        core.NavigationStarting+=delegate{revision++;streak=0;here=null;};
        form.FormClosed+=delegate{poll.Stop();poll.Dispose();};
        poll.Tick+=async delegate{
            if(reading||exiting||form.IsDisposed)return;
            reading=true;
            try{
                string src=core.Source;
                if(!SessionPage(site,src)){streak=0;here=null;return;}
                if(here!=src){streak=0;here=src;}
                long nav=revision;
                string result=await core.ExecuteScriptAsync(script);
                if(exiting||form.IsDisposed||nav!=revision||core.Source!=src)return;
                if(result=="\"in\""){
                    if(++streak>=2){
                        stamp=clock.ElapsedMilliseconds;
                        label.Text="https://"+new Uri(src).IdnHost+"     ·     已识别登录，可返回图库";
                    }
                }else{
                    if(streak>=2)label.Text="https://"+new Uri(src).IdnHost+"     ·     关闭后将重新检查";
                    streak=0;
                }
            }catch{streak=0;}finally{reading=false;}
        };
        poll.Start();
        return ()=>streak>=2&&clock.ElapsedMilliseconds-stamp<1800?"in":"";
    }
    // Independent of the four artwork windows. The UI supplies only a site key, never an address.
    async Task<string> CheckLogin(string site,CancellationToken ct){
        string[] address;
        if(!LoginPages.TryGetValue(site,out address)||!SessionPage(site,address[1]))throw new Exception("不支持此平台");
        if(logins.ContainsKey(site))return "open";
        await probes.WaitAsync(ct);
        var web=new WebView2{DefaultBackgroundColor=Ink,Size=new Size(1360,900),TabStop=false};
        var clock=Stopwatch.StartNew();
        try{
            pages.Controls.Add(web);
            var env=await NetworkEnvironment();
            ct.ThrowIfCancellationRequested();
            if(exiting||web.IsDisposed)return "unknown";
            await web.EnsureCoreWebView2Async(env);
            ct.ThrowIfCancellationRequested();
            if(exiting||web.IsDisposed)return "unknown";
            var core=web.CoreWebView2;
            Isolate(core,false);
            core.NewWindowRequested+=delegate(object o,CoreWebView2NewWindowRequestedEventArgs e){e.Handled=true;};
            long loaded=-1;
            ulong ticket=0;
            string error=null,last="";
            long since=0;
            core.NavigationStarting+=delegate(object o,CoreWebView2NavigationStartingEventArgs e){
                ticket=e.NavigationId;loaded=-1;last="";error=null;
                if(!SessionPage(site,e.Uri)){
                    e.Cancel=true;
                    Uri u;
                    error=Uri.TryCreate(e.Uri,UriKind.Absolute,out u)&&Transport.SiteHost(site,u.IdnHost)&&
                        System.Text.RegularExpressions.Regex.IsMatch(u.AbsolutePath,@"/(verify|challenge|captcha|checkpoint)(/|$)")?"verify":"unknown";
                }
            };
            core.DOMContentLoaded+=delegate(object o,CoreWebView2DOMContentLoadedEventArgs e){
                if(ticket==e.NavigationId)loaded=clock.ElapsedMilliseconds;
            };
            core.NavigationCompleted+=delegate(object o,CoreWebView2NavigationCompletedEventArgs e){
                if(ticket!=e.NavigationId||error!=null)return;
                if(e.HttpStatusCode==429)error="limited";
                else if(e.HttpStatusCode==401||e.HttpStatusCode==403)error="restricted";
                else if(e.HttpStatusCode>=400||!e.IsSuccess)error="network";
                else if(loaded<0)loaded=clock.ElapsedMilliseconds;
            };
            string run=ProbeScript(site);
            core.Navigate(address[1]);
            while(clock.ElapsedMilliseconds<8000){
                await Task.Delay(240,ct);
                if(exiting||web.IsDisposed)return "unknown";
                if(logins.ContainsKey(site))return "open";
                if(error!=null&&error!="restricted")return error;
                if(loaded<0||clock.ElapsedMilliseconds-loaded<80||!SessionPage(site,core.Source))continue;
                var here=core.Source;var nav=ticket;
                var sample=core.ExecuteScriptAsync(run);
                if(await Task.WhenAny(sample,Task.Delay(1450,ct))!=sample)return "network";
                string value=await sample;
                ct.ThrowIfCancellationRequested();
                if(exiting||web.IsDisposed||nav!=ticket||core.Source!=here)continue;
                if(value=="\"verify\""||value=="\"limited\"")return value.Trim('"');
                if(error!=null)return error;
                if(value!="\"in\""&&value!="\"out\""){last="";continue;}
                if(last!=value){last=value;since=clock.ElapsedMilliseconds;continue;}
                // Wait through client-side hydration. A login button in initial HTML may disappear.
                if(clock.ElapsedMilliseconds-since>=(value=="\"out\""?1000:380)&&clock.ElapsedMilliseconds-loaded>=(value=="\"out\""?1420:500))
                    return value.Trim('"');
            }
            return error??(loaded<0?"network":"unknown");
        }catch(OperationCanceledException){throw;}
        catch(Exception){return "unknown";}
        finally{
            probes.Release();
            if(!web.IsDisposed){
                if(!pages.IsDisposed)pages.Controls.Remove(web);
                web.Dispose();
            }
        }
    }
}
