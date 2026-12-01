<#
.SYNOPSIS
Sync the shared cloud hub and agent-hub repo on a Windows machine.

.EXAMPLE
powershell -ExecutionPolicy Bypass -File "$HOME\agent-hub\_hub\scripts\sync-hub.ps1"
powershell -ExecutionPolicy Bypass -File .\sync-hub.ps1 -DriveRoot "G:\My Drive"
#>
param(
    [string]$DriveRoot = (Join-Path $HOME "Google Drive"),
    [string]$HubRepo = (Join-Path $HOME "agent-hub")
)

$ErrorActionPreference = "Stop"
$projects = Join-Path $DriveRoot "Projects"
$hub = Join-Path $projects "_hub"

function Write-Info($msg) { Write-Host "[sync-hub] $msg" }

if (-not (Test-Path $projects)) {
    Write-Info "ERROR: Drive Projects folder not found at '$projects'."
    Write-Info "Sign in to Google Drive for Desktop, or pass -DriveRoot with the mounted path."
    Write-Info "No local copy was created."
    exit 2
}
if (-not (Test-Path $hub)) {
    Write-Info "ERROR: '$hub' missing. Run the bootstrap once to create it."
    exit 3
}

Write-Info "Drive root: $projects"

# 1) Update git repo
if (Test-Path (Join-Path $HubRepo ".git")) {
    Write-Info "Pulling agent-hub ..."
    git -C $HubRepo pull --ff-only
    if ($LASTEXITCODE -ne 0) { Write-Info "WARNING: git pull failed - resolve manually before continuing." }
} else {
    Write-Info "WARNING: no git repo at '$HubRepo'. Clone https://github.com/kampakilla007/agent-hub.git there."
}

# 2) Mirror cloud hub into local repo so every agent reads the same files
$dest = Join-Path $HubRepo "_hub"
New-Item -ItemType Directory -Path $dest -Force | Out-Null
Copy-Item -Path (Join-Path $hub "*") -Destination $dest -Recurse -Force
Write-Info "Copied cloud _hub -> $dest"

# 3) Write this machine's state file back to the cloud
$hostname = $env:COMPUTERNAME
$statePath = Join-Path $hub "state\$hostname.json"
$state = [ordered]@{
    hostname = $hostname
    os = "windows"
    user = $env:USERNAME
    lastSync = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
    driveRoot = $projects
    driveMounted = $true
    agentHubRepo = $HubRepo
    changedFiles = @()
    notes = "Updated by sync-hub.ps1"
}
$state | ConvertTo-Json -Depth 4 | Set-Content -Path $statePath -Encoding UTF8
Write-Info "Wrote state: $statePath"
Write-Info "DONE. Read _hub/AGENTS.md and _hub/manifest.json."
