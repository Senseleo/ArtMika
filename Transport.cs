using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

internal static class Transport
{
    const int TextLimit = 8 * 1024 * 1024;
    const int ImageLimit = 36 * 1024 * 1024;
    const string LocalApi = "http://127.0.0.1:11434/api/";
    static readonly HttpClient PublicClient = MakeClient(false);
    static readonly HttpClient LocalClient = MakeClient(true);
    static readonly string[] ImageDomains = {
        "pinimg.com", "huaban.com", "huabanimg.com", "xhscdn.com", "xiaohongshu.com",
        "pximg.net", "mihuashi.com", "artstation.com"
    };

    static HttpClient MakeClient(bool local)
    {
        var handler = new HttpClientHandler {
            AllowAutoRedirect = false, UseCookies = false, UseDefaultCredentials = false,
            Credentials = null, PreAuthenticate = false, UseProxy = !local,
            AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate
        };
        return new HttpClient(handler) { Timeout = Timeout.InfiniteTimeSpan };
    }

    static bool Matches(string s, string pattern)
    {
        return Regex.IsMatch(s, pattern, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    }

    // Validate the literal authority before passing anything to Uri or the shell.
    static bool ParsePublic(string raw, out Uri uri)
    {
        uri = null;
        if (String.IsNullOrWhiteSpace(raw) || raw.Length > 16384 ||
            !raw.StartsWith("https://", StringComparison.OrdinalIgnoreCase) ||
            raw.IndexOf('\\') >= 0 || Matches(raw, @"[\x00-\x1f\x7f]")) return false;
        int end = raw.IndexOfAny(new[] { '/', '?', '#' }, 8);
        string host = raw.Substring(8, (end < 0 ? raw.Length : end) - 8);
        if (host.Length == 0 || host.Length > 253 || !Matches(host, @"\A[a-z0-9.-]+\z") ||
            host.Contains("..") || host.StartsWith(".") || host.EndsWith(".")) return false;
        if (!Uri.TryCreate(raw, UriKind.Absolute, out uri) || uri.Scheme != Uri.UriSchemeHttps ||
            !uri.IsDefaultPort || uri.UserInfo.Length != 0 ||
            !String.Equals(host, uri.Host, StringComparison.OrdinalIgnoreCase)) return false;
        int stop = raw.IndexOfAny(new[] { '?', '#' }, 8);
        string literal = stop < 0 ? raw : raw.Substring(0, stop);
        return !Matches(literal, @"(?:/|^)(?:\.|%2e){1,2}(?:/|$)|%(?:2f|5c|00|0a|0d)");
    }

    static bool ImageHost(string host)
    {
        if (host == "cdn.bsky.app" || host == "pbs.twimg.com") return true;
        foreach (string domain in ImageDomains)
            if (host == domain || host.EndsWith("." + domain, StringComparison.Ordinal)) return true;
        return false;
    }

    static bool IsFeed(Uri uri)
    {
        return uri.Host == "public.api.bsky.app" &&
            (uri.AbsolutePath == "/xrpc/app.bsky.feed.getAuthorFeed" ||
             uri.AbsolutePath == "/xrpc/app.bsky.feed.searchPosts" ||
             uri.AbsolutePath == "/xrpc/app.bsky.actor.getProfiles" ||
             uri.AbsolutePath == "/xrpc/app.bsky.actor.getProfile");
    }

    internal static bool SiteHost(string site, string host)
    {
        if (site == "pinterest")
            return Matches(host, @"\A(?:(?:www|m|[a-z]{2}(?:-[a-z]{2})?)\.)?pinterest\.(?:com|ca|co\.uk|de|fr|es|it|jp|com\.au|com\.mx|pt|ch|co\.kr|at|se|ph|cl|nz|ie|dk|ru|nl|com\.br)\z");
        string bare = Regex.Replace(host, @"^(?:www|m)\.", "");
        switch (site) {
            case "mihuashi": return bare=="mihuashi.com";
            case "artstation": return bare=="artstation.com";
            case "pixiv": return bare == "pixiv.net";
            case "x": return bare == "x.com" || bare == "twitter.com";
            case "xiaohongshu": return bare == "xiaohongshu.com";
            case "huaban": return bare == "huaban.com";
            default: return false;
        }
    }

    static bool ArtPage(string site, Uri uri)
    {
        if (!SiteHost(site, uri.Host)) return false;
        string path = Uri.UnescapeDataString(uri.AbsolutePath);
        if (Matches(path, @"[\\\x00-\x1f\x7f]|%[0-9a-f]{2}|//|/(?:admin|auth|oauth|authorize|accounts?|settings|password|profile-edit|edit|messages?|inbox|dm|chat|direct|notifications?|login|signin|signup|register|logout|passport|verify|captcha|challenge|checkpoint|i|security|privacy|help|business|creator|creator-center|compose|drafts?|publish|orders?|payment|checkout|redirect|redirector|out)(?:/|$)")) return false;
        string route;
        switch (site) {
            case "mihuashi":
                route=@"artworks(?:/[1-9][0-9]{0,21})?|profiles/[1-9][0-9]{0,21}|users/(?!(?:me|self|profile|wallet|private|members?)/?$)[a-z0-9_][a-z0-9_.-]{0,99}";
                break;
            case "artstation":
                route=@"search|artwork/[\w-]+|[\w.-]+";
                break;
            case "x":
                route = @"search|explore|[a-z0-9_]{1,15}(?:/media|/status/[0-9]+(?:/photo/[0-9]+)?)?";
                break;
            case "pixiv":
                route = @"(?:[a-z]{2}(?:-[a-z]{2})?/)?(?:users/[0-9]+(?:/(?:artworks|illustrations|manga|bookmarks/artworks))?|artworks/[0-9]+|tags/[^/]+(?:/(?:artworks|illustrations|manga))?|ranking\.php|discovery)";
                break;
            case "xiaohongshu":
                route = @"(?:explore|search_result)(?:/[a-z0-9_-]+)?|discovery/item/[a-z0-9_-]+|user/profile/[a-z0-9_-]+(?:/[a-z0-9_-]+)?";
                break;
            case "huaban":
                route = @"(?:pins|boards)/[0-9]+|(?:search|discovery|explore|favorite|find)(?:/[^/]+)?|(?:people|user)/[a-z0-9_-]+|[a-z0-9_-]+(?:/(?:pins|boards))?";
                break;
            case "pinterest":
                route = @"pin/(?:[^/]+--)?[0-9]+|search(?:/(?:pins|boards|people|users))?|ideas(?:/[^/]+){0,2}|[a-z0-9_.-]+(?:/[\p{L}\p{N} _.-]+){0,2}";
                break;
            default: return false;
        }
        return Matches(path, @"\A/(?:" + route + @")/?\z");
    }

    public static bool AllowedPage(string site, string url)
    {
        Uri uri;
        return ParsePublic(url, out uri) && ArtPage(site, uri);
    }

    // The artist directory opens in the system browser only. Each search route
    // accepts one label, without additional query parameters or fragments.
    static bool DirectoryTerm(string value, string prefix)
    {
        if (!value.StartsWith(prefix, StringComparison.Ordinal)) return false;
        var term = Uri.UnescapeDataString(value.Substring(prefix.Length));
        return term.Length > 0 && term.Length <= 64 && term == term.Trim() &&
            Matches(term, @"\A[\p{L}\p{N}\p{M} _-]+\z");
    }

    public static bool AllowedLink(string url)
    {
        Uri uri;
        if (!ParsePublic(url, out uri)) return false;
        string p = Uri.UnescapeDataString(uri.AbsolutePath);
        if(uri.Fragment.Length==0){
            foreach (string network in new[]{"mihuashi","artstation"}) {
                if(!SiteHost(network,uri.Host)||!ArtPage(network,uri))continue;
                if(uri.Query.Length==0)return true;
                string prefix=network=="artstation"?"?query=":"?keyword=";
                if(uri.Query.StartsWith(prefix,StringComparison.Ordinal) && uri.Query.Length<=2100 &&
                    uri.Query.IndexOf('&')<0 && uri.Query.IndexOf(';')<0)return true;
            }
        }
        bool direct = uri.Fragment.Length == 0;
        bool plain = direct && uri.Query.Length == 0;
        if(direct && ImageHost(uri.Host) &&
            ((plain && Matches(p,@"\A/(?:img-original/|originals/|p/assets/images/images/|img/feed_fullsize/)[a-z0-9_.@:/-]+\z"))||
             (uri.Host=="pbs.twimg.com" && Matches(p,@"\A/media/[\w-]+\z")&&Matches(uri.Query,@"\A\?format=(?:jpe?g|png|webp|gif)&name=orig\z")))) return true;
        if(direct && ((uri.Host=="saucenao.com" && p=="/search.php") ||
                     (uri.Host=="lens.google.com" && p=="/uploadbyurl")) &&
           uri.Query.StartsWith("?url=",StringComparison.Ordinal) && uri.Query.Length<4600 &&
           uri.Query.IndexOf('&')<0 && uri.Query.IndexOf(';')<0){
            Uri img;
            string source=Uri.UnescapeDataString(uri.Query.Substring(5));
            return ParsePublic(source,out img) && ImageHost(img.Host) &&
                Matches(img.AbsolutePath,@"\A/(?:img-original/|originals/|p/assets/images/images/|img/feed_fullsize/|media/)[a-z0-9_.@:/-]+\z") &&
                (img.Query.Length==0||img.Host=="pbs.twimg.com") && AllowedLink(source);
        }
        switch (uri.Host) {
            case "www.artstation.com": return direct && p == "/search" && DirectoryTerm(uri.Query, "?query=");
            case "www.mihuashi.com": return plain && p == "/";
            case "bsky.app": return Matches(p, @"\A/(?:search|profile/[a-z0-9.:%_-]+(?:/post/[a-z0-9.:~-]+)?)?/?\z");
            case "commons.wikimedia.org": return p.StartsWith("/wiki/File:", StringComparison.Ordinal)||Matches(p,@"\A/wiki/Special:Redirect/page/[0-9]+/?\z");
            case "www.flickr.com": return plain&&Matches(p,@"\A/photos/[a-z0-9@_.-]+(?:/[0-9]+)?/?\z");
            case "safebooru.org": return p=="/index.php"&&Matches(uri.Query,@"\A\?page=post&s=view&id=[0-9]+\z");
            case "creativecommons.org": return plain&&Matches(p,@"\A/(?:licenses/[a-z-]+/[0-9.]+|publicdomain/(?:zero|mark)/[0-9.]+)/?\z");
            case "collections.lacma.org": return Matches(p, @"\A/object/[0-9]+/?\z");
            case "www.metmuseum.org": return Matches(p, @"\A/art/collection/search/[0-9]+/?\z");
            case "ukiyo-e.org":
            case "ja.ukiyo-e.org": return Matches(p, @"\A/image/[\w.-]+/[\w.-]+/?\z");
            case "scma.smith.edu": return p == "/blog/pictures-floating-world";
            case "joseartgallery.com": return p == "/articles/utagawa-hiroshige-master-of-ukiyo-e-landscapes";
        }
        foreach (string site in new[] { "pixiv", "x", "xiaohongshu", "huaban", "pinterest" })
            if (SiteHost(site, uri.Host)) return p == "/" || ArtPage(site, uri);
        return false;
    }

    internal static bool IsImage(string type, byte[] b, int length)
    {
        switch (type) {
            case "image/jpg":
            case "image/jpeg": return length >= 3 && b[0] == 255 && b[1] == 216 && b[2] == 255;
            case "image/png": return length >= 8 && b[0] == 137 && Encoding.ASCII.GetString(b,1,7) == "PNG\r\n\x1a\n";
            case "image/webp": return length >= 12 && Encoding.ASCII.GetString(b,0,4) == "RIFF" && Encoding.ASCII.GetString(b,8,4) == "WEBP";
            case "image/gif": return length >= 6 && (Encoding.ASCII.GetString(b,0,6) == "GIF87a" || Encoding.ASCII.GetString(b,0,6) == "GIF89a");
            case "image/bmp": return length >= 2 && b[0] == 'B' && b[1] == 'M';
            case "image/avif":
                if (length < 12 || Encoding.ASCII.GetString(b,4,4) != "ftyp") return false;
                for (int i = 8; i + 4 <= Math.Min(64,length); i += 4) {
                    string brand = Encoding.ASCII.GetString(b,i,4);
                    if (brand == "avif" || brand == "avis") return true;
                }
                return false;
            default: return false;
        }
    }

    static async Task<object> ReadAsync(HttpResponseMessage response, bool image, CancellationToken token)
    {
        int status = (int)response.StatusCode;
        if (status >= 300 && status < 400) throw new InvalidDataException("已阻止网络重定向");
        if (!response.IsSuccessStatusCode)
            return new { base64 = "", type = "application/json", status = status };
        if (response.Content == null) throw new InvalidDataException("响应没有内容");
        var headers = response.Content.Headers;
        string type = headers.ContentType == null ? "" : headers.ContentType.MediaType.ToLowerInvariant();
        if (image ? !Matches(type, @"\Aimage/(?:jpe?g|png|webp|avif|gif|bmp)\z")
                  : type != "application/json" && !type.EndsWith("+json",StringComparison.Ordinal))
            throw new InvalidDataException(image ? "原站未返回可读取的图片" : "服务未返回有效的 JSON 数据");
        int limit = image ? ImageLimit : TextLimit;
        string tooLarge = image ? "图片超过 36 MB" : "响应超过 8 MB";
        if (headers.ContentLength > limit) throw new InvalidDataException(tooLarge);
        using (var stream = await response.Content.ReadAsStreamAsync().ConfigureAwait(false))
        using (var bytes = new MemoryStream()) {
            byte[] buffer = new byte[32768];
            int n;
            while ((n = await stream.ReadAsync(buffer,0,buffer.Length,token).ConfigureAwait(false)) > 0) {
                token.ThrowIfCancellationRequested();
                if (bytes.Length + n > limit) throw new InvalidDataException(tooLarge);
                bytes.Write(buffer,0,n);
            }
            token.ThrowIfCancellationRequested();
            int size = (int)bytes.Length;
            byte[] data = bytes.GetBuffer();
            if (image && !IsImage(type,data,size)) throw new InvalidDataException("图片内容与格式不符");
            return new { base64 = Convert.ToBase64String(data,0,size), type = type, status = status };
        }
    }

    public static async Task<object> FetchAsync(string url, string body, bool model, CancellationToken token, string artwork = "")
    {
        token.ThrowIfCancellationRequested();
        bool post = !String.IsNullOrEmpty(body), image = false;
        Uri uri;
        if (model) {
            if (post ? url != LocalApi + "show" && url != LocalApi + "chat" : url != LocalApi + "tags")
                throw new InvalidOperationException("只允许访问本机视觉模型指定的接口");
            if (post && Encoding.UTF8.GetByteCount(body) > TextLimit)
                throw new InvalidOperationException("本机模型请求超过 8 MB");
            uri = new Uri(url);
        } else {
            if (post || !ParsePublic(url,out uri) || uri.Fragment.Length != 0)
                throw new InvalidOperationException("仅支持白名单中的 HTTPS 读取请求");
            image = AnonymousPolicy.IsImage(uri);
            if (!image && !AnonymousPolicy.IsMetadata(uri)) throw new InvalidOperationException("该地址不在允许的来源范围");
        }
        using (var request = new HttpRequestMessage(post ? HttpMethod.Post : HttpMethod.Get,uri))
        using (var wait = CancellationTokenSource.CreateLinkedTokenSource(token)) {
            if (post) request.Content = new StringContent(body,Encoding.UTF8,"application/json");
            // Limit image attribution to the origin of the matching pixiv artwork.
            Uri source;
            if(image && uri.Host=="i.pximg.net" && ParsePublic(artwork,out source) && ArtPage("pixiv",source)){
                var art = Regex.Match(source.AbsolutePath,@"/artworks/([0-9]+)/?$");
                if(art.Success && uri.AbsolutePath.Contains("/"+art.Groups[1].Value+"_"))
                    request.Headers.Referrer=new Uri(source.GetLeftPart(UriPartial.Authority)+"/");
            }
            wait.CancelAfter(TimeSpan.FromSeconds(model ? 95 : 25));
            try {
                var client = model ? LocalClient : PublicClient;
                AnonymousPolicy.Gate gate = model ? null : AnonymousPolicy.GetGate(uri);
                bool acquired = gate == null || await gate.Enter(image,wait.Token).ConfigureAwait(false);
                if(!acquired)return new { base64="", type="application/json", status=429 };
                try {
                using (var response = await client.SendAsync(request,HttpCompletionOption.ResponseHeadersRead,wait.Token).ConfigureAwait(false))
                using (wait.Token.Register(response.Dispose)) {
                    if(gate!=null)gate.Observe((int)response.StatusCode,AnonymousPolicy.RetryAfter(response));
                    return await ReadAsync(response,image,wait.Token).ConfigureAwait(false);
                }
            } finally { if(gate!=null)gate.Leave(); }
            } catch (Exception ex) {
                token.ThrowIfCancellationRequested();
                if (wait.IsCancellationRequested || ex is OperationCanceledException)
                    throw new TimeoutException(model ? "本机视觉模型响应超时" : "来源读取超时",ex);
                if (ex is InvalidDataException) throw;
                throw new IOException(model ? "无法访问本机视觉模型，请检查 Ollama 服务" : "无法读取来源，请检查网络或原站限制",ex);
            }
        }
    }
}
