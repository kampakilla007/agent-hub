<#
.SYNOPSIS
    Identical Google Drive bootstrap for every Windows computer.

.DESCRIPTION
    1. Makes sure Google Drive for Desktop is installed.
    2. Makes sure sign-in has produced a local Drive folder.
    3. Installs the shared opencode plugins from this repo.
    4. Runs the canonical setup and verification.

    Run it after `git pull` (or ./sync.sh) so this repo is current.
#>
[CmdletBinding()]
param([string]$DriveRoot = '')

$ErrorActionPreference = 'Stop'
$hub = Join-Path $env:USERPROFILE 'agent-hub'
$main = Join-Path $hub 'scripts\google-drive-sync.ps1'

function Say { param($m) Write-Host "==> $m" -ForegroundColor Cyan }

if (-not (Test-Path -LiteralPath $main)) {
    throw "Shared script not found. Pull agent-hub first: git -C `"$hub`" pull"
}

# 1. Install Drive for Desktop if winget reports it missing.
if (Get-Command winget -ErrorAction SilentlyContinue) {
    $installed = winget list --id Google.GoogleDrive --exact --accept-source-agreements 2>&1 | Select-String 'Google Drive'
    if (-not $installed) {
        Say 'Installing Google Drive for Desktop...'
        winget install --id Google.GoogleDrive --exact --silent --accept-package-agreements --accept-source-agreements
    } else {
        Write-Host 'Google Drive for Desktop already installed.' -ForegroundColor Gray
    }
} else {
    Write-Host 'winget not available - install Drive for Desktop manually if needed.' -ForegroundColor Yellow
}

# 2. Confirm a signed-in Drive folder exists.
$candidates = @(
    (Join-Path $env:USERPROFILE 'Google Drive'),
    (Join-Path $env:USERPROFILE 'My Drive'),
    'G:\My Drive'
)
$candidates += (Get-ChildItem -Path $env:USERPROFILE -Directory -Filter 'Google Drive*' -ErrorAction SilentlyContinue).FullName
$root = if ($DriveRoot) { $DriveRoot } else { $candidates | Where-Object { Test-Path -LiteralPath $_ -PathType Container } | Select-Object -First 1 }
if (-not $root -or -not (Test-Path -LiteralPath $root -PathType Container)) {
    throw 'No signed-in Google Drive folder found. Sign in to Drive for Desktop (choose Mirror files), then re-run this script.'
}
Write-Host "Drive folder: $root" -ForegroundColor Green

# 3. Install the same plugins on every machine.
$pluginSource = Join-Path $hub 'plugins'
$pluginTarget = Join-Path $env:USERPROFILE '.config\opencode\plugins'
New-Item -ItemType Directory -Path $pluginTarget -Force | Out-Null
foreach ($name in @('agent-hub-sync.js', 'google-drive-sync.js')) {
    $src = Join-Path $pluginSource $name
    if (Test-Path -LiteralPath $src) {
        Copy-Item -LiteralPath $src -Destination (Join-Path $pluginTarget $name) -Force
        Write-Host "Installed plugin: $name" -ForegroundColor Gray
    }
}

# 4. Make every local agent load the shared AGENTS.md via global config.
$instructionInstaller = Join-Path $hub 'scripts\install-global-instructions.js'
if (Test-Path -LiteralPath $instructionInstaller) {
    $runner = (Get-Command node -ErrorAction SilentlyContinue).Source
    if (-not $runner) { $runner = (Get-Command bun -ErrorAction SilentlyContinue).Source }
    if ($runner) {
        Say 'Wiring global instructions to agent-hub/AGENTS.md'
        & $runner $instructionInstaller
    } else {
        Write-Host 'node/bun not found - add ~/agent-hub/AGENTS.md to ~/.config/opencode/opencode.jsonc manually.' -ForegroundColor Yellow
    }
}

# 5. Canonical setup + verification.
Say 'Running shared Drive setup'
& $main -Action setup -DriveRoot $root
Say 'Verifying'
& $main -Action verify
