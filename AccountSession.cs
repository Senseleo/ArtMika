using System;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// A single idle blank controller keeps the existing non-private account profile
// open while the app is running. Browser-session-only authentication may otherwise
// end when the last third-party controller closes between browsing operations.
// No cookies are copied, inspected, prolonged or exported.
internal sealed class AccountBrowserSession : IDisposable {
    readonly Control host;
    readonly Color background;
    Task<WebView2> anchorTask;
    WebView2 anchor;
    bool stopped, browserFailed;
    public AccountBrowserSession(Control host,Color background){this.host=host;this.background=background;}
    public async Task EnsureAsync(WebView2 web,CoreWebView2Environment env){
        if(stopped)throw new ObjectDisposedException("AccountBrowserSession");
        if(anchorTask==null||anchorTask.IsFaulted||anchorTask.IsCanceled||browserFailed){
            if(anchor!=null){host.Controls.Remove(anchor);anchor.Dispose();anchor=null;}
            browserFailed=false;
            anchorTask=OpenAnchor(env);
        }
        var keeper=await anchorTask;
        if(stopped||web.IsDisposed||keeper.IsDisposed)throw new ObjectDisposedException("AccountBrowserSession");
        // Keep the original SDK default profile for existing installations,
        // explicitly verifying the result rather than naming a new profile.
        await web.EnsureCoreWebView2Async(env);
        if(web.IsDisposed||keeper.IsDisposed)throw new ObjectDisposedException("AccountBrowserSession");
        var actual=web.CoreWebView2.Profile;
        if(actual.IsInPrivateModeEnabled||!String.Equals(actual.ProfileName,keeper.CoreWebView2.Profile.ProfileName,StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("平台账户会话未复用原有账户配置");
    }
    async Task<WebView2> OpenAnchor(CoreWebView2Environment env){
        var web=new WebView2{DefaultBackgroundColor=background,Size=new Size(1,1),TabStop=false,Visible=false};
        anchor=web;
        host.Controls.Add(web);
        await web.EnsureCoreWebView2Async(env);
        if(stopped||web.IsDisposed)throw new ObjectDisposedException("AccountBrowserSession");
        var core=web.CoreWebView2;
        if(core.Profile.IsInPrivateModeEnabled)throw new InvalidOperationException("账户会话意外处于隐私模式");
        core.Settings.AreHostObjectsAllowed=false;core.Settings.IsWebMessageEnabled=false;
        core.Settings.IsPasswordAutosaveEnabled=false;core.Settings.IsGeneralAutofillEnabled=false;
        core.NavigationStarting+=delegate(object o,CoreWebView2NavigationStartingEventArgs e){if(e.Uri!="about:blank")e.Cancel=true;};
        core.NewWindowRequested+=delegate(object o,CoreWebView2NewWindowRequestedEventArgs e){e.Handled=true;};
        core.ProcessFailed+=delegate(object o,CoreWebView2ProcessFailedEventArgs e){
            if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited)browserFailed=true;
        };
        core.Navigate("about:blank");
        return web;
    }
    public void Dispose(){
        stopped=true;
        if(anchor!=null){
            if(!host.IsDisposed)host.Controls.Remove(anchor);
            anchor.Dispose();anchor=null;
        }
    }
}
