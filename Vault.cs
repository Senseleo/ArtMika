using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Collections.Generic;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;

internal sealed partial class Desk {
    readonly object shelfLock = new object();
    string shelf, shelfId;
    bool dialogActive;
    static readonly UTF8Encoding utf = new UTF8Encoding(false, true);
    static string Pointer { get { return Path.Combine(Program.Profile, "collection-location.txt"); } }
    static string Digest(byte[] bytes) {
        using(var sha=SHA256.Create())
            return BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","").ToLowerInvariant();
    }
    internal static string CleanName(string name) {
        var s = Regex.Replace(name??"", @"[<>:""/\\|?*\p{C}]", "_").Trim().TrimEnd('.');
        if (s.Length>88) s=s.Substring(0,88).TrimEnd(' ','.');
        return "绘迷咖 - "+(s.Length==0?"作品":s);
    }
    static string TinyText(string file, int max) {
        if(!Catalog.RegularFile(file))throw new IOException("收藏库文件异常");
        using(var input=File.OpenRead(file)){
            if(input.Length>max)throw new IOException("收藏库文件异常");
            using(var reader=new StreamReader(input,utf,true))return reader.ReadToEnd();
        }
    }
    static void CheckLocal(string path) {
        if(String.IsNullOrWhiteSpace(path)||path!=Path.GetFullPath(path))throw new IOException("请重新选择收藏位置");
        if(!Regex.IsMatch(path,@"\A[A-Za-z]:\\") || path.IndexOf(':',2)>=0)
            throw new IOException("请选择本机磁盘目录");
        if((path.TrimEnd('\\')+"\\").StartsWith(Program.Profile.TrimEnd('\\')+"\\",StringComparison.OrdinalIgnoreCase))
            throw new IOException("请选择绘迷咖内部数据以外的位置");
        for(var dir=new DirectoryInfo(path);dir!=null;dir=dir.Parent) Catalog.CheckDirectory(dir.FullName);
    }
    static string Marker(string folder) {return Path.Combine(folder,".shihui-library");}
    static void CheckShelf(string path,string token) {
        if(String.IsNullOrEmpty(path))throw new IOException("请先选择收藏文件夹");
        CheckLocal(path);
        if(!Regex.IsMatch(token??"",@"\A[a-f0-9]{32}\z") || TinyText(Marker(path),80)!=token)
            throw new IOException("无法确认收藏库，请检查磁盘后重新选择文件夹");
        Catalog.CheckDirectory(Path.Combine(path,"images"));
        Catalog.CheckDirectory(Path.Combine(path,"info"));
    }
    object OpenShelf(string selected) {
        lock(shelfLock) {
            string folder, token;
            if(selected==null) {
                if(!Catalog.RegularFile(Pointer))return new {path="",items=new string[0],errors=0};
                string[] parts=TinyText(Pointer,2048).Split('\n');
                if(parts.Length!=2)throw new IOException("请重新指定收藏文件夹");
                folder=parts[1];token=parts[0];
            }else{
                var dir=new DirectoryInfo(Path.GetFullPath(selected));
                CheckLocal(dir.FullName);
                folder=dir.Name=="拾绘收藏"?dir.FullName:Path.Combine(dir.FullName,"拾绘收藏");
                if(folder.Length>158)throw new IOException("请选择较短的收藏路径");
                Directory.CreateDirectory(folder);
                CheckLocal(folder);
                if(!Directory.EnumerateFileSystemEntries(folder).Any()){
                    token=Guid.NewGuid().ToString("N");
                    Directory.CreateDirectory(Path.Combine(folder,"images"));
                    Directory.CreateDirectory(Path.Combine(folder,"info"));
                    Catalog.Write(Marker(folder),utf.GetBytes(token),false);
                }else token=TinyText(Marker(folder),80);
            }
            CheckShelf(folder,token);
            var list=new List<string>();int errors=0,total=0;
            var parser=Json();
            var images=Path.Combine(folder,"images");
            foreach(var path in Directory.EnumerateFiles(Path.Combine(folder,"info"),"*.json")){
                string file=Path.GetFileNameWithoutExtension(path);
                if(!Catalog.ValidName(file))continue;
                try {
                    string raw=TinyText(path,49152);
                    var meta=parser.Deserialize<Dictionary<string,object>>(raw);
                    if(Field(meta,"file")!=file)throw new IOException();
                    if(!Catalog.RegularFile(Path.Combine(images,file))){errors++;continue;}
                    total+=raw.Length;
                    if(total>16000000)throw new InvalidOperationException("收藏索引过大，请分库整理");
                    list.Add(raw);
                }catch(InvalidOperationException){throw;}catch{errors++;}
            }
            if(selected!=null)Catalog.Write(Pointer,utf.GetBytes(token+"\n"+folder),true);
            shelf=folder;shelfId=token;
            return new {path=folder,items=list,errors=errors};
        }
    }
    string MediaPath(string file){
        if(!Catalog.ValidName(file))throw new InvalidDataException("无效的图片文件名");
        CheckShelf(shelf,shelfId);
        return Path.Combine(shelf,"images",file);
    }
    Stream ShelfRead(string file) {
        lock(shelfLock) {
            return Catalog.OpenPicture(MediaPath(file));
        }
    }
    internal static void ValidateBytes(byte[] bytes,string file){
        if(!Catalog.ValidName(file)||bytes.Length>36*1024*1024||
            !Transport.IsImage("image/"+file.Substring(65),bytes,bytes.Length)||Digest(bytes)!=file.Substring(0,64))
            throw new InvalidDataException("图片格式或校验值不符，未写入");
    }
    byte[] ReadOriginal(string file,string src) {
        if(!Catalog.ValidName(file))throw new InvalidDataException("图片尚未完整保存");
        using(var input=src=="disk"?ShelfRead(file):
              Regex.IsMatch(src,@"\Aprints/[a-z][0-9]+\.(?:jpeg|png)\z")?
              System.Reflection.Assembly.GetExecutingAssembly().GetManifestResourceStream("web."+src.Replace('/','.')):
              library.Picture(file)){
            if(input==null||input.Length>36*1024*1024)throw new IOException("图片缺失，请检查磁盘或重新读取原帖");
            var bytes=new byte[(int)input.Length];
            for(int offset=0;offset<bytes.Length;){
                int read=input.Read(bytes,offset,bytes.Length-offset);
                if(read==0)throw new EndOfStreamException("图片读取不完整");
                offset+=read;
            }
            ValidateBytes(bytes,file);return bytes;
        }
    }
    byte[] ReadTransfer(Dictionary<string,object> d) {
        string file=Field(d,"file"),src=Field(d,"src");
        if(src!="transient"&&src!="import")return ReadOriginal(file,src);
        var bytes=Convert.FromBase64String(Field(d,"data"));
        ValidateBytes(bytes,file);
        return bytes;
    }
    object PutFavorite(Dictionary<string,object> d) {
        string file=Field(d,"file"),raw=Field(d,"json"),src=Field(d,"src");
        if(raw.Length>24576||utf.GetByteCount(raw)>49152||Field(Json().Deserialize<Dictionary<string,object>>(raw),"file")!=file)
            throw new InvalidDataException("收藏资料无效");
        lock(shelfLock){
            var path=MediaPath(file);
            var card=Path.Combine(shelf,"info",file+".json");
            bool known=Catalog.RegularFile(card);
            string previous=known?TinyText(card,49152):null;
            if(known && Field(Json().Deserialize<Dictionary<string,object>>(previous),"file")!=file)
                throw new IOException("原资料异常，未覆盖");
            if(!Catalog.RegularFile(path)) {
                if(src=="disk")throw new IOException("未找到收藏文件，请检查磁盘");
                Catalog.Write(path,ReadTransfer(d),false);
            }else if(!known||src!="disk") ReadOriginal(file,"disk");
            // Retain a previous card's edits, tags and source even if its image was missing.
            if(known&&src=="import")return previous;
            Catalog.Write(card,utf.GetBytes(raw),known);
            return true;
        }
    }
    async Task<object> ShelfAction(string op,Dictionary<string,object> d) {
        string file=Field(d,"file");
        if(op=="shelfList")return await Task.Run(()=>OpenShelf(null));
        if(op=="shelfPut")return await Task.Run(()=>PutFavorite(d));
        if(op=="shelfShow"){
            string path=String.IsNullOrEmpty(file)?shelf:MediaPath(file);
            CheckShelf(shelf,shelfId);
            if(!String.IsNullOrEmpty(file)&&!Catalog.RegularFile(path))throw new IOException("收藏文件缺失");
            if(!Program.Test)Process.Start(new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"explorer.exe"),
                (String.IsNullOrEmpty(file)?"":"/select,")+"\""+path+"\""){UseShellExecute=false});
            return true;
        }
        if(dialogActive||Program.Test)throw new IOException("请先关闭当前对话框");
        dialogActive=true;
        try{
            await Task.Yield();
            if(op=="shelfPick"){
                using(var pick=new FolderBrowserDialog{Description="选择收藏位置。绘迷咖会创建或打开「拾绘收藏」子目录，切换位置不移动旧文件。",ShowNewFolderButton=true}){
                    if(pick.ShowDialog(this)!=DialogResult.OK)return null;
                    string folder=pick.SelectedPath;
                    return await Task.Run(()=>OpenShelf(folder));
                }
            }
            var bytes=await Task.Run(()=>ReadTransfer(d));
            string ext=Path.GetExtension(file);
            using(var dialog=new SaveFileDialog{
                Title="保存图片 · 保留原文件格式",RestoreDirectory=true,CheckPathExists=true,
                FileName=CleanName(Field(d,"name"))+ext,AddExtension=true,DefaultExt=ext.Substring(1),
                Filter="原文件格式 (*"+ext+")|*"+ext,OverwritePrompt=true}){
                if(dialog.ShowDialog(this)!=DialogResult.OK)return null;
                string target=Path.GetFullPath(dialog.FileName);
                CheckLocal(Path.GetDirectoryName(target));
                if(!String.Equals(Path.GetExtension(target),ext,StringComparison.OrdinalIgnoreCase)||
                    target.IndexOf(':',2)>=0||(!String.IsNullOrEmpty(shelf)&&target.StartsWith(shelf+"\\",StringComparison.OrdinalIgnoreCase)))
                    throw new IOException("请保留原扩展名，另存到收藏库目录以外");
                await Task.Run(()=>Catalog.Write(target,bytes,false));
                return Path.GetFileName(target);
            }
        }finally{dialogActive=false;}
    }
}
