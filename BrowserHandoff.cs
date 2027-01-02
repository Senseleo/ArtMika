using System;
using System.Diagnostics;

internal sealed class BrowserHandoffResult {
    public bool opened {get;private set;}
    public bool appLoginEstablished {get;private set;}
    public string mode {get;private set;}
    internal BrowserHandoffResult(){opened=true;appLoginEstablished=false;mode="external-browser";}
}
internal static class BrowserHandoff {
    // Only fixed official addresses; the system browser and its session stay
    // entirely under the user's control. No profile, cookie or token access.
    internal static BrowserHandoffResult Open(string site,Action<Uri> launch){
        string address;
        switch(site){
            case "x":address="https://x.com/";break;
            case "pinterest":address="https://www.pinterest.com/";break;
            default:throw new ArgumentException("不支持此系统浏览器入口");
        }
        if(launch==null)throw new ArgumentNullException("launch");
        launch(new Uri(address));
        // Dispatch success is not authentication proof.
        return new BrowserHandoffResult();
    }
    internal static void LaunchDefault(Uri url){
        using(var process=Process.Start(new ProcessStartInfo(url.AbsoluteUri){UseShellExecute=true})){}
    }
}
