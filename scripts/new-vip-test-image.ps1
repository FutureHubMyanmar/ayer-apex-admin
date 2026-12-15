[CmdletBinding()]
param(
    [string]$ImagePath,
    [string]$TestFolder
)

$ErrorActionPreference = 'Stop'
if (!$ImagePath) { $ImagePath = Join-Path $PSScriptRoot '../public/ayar-apex-emblem.jpg' }
if (!$TestFolder) { $TestFolder = Join-Path $PSScriptRoot '../.local/ztech-test/VIP' }
$source = Get-Item -LiteralPath $ImagePath
$reader = $source.OpenRead()
try {
    if ($reader.ReadByte() -ne 255 -or $reader.ReadByte() -ne 216 -or $reader.ReadByte() -ne 255) {
        throw "Choose a JPEG image: $ImagePath"
    }
} finally {
    $reader.Dispose()
}

$folder = [System.IO.Directory]::CreateDirectory($TestFolder)
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss_fff'
$suffix = [guid]::NewGuid().ToString('N').Substring(0, 8)
$target = Join-Path $folder.FullName "TestVisitor_CH1_${stamp}_${suffix}.jpg"
$pending = "$target.partial"
try {
    [System.IO.File]::Copy($source.FullName, $pending)
    [System.IO.File]::SetLastWriteTimeUtc($pending, [DateTime]::UtcNow)
    [System.IO.File]::Move($pending, $target)
} finally {
    if (Test-Path -LiteralPath $pending) { Remove-Item -LiteralPath $pending }
}
Write-Output $target
