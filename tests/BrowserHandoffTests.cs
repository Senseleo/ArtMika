using System;
internal static class BrowserHandoffTests {
 static int n;
 static void Check(bool result,string name){if(!result)throw new Exception("FAIL: "+name);Console.WriteLine("PASS "+(++n)+": "+name);}
 static void Reject(Action action,string name){bool rejected=false;try{action();}catch{rejected=true;}Check(rejected,name);}
 public static void Main(){
  string actual=null;int calls=0;Action<Uri> launch=uri=>{actual=uri.AbsoluteUri;calls++;};
  var x=BrowserHandoff.Open("x",launch);
  Check(actual=="https://x.com/"&&x.opened&&!x.appLoginEstablished,"X official address and no app login");
  var p=BrowserHandoff.Open("pinterest",launch);
  Check(actual=="https://www.pinterest.com/"&&p.opened&&!p.appLoginEstablished,"Pinterest official address and no app login");
  Reject(()=>BrowserHandoff.Open("https://evil.invalid/",launch),"reject arbitrary URL");
  Reject(()=>BrowserHandoff.Open("x;calc.exe",launch),"reject command input");
  Reject(()=>BrowserHandoff.Open("X",launch),"reject noncanonical site");
  Check(calls==2,"no launch for invalid requests");
  Reject(()=>BrowserHandoff.Open("x",u=>{throw new InvalidOperationException("shell failure");}),"shell failure cannot report opened");
  Console.WriteLine("ALL "+n+" CHECKS PASSED");
 }
}
