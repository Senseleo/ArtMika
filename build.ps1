#requires -Version 7.0
param([string]$Archive = (Join-Path $PSScriptRoot 'ArtMika-Desktop-4.2.5.zip'))
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
if((Get-FileHash -LiteralPath $Archive -Algorithm SHA256).Hash -ne '43C4705B611C67AE36B1E70DF027CDC8DEEA5C48B6233CDA68D97C640A96D85C'){
 throw 'Expected original ArtMika-Desktop-4.2.5.zip from v4.2.5.'
}
$package=Join-Path $PSScriptRoot 'dist/ArtMika'
$null=New-Item -ItemType Directory -Force -Path $package
$null=New-Item -ItemType Directory -Force -Path "$package/Vision"
$zip=[IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Archive).Path)
try{
 foreach($entry in $zip.Entries){
  if($entry.FullName -match '^ArtMika/([A-Za-z0-9_.]+\.dll|Vision/(picture\.onnx|words\.onnx|merges\.txt|Credits\.txt))$'){
   [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,(Join-Path $package $Matches[1]),$true)
  }
 }
}finally{$zip.Dispose()}
Copy-Item -LiteralPath 'ArtMika.exe.config','使用说明.txt' -Destination $package -Force
$csc='C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$flags=@('/nologo','/platform:x64','/target:winexe','/langversion:5','/optimize+','/codepage:65001','/win32icon:app.ico','/win32manifest:desktop.manifest','/out:dist\ArtMika\ArtMika.exe','/r:System.Core.dll','/r:System.Drawing.dll','/r:System.Windows.Forms.dll','/r:System.Net.Http.dll','/r:System.Web.Extensions.dll','/r:dist\ArtMika\Microsoft.Web.WebView2.Core.dll','/r:dist\ArtMika\Microsoft.Web.WebView2.WinForms.dll')
$files=Get-ChildItem -LiteralPath ui -Recurse -File
foreach($f in $files){
 $short=[IO.Path]::GetRelativePath((Resolve-Path -LiteralPath 'ui').Path,$f.FullName)
 $res='web.'+$short.Replace('\','.')
 $flags+='/resource:ui\'+$short+','+$res
}
$flags+='/r:netstandard.dll'
foreach($dll in 'Microsoft.ML.OnnxRuntime','System.Buffers','System.Memory','System.Numerics.Vectors','System.Runtime.CompilerServices.Unsafe'){
 $flags+="/r:dist\ArtMika\$dll.dll"
}
& $csc @flags /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:System.Web.dll Vision.cs App.cs Sites.cs Session.cs Transport.cs Catalog.cs Vault.cs AccountSession.cs UpdateCore.cs DesktopUpdater.cs AnonymousPolicy.cs
if($LASTEXITCODE -ne 0){throw 'Build failed'}
& $csc /nologo /platform:x64 /target:winexe /langversion:5 /optimize+ /codepage:65001 /out:dist\ArtMika\ArtMikaUpdater.exe /r:System.Web.Extensions.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll UpdateCore.cs UpdateHelper.cs
if($LASTEXITCODE -ne 0){throw 'Updater build failed'}
Get-ChildItem -LiteralPath $package | Select-Object Name,Length
