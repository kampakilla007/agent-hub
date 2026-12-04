<#
.SYNOPSIS
    Samples Google Drive upload progress and writes a small status file used
    by the background automation that notifies the user when the upload ends.

.NOTES
    mirror_sqlite.db.queued_uploads is a historical log, not a live queue: its
    count keeps growing while files are indexed. The reliable signal is the
    .tmp.driveupload staging folder emptying plus zero pending uploads.
#>
$ErrorActionPreference = 'Stop'

$statusDir = Join-Path $env:TEMP 'opencode'
$statusFile = Join-Path $statusDir 'drive-upload-status.json'
if (-not (Test-Path -LiteralPath $statusDir)) {
    New-Item -ItemType Directory -Path $statusDir -Force | Out-Null
}

$staging = Join-Path $env:USERPROFILE 'Downloads\.tmp.driveupload'
$stagingFiles = @()
if (Test-Path -LiteralPath $staging -PathType Container) {
    $stagingFiles = @(Get-ChildItem -LiteralPath $staging -File -Recurse -ErrorAction SilentlyContinue)
}
$stagingCount = $stagingFiles.Count
$stagingBytes = [int64](($stagingFiles | Measure-Object -Property Length -Sum).Sum)

$pending = -1
$queued = -1
$base = Join-Path $env:LOCALAPPDATA 'Google\DriveFS'
$db = $null
if (Test-Path -LiteralPath $base) {
    $db = Get-ChildItem -LiteralPath $base -Directory -ErrorAction SilentlyContinue |
        ForEach-Object { Join-Path $_.FullName 'mirror_sqlite.db' } |
        Where-Object { Test-Path -LiteralPath $_ } |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 1
}

if ($db) {
    $py = (Get-Command python -ErrorAction SilentlyContinue).Source
    if (-not $py) { $py = 'C:\Program Files\Python314\python.exe' }
    $snippet = @'
import sqlite3, sys
con = sqlite3.connect("file:" + sys.argv[1].replace("\\", "/") + "?mode=ro", uri=True)
print(con.execute("select count(*) from pending_uploads").fetchone()[0])
print(con.execute("select count(*) from queued_uploads").fetchone()[0])
con.close()
'@
    try {
        $values = @($snippet | & $py - $db)
        if ($values.Count -ge 2 -and $values[0] -match '^\d+$' -and $values[1] -match '^\d+$') {
            $pending = [int]$values[0]
            $queued = [int]$values[1]
        }
    } catch {
        $pending = -1
        $queued = -1
    }
}

# Drive's queue count rises and falls as it re-scans, but it eventually drains.
# Treat either a drained queue or an emptied staging folder as completion.
$done = ($queued -eq 0) -or (($stagingCount -eq 0) -and ($pending -eq 0))

$result = [ordered]@{
    stagingFiles = $stagingCount
    stagingBytes = $stagingBytes
    pending      = $pending
    queued       = $queued
    done         = $done
    checkedAt    = (Get-Date).ToString('o')
}
$result | ConvertTo-Json -Compress | Out-File -LiteralPath $statusFile -Encoding UTF8
