<#
  Make ~/Projects identical on this Windows PC: clone/pull every project in projects.json,
  install the shared AGENTS.md / CLAUDE.md, point OpenCode and Claude at them, and register
  the 15-minute brain reporter (Task Scheduler).

    powershell -ExecutionPolicy Bypass -File "$HOME\Projects\agent-hub\workspace\setup-windows.ps1"          # plan only
    powershell -ExecutionPolicy Bypass -File "$HOME\Projects\agent-hub\workspace\setup-windows.ps1" -Apply   # do it

  Safe to re-run. Folders moved into ~/Projects keep a junction at their old path. Nothing is deleted.
  Works in Windows PowerShell 5.1 and PowerShell 7. No admin rights needed.
#>
param([switch]$Apply)
$ErrorActionPreference = 'Continue'

$Root  = if ($env:PROJECTS_ROOT) { $env:PROJECTS_ROOT } else { Join-Path $HOME 'Projects' }
$Here  = Split-Path -Parent $MyInvocation.MyCommand.Path
$Hub   = Split-Path -Parent $Here
$Stamp = Get-Date -Format 'yyyyMMdd-HHmmss'

function Act($msg) { if ($Apply) { Write-Host "  + $msg" } else { Write-Host "  would: $msg" } }

if ($Apply) { Write-Host '== Applying ==' } else { Write-Host '== Plan only (re-run with -Apply to make changes) ==' }
Write-Host "Workspace root: $Root"
if (-not (Test-Path $Root)) { Act "create $Root"; if ($Apply) { New-Item -ItemType Directory $Root | Out-Null } }

# --- agent-hub: make ~/Projects/agent-hub the real copy, junction at the old path ---
$HubDest = Join-Path $Root 'agent-hub'
if ($Hub -ne $HubDest -and -not (Test-Path $HubDest)) {
  Act "move $Hub -> $HubDest and leave a junction at $Hub"
  if ($Apply) {
    Move-Item $Hub $HubDest
    New-Item -ItemType Junction -Path $Hub -Target $HubDest | Out-Null
    $Hub = $HubDest; $Here = Join-Path $Hub 'workspace'
  }
}
$List = Get-Content (Join-Path $Here 'projects.json') -Raw | ConvertFrom-Json

# --- every project in the list ---
Write-Host "`nProjects:"
foreach ($p in $List.projects) {
  $dest = Join-Path $Root $p.name
  $old  = Join-Path $HOME $p.name
  if ($p.name -eq 'agent-hub') { Write-Host '- agent-hub: this repo (placed above)'; continue }
  if (Test-Path (Join-Path $dest '.git')) {
    Write-Host "- $($p.name): git repo present"
    Act "git -C $dest pull --ff-only"
    if ($Apply) { git -C $dest pull --ff-only --quiet; if ($LASTEXITCODE) { Write-Host '    ! pull failed - resolve by hand' } }
  } elseif (Test-Path $dest) {
    Write-Host "- $($p.name): present but NOT a git repo - create a repo, push it, add its remote to projects.json"
  } elseif ($p.remote) {
    Write-Host "- $($p.name): missing"
    Act "git clone $($p.remote) $dest"
    if ($Apply) { git clone --quiet $p.remote $dest; if ($LASTEXITCODE) { Write-Host '    ! clone failed (SSH key / Tailscale?)' } }
  } elseif ((Test-Path $old) -and -not ((Get-Item $old).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    Write-Host "- $($p.name): found at ~\$($p.name) (no remote yet)"
    Act "move ~\$($p.name) -> $dest and leave a junction"
    if ($Apply) { Move-Item $old $dest; New-Item -ItemType Junction -Path $old -Target $dest | Out-Null }
  } else {
    Write-Host "- $($p.name): not on this machine and no remote yet - skipped"
  }
}

# --- shared instructions (copied: file symlinks need admin on Windows; refreshed every run) ---
Write-Host "`nInstructions:"
foreach ($f in 'AGENTS.md','CLAUDE.md') {
  $src = Join-Path $Here $f; $dst = Join-Path $Root $f
  if ((Test-Path $dst) -and ((Get-FileHash $dst).Hash -ne (Get-FileHash $src).Hash) -and -not (Select-String -Path $dst -Pattern 'agent-hub/workspace' -Quiet)) {
    Act "keep your $dst as $f.bak-$Stamp"
    if ($Apply) { Move-Item $dst "$dst.bak-$Stamp" }
  }
  Act "copy agent-hub\workspace\$f -> $dst"
  if ($Apply) { Copy-Item $src $dst -Force }
}

# OpenCode global rules
$OC = Join-Path $HOME '.config\opencode\AGENTS.md'
Act "copy AGENTS.md -> $OC"
if ($Apply) {
  New-Item -ItemType Directory (Split-Path $OC) -Force | Out-Null
  if ((Test-Path $OC) -and -not (Select-String -Path $OC -Pattern 'shared workspace rules' -Quiet)) { Move-Item $OC "$OC.bak-$Stamp" }
  Copy-Item (Join-Path $Here 'AGENTS.md') $OC -Force
}

# Claude global memory: add one import line, keep the rest
$CL = Join-Path $HOME '.claude\CLAUDE.md'
if (-not ((Test-Path $CL) -and (Select-String -Path $CL -Pattern '^@~/Projects/AGENTS.md' -Quiet))) {
  Act "add '@~/Projects/AGENTS.md' to $CL"
  if ($Apply) {
    New-Item -ItemType Directory (Split-Path $CL) -Force | Out-Null
    Add-Content -Path $CL -Value "`n# Shared JSF workspace rules`n@~/Projects/AGENTS.md"
  }
}

# --- brain reporter (Task Scheduler, every 15 min, only while logged on) ---
Write-Host "`nBrain reporter:"
$Rep = Join-Path $Root 'agent-hub\workspace\reporter\report.ps1'
Act "register scheduled task 'JSF Ops Reporter' -> $Rep every 15 min"
if ($Apply) {
  $action  = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Rep`""
  $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 15)
  $set     = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 5)
  Register-ScheduledTask -TaskName 'JSF Ops Reporter' -Action $action -Trigger $trigger -Settings $set -Force | Out-Null
  Write-Host '  reporter registered'
}

Write-Host "`nDone. Test the reporter by hand with: powershell -ExecutionPolicy Bypass -File `"$Rep`""
