using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Diagnostics;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Globalization;
using System.Text;

internal sealed class DesktopUpdater {
    readonly string root,exe,off,history;
    readonly Version current;
    readonly bool supported;
    readonly object gate=new object();
    readonly CancellationTokenSource closing=new CancellationTokenSource();
    CancellationTokenSource active;
    bool enabled,busy,started,closed;
    string staged,status,version,lastResult;
    int percent;
    DateTime retryAfter;
    internal DesktopUpdater(string path,bool test){
        exe=path;root=Path.GetDirectoryName(path);off=Path.Combine(root,"auto-update.off");
        history=Path.Combine(root,".ArtMika-update");
        current=Assembly.GetExecutingAssembly().GetName().Version;
        current=new Version(current.Major,current.Minor,current.Build);
        supported=!test&&String.Equals(Path.GetFileName(exe),UpdateCore.MainExe,StringComparison.OrdinalIgnoreCase)&&File.Exists(Path.Combine(root,UpdateCore.HelperExe));
        enabled=supported&&!File.Exists(off); status=supported?"等待检查":"开发版或缺少更新助手，请手动更新";
        if(supported)try{
            UpdateCore.CheckRoot(root);UpdateCore.AssertNotReparse(exe);UpdateCore.AssertNotReparse(Path.Combine(root,UpdateCore.HelperExe));
            if(Directory.Exists(history)){
                UpdateCore.AssertNotReparse(history);
                var latest=new DirectoryInfo(history).EnumerateDirectories().Where(d=>(d.Attributes&FileAttributes.ReparsePoint)==0&&File.Exists(Path.Combine(d.FullName,"result.txt"))).OrderByDescending(d=>d.LastWriteTimeUtc).FirstOrDefault();
                if(latest!=null){
                    var result=Path.Combine(latest.FullName,"result.txt");UpdateCore.AssertNotReparse(result);
                    if(new FileInfo(result).Length<2048)status=lastResult=File.ReadAllText(result).Trim();
                }
                string ts=Path.Combine(history,"next-check.txt");
                if(File.Exists(ts)){UpdateCore.AssertNotReparse(ts);if(new FileInfo(ts).Length<128)DateTime.TryParse(File.ReadAllText(ts),CultureInfo.InvariantCulture,DateTimeStyles.RoundtripKind,out retryAfter);}
            }
        }catch(Exception){enabled=false;status="安装目录不支持安全自动更新，请手动更新";}
    }
    internal object GetStatus(){lock(gate)return new{supported,enabled,busy,status,version,percent,current=current.ToString(3),pending=staged!=null,lastResult};}
    internal object Toggle(bool value){
        lock(gate){
            if(!supported||closed)throw new InvalidOperationException("当前安装不支持自动更新");
            UpdateCore.CheckRoot(root);
            if(value){
                if(File.Exists(off)){UpdateCore.AssertNotReparse(off);File.Delete(off);}
            }else if(!File.Exists(off)){
                using(var f=new FileStream(off,FileMode.CreateNew,FileAccess.Write)){f.WriteByte(1);}
            }
            enabled=value;
            if(!value&&active!=null)active.Cancel();
            if(!value)status="已关闭自动更新";else if(staged!=null)status="新版已校验，正常退出后替换";else status="已开启自动更新";
            return GetStatus();
        }
    }
    internal void Check(bool manual){
        lock(gate){
            if(closed||!supported||!enabled||busy||staged!=null)return;
            if(!manual&&started)return;
            started=true;
            if(DateTime.UtcNow<retryAfter){status="检查已节流，下次 "+retryAfter.ToLocalTime().ToString("g");return;}
            busy=true;percent=0;status="检查 GitHub 正式版本…";
            active=CancellationTokenSource.CreateLinkedTokenSource(closing.Token);active.CancelAfter(TimeSpan.FromMinutes(3));var run=active;
            Task.Run(async()=>{try{await RunCheck(run.Token);}catch(OperationCanceledException){Set("更新检查已取消或超时",0);}catch(Exception e){Set("未更新："+e.GetBaseException().Message,0);}finally{lock(gate){busy=false;active=null;run.Dispose();}}});
        }
    }
    void Set(string message,int pct){lock(gate){if(enabled){status=message;percent=pct;}}}
    void Stamp(TimeSpan delay){
        retryAfter=DateTime.UtcNow.Add(delay);
        string p=Path.Combine(history,"next-check.txt"),tmp=Path.Combine(history,Guid.NewGuid().ToString("N")+".tmp");
        using(var f=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write))using(var w=new StreamWriter(f))w.Write(retryAfter.ToString("o",CultureInfo.InvariantCulture));
        if(File.Exists(p)){UpdateCore.AssertNotReparse(p);File.Replace(tmp,p,null);}else File.Move(tmp,p);
    }
    async Task RunCheck(CancellationToken token){
        UpdateCore.CheckRoot(root);Directory.CreateDirectory(history);UpdateCore.AssertNotReparse(history);
        // Cross-launch check throttling; intentional manual checks also respect rate limits.
        Stamp(TimeSpan.FromHours(6));
        using(var handler=new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false})
        using(var client=new HttpClient(handler)){
            client.Timeout=TimeSpan.FromSeconds(40);
            client.DefaultRequestHeaders.UserAgent.ParseAdd("ArtMika-Updater/"+current.ToString(3));
            client.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
                        string json,etag=null,cached=Path.Combine(history,"current-etag.txt");
            using(var request=new HttpRequestMessage(HttpMethod.Get,UpdateCore.Repo)){
                if(File.Exists(cached)){
                    UpdateCore.AssertNotReparse(cached);
                    if(new FileInfo(cached).Length<1024){
                        string[] lines=File.ReadAllLines(cached);
                        EntityTagHeaderValue old;
                        if(lines.Length==2&&lines[0]==current.ToString(3)&&EntityTagHeaderValue.TryParse(lines[1],out old))request.Headers.IfNoneMatch.Add(old);
                    }
                }
            using(var r=await client.SendAsync(request,HttpCompletionOption.ResponseHeadersRead,token)){
                if(r.StatusCode==HttpStatusCode.NotModified&&request.Headers.IfNoneMatch.Count>0){Set("当前已是最新稳定版本（版本未变化）",100);return;}
                etag=r.Headers.ETag==null?null:r.Headers.ETag.ToString();
                if((int)r.StatusCode==429||(int)r.StatusCode==403){Stamp(TimeSpan.FromHours(12));throw new IOException("GitHub 限流或权限限制，12 小时后再试");}
                if(!r.IsSuccessStatusCode)throw new IOException("GitHub HTTP "+(int)r.StatusCode+"，无法确认版本");
                using(var src=await r.Content.ReadAsStreamAsync())using(var m=new MemoryStream()){
                    byte[] b=new byte[8192];int n;
                    while((n=await src.ReadAsync(b,0,b.Length,token))>0){if(m.Length+n>2*1024*1024)throw new InvalidDataException("Release JSON too large");m.Write(b,0,n);}
                    json=Encoding.UTF8.GetString(m.ToArray());
                }
            }
            }
            var a=UpdateCore.Parse(json,current);
            if(a==null){if(etag!=null&&etag.Length<512){if(File.Exists(cached))UpdateCore.AssertNotReparse(cached);File.WriteAllLines(cached,new[]{current.ToString(3),etag});}Set("当前已是最新稳定版本",100);return;}
            lock(gate){version=a.Version.ToString(3);if(!enabled||closed)return;}
            string id=Guid.NewGuid().ToString("N"),dir=UpdateCore.Stage(root,id);
            Directory.CreateDirectory(dir);UpdateCore.AssertNotReparse(dir);
            Uri next=a.Url;
            for(int redirect=0;redirect<=4;redirect++){
                token.ThrowIfCancellationRequested();if(!UpdateCore.SafeDownload(next))throw new IOException("不可信更新下载地址");
                using(var r=await client.GetAsync(next,HttpCompletionOption.ResponseHeadersRead,token)){
                    int code=(int)r.StatusCode;
                    if(code>=300&&code<=399){
                        if(r.Headers.Location==null||redirect==4)throw new IOException("下载重定向异常");
                        next=new Uri(next,r.Headers.Location);continue;
                    }
                    if(code==429||code==403){Stamp(TimeSpan.FromHours(12));throw new IOException("下载限流，12 小时后再试");}
                    r.EnsureSuccessStatusCode();
                    if(r.Content.Headers.ContentLength.HasValue&&r.Content.Headers.ContentLength.Value!=a.Size)throw new InvalidDataException("下载长度不一致");
                    using(var src=await r.Content.ReadAsStreamAsync())using(var dst=new FileStream(Path.Combine(dir,"release.zip"),FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                        byte[] b=new byte[65536];int n;long bytes=0;
                        while((n=await src.ReadAsync(b,0,b.Length,token))>0){
                            if(bytes>a.Size-n)throw new InvalidDataException("下载超过预期大小");
                            await dst.WriteAsync(b,0,n,token);bytes+=n;Set("下载 "+a.Version+"…",(int)(bytes*90/a.Size));
                        }
                        if(bytes!=a.Size)throw new InvalidDataException("下载不完整");
                    }
                    break;
                }
            }
            string zip=Path.Combine(dir,"release.zip"),preview=Path.Combine(dir,"validated.new");
            Set("校验 SHA256 与升级包…",95);
            UpdateCore.VerifyZip(zip,a);UpdateCore.CheckZipTypes(zip);UpdateCore.Extract(zip,root,preview,a);
            File.Delete(preview);UpdateCore.WriteReceipt(dir,a);
            lock(gate){if(closed)return;staged=id;if(enabled){status="新版 "+version+" 已校验，正常退出后自动替换；下次启动生效";percent=100;}}
        }
    }
    internal void Shutdown(bool normal){
        lock(gate){
            if(closed)return;closed=true;closing.Cancel();
            if(!normal||!enabled||staged==null)return;
            try{
                string helper=Path.Combine(root,UpdateCore.HelperExe);UpdateCore.CheckRoot(root);UpdateCore.AssertNotReparse(helper);
                using(var p=Process.GetCurrentProcess()){
                    var s=new ProcessStartInfo(helper,staged+" "+p.Id+" "+p.StartTime.ToUniversalTime().Ticks.ToString(CultureInfo.InvariantCulture)){UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=root};
                    using(Process.Start(s)){}
                }
            }catch(Exception ex){try{string d=UpdateCore.Stage(root,staged);using(var f=new FileStream(Path.Combine(d,"result.txt"),FileMode.CreateNew,FileAccess.Write))using(var w=new StreamWriter(f))w.WriteLine("Updater launch failed: "+ex.GetBaseException().GetType().Name);}catch{}}
        }
    }
}
