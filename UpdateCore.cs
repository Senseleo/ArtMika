using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Collections.Generic;
using System.Globalization;
using System.Web.Script.Serialization;

internal sealed class ReleaseAsset {
    internal Version Version; internal Uri Url; internal long Size; internal string Hash;
}
internal static class UpdateCore {
    internal const string Repo="https://api.github.com/repos/Senseleo/ArtMika/releases/latest";
    internal const string MutexName="Local\\ShihuiDesk.3";
    internal const string MainExe="ArtMika.exe", HelperExe="ArtMikaUpdater.exe";
    internal const long MaxZip=32*1024*1024, MaxExe=24*1024*1024;
    static readonly Regex Tag=new Regex(@"^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$",RegexOptions.CultureInvariant);
    internal static string Hex(byte[] bytes){return BitConverter.ToString(bytes).Replace("-","").ToLowerInvariant();}
    internal static string HashFile(string file){using(var s=File.OpenRead(file))using(var h=SHA256.Create())return Hex(h.ComputeHash(s));}
    internal static Version ReadVersion(string file) {
        var n=AssemblyName.GetAssemblyName(file);
        if(n.Name!="Shihui"&&n.Name!="ArtMika")throw new InvalidDataException("Wrong program identity");
        if(n.Version.Revision!=0)throw new InvalidDataException("Unsupported assembly revision");
        return new Version(n.Version.Major,n.Version.Minor,n.Version.Build);
    }
    static string Str(Dictionary<string,object> d,string key){object o;return d.TryGetValue(key,out o)?o as string:null;}
    internal static string AssetName(Version v){return "ArtMika-Update-"+v.ToString(3)+".zip";}
    internal static Uri AssetUri(Version v){return new Uri("https://github.com/Senseleo/ArtMika/releases/download/v"+v.ToString(3)+"/"+AssetName(v));}
    internal static bool SafeDownload(Uri u){
        return u!=null&&u.IsAbsoluteUri&&u.Scheme=="https"&&u.IsDefaultPort&&String.IsNullOrEmpty(u.UserInfo)&&String.IsNullOrEmpty(u.Fragment)
          &&(u.Host=="github.com"||u.Host=="release-assets.githubusercontent.com"||u.Host=="objects.githubusercontent.com");
    }
    internal static ReleaseAsset Parse(string json,Version current){
        var j=new JavaScriptSerializer();j.MaxJsonLength=2*1024*1024;
        var d=j.Deserialize<Dictionary<string,object>>(json);
        object draft,pre,assets;
        if(d==null||!d.TryGetValue("draft",out draft)||!d.TryGetValue("prerelease",out pre)||!false.Equals(draft)||!false.Equals(pre))throw new InvalidDataException("Not a stable release");
        string t=Str(d,"tag_name");
        Version v;
        if(t==null||!Tag.IsMatch(t)||!Version.TryParse(t.Substring(1),out v)||v.Revision!=-1)throw new InvalidDataException("Invalid stable version");
        if(v.CompareTo(current)<=0)return null;
        if(!d.TryGetValue("assets",out assets)||!(assets is System.Collections.IEnumerable))throw new InvalidDataException("Missing release assets; manual update required");
        Dictionary<string,object> a=null;
        foreach(object o in (System.Collections.IEnumerable)assets){
            var x=o as Dictionary<string,object>;
            if(x!=null&&Str(x,"name")==AssetName(v)){if(a!=null)throw new InvalidDataException("Duplicate update asset");a=x;}
        }
        if(a==null)throw new InvalidDataException("No supported update ZIP; manual update required");
        string url=Str(a,"browser_download_url"), digest=Str(a,"digest");
        if(url!=AssetUri(v).AbsoluteUri)throw new InvalidDataException("Untrusted asset URL");
        if(digest==null||!Regex.IsMatch(digest,@"^sha256:[0-9a-f]{64}$",RegexOptions.CultureInvariant))throw new InvalidDataException("Release SHA256 is missing; manual update required");
        long size;
        object s;if(!a.TryGetValue("size",out s)||!Int64.TryParse(Convert.ToString(s,CultureInfo.InvariantCulture),out size)||size<=0||size>MaxZip)throw new InvalidDataException("Unsupported asset size");
        if(Str(a,"state")!="uploaded")throw new InvalidDataException("Asset is not uploaded");
        return new ReleaseAsset{Version=v,Url=AssetUri(v),Size=size,Hash=digest.Substring(7)};
    }
    internal static void AssertNotReparse(string path){
        if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("Reparse-point path is not supported");
    }
    internal static void CheckRoot(string root){
        // Reject reparse-point ancestors: no update is worth writing to an unexpected volume.
        for(DirectoryInfo p=new DirectoryInfo(root);p!=null;p=p.Parent){if(!p.Exists)throw new IOException("Missing installation directory");AssertNotReparse(p.FullName);}
    }
    internal static string Stage(string root,string id){
        Guid x;if(!Guid.TryParseExact(id,"N",out x)||id!=x.ToString("N"))throw new InvalidDataException("Invalid update ID");
        CheckRoot(root);
        string parent=Path.Combine(root,".ArtMika-update"),stage=Path.Combine(parent,id);
        if(Directory.Exists(parent))AssertNotReparse(parent);
        if(Directory.Exists(stage))AssertNotReparse(stage);
        return stage;
    }
    internal static void VerifyZip(string zip,ReleaseAsset a){
        AssertNotReparse(zip);
        if(new FileInfo(zip).Length!=a.Size||HashFile(zip)!=a.Hash)throw new InvalidDataException("SHA256 or ZIP length mismatch");
    }
    internal static void WriteReceipt(string dir,ReleaseAsset a){
        File.WriteAllLines(Path.Combine(dir,"release.txt"),new[]{a.Version.ToString(3),a.Size.ToString(CultureInfo.InvariantCulture),a.Hash},new UTF8Encoding(false));
    }
    internal static ReleaseAsset ReadReceipt(string dir){
        string p=Path.Combine(dir,"release.txt");AssertNotReparse(p);
        if(new FileInfo(p).Length>256)throw new InvalidDataException("Invalid receipt");
        string[] a=File.ReadAllLines(p);Version v;long size;
        if(a.Length!=3||!Tag.IsMatch("v"+a[0])||!Version.TryParse(a[0],out v)||!Int64.TryParse(a[1],out size)||size<=0||size>MaxZip||!Regex.IsMatch(a[2],@"^[0-9a-f]{64}$"))throw new InvalidDataException("Invalid receipt");
        return new ReleaseAsset{Version=v,Size=size,Hash=a[2],Url=AssetUri(v)};
    }
    internal static void Extract(string zip,string root,string output,ReleaseAsset a){
        VerifyZip(zip,a);CheckZipTypes(zip);
        var seen=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        bool main=false;long total=0;
        using(var z=ZipFile.OpenRead(zip)){
            foreach(var e in z.Entries){
                string name=e.FullName;
                // DotNet 4.5 reference does not expose ExternalAttributes; read the actual
                // central-directory type flags below before ever opening an entry.
                if(!seen.Add(name)||!(name==MainExe||name==HelperExe||name=="\u4f7f\u7528\u8bf4\u660e.txt"))throw new InvalidDataException("Unexpected or duplicate ZIP entry");
                if(e.Length<1||e.Length>MaxExe||total>MaxExe-e.Length)throw new InvalidDataException("ZIP expansion limit");
                total+=e.Length;
                if(name==MainExe){
                    using(var src=e.Open())using(var dst=new FileStream(output,FileMode.CreateNew,FileAccess.Write,FileShare.None))CopyBounded(src,dst,e.Length,null);
                    main=true;
                }else if(name==HelperExe){
                    string h=Path.Combine(root,HelperExe);AssertNotReparse(h);
                    using(var src=e.Open())using(var sha=SHA256.Create()){
                        if(e.Length!=new FileInfo(h).Length||Hex(sha.ComputeHash(src))!=HashFile(h))throw new InvalidDataException("Updater changed; manual update required");
                    }
                }else if(e.Length>512*1024)throw new InvalidDataException("Unexpected documentation size");
            }
        }
        if(!main||ReadVersion(output)!=a.Version)throw new InvalidDataException("Missing main executable or incorrect version");
    }
    internal static long CopyBounded(Stream source,Stream target,long max,Action<long> progress){
        byte[] b=new byte[65536];long n=0;int count;
        while((count=source.Read(b,0,b.Length))>0){if(n>max-count)throw new InvalidDataException("Download or archive exceeds expected size");target.Write(b,0,count);n+=count;if(progress!=null)progress(n);}
        if(n!=max)throw new InvalidDataException("Incomplete download/archive");return n;
    }
    // For the supported tiny, single-volume, non-ZIP64 update archives, parse
    // central directory metadata (including Unix type / DOS reparse bits).
    internal static void CheckZipTypes(string path){
        using(var f=File.OpenRead(path))using(var b=new BinaryReader(f)){
            long start=Math.Max(0,f.Length-65557);f.Position=start;
            byte[] tail=b.ReadBytes((int)(f.Length-start));int end=-1;
            for(int i=tail.Length-22;i>=0;i--){if(BitConverter.ToUInt32(tail,i)==0x06054b50&&i+22+BitConverter.ToUInt16(tail,i+20)==tail.Length){end=i;break;}}
            if(end<0||BitConverter.ToUInt16(tail,end+4)!=0||BitConverter.ToUInt16(tail,end+6)!=0)throw new InvalidDataException("Unsupported ZIP directory");
            int count=BitConverter.ToUInt16(tail,end+10);
            uint bytes=BitConverter.ToUInt32(tail,end+12),offset=BitConverter.ToUInt32(tail,end+16);
            if(count<1||count>3||BitConverter.ToUInt16(tail,end+8)!=count||(long)offset+bytes!=start+end)throw new InvalidDataException("Unsupported ZIP directory size");
            f.Position=offset;
            for(int i=0;i<count;i++){
                if(b.ReadUInt32()!=0x02014b50)throw new InvalidDataException("Malformed ZIP directory");
                byte[] h=b.ReadBytes(42);if(h.Length!=42)throw new InvalidDataException("Truncated ZIP");
                int flags=BitConverter.ToUInt16(h,4);uint a=BitConverter.ToUInt32(h,34);uint type=(a>>16)&0xf000;
                if((flags&1)!=0||(a&0x410)!=0||(type!=0&&type!=0x8000))throw new InvalidDataException("Encrypted, linked or non-regular ZIP entry");
                f.Position+=(long)BitConverter.ToUInt16(h,24)+BitConverter.ToUInt16(h,26)+BitConverter.ToUInt16(h,28);
                if(f.Position>offset+(long)bytes)throw new InvalidDataException("Malformed ZIP directory");
            }
            if(f.Position!=offset+(long)bytes)throw new InvalidDataException("Unexpected ZIP metadata");
        }
    }
    internal static void Apply(string root,string dir,ReleaseAsset asset){ApplyVerified(root,dir,asset,null);}
    internal static void ApplyVerified(string root,string dir,ReleaseAsset asset,Action testPostReplace){
        CheckRoot(root);AssertNotReparse(dir);
        if(File.Exists(Path.Combine(root,"auto-update.off")))throw new IOException("Automatic update disabled");
        string target=Path.Combine(root,MainExe),zip=Path.Combine(dir,"release.zip"),output=Path.Combine(dir,"apply.new"),backup=Path.Combine(dir,"ArtMika.previous.exe");
        AssertNotReparse(target);Version old=ReadVersion(target);string oldHash=HashFile(target);
        if(asset.Version.CompareTo(old)<=0)throw new InvalidDataException("No newer release");
        VerifyZip(zip,asset);CheckZipTypes(zip);Extract(zip,root,output,asset);
        string expected=HashFile(output);
        // Same-volume atomic replacement; leave backup intact for manual recovery.
        File.Replace(output,target,backup,false);
        try{if(testPostReplace!=null)testPostReplace();if(ReadVersion(target)!=asset.Version||HashFile(target)!=expected)throw new InvalidDataException("Post-replace verification failed");}
        catch{
            File.Replace(backup,target,Path.Combine(dir,"ArtMika.failed.exe"),false);
            if(ReadVersion(target)!=old||HashFile(target)!=oldHash)throw new IOException("Rollback verification failed; consult preserved backup");
            throw;
        }
    }
}
