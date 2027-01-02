using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Collections.Generic;
using System.Threading;
using System.Web.Script.Serialization;
internal class UpdateTests{
 static int n;
 static void Expect(bool ok,string name){if(!ok)throw new Exception("FAILED "+name);Console.WriteLine("PASS "+(++n)+" "+name);}
 static void Reject(Action action,string name){bool rejected=false;try{action();}catch{rejected=true;}Expect(rejected,name);}
 static string Root,Old,Next,Helper;
 static Version Now=new Version(4,2,6), Future=new Version(4,2,7);
 static string MakeJson(Version v,string digest,string url,bool draft=false,bool pre=false,string name=null){
   return new JavaScriptSerializer().Serialize(new{tag_name="v"+v,draft,prerelease=pre,assets=new[]{new{name=name??UpdateCore.AssetName(v),browser_download_url=url,digest,size=12345,state="uploaded"}}});
 }
 static ReleaseAsset Manifest(string zip){return new ReleaseAsset{Version=Future,Size=new FileInfo(zip).Length,Hash=UpdateCore.HashFile(zip),Url=UpdateCore.AssetUri(Future)};}
 static string BuildZip(string name,string entry,string content,bool extra=false){
   string zip=Path.Combine(Root,name+".zip");
   using(var z=ZipFile.Open(zip,ZipArchiveMode.Create)){
     z.CreateEntryFromFile(content,entry);
     if(extra)z.CreateEntryFromFile(content,"evil.dll");
   }
   return zip;
 }
 static string Install(string label){
   string d=Path.Combine(Root,label);Directory.CreateDirectory(d);
   File.Copy(Old,Path.Combine(d,UpdateCore.MainExe));File.Copy(Helper,Path.Combine(d,UpdateCore.HelperExe));
   File.WriteAllText(Path.Combine(d,"data.keep"),"preserve");
   return d;
 }
 static string Stage(string d,string zip){
   string s=UpdateCore.Stage(d,Guid.NewGuid().ToString("N"));Directory.CreateDirectory(s);File.Copy(zip,Path.Combine(s,"release.zip"));
   UpdateCore.WriteReceipt(s,Manifest(zip));return s;
 }
 static void Main(string[] args){
   Root=args[0];Old=args[1];Next=args[2];Helper=args[3];
   string sha="sha256:"+new string('a',64),good=UpdateCore.AssetUri(Future).AbsoluteUri;
   Expect(UpdateCore.Parse(MakeJson(Future,sha,good),Now).Version==Future,"new stable accepted");
   Expect(UpdateCore.Parse(MakeJson(Now,sha,UpdateCore.AssetUri(Now).AbsoluteUri),Now)==null,"equal skipped");
   Expect(UpdateCore.Parse(MakeJson(new Version(4,2,5),sha,""),Now)==null,"older skipped");
   Reject(()=>UpdateCore.Parse(MakeJson(Future,sha,good,true),Now),"draft");
   Reject(()=>UpdateCore.Parse(MakeJson(Future,sha,good,false,true),Now),"prerelease");
   Reject(()=>UpdateCore.Parse(MakeJson(Future,null,good),Now),"missing digest");
   Reject(()=>UpdateCore.Parse(MakeJson(Future,"sha1:"+new string('a',64),good),Now),"wrong digest type");
   Reject(()=>UpdateCore.Parse(MakeJson(Future,sha,good.Replace("https:","http:")),Now),"insecure URL");
   Reject(()=>UpdateCore.Parse(MakeJson(Future,sha,good.Replace("github.com","evil.example")),Now),"wrong owner host");
   Reject(()=>UpdateCore.Parse(MakeJson(Future,sha,good,false,false,"ArtMika-Desktop-4.2.7.zip"),Now),"full package must be manual");
   Expect(UpdateCore.SafeDownload(new Uri("https://release-assets.githubusercontent.com/example?test=1")),"trusted redirect");
   Expect(!UpdateCore.SafeDownload(new Uri("https://github.com.evil.invalid/example")),"redirect deceptive host");
   Expect(!UpdateCore.SafeDownload(new Uri("https://abc@github.com/example")),"redirect userinfo");
   Expect(!UpdateCore.SafeDownload(new Uri("https://github.com:8080/example")),"redirect nonstandard port");
   string goodzip=BuildZip("good","ArtMika.exe",Next), install=Install("install");
   string stage=Stage(install,goodzip);
   UpdateCore.Extract(goodzip,install,Path.Combine(Root,"staged.exe"),Manifest(goodzip));
   Expect(UpdateCore.ReadVersion(Path.Combine(Root,"staged.exe"))==Future,"validated executable version");
   var bad=Manifest(goodzip);bad.Hash=new string('0',64);
   Reject(()=>UpdateCore.VerifyZip(goodzip,bad),"tamper digest");
   bad=Manifest(goodzip);bad.Size++;
   Reject(()=>UpdateCore.VerifyZip(goodzip,bad),"tamper size");
   string traversal=BuildZip("traversal","../ArtMika.exe",Next), wrong=BuildZip("wrong","ArtMika.exe",Old), additional=BuildZip("additional","ArtMika.exe",Next,true);
   Reject(()=>UpdateCore.Extract(traversal,install,Path.Combine(Root,"traversal.out"),Manifest(traversal)),"traversal rejected");
   Reject(()=>UpdateCore.Extract(wrong,install,Path.Combine(Root,"wrong.out"),Manifest(wrong)),"wrong executable version rejected");
   Reject(()=>UpdateCore.Extract(additional,install,Path.Combine(Root,"additional.out"),Manifest(additional)),"extra file rejected");
   string symlink=Path.Combine(Root,"symlink.zip");
   byte[] b=File.ReadAllBytes(goodzip);int c=0;
   for(int i=0;i<b.Length-46;i++){if(BitConverter.ToUInt32(b,i)==0x02014b50){c=i;break;}}
   b[c+40]=0xff;b[c+41]=0xa1;File.WriteAllBytes(symlink,b);
   Reject(()=>UpdateCore.Extract(symlink,install,Path.Combine(Root,"link.out"),Manifest(symlink)),"Unix symlink metadata rejected");
   string dup=Path.Combine(Root,"dup.zip");using(var z=ZipFile.Open(dup,ZipArchiveMode.Create)){z.CreateEntryFromFile(Next,"ArtMika.exe");z.CreateEntryFromFile(Next,"ArtMika.exe");}
   Reject(()=>UpdateCore.Extract(dup,install,Path.Combine(Root,"dup.out"),Manifest(dup)),"duplicate rejected");
   File.WriteAllText(Path.Combine(install,"auto-update.off"),"1");
   Reject(()=>UpdateCore.Apply(install,stage,Manifest(goodzip)),"disabled update rejected");
   Expect(UpdateCore.ReadVersion(Path.Combine(install,UpdateCore.MainExe))==Now,"old preserved while disabled");
   File.Delete(Path.Combine(install,"auto-update.off"));
   UpdateCore.Apply(install,stage,Manifest(goodzip));
   Expect(UpdateCore.ReadVersion(Path.Combine(install,UpdateCore.MainExe))==Future,"actual atomic replacement");
   Expect(UpdateCore.ReadVersion(Path.Combine(stage,"ArtMika.previous.exe"))==Now,"backup old version retained");
   Expect(File.ReadAllText(Path.Combine(install,"data.keep"))=="preserve","unrelated user file preserved");
      string rollback=Install("rollback-test"),rollbackStage=Stage(rollback,goodzip);
   Reject(()=>UpdateCore.ApplyVerified(rollback,rollbackStage,Manifest(goodzip),()=>{throw new Exception("simulated post replace check failure");}),"post-replace failure");
   Expect(UpdateCore.HashFile(Path.Combine(rollback,UpdateCore.MainExe))==UpdateCore.HashFile(Old),"rollback restores exact old executable");
   Expect(UpdateCore.ReadVersion(Path.Combine(rollbackStage,"ArtMika.failed.exe"))==Future,"failed candidate preserved for inspection");
   string ins2=Install("helper-test"),st2=Stage(ins2,goodzip);
   using(var p=Process.Start(new ProcessStartInfo(Path.Combine(ins2,UpdateCore.MainExe)){UseShellExecute=false,CreateNoWindow=true})){
     using(var h=Process.Start(new ProcessStartInfo(Path.Combine(ins2,UpdateCore.HelperExe),Path.GetFileName(st2)+" "+p.Id+" "+p.StartTime.ToUniversalTime().Ticks){UseShellExecute=false,CreateNoWindow=true})){
       Thread.Sleep(300);
       Expect(UpdateCore.ReadVersion(Path.Combine(ins2,UpdateCore.MainExe))==Now,"helper waits for process exit");
       p.WaitForExit(10000);h.WaitForExit(10000);
       Expect(h.HasExited&&h.ExitCode==0,"helper exit success");
       Expect(UpdateCore.ReadVersion(Path.Combine(ins2,UpdateCore.MainExe))==Future,"helper new executable installed");
       Expect(File.ReadAllText(Path.Combine(st2,"result.txt")).Contains("Updated to"),"helper update receipt");
     }
   }
   Console.WriteLine("ALL "+n+" TESTS PASSED");
 }
}
