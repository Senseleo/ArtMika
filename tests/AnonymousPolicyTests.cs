using System;
using System.Threading;
internal static class AnonymousPolicyTests {
 static int n;
 static void Check(bool v,string message){if(!v)throw new Exception("FAIL "+message);Console.WriteLine("PASS "+(++n)+" "+message);}
 static Uri U(string s){return new Uri(s);}
 public static void Main(){
  Check(AnonymousPolicy.ManualLogin("pixiv")&&AnonymousPolicy.ManualLogin("xiaohongshu")&&AnonymousPolicy.ManualLogin("mihuashi"),"three manual platforms");
  Check(!AnonymousPolicy.ManualLogin("x")&&!AnonymousPolicy.ManualLogin("pinterest")&&!AnonymousPolicy.ManualLogin("huaban")&&!AnonymousPolicy.ManualLogin("artstation")&&!AnonymousPolicy.ManualLogin("bsky"),"other login denied");
  Check(AnonymousPolicy.IsMetadata(U("https://safebooru.org/index.php?page=dapi&s=post&q=index&json=1&limit=10&tags=touhou%20rating:safe")),"Safebooru documented endpoint");
  Check(!AnonymousPolicy.IsMetadata(U("https://safebooru.org/index.php?page=dapi&s=post&q=index&json=1&limit=100&tags=rating:safe")),"unbounded Safebooru limit refused");
  Check(!AnonymousPolicy.IsMetadata(U("https://safebooru.org/index.php?page=dapi&s=post&q=index&json=1&limit=10&tags=rating:explicit")),"non-safe query refused");
  Check(AnonymousPolicy.IsMetadata(U("https://api.openverse.org/v1/images/?q=illustration&page_size=10")),"Openverse official endpoint");
  Check(!AnonymousPolicy.IsMetadata(U("https://api.openverse.org/v1/auth_tokens/register")),"Openverse auth endpoint refused");
  Check(AnonymousPolicy.IsMetadata(U("https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=bsky.app&limit=20")),"Bluesky public feed");
  Check(!AnonymousPolicy.IsMetadata(U("https://public.api.bsky.app/xrpc/com.atproto.server.createSession")),"Bluesky session endpoint refused");
  Check(!AnonymousPolicy.IsMetadata(U("https://x.com/search?q=test"))&&!AnonymousPolicy.IsMetadata(U("https://www.pinterest.com/search/pins/?q=art")),"restricted sites cannot fetch");
  Check(!AnonymousPolicy.IsImage(U("https://pbs.twimg.com/media/test.jpg"))&&!AnonymousPolicy.IsImage(U("https://i.pximg.net/img-original/a.jpg"))&&!AnonymousPolicy.IsImage(U("https://i.pinimg.com/a.jpg")),"legacy CDN requests refused");
  Check(AnonymousPolicy.IsImage(U("https://api.openverse.org/v1/images/c62a2a67-7369-4d18-8d36-e423dcb67622/thumb/")),"Openverse preview only");
  Check(!AnonymousPolicy.IsImage(U("https://api.openverse.org/v1/images/abc/thumb/"))&&!AnonymousPolicy.IsImage(U("https://evil.invalid/a.jpg")),"invalid host and preview ID refused");
  var gate=new AnonymousPolicy.Gate(0,0);
  Check(gate.Enter(false,CancellationToken.None).Result,"first request allowed");
  gate.Observe(429,TimeSpan.FromMinutes(20));gate.Leave();
  Check(!gate.Enter(true,CancellationToken.None).Result,"429 blocks same-provider image requests");
  var other=new AnonymousPolicy.Gate(0,0);Check(other.Enter(false,CancellationToken.None).Result,"other provider independent");other.Observe(403,TimeSpan.Zero);other.Leave();Check(!other.Enter(false,CancellationToken.None).Result,"403 blocks further requests");
  Console.WriteLine("ALL "+n+" CHECKS PASSED");
 }
}
