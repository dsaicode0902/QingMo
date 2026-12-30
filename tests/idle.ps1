# Measure a real standalone launch without attaching a debugging client.
param([switch]$UseDefaultProfiles,[string]$App='dist\QingMo.exe')
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$env:QINGMO_DRAFT_FOLDER=Join-Path $PSScriptRoot ("..\build\idle-drafts-"+[Guid]::NewGuid().ToString('N'))
if(!$UseDefaultProfiles){$env:WEBVIEW2_USER_DATA_FOLDER=Join-Path $PSScriptRoot ("..\build\idle-"+[Guid]::NewGuid().ToString('N'))}
$exe=(Resolve-Path -LiteralPath $App).Path
$sample=(Resolve-Path -LiteralPath 'dist\Markdown 格式示例.md').Path
$rows=foreach($kind in 'first','warm1','warm2','warm3','empty'){
    $options=@{ FilePath=$exe; PassThru=$true; WindowStyle='Hidden' }
    if($kind -ne 'empty'){$options.ArgumentList='"'+$sample+'"'}
    $name=if($kind -eq 'empty'){'未命名'}else{'Markdown 格式示例.md'}
    $watch=[Diagnostics.Stopwatch]::StartNew()
    $proc=Start-Process @options
    try {
        & '.\build\Dialog.exe' $proc.Id title $name
        if($LASTEXITCODE){throw 'Missing window'}
        $ms=$watch.ElapsedMilliseconds
        $result=[ordered]@{scenario=$kind;titleMs=$ms}
        if($kind -in 'warm3','empty'){
            Start-Sleep -Seconds 3
            $a=(& '.\tests\memory.ps1' -RootId $proc.Id | ConvertFrom-Json)
            Start-Sleep -Seconds 5
            $b=(& '.\tests\memory.ps1' -RootId $proc.Id | ConvertFrom-Json)
            $result.privateWS=$b.privateWS
            $result.privateCommit=$b.privateCommit
            $result.totalWS=$b.totalWS
            $result.processes=$b.processes
            $result.cpuOneCorePercent=[math]::Round(100*($b.cpuTicks-$a.cpuTicks)/($b.clockTicks-$a.clockTicks),2)
            $result.interval=[math]::Round(($b.clockTicks-$a.clockTicks)/1e7,2)
        }
        [PSCustomObject]$result
    } finally {
        & '.\build\Dialog.exe' $proc.Id close
        if(!$proc.WaitForExit(5000)){throw 'Test window did not exit'}
    }
    Start-Sleep -Milliseconds 750
}
$rows | ConvertTo-Json | Set-Content -Encoding utf8 'build\idle.json'
Get-Content 'build\idle.json'
