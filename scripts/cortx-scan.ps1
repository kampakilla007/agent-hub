# CORTX project scanner (Windows)
# Finds git repos and project folders under your home directory and reports
# them to the JSF OPS dashboard, which files each one into the Obsidian vault
# (10 Projects/<name>/_hub.md) and writes a scan record under 30 Infrastructure.
#
# Usage:
#   irm http://100.104.79.55:8088/api/cortx/scan-script?os=windows -OutFile "$env:TEMP\cortx-scan.ps1"
#   & "$env:TEMP\cortx-scan.ps1"
#
# Options:
#   -Root C:\Users\you\code   -MaxDepth 5   -DryRun
#   -OpsUrl http://100.104.79.55:8088   -Token <ingest token>
#
# The ingest token is looked up in -Token, then $env:CORTX_TOKEN, then
# %LOCALAPPDATA%\cortx\token (chmod-style restricted). The server rejects scans
# without it.

[CmdletBinding()]
param(
  [string]$OpsUrl = 'http://100.104.79.55:8088',
  [string]$Root = $env:USERPROFILE,
  [int]$MaxDepth = 4,
  [string]$Token = $env:CORTX_TOKEN,
  [switch]$DryRun
)

$ErrorActionPreference = 'SilentlyContinue'
$HostName = if ($env:COMPUTERNAME) { $env:COMPUTERNAME.ToLower() } else { 'windows' }

# Ingest token: -Token, then $env:CORTX_TOKEN, then %LOCALAPPDATA%\cortx\token.
if (-not $Token) {
  $tf = Join-Path $env:LOCALAPPDATA 'cortx\token'
  if (Test-Path -LiteralPath $tf) { $Token = (Get-Content -LiteralPath $tf -Raw).Trim() }
}

$SkipNames = @(
  'node_modules', 'bower_components', 'AppData', 'Windows', 'Program Files', 'Program Files (x86)',
  'ProgramData', '$Recycle.Bin', 'System Volume Information', '.cache', '.npm', '.nuget', '.gradle',
  '.m2', '.cargo', '.rustup', '.vscode', '.cursor', '.ollama', '.docker', '.ssh', '.git',
  'dist', 'build', 'target', 'obj', 'out', '.next', '.nuxt', '.venv', 'venv', 'env',
  'Library', 'Movies', 'Music', 'Pictures', 'Videos', 'Downloads', '.Trash'
)
$ProjectMarkers = @(
  'README.md', 'README.txt', 'package.json', 'pyproject.toml', 'Cargo.toml', 'go.mod',
  'composer.json', 'Gemfile', 'requirements.txt', 'docker-compose.yml', 'docker-compose.yaml'
)
$GitExtensions = @('.sln', '.blend', '.3mf', '.ino', '.kicad_pro')

function Get-GitInfo([string]$dir) {
  $gitPath = Join-Path $dir '.git'
  if (-not (Test-Path -LiteralPath $gitPath)) { return $null }
  $branch = ''
  $remote = ''
  $head = Join-Path $gitPath 'HEAD'
  if (Test-Path -LiteralPath $head) {
    $h = Get-Content -LiteralPath $head -TotalCount 1
    if ($h -match '^ref:\s*refs/heads/(.+)$') { $branch = $Matches[1] }
  }
  $cfg = Join-Path $gitPath 'config'
  if (Test-Path -LiteralPath $cfg) {
    $line = (Get-Content -LiteralPath $cfg | Select-String -Pattern '^\s*url\s*=\s*(.+)$' | Select-Object -First 1)
    if ($line) { $remote = $line.Matches[0].Groups[1].Value.Trim() }
  }
  $remote = $remote -replace '(?i)(https?://)[^/@]+@', '$1'
  return [pscustomobject]@{ branch = $branch; remote = $remote }
}

function Test-ProjectFolder([string]$dir) {
  foreach ($m in $ProjectMarkers) { if (Test-Path -LiteralPath (Join-Path $dir $m)) { return $true } }
  foreach ($ext in $GitExtensions) {
    if (Get-ChildItem -LiteralPath $dir -Filter "*$ext" -File -ErrorAction SilentlyContinue | Select-Object -First 1) { return $true }
  }
  return $false
}

$found = New-Object System.Collections.Generic.List[object]
$seen = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::OrdinalIgnoreCase)

function Scan([string]$dir, [int]$depth) {
  if ($depth -gt $MaxDepth) { return }
  if ($found.Count -ge 400) { return }
  $git = Get-GitInfo $dir
  if ($git) {
    $name = Split-Path -Leaf $dir
    if ($seen.Add($dir)) {
      $found.Add([pscustomobject]@{ name = $name; path = $dir; kind = 'git'; branch = $git.branch; remote = $git.remote })
    }
    return   # don't descend into a repo; its subfolders are not separate projects
  }
  if ($depth -ge 1 -and (Test-ProjectFolder $dir)) {
    $name = Split-Path -Leaf $dir
    if ($seen.Add($dir)) { $found.Add([pscustomobject]@{ name = $name; path = $dir; kind = 'folder'; branch = ''; remote = '' }) }
  }
  foreach ($child in Get-ChildItem -LiteralPath $dir -Directory -Force -ErrorAction SilentlyContinue) {
    if ($SkipNames -contains $child.Name) { continue }
    if (($child.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { continue }
    if ($child.Name.StartsWith('.')) { continue }
    Scan $child.FullName ($depth + 1)
  }
}

Write-Host "CORTX scan: $Root (depth $MaxDepth)" -ForegroundColor Cyan
Scan $Root 0
Write-Host ("Found {0} project(s)." -f $found.Count) -ForegroundColor Cyan
$found | Sort-Object name | ForEach-Object { Write-Host ("  [{0}] {1}  {2}" -f $_.kind, $_.name, $_.path) }

if ($DryRun) { Write-Host 'Dry run - nothing sent.' -ForegroundColor Yellow; return }
if ($found.Count -eq 0) { Write-Host 'Nothing to send.' -ForegroundColor Yellow; return }

$payload = @{
  host     = $HostName
  platform = "windows $([Environment]::OSVersion.Version)"
  projects = @($found | Sort-Object name)
} | ConvertTo-Json -Depth 6 -Compress

$headers = @{ 'Content-Type' = 'application/json' }
if ($Token) { $headers['x-cortx-token'] = $Token }

try {
  $r = Invoke-RestMethod -Uri "$($OpsUrl.TrimEnd('/'))/api/cortx/ingest" -Method Post -Headers $headers -Body ([Text.Encoding]::UTF8.GetBytes($payload)) -TimeoutSec 60
  Write-Host ("Sent to CORTX: {0} scanned, {1} new hubs, {2} updated." -f $r.scanned, $r.created, $r.updated) -ForegroundColor Green
  if ($r.skipped -and $r.skipped.Count) { Write-Host ("Skipped: {0}" -f ($r.skipped -join ', ')) -ForegroundColor Yellow }
} catch {
  Write-Host ("Could not reach CORTX at $OpsUrl - {0}" -f $_.Exception.Message) -ForegroundColor Red
  exit 1
}
