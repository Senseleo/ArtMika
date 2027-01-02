#requires -Version 7.0
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot)
$csc='C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$dist=Join-Path (Get-Location) 'dist\ArtMika'
if(!(Test-Path -LiteralPath (Join-Path $dist 'ArtMika.exe'))){throw 'Run build.ps1 first'}
$bin=Join-Path $PSScriptRoot 'session-bin'
New-Item -ItemType Directory -Force -Path $bin|Out-Null
foreach($f in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll'){
 Copy-Item -LiteralPath (Join-Path $dist $f) -Destination $bin -Force
}
& $csc /nologo /platform:x64 /target:exe /langversion:5 /codepage:65001 /out:tests\session-bin\AccountSessionHarness.exe /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:tests\session-bin\Microsoft.Web.WebView2.Core.dll /r:tests\session-bin\Microsoft.Web.WebView2.WinForms.dll AccountSession.cs tests\AccountSessionHarness.cs
if($LASTEXITCODE){throw 'WebView2 lifecycle test compile failed'}
$handoff=Join-Path $env:TEMP ('ArtMikaHandoff-'+[guid]::NewGuid().ToString('N')+'.exe')
& $csc /nologo /target:exe /langversion:5 /codepage:65001 /out:$handoff /r:System.Web.dll /r:System.Net.Http.dll AnonymousPolicy.cs tests\AnonymousPolicyTests.cs
if($LASTEXITCODE){throw 'Browser handoff test compile failed'}
& $handoff
if($LASTEXITCODE){throw 'Browser handoff test failed'}
foreach($f in Get-ChildItem -LiteralPath $PSScriptRoot -Filter '*.test.cjs' -File){
 Write-Output "RUN $($f.Name)"
 & node $f.FullName
 if($LASTEXITCODE){throw "Failed $($f.Name)"}
}
& tests\updater\run.ps1
if($LASTEXITCODE){throw 'Updater tests failed'}
Write-Output 'ALL REGRESSION TEST GROUPS PASSED'
