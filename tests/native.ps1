$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /utf8output /nologo /codepage:65001 /target:exe /platform:x64 /main:NativeTest /out:build/Native.exe /reference:System.IO.Compression.dll /reference:System.Web.Extensions.dll /reference:build/webview/lib/net462/Microsoft.Web.WebView2.Core.dll /reference:build/webview/lib/net462/Microsoft.Web.WebView2.WinForms.dll .\src\App.cs .\tests\Native.cs
if ($LASTEXITCODE) { throw "Compile failed" }
.\build\Native.exe
if ($LASTEXITCODE) { throw "Test failed" }
