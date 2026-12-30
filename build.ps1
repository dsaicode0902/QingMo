param([switch]$StageOnly)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
New-Item -ItemType Directory -Path build,build/stage,dist -Force | Out-Null
if (!(Test-Path build/webview.zip)) {
    Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3537.50/microsoft.web.webview2.1.0.3537.50.nupkg" -OutFile build/webview.zip
}
if ((Get-FileHash build/webview.zip).Hash -ne "5EA526BBD728ADDA0DA4D31219267E96460494A427E4894C4E09D9F320F4B9AA") { throw "WebView2 checksum mismatch" }
if (!(Test-Path build/webview/lib/net462)) { Expand-Archive build/webview.zip build/webview -Force }
if (!(Test-Path node_modules/esbuild)) {
    npm.cmd ci --ignore-scripts --no-audit --no-fund
    if ($LASTEXITCODE) { throw "npm ci failed" }
}
node build.mjs
if ($LASTEXITCODE) { throw "Bundle failed" }
$resources = @('Microsoft.Web.WebView2.Core','Microsoft.Web.WebView2.WinForms','loader','index.html','style.css','app.js','export.js') | ForEach-Object { "/resource:build/$_.gz,$_" }
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /utf8output /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ /win32icon:src/app.ico /win32manifest:src/app.manifest /out:build/stage/QingMo.exe /reference:System.IO.Compression.dll /reference:System.Web.Extensions.dll /reference:build/webview/lib/net462/Microsoft.Web.WebView2.Core.dll /reference:build/webview/lib/net462/Microsoft.Web.WebView2.WinForms.dll /resource:build/licenses.txt,ThirdPartyNotices.txt @resources .\src\App.cs
if ($LASTEXITCODE) { throw "Compile failed" }
if ($StageOnly) { Get-Item build/stage/QingMo.exe; return }
Copy-Item -LiteralPath build/stage/QingMo.exe -Destination dist/QingMo.exe
Get-Item dist/QingMo.exe | Select-Object FullName,Length,LastWriteTime

