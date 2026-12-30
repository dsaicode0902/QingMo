param([string]$Flags='', [switch]$UseDefaultProfiles,[string]$App='dist\QingMo.exe')
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
if (!$UseDefaultProfiles) {
   $env:WEBVIEW2_USER_DATA_FOLDER=Join-Path $PSScriptRoot ("..\build\reopen-"+[Guid]::NewGuid().ToString('N'))
}
if ($Flags){$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=$Flags}
$exe=(Resolve-Path -LiteralPath $App).Path
$sample=(Resolve-Path -LiteralPath 'dist\Markdown 格式示例.md').Path
foreach($dwell in 0,0,2000,2000,1000,0){
    $watch=[Diagnostics.Stopwatch]::StartNew()
    $proc=Start-Process -FilePath $exe -ArgumentList ('"'+$sample+'"') -WindowStyle Hidden -PassThru
    try {
        & '.\build\Dialog.exe' $proc.Id title 'Markdown 格式示例.md'
        if($LASTEXITCODE){throw 'Missing window'}
        $ready=$watch.ElapsedMilliseconds
        $children=@(Get-Process msedgewebview2 -ErrorAction SilentlyContinue | Where-Object {$_.Parent.Id -eq $proc.Id})
        Start-Sleep -Milliseconds $dwell
    } finally {
        & '.\build\Dialog.exe' $proc.Id close
        if(!$proc.WaitForExit(5000)){throw 'Test window did not exit'}
    }
    $after=$watch.ElapsedMilliseconds
    Start-Sleep -Milliseconds 750
    $live=@($children | Where-Object {!$_.HasExited}).Count
    Write-Output "ready=$ready ms, dwell=$dwell ms, close at $after ms, browser processes active after 750 ms: $live / $($children.Count)"
}
