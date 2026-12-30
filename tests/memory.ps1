param([int] $RootId)
$ErrorActionPreference='Stop'
$rows=Get-CimInstance -ClassName Win32_PerfRawData_PerfProc_Process -Filter "IDProcess=$RootId OR Name LIKE 'msedgewebview2%'"
$ids=@($RootId)
do {
    $more=@($rows | Where-Object { $ids -contains [int]$_.CreatingProcessID -and $ids -notcontains [int]$_.IDProcess })
    $ids+=@($more | ForEach-Object {[int]$_.IDProcess})
} while ($more.Count)
$tree=@($rows | Where-Object { $ids -contains [int]$_.IDProcess })
if($tree.Count -lt 2){ throw 'Missing WebView2 child counters' }
function Measure-MiB($column) {
    [math]::Round(($tree | Measure-Object -Property $column -Sum).Sum/1MB,1)
}
[PSCustomObject]@{
    processes=$tree.Count
    privateWS=(Measure-MiB WorkingSetPrivate)
    privateCommit=(Measure-MiB PrivateBytes)
    totalWS=(Measure-MiB WorkingSet)
    cpuTicks=($tree | Measure-Object -Property PercentProcessorTime -Sum).Sum
    clockTicks=[long]$tree[0].Timestamp_Sys100NS
    hostPrivateWS=[math]::Round(($tree | Where-Object { $_.IDProcess -eq $RootId }).WorkingSetPrivate/1MB,1)
} | ConvertTo-Json -Compress
