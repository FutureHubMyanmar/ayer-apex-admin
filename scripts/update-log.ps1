param([switch]$Check)
$ErrorActionPreference = 'Stop'
$log = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Ayer-Apex-Update.log'
$mode = if ($Check) { 'Check' } else { 'Update' }
Write-Host "Log file: $log"
$result = 1
& {
    "===== $mode started $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ====="
    $command = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "scripts\update-app.ps1"'
    if ($Check) { $command += ' -Check' }
    & cmd.exe /d /c "$command 2>&1"
    $script:result = $LASTEXITCODE
    $status = if ($script:result -eq 0) { 'SUCCESS' } else { 'FAILED' }
    "===== $mode $status $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ====="
    ''
} | ForEach-Object {
    Add-Content -LiteralPath $log -Value $_ -Encoding UTF8
    Write-Host $_
}
exit $result
