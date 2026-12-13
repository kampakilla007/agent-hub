<#
.SYNOPSIS
    One shared Google Drive save/sync process for every opencode agent.

.DESCRIPTION
    Google Drive is the source of truth. Project folders are moved into
    <DriveRoot>\Projects and the old paths are replaced with directory
    junctions, so anything that still points at the old paths keeps working
    while every write lands directly in Google Drive.

    Git sync (agent-hub-sync.js) stays in place. This script adds the Drive
    side of the process; it does not replace git pull/push.

.EXAMPLE
    .\scripts\google-drive-sync.ps1 -Action setup
    .\scripts\google-drive-sync.ps1 -Action save
    .\scripts\google-drive-sync.ps1 -Action verify
#>
[CmdletBinding()]
param(
    [ValidateSet('setup', 'save', 'pull', 'status', 'verify')]
    [string]$Action = 'save',
    [string]$DriveRoot = '',
    [switch]$Force,
    [switch]$NoGit
)

$ErrorActionPreference = 'Stop'

$HUB = Join-Path $env:USERPROFILE 'agent-hub'
$LOCAL_PROJECTS_ROOT = Join-Path $env:USERPROFILE 'Documents\Default Project'
$CONFIG = Join-Path $HUB 'google-drive.config.json'
$PROJECTS_FOLDER = 'Projects'

# Order matters: agent-hub is moved last so $CONFIG stays valid during setup.
$PROJECT_NAMES = @(
    'blender-print-assistant',
    'CiscoStudy',
    'consolidation',
    'drone-mapper',
    'model-bench',
    'netops-hub',
    'poly-strata',
    'typing-practice',
    'agent-hub'
)

$PROJECT_SOURCES = @{
    'blender-print-assistant' = Join-Path $LOCAL_PROJECTS_ROOT 'blender-print-assistant'
    'CiscoStudy'      = Join-Path $LOCAL_PROJECTS_ROOT 'CiscoStudy'
    'consolidation'   = Join-Path $LOCAL_PROJECTS_ROOT 'consolidation'
    'drone-mapper'    = Join-Path $LOCAL_PROJECTS_ROOT 'drone-mapper'
    'model-bench'     = Join-Path $LOCAL_PROJECTS_ROOT 'model-bench'
    'netops-hub'      = Join-Path $LOCAL_PROJECTS_ROOT 'netops-hub'
    'poly-strata'     = Join-Path $LOCAL_PROJECTS_ROOT 'poly-strata'
    'typing-practice' = Join-Path $LOCAL_PROJECTS_ROOT 'typing-practice'
    'agent-hub'       = $HUB
}

function Write-Step { param([string]$Message) Write-Host "==> $Message" -ForegroundColor Cyan }
function Write-Ok    { param([string]$Message) Write-Host "OK   $Message" -ForegroundColor Green }
function Write-Warn  { param([string]$Message) Write-Host "WARN $Message" -ForegroundColor Yellow }
function Write-Bad   { param([string]$Message) Write-Host "FAIL $Message" -ForegroundColor Red }

function Test-IsJunction {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { return $false }
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
    if (-not $item) { return $false }
    return (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0)
}

