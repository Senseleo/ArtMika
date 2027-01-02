using System;
using System.IO;
using System.Diagnostics;
using System.Threading;
using System.Reflection;
using System.Globalization;

[assembly: AssemblyTitle("ArtMika Updater")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]
internal static class UpdateHelper {
    public static int Main(string[] args){
        string dir=null;
        try{
            if(args.Length!=3)throw new ArgumentException("Invalid update command");
            string self=Assembly.GetExecutingAssembly().Location,root=Path.GetDirectoryName(self);
            if(Path.GetFileName(self)!=UpdateCore.HelperExe)throw new InvalidOperationException("Wrong updater executable");
            dir=UpdateCore.Stage(root,args[0]);if(!Directory.Exists(dir))throw new IOException("Missing update stage");
            int id;long ticks;
            if(!Int32.TryParse(args[1],out id)||!Int64.TryParse(args[2],out ticks))throw new ArgumentException("Invalid parent process");
            Process old=null;
            try{old=Process.GetProcessById(id);}catch(ArgumentException){}
            if(old!=null){
                using(old){
                    if(!old.HasExited){
                        if(old.StartTime.ToUniversalTime().Ticks!=ticks||!String.Equals(old.MainModule.FileName,Path.Combine(root,UpdateCore.MainExe),StringComparison.OrdinalIgnoreCase))throw new InvalidOperationException("Parent identity mismatch");
                        if(!old.WaitForExit(60000))throw new TimeoutException("App has not exited");
                    }
                }
            }
            bool created;
            using(var gate=new Mutex(true,UpdateCore.MutexName,out created)){
                if(!created)throw new InvalidOperationException("Another app instance is running");
                var a=UpdateCore.ReadReceipt(dir);
                UpdateCore.Apply(root,dir,a);
                Report(dir,"Updated to "+a.Version+"; previous executable retained in this folder.");
            }
            return 0;
        }catch(Exception e){if(dir!=null)try{Report(dir,"Update not completed: "+e.GetBaseException().Message);}catch{}return 1;}
    }
    static void Report(string dir,string message){
        UpdateCore.AssertNotReparse(dir);
        using(var f=new FileStream(Path.Combine(dir,"result.txt"),FileMode.CreateNew,FileAccess.Write,FileShare.Read))using(var w=new StreamWriter(f))w.WriteLine(message);
    }
}
