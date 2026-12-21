param([switch]$Check)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $root
$launcher = Join-Path $root 'start-background.vbs'
$next = Join-Path $root 'node_modules\next\dist\bin\next'
$backup = Join-Path $root '.next-update-backup'
$lock = New-Object System.Threading.Mutex($false, 'Local\AyerApexAdminUpdate')

function Get-AyerApexServer {
    $listeners = @(Get-NetTCPConnection -State Listen | Where-Object LocalPort -eq 3000 |
        Select-Object -ExpandProperty OwningProcess -Unique)
    if (!$listeners.Count) { return }
    if ($listeners.Count -ne 1) { throw 'Multiple processes use port 3000.' }
    $process = Get-Process -Id $listeners[0]
    $null = $process.Handle
    $info = Get-CimInstance Win32_Process -Filter "ProcessId=$($process.Id)"
    if ($info.Name -ne 'node.exe' -or
        $info.CommandLine -notmatch '^\s*"?[^"]*?node(?:\.exe)?"?\s+"([^"]+)"\s+start\s+--port\s+3000\s*$' -or
        [IO.Path]::GetFullPath($Matches[1]) -ne $next) {
        throw 'Port 3000 is occupied by an unrecognized process. Nothing was stopped.'
    }
    return $process
}

function Start-AyerApexServer {
    Write-Host 'Starting Ayer Apex in the background...'
    Start-Process wscript.exe -ArgumentList "//B //Nologo ""$launcher""" -WindowStyle Hidden
    $timer = [Diagnostics.Stopwatch]::StartNew()
    while ($timer.Elapsed.TotalSeconds -lt 45) {
        Start-Sleep -Seconds 1
        try {
            $response = Invoke-WebRequest 'http://localhost:3000/' -UseBasicParsing -TimeoutSec 3
        } catch {
            Write-Host "Waiting for localhost:3000 ($([int]$timer.Elapsed.TotalSeconds)s)..."
            continue
        }
        if ($response.StatusCode -eq 200 -and (Get-AyerApexServer)) {
            Write-Host 'Ayer Apex is ready at http://localhost:3000/'
            return
        }
    }
    throw 'Server did not respond successfully. Check background-server.log.'
}

function Copy-AyerApexBuild($sourcePath, $destinationPath) {
    & robocopy.exe $sourcePath $destinationPath /E /XJ /R:2 /W:1 /NFL /NDL /NP /NJH /XD "$root\.next\cache"
    if ($LASTEXITCODE -ge 8) { throw "Build copy failed (robocopy $LASTEXITCODE)." }
}

function Remove-AyerApexOldEngines($engine) {
    # Windows may let us rename a loaded DLL but deny deletion until later.
    # Retry only backups created by this updater, once a replacement exists.
    Get-ChildItem -LiteralPath (Split-Path $engine) -File -Filter 'query_engine-windows.dll.node.update-*' |
        Where-Object { $_.Name -match '^query_engine-windows\.dll\.node\.update-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' } |
        ForEach-Object {
            $file = $_.FullName
            try { Remove-Item -LiteralPath $file -Force -ErrorAction Stop }
            catch { Write-Warning "Could not remove $file. Cleanup will retry on the next update." }
        }
}

function Build-AyerApex {
    $engine = Join-Path $root 'node_modules\.prisma\client\query_engine-windows.dll.node'
    $previous = "$engine.update-$([guid]::NewGuid())"
    # Prisma replaces this DLL by rename. Windows can still have the old
    # image mapped after the listener exits, so give Prisma a vacant path.
    if (Test-Path -LiteralPath $engine) {
        for ($attempt = 0; ; $attempt++) {
            try {
                [IO.File]::Move($engine, $previous)
                break
            } catch [System.IO.IOException], [System.UnauthorizedAccessException] {
                if ($attempt -ge 30) {
                    throw "Cannot move the Prisma engine. Close other apps using $engine and retry. $($_.Exception.Message)"
                }
                if (!$attempt) { Write-Host 'Waiting for Windows to release the Prisma engine...' }
                Start-Sleep -Milliseconds 500
            }
        }
    }
    try {
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0 -or !(Test-Path '.next\BUILD_ID')) { throw 'Build failed.' }
    } finally {
        if (Test-Path -LiteralPath $engine) {
            Remove-AyerApexOldEngines $engine
        } elseif (Test-Path -LiteralPath $previous) {
            [IO.File]::Move($previous, $engine)
        }
    }
}

if (!$lock.WaitOne(0)) { throw 'An update is already running.' }
try {
    foreach ($file in @($launcher, $next, 'package.json')) {
        if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing $file" }
    }
    $null = Get-Command npm.cmd, node.exe, wscript.exe, robocopy.exe
    if (Test-Path -LiteralPath $backup) { throw "Previous backup exists. Check $backup before updating." }
    $env:NEXT_BUILD_DIR = '.next'
    $server = Get-AyerApexServer
    if ($server) { Write-Host "Ayer Apex server PID $($server.Id)" }
    else { Write-Host 'Port 3000 is free.' }
    if ($Check) { Write-Host 'Checks passed. No changes made.'; return }

    $saved = $false
    if (Test-Path '.next\BUILD_ID') {
        Write-Host 'Backing up current build before stopping the server...'
        Copy-AyerApexBuild "$root\.next" $backup
        if (!(Test-Path "$backup\BUILD_ID")) { throw 'Backup incomplete.' }
        $saved = $true
    }
    if ($server) {
        Write-Host 'Stopping Ayer Apex...'
        $server.Kill()
        if (!$server.WaitForExit(15000)) { throw 'Server did not stop.' }
    }
    try {
        Write-Host 'Building Ayer Apex...'
        Build-AyerApex
    } catch {
        $failure = $_
        Write-Host "Update failed: $failure"
        if ($saved) {
            Copy-AyerApexBuild $backup "$root\.next"
            Write-Host 'Previous build restored.'
        }
        if ($server -and (Test-Path '.next\BUILD_ID')) { Start-AyerApexServer }
        if ($saved) { Remove-Item -LiteralPath $backup -Recurse -Force }
        throw $failure
    }
    Start-AyerApexServer
    if ($saved) { Remove-Item -LiteralPath $backup -Recurse -Force }
    Write-Host 'Update complete.'
} finally {
    $lock.ReleaseMutex()
    $lock.Dispose()
}
