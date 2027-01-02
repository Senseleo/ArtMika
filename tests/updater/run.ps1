$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path (Split-Path $PSScriptRoot))
$csc='C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$run=Join-Path $env:TEMP ('ArtMikaUpdaterTest-'+[guid]::NewGuid().ToString('N'))
$null=New-Item -ItemType Directory -Path $run
$null=New-Item -ItemType Directory -Path (Join-Path $run 'old'),(Join-Path $run 'new')
# Use a unique mutex in test-only compiled source, leaving production UpdateCore unchanged.
# This avoids disturbing a real user's running ArtMika process.
$core=Join-Path $run 'UpdateCore.Test.cs'
$source=[IO.File]::ReadAllText((Join-Path (Get-Location) 'UpdateCore.cs'))
$oldMutex='Local\\ShihuiDesk.3'
if(!$source.Contains($oldMutex)){throw 'Missing expected production mutex'}
$source=$source.Replace($oldMutex,'Local\\ShihuiDesk.Test.'+[guid]::NewGuid().ToString('N'))
[IO.File]::WriteAllText($core,$source,[Text.UTF8Encoding]::new($false))

$old=Join-Path $run 'old\ArtMika.exe';$new=Join-Path $run 'new\ArtMika.exe';$helper=Join-Path $run 'ArtMikaUpdater.exe';$test=Join-Path $run 'Test.exe'
& $csc /nologo /target:exe /out:$old tests\updater\Old.cs
if($LASTEXITCODE){throw 'Fixture old failed'}
& $csc /nologo /target:exe /out:$new tests\updater\New.cs
if($LASTEXITCODE){throw 'Fixture new failed'}
& $csc /nologo /platform:x64 /target:winexe /langversion:5 /out:$helper /r:System.Web.Extensions.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll $core UpdateHelper.cs
if($LASTEXITCODE){throw 'Helper compile failed'}
& $csc /nologo /platform:x64 /target:exe /langversion:5 /out:$test /r:System.Web.Extensions.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll $core tests\updater\UpdateTests.cs
if($LASTEXITCODE){throw 'Test compile failed'}
& $test $run $old $new $helper
if($LASTEXITCODE){throw 'Updater tests failed'}
Write-Output "ISOLATED FIXTURE EVIDENCE: $run"
