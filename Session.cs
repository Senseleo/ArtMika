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
        if(site=="mihuashi"&&url.AbsolutePath.TrimEnd('/')=="/dashboard/projects")return true;
        return System.Text.RegularExpressions.Regex.IsMatch(url.AbsolutePath,
            @"\A/(?:[a-z]{2}(?:-[a-z]{2})?/)?(?:home|explore|discover|discovery|following|feed|feeds|artworks|artists|dashboard|login|signin|sign-in|i/flow/login|auth/login|users/sign_in|passport/login|welcome|index(?:\.html)?)?/?\z",
            System.Text.RegularExpressions.RegexOptions.IgnoreCase);
    }
    // The user may land on any official first-party page after authenticating.
    // Only the visible login watcher is permitted to inspect that page's account controls.
    static bool OfficialSessionPage(string site,string raw){
        Uri u;
        return Uri.TryCreate(raw,UriKind.Absolute,out u)&&u.Scheme=="https"&&u.IsDefaultPort&&String.IsNullOrEmpty(u.UserInfo)&&
            (Transport.SiteHost(site,u.IdnHost)||site=="pixiv"&&u.IdnHost=="accounts.pixiv.net");
    }
    void LoginObservation(string site,string state){
        if(exiting||screen.IsDisposed||screen.CoreWebView2==null||screen.CoreWebView2.Source!=Home)return;
        screen.CoreWebView2.PostWebMessageAsJson(Json().Serialize(new{kind="loginObserved",site,state}));
    }
    static bool ChallengePage(string site,string raw){
        Uri u;
        return Uri.TryCreate(raw,UriKind.Absolute,out u)&&u.Scheme=="https"&&u.IsDefaultPort&&String.IsNullOrEmpty(u.UserInfo)&&
            (Transport.SiteHost(site,u.IdnHost)||site=="pixiv"&&u.IdnHost=="accounts.pixiv.net")&&
            System.Text.RegularExpressions.Regex.IsMatch(u.AbsolutePath,@"/(verify|challenge|captcha|checkpoint)(/|$)",System.Text.RegularExpressions.RegexOptions.IgnoreCase);
    }
    readonly SemaphoreSlim probes=new SemaphoreSlim(2,2);
    string ProbeScript(string site){
        return "(function(){'use strict';\n"+sessionCheck+"\nreturn inspectSession("+Json().Serialize(site)+");})()";
    }
    // Observe account controls in the actual site window. Never use the Done button as evidence.
    Func<string> WatchLogin(string site,CoreWebView2 core,System.Windows.Forms.Form form,System.Windows.Forms.Label label){
        var poll=new System.Windows.Forms.Timer{Interval=550};
        var clock=Stopwatch.StartNew();
        string script=ProbeScript(site),here=null,observed="",sent="";
        int streak=0,negativeStreak=0;
        long stamp=-10000,revision=0;
        bool reading=false;
        Action<string> publish=state=>{if(sent!=state){sent=state;LoginObservation(site,state);}};
        core.NavigationStarting+=delegate{revision++;streak=negativeStreak=0;here=null;observed="";publish("unknown");};
        form.FormClosed+=delegate{poll.Stop();poll.Dispose();};
        poll.Tick+=async delegate{
            if(reading||exiting||form.IsDisposed)return;
            reading=true;
            try{
                string src=core.Source;
                if(!OfficialSessionPage(site,src)||ChallengePage(site,src)){
                    streak=negativeStreak=0;here=null;observed="";
                    if(ChallengePage(site,src)){
                        observed="verify";stamp=clock.ElapsedMilliseconds;publish("verify");
                        label.Text="https://"+new Uri(src).IdnHost+"     ·     请按原站提示完成验证";
                    }
                    return;
                }
                if(here!=src){streak=negativeStreak=0;here=src;observed="";}
                long nav=revision;
                string result=await core.ExecuteScriptAsync(script);
                if(exiting||form.IsDisposed||nav!=revision||core.Source!=src)return;
                observed=result.Trim('"');
                if(result=="\"in\""){
                    negativeStreak=0;
                    if(++streak>=2){
                        stamp=clock.ElapsedMilliseconds;publish("in");
                        label.Text="https://"+new Uri(src).IdnHost+"     ·     已识别登录，可返回图库";
                    }
                }else{
                    if(observed=="out"){
                        if(++negativeStreak>=3){stamp=clock.ElapsedMilliseconds;publish("out");label.Text="https://"+new Uri(src).IdnHost+"     ·     原站显示登录表单";}
                    }else negativeStreak=0;
                    if(observed=="verify"||observed=="revoked"||observed=="limited"){stamp=clock.ElapsedMilliseconds;publish(observed);label.Text="https://"+new Uri(src).IdnHost+"     ·     请按原站提示处理";}
                    else if(observed!="out"&&streak>=2){publish("unknown");label.Text="https://"+new Uri(src).IdnHost+"     ·     未再次确认；可打开头像菜单再返回";}
                    streak=0;
                }
            }catch{streak=0;observed="";publish("unknown");}finally{reading=false;}
        };
        poll.Start();
        return ()=>clock.ElapsedMilliseconds-stamp<1800?(streak>=2&&observed=="in"?"in":(observed=="verify"||observed=="revoked"||observed=="limited"||observed=="out"&&negativeStreak>=3?observed:"")):"";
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
            await EnsureAccountWebView(web,env);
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
                    error=ChallengePage(site,e.Uri)?"verify":"unknown";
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
            clock.Restart();
            core.Navigate(address[1]);
            while(clock.ElapsedMilliseconds<13000){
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
                if(value=="\"verify\""||value=="\"limited\""||value=="\"revoked\"")return value.Trim('"');
                if(error!=null)return error;
                if(value!="\"in\""&&value!="\"out\""){last="";continue;}
                if(last!=value){last=value;since=clock.ElapsedMilliseconds;continue;}
                // Wait through client-side hydration. A login button in initial HTML may disappear.
                if(clock.ElapsedMilliseconds-since>=(value=="\"out\""?2500:500)&&clock.ElapsedMilliseconds-loaded>=(value=="\"out\""?5000:1000))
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
