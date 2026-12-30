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
        if(site=="pixiv"&&url.IdnHost=="accounts.pixiv.net")return url.AbsolutePath.StartsWith("/login",StringComparison.Ordinal);
        if(!Transport.SiteHost(site,url.IdnHost))return false;
        return System.Text.RegularExpressions.Regex.IsMatch(url.AbsolutePath,
            @"\A/(?:[a-z]{2}(?:-[a-z]{2})?/)?(?:home|explore|discover|artworks|login|signin|sign-in|i/flow/login|auth/login|users/sign_in|passport/login|welcome|index(?:\.html)?)?/?\z",
            System.Text.RegularExpressions.RegexOptions.IgnoreCase);
    }
    int checking;
    // Independent of the four artwork windows. The UI supplies only a site key, never an address.
    async Task<string> CheckLogin(string site,CancellationToken ct){
        string[] address;
        if(!LoginPages.TryGetValue(site,out address)||!SessionPage(site,address[1]))throw new Exception("不支持此平台");
        if(logins.ContainsKey(site))return "open";
        if(checking>=2)return "unknown";
        var web=new WebView2{DefaultBackgroundColor=Ink,Size=new Size(1360,900),TabStop=false};
        checking++;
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
            var clock=Stopwatch.StartNew();
            long loaded=-1;
            ulong ticket=0;
            string error=null,last="";
            long since=0;
            core.NavigationStarting+=delegate(object o,CoreWebView2NavigationStartingEventArgs e){
                ticket=e.NavigationId;loaded=-1;last="";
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
            string run="(function(){'use strict';\n"+sessionCheck+"\nreturn inspectSession("+Json().Serialize(site)+");})()";
            core.Navigate(address[1]);
            while(clock.ElapsedMilliseconds<12500){
                await Task.Delay(400,ct);
                if(exiting||web.IsDisposed)return "unknown";
                if(logins.ContainsKey(site))return "open";
                if(error!=null&&error!="restricted")return error;
                if(loaded<0||clock.ElapsedMilliseconds-loaded<250||!SessionPage(site,core.Source))continue;
                var here=core.Source;var nav=ticket;
                var sample=core.ExecuteScriptAsync(run);
                if(await Task.WhenAny(sample,Task.Delay(2200,ct))!=sample)return "network";
                string value=await sample;
                ct.ThrowIfCancellationRequested();
                if(exiting||web.IsDisposed||nav!=ticket||core.Source!=here)continue;
                if(value=="\"verify\""||value=="\"limited\"")return value.Trim('"');
                if(error!=null)return error;
                if(value!="\"in\""&&value!="\"out\""){last="";continue;}
                if(last!=value){last=value;since=clock.ElapsedMilliseconds;continue;}
                // Wait through client-side hydration. A login button in initial HTML may disappear.
                if(clock.ElapsedMilliseconds-since>=(value=="\"out\""?1800:650)&&clock.ElapsedMilliseconds-loaded>=1400)
                    return value.Trim('"');
            }
            return error??(loaded<0?"network":"unknown");
        }catch(OperationCanceledException){throw;}
        catch(Exception){return "unknown";}
        finally{
            checking--;
            if(!web.IsDisposed){
                if(!pages.IsDisposed)pages.Controls.Remove(web);
                web.Dispose();
            }
        }
    }
}
