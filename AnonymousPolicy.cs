using System;
using System.IO;
using System.Collections.Generic;
using System.Net.Http;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

internal static class AnonymousPolicy {
    internal static bool ManualLogin(string site){return site=="pixiv"||site=="xiaohongshu"||site=="mihuashi";}
    internal static void RequireManualLogin(string site){if(!ManualLogin(site))throw new InvalidOperationException("仅 Pixiv、小红书、米画师允许主动登录浏览");}
    internal static object DenyAutomatedWebView(){throw new InvalidOperationException("免登录模式：后台网页采集与自动账号检查已关闭");}
    static bool Pattern(string value,string pattern){return Regex.IsMatch(value,pattern,RegexOptions.CultureInvariant|RegexOptions.IgnoreCase);}
    internal static bool IsMetadata(Uri u){
        if(u==null||u.Scheme!="https"||!u.IsDefaultPort||u.UserInfo.Length!=0||u.Fragment.Length!=0)return false;
        if(u.Host=="public.api.bsky.app"){
            var q=System.Web.HttpUtility.ParseQueryString(u.Query);
            var p=u.AbsolutePath;int limit;
            if(p=="/xrpc/app.bsky.feed.getAuthorFeed")return Keys(q,new[]{"actor","filter","limit","cursor"})&&q["actor"]!=null&&q["actor"].Length<=250&&Int32.TryParse(q["limit"],out limit)&&limit>=1&&limit<=20;
            if(p=="/xrpc/app.bsky.feed.searchPosts")return Keys(q,new[]{"q","sort","limit","lang","since","until"})&&q["q"]!=null&&q["q"].Length<=250&&Int32.TryParse(q["limit"],out limit)&&limit>=1&&limit<=20;
            if(p=="/xrpc/app.bsky.actor.getProfile")return Keys(q,new[]{"actor"})&&q["actor"]!=null&&q["actor"].Length<=250;
            if(p=="/xrpc/app.bsky.actor.getProfiles")return Keys(q,new[]{"actors"})&&q.GetValues("actors")!=null&&q.GetValues("actors").Length<=25;
            return false;
        }
        if(u.Host=="safebooru.org"&&u.AbsolutePath=="/index.php"){
            var q=System.Web.HttpUtility.ParseQueryString(u.Query);int limit;
            foreach(string k in q.AllKeys)if(k==null||!("page s q json limit tags".Split(' ')).ContainsValue(k))return false;
            return q["page"]=="dapi"&&q["s"]=="post"&&q["q"]=="index"&&q["json"]=="1"&&Int32.TryParse(q["limit"],out limit)&&limit>=1&&limit<=10&&
                q["tags"]!=null&&q["tags"].Length<=400&&q["tags"].Contains("rating:safe")&&!Pattern(q["tags"],@"rating:(?:explicit|questionable|general|sensitive)");
        }
        if(u.Host=="api.openverse.org"&&u.AbsolutePath=="/v1/images/"){
            var q=System.Web.HttpUtility.ParseQueryString(u.Query);int limit;
            foreach(string k in q.AllKeys)if(k==null||!("q page_size".Split(' ')).ContainsValue(k))return false;
            return q["q"]!=null&&q["q"].Length<=180&&Int32.TryParse(q["page_size"],out limit)&&limit>=1&&limit<=10;
        }
        return false;
    }
    static bool Keys(System.Collections.Specialized.NameValueCollection q,string[] names){foreach(string k in q.AllKeys)if(k==null||!names.ContainsValue(k))return false;return true;}
    static bool ContainsValue(this string[] items,string key){foreach(var item in items)if(item==key)return true;return false;}
    internal static bool IsImage(Uri u){
        if(u==null||u.Scheme!="https"||!u.IsDefaultPort||u.UserInfo.Length!=0||u.Fragment.Length!=0||u.Query.Length!=0)return false;
        if(u.Host=="cdn.bsky.app")return Pattern(u.AbsolutePath,@"\A/img/(?:feed_thumbnail|feed_fullsize|avatar)/[a-z0-9_.@:/%-]+\z");
        if(u.Host=="safebooru.org"||u.Host=="www.safebooru.org")
            return Pattern(u.AbsolutePath,@"\A/(?:images|thumbnails|samples)/[0-9]+/[a-z0-9_.-]+\.(?:jpg|jpeg|png|webp|gif)\z");
        return u.Host=="api.openverse.org"&&Pattern(u.AbsolutePath,@"\A/v1/images/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/thumb/\z");
    }
    internal static string Provider(Uri u){
        if(u.Host=="api.openverse.org")return "openverse";
        if(u.Host=="safebooru.org"||u.Host=="www.safebooru.org")return "safebooru";
        return "bsky";
    }
    // Each provider shares a block window across metadata and thumbnails.
    // A 429 or denial stops future requests; no fallback/host rotation.
    internal sealed class Gate {
        readonly SemaphoreSlim serial=new SemaphoreSlim(1,1);
        DateTime blocked=DateTime.MinValue, lastMetadata=DateTime.MinValue,lastImage=DateTime.MinValue;
        readonly TimeSpan metadataGap,imageGap;
        internal Gate(int metaMs,int imgMs){metadataGap=TimeSpan.FromMilliseconds(metaMs);imageGap=TimeSpan.FromMilliseconds(imgMs);}
        internal async Task<bool> Enter(bool image,CancellationToken ct){
            await serial.WaitAsync(ct).ConfigureAwait(false);
            try{
                if(DateTime.UtcNow<blocked){serial.Release();return false;}
                var elapsed=DateTime.UtcNow-(image?lastImage:lastMetadata);
                var gap=image?imageGap:metadataGap;
                if(elapsed<gap)await Task.Delay(gap-elapsed,ct).ConfigureAwait(false);
                if(DateTime.UtcNow<blocked){serial.Release();return false;}
                if(image)lastImage=DateTime.UtcNow;else lastMetadata=DateTime.UtcNow;
                return true;
            }catch{serial.Release();throw;}
        }
        internal void Observe(int code,TimeSpan retry){
            if(code==429||code==401||code==403){
                var minimum=TimeSpan.FromMinutes(10);
                blocked=DateTime.UtcNow.Add(retry<minimum?minimum:retry>TimeSpan.FromDays(7)?TimeSpan.FromDays(7):retry);
            }
        }
        internal void Leave(){serial.Release();}
    }
    static readonly Dictionary<string,Gate> Gates=new Dictionary<string,Gate>{{"bsky",new Gate(1000,500)},{"safebooru",new Gate(10000,1500)},{"openverse",new Gate(10000,1500)}};
    internal static Gate GetGate(Uri u){return Gates[Provider(u)];}
    internal static TimeSpan RetryAfter(HttpResponseMessage response){
        var retry=response.Headers.RetryAfter;
        if(retry==null)return TimeSpan.Zero;
        if(retry.Delta.HasValue)return retry.Delta.Value;
        return retry.Date.HasValue?retry.Date.Value.UtcDateTime-DateTime.UtcNow:TimeSpan.Zero;
    }
}