function Resolve-DriveRoot {
    param([string]$Explicit)

    $candidates = [System.Collections.Generic.List[string]]::new()

    if ($Explicit) { $candidates.Add($Explicit) }
    if ($env:GOOGLE_DRIVE_ROOT) { $candidates.Add($env:GOOGLE_DRIVE_ROOT) }

    if (Test-Path -LiteralPath $CONFIG) {
        try {
            $cfg = Get-Content -LiteralPath $CONFIG -Raw | ConvertFrom-Json
            if ($cfg.driveRoot) { $candidates.Add($cfg.driveRoot) }
        } catch { }
    }

    $candidates.Add((Join-Path $env:USERPROFILE 'Google Drive'))
    foreach ($d in (Get-ChildItem -Path $env:USERPROFILE -Directory -Filter 'Google Drive*' -ErrorAction SilentlyContinue)) {
        $candidates.Add($d.FullName)
    }
    foreach ($d in (Get-ChildItem -Path $env:USERPROFILE -Directory -Filter 'My Drive*' -ErrorAction SilentlyContinue)) {
        $candidates.Add($d.FullName)
    }
    foreach ($drive in (Get-PSDrive -PSProvider FileSystem -ErrorAction SilentlyContinue)) {
        $candidates.Add((Join-Path $drive.Root 'My Drive'))
        $candidates.Add((Join-Path $drive.Root 'Google Drive'))
    }

    foreach ($candidate in $candidates) {
        if ([string]::IsNullOrWhiteSpace($candidate)) { continue }
        if (Test-Path -LiteralPath $candidate -PathType Container) {
            return (Resolve-Path -LiteralPath $candidate).ProviderPath.TrimEnd('\')
        }
    }
    return $null
}

function Get-ProjectsFolder {
    param([string]$Root)
    return (Join-Path $Root $PROJECTS_FOLDER)
}

function Write-Config {
    param([string]$Root)
    # Keep the variable name distinct from $CONFIG: PowerShell is case-insensitive,
    # so a local $config silently shadowed the config path and Out-File wrote a
    # file named "System.Collections.Specialized.OrderedDictionary" instead.
    $newConfig = [ordered]@{
        driveRoot        = $Root
        projectsFolder   = $PROJECTS_FOLDER
        storageMode      = 'source-of-truth'
        projects         = $PROJECT_NAMES
        lastConfiguredAt = (Get-Date).ToString('o')
    }
    $newConfig | ConvertTo-Json -Depth 5 | Out-File -LiteralPath $script:CONFIG -Encoding UTF8
}

function New-DirectoryJunction {
    param([string]$Link, [string]$Target)
    if (Test-IsJunction -Path $Link) { return $true }
    try {
        New-Item -ItemType Junction -Path $Link -Target $Target -ErrorAction Stop | Out-Null
        return $true
    } catch {
        & cmd.exe /c mklink /J "`"$Link`"" "`"$Target`"" | Out-Null
        return (Test-IsJunction -Path $Link)
    }
}

function Move-Folder {
    param([string]$Source, [string]$Destination)
    # robocopy /MOVE handles the 7,000+ small files in poly-strata and works
    # across volumes if Drive is mounted as a drive letter instead of a folder.
    & robocopy.exe $Source $Destination /E /MOVE /NFL /NDL /NJH /NJS /NC /NS /R:2 /W:2 | Out-Null
    $code = $LASTEXITCODE
    if ($code -ge 8) { throw "robocopy failed with exit code $code while moving $Source" }
    if (Test-Path -LiteralPath $Source) {
        # robocopy /MOVE leaves empty source directories behind.
        Remove-Item -LiteralPath $Source -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Invoke-Setup {
    Write-Step 'Configuring Google Drive as the source of truth for all projects'

    $root = Resolve-DriveRoot -Explicit $DriveRoot
    if (-not $root) {
        throw "Google Drive folder not found. Sign in to Drive for Desktop first, or re-run with -DriveRoot '$(Join-Path $env:USERPROFILE 'Google Drive')'."
    }
    if (-not (Test-Path -LiteralPath $root -PathType Container)) {
        New-Item -ItemType Directory -Path $root -Force | Out-Null
    }
    $projectsDir = Get-ProjectsFolder -Root $root
    New-Item -ItemType Directory -Path $projectsDir -Force | Out-Null
    Write-Ok "Drive root: $root"
    Write-Ok "Projects live in: $projectsDir"

    # Write config before moving agent-hub so the file travels with the repo.
    Write-Config -Root $root

    $moved = 0
    $linked = 0
    foreach ($name in $PROJECT_NAMES) {
        $old = $PROJECT_SOURCES[$name]
        $new = Join-Path $projectsDir $name

        if (Test-IsJunction -Path $old) {
            Write-Ok "$name already redirected to Drive"
            $linked++
            continue
        }
        if (-not (Test-Path -LiteralPath $old -PathType Container)) {
            Write-Warn "$name source missing, skipped: $old"
            continue
        }
        if (Test-Path -LiteralPath $new) {
            if (-not $Force) {
                Write-Warn "$name destination already exists, skipped: $new (use -Force to replace)"
                continue
            }
            Remove-Item -LiteralPath $new -Recurse -Force
        }

        Write-Step "Moving $name to Drive"
        Move-Folder -Source $old -Destination $new
        if (-not (New-DirectoryJunction -Link $old -Target $new)) {
            throw "Could not create junction at $old -> $new"
        }
        Write-Ok "$name -> $new"
        $moved++
        $linked++
    }

    Write-Host ''
    Write-Ok "Setup complete: $moved moved, $linked paths now point into Google Drive"
    Write-Host 'The old paths still work via junctions; every write now lands in Drive.' -ForegroundColor Gray
}

function Test-DriveReady {
    $root = Resolve-DriveRoot
    if (-not $root) {
        Write-Bad 'Google Drive folder not found (sign in to Drive for Desktop?)'
        return $null
    }
    $projectsDir = Get-ProjectsFolder -Root $root
    if (-not (Test-Path -LiteralPath $projectsDir -PathType Container)) {
        Write-Bad "Projects folder missing in Drive: $projectsDir"
        return $null
    }
    $driveProcess = Get-Process -Name 'GoogleDriveFS', 'GoogleDrive', 'DriveFS' -ErrorAction SilentlyContinue
    if (-not $driveProcess) {
        Write-Warn 'Drive for Desktop does not appear to be running'
    }
    return $root
}

function Invoke-Save {
    Write-Step 'Saving all projects to Google Drive'
    $root = Test-DriveReady
    if (-not $root) { throw 'Drive is not ready; nothing was saved.' }

    $projectsDir = Get-ProjectsFolder -Root $root
    $ok = 0
    $bad = 0
    foreach ($name in $PROJECT_NAMES) {
        $old = $PROJECT_SOURCES[$name]
        $target = Join-Path $projectsDir $name
        if (-not (Test-Path -LiteralPath $target -PathType Container)) {
            Write-Bad "$name is missing from Drive: $target"
            $bad++
            continue
        }
        if ((Test-Path -LiteralPath $old) -and -not (Test-IsJunction -Path $old)) {
            Write-Warn "$name exists locally but is not redirected to Drive: $old"
            $bad++
            continue
        }
        Write-Ok "$name is Drive-backed"
        $ok++
    }

    Write-Host ''
    if ($bad -eq 0) {
        Write-Ok "All $ok projects are saved in Google Drive at $projectsDir"
    } else {
        Write-Warn "$ok Drive-backed, $bad need attention. Run -Action setup to repair links."
    }
}

function Invoke-Pull {
    if ($NoGit) { Write-Host 'Git pull skipped (-NoGit).' -ForegroundColor Gray; return }
    Write-Step 'Pulling shared agent instructions from agent-hub'
    & git -C $HUB pull --ff-only
    if ($LASTEXITCODE -ne 0) { Write-Warn "git pull failed (exit $LASTEXITCODE) - check Tailscale/network" }
    else { Write-Ok 'agent-hub is up to date' }
}

function Invoke-Status {
    $root = Resolve-DriveRoot
    Write-Host ''
    Write-Host 'Google Drive project status' -ForegroundColor Cyan
    Write-Host ('=' * 60) -ForegroundColor Cyan
    if (-not $root) { Write-Bad 'Drive root not found'; return }
    Write-Host "Drive root:    $root"
    Write-Host "Projects dir:  $(Get-ProjectsFolder -Root $root)"
    Write-Host "Config:        $CONFIG"
    Write-Host ''
    foreach ($name in $PROJECT_NAMES) {
        $old = $PROJECT_SOURCES[$name]
        $linked = Test-IsJunction -Path $old
        $exists = Test-Path -LiteralPath (Join-Path (Get-ProjectsFolder -Root $root) $name) -PathType Container
        $state = if ($linked -and $exists) { 'Drive-backed' } elseif ($exists) { 'In Drive, old path not linked' } else { 'MISSING' }
        Write-Host ("  {0,-18} {1}" -f $name, $state)
    }
}

function Invoke-Verify {
    $failures = 0
    Write-Step 'Verifying the shared Google Drive process'

    $root = Test-DriveReady
    if (-not $root) { $failures++ }

    if (-not (Test-Path -LiteralPath $CONFIG)) {
        Write-Bad "Config missing: $CONFIG"
        $failures++
    } else {
        try {
            $cfg = Get-Content -LiteralPath $CONFIG -Raw | ConvertFrom-Json
            Write-Ok 'Config is valid JSON'
        } catch {
            Write-Bad "Config is invalid JSON: $($_.Exception.Message)"
            $failures++
        }
    }

    $scriptPath = Join-Path $HUB 'scripts\google-drive-sync.ps1'
    if (Test-Path -LiteralPath $scriptPath) { Write-Ok 'Shared script present in agent-hub' }
    else { Write-Bad "Shared script missing: $scriptPath"; $failures++ }

    $pluginPath = Join-Path $env:USERPROFILE '.config\opencode\plugins\google-drive-sync.js'
    if (Test-Path -LiteralPath $pluginPath) { Write-Ok 'opencode plugin installed' }
    else { Write-Bad "opencode plugin missing: $pluginPath"; $failures++ }

    $instructions = Join-Path $HUB 'AGENTS.md'
    if ((Test-Path -LiteralPath $instructions) -and ((Get-Content -LiteralPath $instructions -Raw) -match 'Google Drive')) {
        Write-Ok 'AGENTS.md documents the Drive save process'
    } else {
        Write-Bad 'AGENTS.md does not document the Drive save process'
        $failures++
    }

    Write-Host ''
    if ($failures -eq 0) { Write-Ok 'VERIFY PASSED - all agents use the same Google Drive process' }
    else { Write-Bad "VERIFY FAILED - $failures issue(s) found" }
}

# Running setup from inside agent-hub would move the script out from under
# itself. Re-launch from a temporary copy in that case.
if ($Action -eq 'setup') {
    $self = $MyInvocation.MyCommand.Path
    if ($self) {
        $resolvedSelf = (Resolve-Path -LiteralPath $self -ErrorAction SilentlyContinue).ProviderPath
        if ($resolvedSelf -and $resolvedSelf.StartsWith($HUB, [StringComparison]::OrdinalIgnoreCase)) {
            $tempScript = Join-Path $env:TEMP 'google-drive-sync-setup.ps1'
            Copy-Item -LiteralPath $resolvedSelf -Destination $tempScript -Force
            try {
                & $tempScript -Action setup -DriveRoot $DriveRoot -Force:$Force -NoGit:$NoGit
                exit 0
            } catch {
                Write-Error $_
                exit 1
            }
        }
    }
}

switch ($Action) {
    'setup'  { Invoke-Setup }
    'save'   { Invoke-Save }
    'pull'   { Invoke-Pull }
    'status' { Invoke-Status }
    'verify' { Invoke-Verify }
}
