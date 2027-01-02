using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Diagnostics;
using System.Windows.Forms;
using System.Drawing;
using System.Net;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

[assembly: AssemblyTitle("绘迷咖")]
[assembly: AssemblyDescription("画师作品库与跨平台参考检索")]
[assembly: AssemblyProduct("绘迷咖 ArtMika")]
[assembly: AssemblyVersion("4.2.9.0")]
[assembly: AssemblyFileVersion("4.2.9.0")]

internal static class Program {
    internal static bool Test;
    internal static string Profile;
    internal static readonly string BaseDir=AppDomain.CurrentDomain.BaseDirectory;
    [STAThread] public static int Main(string[] args) {
        Test=args.Length==1 && args[0]=="--self-test";
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        ServicePointManager.SecurityProtocol=SecurityProtocolType.SystemDefault;
        ServicePointManager.DefaultConnectionLimit=12;
        bool owner;
        using(var singleton=new Mutex(true, Test ? "Local\\ShihuiDesk.Test.3" : "Local\\ShihuiDesk.3",out owner)){
            if(!owner){if(!Test)MessageBox.Show("绘迷咖已经在运行，请切换回已打开的窗口。","绘迷咖");return 1;}
            try{
                Guid run;
                if(!Guid.TryParseExact(Environment.GetEnvironmentVariable("SHIHUI_TEST_ID"),"N",out run))run=Guid.NewGuid();
                Profile=Test ? Path.Combine(Path.GetTempPath(),"ShihuiSelfTest-"+run.ToString("N")) :
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Shihui","Desktop");
                Directory.CreateDirectory(Profile);
                Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
                Application.ThreadException+=delegate(object s,ThreadExceptionEventArgs e){Report(e.Exception); Application.Exit();};
                Desk.Run();
                return Environment.ExitCode;
            }catch(Exception e){Report(e);return 2;}
        }
    }
    public static void Record(string message){
        if(Test) File.AppendAllText(Path.Combine(BaseDir,"SelfTest.log"), DateTime.Now.ToString("T")+"  "+message+Environment.NewLine,Encoding.UTF8);
    }
    public static void Report(Exception e){
        Environment.ExitCode=2;
        if(Test){Record(e.ToString());return;}
        string kind=e.GetBaseException().GetType().Name;
        string reason=(kind.Contains("WebView2RuntimeNotFound")||kind.Contains("DllNotFound")||kind.Contains("FileNotFound"))?
         "请先完整解压软件包，并确认电脑安装了微软 Edge WebView2 运行时。":"请关闭后重新启动，确认本机用户目录可以写入。";
        MessageBox.Show(reason+"\n\n"+e.GetBaseException().Message,"绘迷咖 · 启动异常",MessageBoxButtons.OK,MessageBoxIcon.Warning);
    }
}
internal sealed partial class Desk:Form {
    internal const string Origin="https://shihui.localhost";
    internal const string Home=Origin+"/index.html";
    static readonly Color Ink=Color.FromArgb(29,30,34);
    readonly WebView2 screen;
    readonly Panel pages;
    readonly Catalog library;
    readonly DesktopUpdater updater;
    readonly Label splash;
    readonly System.Windows.Forms.Timer watchdog;
    readonly Dictionary<string,CancellationTokenSource> inflight=new Dictionary<string,CancellationTokenSource>();
    Task preferenceWrite;
    bool exiting,ready,immersive;
    FormWindowState savedState;
    Rectangle savedRect;
    CoreWebView2Environment local;
    Task<CoreWebView2Environment> platforms;
    readonly string scraper=ReadText("resolution.js")+"\n"+ReadText("extract.js"), guestReader=ReadText("mihuashi-extract.js");
    static string ReadText(string file){
        using(var sr=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("web."+file),Encoding.UTF8))return sr.ReadToEnd();
    }
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd,int attribute,ref int value,int size);
    internal static void Theme(Form w){
        try{int one=1;DwmSetWindowAttribute(w.Handle,20,ref one,4);}catch{}
    }
    internal static void Run(){
        CoreWebView2Environment.SetLoaderDllFolderPath(Program.BaseDir);
        Program.Record("WebView2 "+CoreWebView2Environment.GetAvailableBrowserVersionString());
        using(var form=new Desk())Application.Run(form);
    }
    Desk(){
        library=new Catalog(Path.Combine(Program.Profile,"Library"));
        updater=new DesktopUpdater(Application.ExecutablePath,Program.Test);
        Text="绘迷咖 ArtMika 4.2.9  ·  画师作品库";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Ink; ForeColor=Color.WhiteSmoke;
        StartPosition=FormStartPosition.CenterScreen;
        AutoScaleMode=AutoScaleMode.Dpi;
        var area=Screen.PrimaryScreen.WorkingArea;
        MinimumSize=new Size(Math.Min(930,area.Width),Math.Min(595,area.Height));
        Size=new Size(Math.Min(area.Width,1510),Math.Min(area.Height,955));
        if(Program.Test){ShowInTaskbar=false;Opacity=0;}
        else if(area.Width<1560||area.Height<980)WindowState=FormWindowState.Maximized;
        pages=new Panel{Dock=DockStyle.Fill, BackColor=Ink,TabStop=false};
        screen=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=Ink};
        splash=new Label{Dock=DockStyle.Fill,Text="绘迷咖   ·   正在打开作品库",TextAlign=ContentAlignment.MiddleCenter,
            BackColor=Ink,ForeColor=Color.FromArgb(170,199,242),Font=new Font("Microsoft YaHei UI",13,FontStyle.Regular)};
        Controls.Add(pages);Controls.Add(screen);Controls.Add(splash);splash.BringToFront();
        watchdog=new System.Windows.Forms.Timer{Interval=Program.Test?22000:40000};
        watchdog.Tick+=delegate{watchdog.Stop();if(!ready){Program.Report(new Exception("界面启动超时，请检查 WebView2 运行时。"));Close();}};
        Shown+=Initialize;
        FormClosing+=delegate(object sender,FormClosingEventArgs closeArgs){
            exiting=true;watchdog.Stop();
            foreach(var op in inflight.Values.ToArray())op.Cancel();
            // The UI queues preference saves one at a time. Finish a pending
            // atomic replace before releasing this profile to a new instance.
            if(preferenceWrite!=null)try{preferenceWrite.Wait();}catch(AggregateException){}
            ClosePages();
            updater.Shutdown(ready&&!Program.Test&&Environment.ExitCode==0&&closeArgs.CloseReason==CloseReason.UserClosing&&!closeArgs.Cancel);
        };
        FormClosed+=delegate{watchdog.Dispose();};
    }
    async void Initialize(object sender,EventArgs e){
        try{
            Theme(this);watchdog.Start();
            local=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Profile,"Gallery"),null);
            await screen.EnsureCoreWebView2Async(local);if(exiting)return;
            Program.Record("Native local view ready");
            var core=screen.CoreWebView2;
            var settings=core.Settings;
            settings.AreHostObjectsAllowed=false;settings.AreDevToolsEnabled=false;
            settings.IsWebMessageEnabled=true;settings.IsStatusBarEnabled=false;
            settings.IsPasswordAutosaveEnabled=false; settings.IsGeneralAutofillEnabled=false;
            settings.IsSwipeNavigationEnabled=false;settings.AreBrowserAcceleratorKeysEnabled=false;
            settings.AreDefaultContextMenusEnabled=false;
            core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested+=Serve;
            core.NavigationStarting+=delegate(object s,CoreWebView2NavigationStartingEventArgs args){
                if(args.Uri!=Home){args.Cancel=true;if(args.IsUserInitiated)OpenExternal(args.Uri);}
            };
            core.FrameNavigationStarting+=delegate(object s,CoreWebView2NavigationStartingEventArgs args){args.Cancel=true;};
            core.NewWindowRequested+=delegate(object s,CoreWebView2NewWindowRequestedEventArgs args){
                args.Handled=true;if(args.IsUserInitiated)OpenExternal(args.Uri);
            };
            core.DownloadStarting+=delegate(object s,CoreWebView2DownloadStartingEventArgs args){args.Cancel=true;};
            core.PermissionRequested+=delegate(object s,CoreWebView2PermissionRequestedEventArgs args){
                args.State=CoreWebView2PermissionState.Deny;
            };
            core.ProcessFailed+=delegate(object s,CoreWebView2ProcessFailedEventArgs args){
                if(!exiting&&(args.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited||
                args.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited)){
                    Program.Report(new Exception("作品库界面已停止响应。"));Close();
                }
            };
            core.ContainsFullScreenElementChanged+=delegate{SetImmersive(core.ContainsFullScreenElement);};
            core.WebMessageReceived+=MessageFromUI;
            core.NavigationCompleted+=delegate(object s,CoreWebView2NavigationCompletedEventArgs args){
                Program.Record("Home navigation "+args.IsSuccess+" "+args.WebErrorStatus);
                if(!args.IsSuccess&&!exiting&&!ready){Program.Report(new Exception("内置页面加载失败 "+args.WebErrorStatus));Close();}
            };
            core.Navigate(Home);
        }catch(Exception error){if(!exiting){Program.Report(error);Close();}}
    }
    void SetImmersive(bool full){
        if(full==immersive)return;
        immersive=full;
        if(full){
            savedState=WindowState;savedRect=WindowState==FormWindowState.Normal?Bounds:RestoreBounds;
            var bounds=Screen.FromControl(this).Bounds;WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;Bounds=bounds;
        }else{FormBorderStyle=FormBorderStyle.Sizable;Bounds=savedRect;WindowState=savedState;}
    }
    static void OpenExternal(string address){
        if(!Transport.AllowedLink(address))return;
        try{Process.Start(new ProcessStartInfo(new Uri(address).AbsoluteUri){UseShellExecute=true});}catch{}
    }
    const string Policies="Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; form-action 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'\r\n";
    // A slow collection drive or a concurrent atomic write must not block the
    // window's message pump. Only file I/O leaves WebView2's owning thread.
    readonly SemaphoreSlim imageReads=new SemaphoreSlim(3);
    async void ServeImage(CoreWebView2WebResourceRequestedEventArgs e,string file,string type){
        using(var pending=e.GetDeferral()){
            Stream bytes=null;
            await imageReads.WaitAsync();
            try{
                if(exiting)return;
                try{
                    bytes=await Task.Run(()=>file.StartsWith("shelf/",StringComparison.Ordinal)
                        ? ShelfRead(file.Substring(6)) : library.Picture(file.Substring(7)));
                }catch(Exception){bytes=null;}
                if(exiting||screen.IsDisposed)return;
                e.Response=bytes==null
                  ? local.CreateWebResourceResponse(null,404,"Not Found","Content-Type: text/plain\r\n")
                  : local.CreateWebResourceResponse(bytes,200,"OK","Content-Type: "+type+"\r\n"+Policies);
                bytes=null; // WebView2 now owns the stream.
            }catch(COMException){}catch(InvalidOperationException){}
            finally{
                if(bytes!=null)bytes.Dispose();
                imageReads.Release();
            }
        }
    }
    void Serve(object sender,CoreWebView2WebResourceRequestedEventArgs e){
        var raw=e.Request.Uri;
        if(raw.StartsWith("data:")||raw.StartsWith("blob:"))return;
        var file=raw.StartsWith(Origin+"/",StringComparison.Ordinal)?raw.Substring(Origin.Length+1):"";
        string type=null;
        switch(Path.GetExtension(file)){
            case ".html":type="text/html; charset=utf-8";break;
            case ".js":type="text/javascript; charset=utf-8";break;
            case ".css":type="text/css; charset=utf-8";break;
            case ".png":type="image/png";break;
            case ".svg":type="image/svg+xml";break;
            case ".jpg":case ".jpeg":type="image/jpeg";break;
            case ".webp":type="image/webp";break;
            case ".bmp":type="image/bmp";break;
            case ".gif":type="image/gif";break;
            case ".avif":type="image/avif";break;
        }
        Stream bytes=null;
        if(type!=null && !file.Contains("..") && file!="extract.js" && file!="session-check.js" && file!="mihuashi-extract.js" && e.Request.Method=="GET"){
            if(System.Text.RegularExpressions.Regex.IsMatch(file,@"^walls/[0-9]{13}-[0-9a-f-]{36}\.jpg$")){
                try{bytes=new FileStream(Path.Combine(Program.Profile,"Studio",file),FileMode.Open,FileAccess.Read,FileShare.Read|FileShare.Delete);}catch{}
            }else if(file.StartsWith("shelf/",StringComparison.Ordinal)||file.StartsWith("images/",StringComparison.Ordinal)){
                ServeImage(e,file,type);return;
            }else{
                using(var src=Assembly.GetExecutingAssembly().GetManifestResourceStream("web."+file.Replace('/','.'))){
                    if(src!=null){bytes=new MemoryStream();src.CopyTo(bytes);bytes.Position=0;}
                }
            }
        }
        if(bytes==null){e.Response=local.CreateWebResourceResponse(null,404,"Not Found","Content-Type: text/plain\r\n");return;}
        e.Response=local.CreateWebResourceResponse(bytes,200,"OK","Content-Type: "+type+"\r\n"+Policies);
    }
    static JavaScriptSerializer Json(){return new JavaScriptSerializer{MaxJsonLength=56*1024*1024, RecursionLimit=36};}
    internal static string Field(Dictionary<string,object> obj,string name){
        object value;return obj!=null&&obj.TryGetValue(name,out value)&&value is string?(string)value:"";
    }
    void Reply(string id,bool ok,object result,string error){
        if(exiting||screen.IsDisposed||screen.CoreWebView2==null||screen.CoreWebView2.Source!=Home)return;
        screen.CoreWebView2.PostWebMessageAsJson(Json().Serialize(new{id,ok,result,error}));
    }
    // Avoid passing multi-MB ASCII strings through JavaScriptSerializer's
    // character-by-character unescaping loop.
    // Parse the full envelope normally, and keep the existing decoder, size,
    // file and hash checks. Escaped strings fall back to normal parsing.
    static Dictionary<string,object> ReadMessage(string raw){
        var parser=Json();
        if(raw.Length>131072){
            const string image="\"base64\":\"",import="\"data\":\"";
            int index=raw.IndexOf(image,0,131072,StringComparison.Ordinal);
            bool isImport=index<0;
            if(isImport)index=raw.IndexOf(import,0,131072,StringComparison.Ordinal);
            int start=index+(isImport?import:image).Length;
            int end=index<0?-1:raw.IndexOf('"',start);
            if(end-start>=131072&&raw.IndexOf('\\',start,end-start)<0){
                var message=parser.Deserialize<Dictionary<string,object>>(raw.Remove(start,end-start));
                string field=isImport?"data":"base64";
                object body;
                string operation=Field(message,"op");
                if((isImport?(operation=="shelfPut"||operation=="shelfExport"):operation=="putPicture")&&message.TryGetValue("data",out body)){
                    var payload=body as Dictionary<string,object>;
                    if(payload!=null&&payload.ContainsKey(field)&&"".Equals(payload[field])){
                        payload[field]=raw.Substring(start,end-start);
                        return message;
                    }
                }
            }
        }
        return parser.Deserialize<Dictionary<string,object>>(raw);
    }
    async void MessageFromUI(object sender,CoreWebView2WebMessageReceivedEventArgs args){
        if(exiting||args.Source!=Home||screen.CoreWebView2.Source!=Home)return;
        string id="",op="";
        CancellationTokenSource cancel=null;
        try{
            var data=args.WebMessageAsJson;if(data==null||data.Length>52*1024*1024)return;
            var message=data.Length>131072?await Task.Run(()=>ReadMessage(data)):Json().Deserialize<Dictionary<string,object>>(data);
            if(exiting)return;
            id=Field(message,"id");op=Field(message,"op");
            if(id.Length<1||id.Length>128||inflight.ContainsKey(id))return;
            var d=message["data"] as Dictionary<string,object>;if(d==null)return;
            if(op=="cancel"){
                CancellationTokenSource target;
                if(inflight.TryGetValue(Field(d,"target"),out target))target.Cancel();
                return;
            }
            if(op=="startupError"){Program.Record("UI exception: "+Field(d,"message"));Reply(id,true,true,null);return;}
            if(op=="ready"){
                ready=true;watchdog.Stop();splash.Visible=false;screen.BringToFront();screen.Focus();
                Program.Record("APP-READY "+Json().Serialize(d));
                Reply(id,true,Program.Test?"self-test":"ok",null);
                updater.Check(false);
                if(Program.Test){
                    if(!d.ContainsKey("ok")||!true.Equals(d["ok"]))Environment.ExitCode=3;
                    watchdog.Interval=12000;watchdog.Tick+=delegate{Environment.ExitCode=4;Close();};watchdog.Start();
                }
                return;
            }
            if(op=="updateStatus"){Reply(id,true,updater.GetStatus(),null);return;}
            if(op=="updateCheck"){updater.Check(true);Reply(id,true,updater.GetStatus(),null);return;}
            if(op=="updateToggle"){Reply(id,true,updater.Toggle(d.ContainsKey("enabled")&&true.Equals(d["enabled"])),null);return;}
            if(Program.Test&&op=="checked"){
                Program.Record("STORAGE-CHECK "+Json().Serialize(d));
                if(!d.ContainsKey("ok")||!true.Equals(d["ok"]))Environment.ExitCode=5;
                try{
                    await NetworkEnvironment();
                    Program.Record("Sites environment ready");
                }catch(Exception e){Program.Report(e);}
                watchdog.Stop();
                BeginInvoke(new Action(Close));
                return;
            }
            if((!ready&&op!="catalogLoad")||inflight.Count>=30)throw new Exception("请等待当前任务完成");
            cancel=new CancellationTokenSource();if(!op.StartsWith("shelf",StringComparison.Ordinal))cancel.CancelAfter(op=="model"?115000:23000);inflight.Add(id,cancel);
            object value=await Dispatch(op,d,cancel.Token);
            if(cancel.IsCancellationRequested&&op=="open"&&value is string)ClosePage((string)value);
            cancel.Token.ThrowIfCancellationRequested();
            if(op=="get"||op=="model"||op=="shelfList"||op=="shelfPick"||op=="catalogLoad"){
                string response=await Task.Run(()=>Json().Serialize(new{id,ok=true,result=value,error=(string)null}),cancel.Token);
                cancel.Token.ThrowIfCancellationRequested();
                if(!exiting&&!screen.IsDisposed&&screen.CoreWebView2!=null&&screen.CoreWebView2.Source==Home)
                    screen.CoreWebView2.PostWebMessageAsJson(response);
            }else Reply(id,true,value,null);
        }catch(OperationCanceledException){Reply(id,false,null,"操作已取消或超时");}
        catch(Exception e){Reply(id,false,null,e.GetBaseException().Message);}
        finally{if(cancel!=null){inflight.Remove(id);cancel.Dispose();}}
    }
    Task<CoreWebView2Environment> NetworkEnvironment(){
        if(platforms==null||platforms.IsFaulted||platforms.IsCanceled)
            platforms=CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Profile,"Sites"),null);
        return platforms;
    }
    async Task<object> Dispatch(string op,Dictionary<string,object> data,CancellationToken ct){
        var site=Field(data,"site");var url=Field(data,"url");var key=Field(data,"token");
        switch(op){
            case "artData":{
                string group=Field(data,"group"),verb=Field(data,"verb"),id=Field(data,"id"),payload=Field(data,"value");
                if(group!="walls"&&group!="clip1"&&group!="style")throw new IOException("无效的类别");
                string dir=Path.Combine(Program.Profile,"Studio",group);
                Directory.CreateDirectory(dir);
                Catalog.CheckDirectory(Path.Combine(Program.Profile,"Studio"));
                Catalog.CheckDirectory(dir);
                string ext=group=="walls"?".jpg":".bin";
                if(verb=="list")return Directory.GetFiles(dir,"*"+ext).Select(f=>Path.GetFileNameWithoutExtension(f)).OrderBy(s=>s).ToArray();
                if(!System.Text.RegularExpressions.Regex.IsMatch(id,group=="walls"?@"^[0-9]{13}-[0-9a-f-]{36}\z":@"^[a-f0-9]{64}\z"))throw new IOException("无效的本地编号");
                string target=Path.Combine(dir,id+ext);
                if(verb=="get"&&group!="walls")return Catalog.RegularFile(target)?Convert.ToBase64String(File.ReadAllBytes(target)):"";
                if(verb=="delete"&&group=="walls"){File.Delete(target);return true;}
                if(verb!="put")throw new IOException("无效的本地操作");
                var bytes=Convert.FromBase64String(payload);
                if(group=="walls"){
                    if(bytes.Length<4||bytes.Length>16*1024*1024||bytes[0]!=255||bytes[1]!=216||Directory.GetFiles(dir,"*.jpg").Length>=12)throw new IOException("背景文件无效或数量已达上限");
                    await Task.Run(()=>Catalog.Write(target,bytes,false),ct);
                }else{
                    if(group=="clip1"?bytes.Length!=1024:bytes.Length>4096)throw new IOException("无效的本地资料");
                    Catalog.Write(target,bytes,false);
                }
                return true;
            }
            case "embedImage":case "embedText":return await ArtVision.Embed(op=="embedImage",Field(data,"value"),ct);
            case "catalogLoad":
                return await Task.Run(()=>library.Load(Field(data,"key")),ct);
            case "catalogSave":{
                string name=Field(data,"key"),json=Field(data,"json");
                if(name=="prefs"){
                    preferenceWrite=Task.Run(()=>library.Save(name,json));
                    await preferenceWrite;
                }else if(name=="works"){
                    var keep=data.ContainsKey("keep")?data["keep"] as System.Collections.IEnumerable:null;
                    var files=keep==null?null:keep.Cast<object>().OfType<string>().Distinct().ToArray();
                    await Task.Run(()=>{
                        library.Save(name,json);
                        if(files!=null)library.Prune(files);
                    },ct);
                }else throw new Exception("未知的图库数据类型");
                return true;
            }
            case "shelfList":case "shelfPut":case "shelfShow":case "shelfPick":case "shelfExport":
                return await ShelfAction(op,data);
            case "putPicture":
                await Task.Run(()=>library.PutPicture(Field(data,"file"),Field(data,"base64")),ct);return true;
            case "get":case "model":return await Transport.FetchAsync(url,Field(data,"body"),op=="model",ct,Field(data,"artwork"));
            case "open":return await OpenPage(site,url,ct,site=="mihuashi"&&data.ContainsKey("userSession")&&true.Equals(data["userSession"]));
            case "close":ClosePage(key);return true;
            case "status":return Status(key);
            case "collect":return await Collect(key,site,Field(data,"expected"),data.ContainsKey("advance")&&true.Equals(data["advance"]),ct);
            case "openSystemBrowser":
                ct.ThrowIfCancellationRequested();
                // Self-test uses the real UI dispatch with mocked launch, not the owner's browser.
                return BrowserHandoff.Open(site,Program.Test?(Action<Uri>)(u=>Program.Record("BROWSER-HANDOFF-TEST "+u.AbsoluteUri)):BrowserHandoff.LaunchDefault);
            case "login":await Login(site,ct);return true;
            case "checkLogin":return await CheckLogin(site,ct);
            default:throw new Exception("不支持的操作");
        }
    }
}
