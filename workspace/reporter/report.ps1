<#
  Brain reporter for Windows. Collects this PC's stats and the git status of every project in
  ~/Projects, writes JSON, and pushes it to the VPS at /opt/ops/data/devices/<label>.json.

  Env overrides: OPS_LABEL (default: lowercase computer name, e.g. aw-pc2025)
                 OPS_SSH   (default: vps  -> your ~/.ssh/config alias for root@100.104.79.55)
                 PROJECTS_ROOT (default: ~/Projects)
                 OPS_NO_PUSH=1 to only write the file.
  No secrets are collected. Exits 0 even when the VPS is unreachable.
#>
$ErrorActionPreference = 'SilentlyContinue'
$Root  = if ($env:PROJECTS_ROOT) { $env:PROJECTS_ROOT } else { Join-Path $HOME 'Projects' }
$Label = if ($env:OPS_LABEL) { $env:OPS_LABEL } else { $env:COMPUTERNAME }
$Label = ($Label.ToLower() -replace ' ', '-') -replace '[^a-z0-9._-]', ''
$Ssh   = if ($env:OPS_SSH) { $env:OPS_SSH } else { 'vps' }
$State = Join-Path $HOME '.local\state\jsf-ops'
New-Item -ItemType Directory $State -Force | Out-Null
$Out   = Join-Path $State 'report.json'

$os   = Get-CimInstance Win32_OperatingSystem
$cpu  = Get-CimInstance Win32_Processor
$disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$($env:SystemDrive)'"
$load = [math]::Round((($cpu | Measure-Object LoadPercentage -Average).Average) / 100 * $env:NUMBER_OF_PROCESSORS, 2)

# Local models: LM Studio (:1234) and Ollama (:11434), names only
$models = @()
try { $models += (Invoke-RestMethod -TimeoutSec 3 http://127.0.0.1:11434/api/tags).models | ForEach-Object { "ollama/$($_.name)" } } catch {}
try { $models += (Invoke-RestMethod -TimeoutSec 3 http://127.0.0.1:1234/v1/models).data   | ForEach-Object { "lmstudio/$($_.id)" } } catch {}

$agents = @('opencode','claude','ollama','lms','LM Studio') | Where-Object { Get-Process -Name $_ -ErrorAction SilentlyContinue }

$projects = @()
if (Test-Path $Root) {
  foreach ($d in Get-ChildItem $Root -Directory | Where-Object { $_.Name -notmatch '^(_archive|\.)' }) {
    $p = [ordered]@{ name = $d.Name }
    $gitDir = git -C $d.FullName rev-parse --git-dir 2>$null
    if ($LASTEXITCODE -eq 0 -and $gitDir) {
      $p.git          = $true
      $p.branch       = (git -C $d.FullName rev-parse --abbrev-ref HEAD 2>$null)
      $p.head         = (git -C $d.FullName log -1 --format=%h 2>$null)
      $p.lastCommitAt = (git -C $d.FullName log -1 --format=%cI 2>$null)
      $p.lastCommit   = (git -C $d.FullName log -1 --format=%s 2>$null)
      $p.lastAuthor   = (git -C $d.FullName log -1 --format=%an 2>$null)
      $p.dirtyFiles   = @(git -C $d.FullName status --porcelain 2>$null).Count
      $ab = (git -C $d.FullName rev-list --left-right --count '@{u}...HEAD' 2>$null)
      if ($ab) { $parts = $ab -split '\s+'; $p.behind = [int]$parts[0]; $p.ahead = [int]$parts[1] } else { $p.behind = $null; $p.ahead = $null }
      $p.remote       = ((git -C $d.FullName remote get-url origin 2>$null) -replace '//[^/@]*@', '//')
    } else { $p.git = $false }
    foreach ($f in 'AGENTS','CLAUDE','NOTES') { if (Test-Path (Join-Path $d.FullName "$f.md")) { $p["has$f"] = $true } }
    $projects += [pscustomobject]$p
  }
}

$report = [ordered]@{
  schema        = 'jsf-device-report/v1'
  host          = $Label
  hostname      = $env:COMPUTERNAME
  os            = "windows $($os.Caption) $($os.Version)"
  reportedAt    = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
  cpus          = [int]$env:NUMBER_OF_PROCESSORS
  load1         = $load
  memory        = [ordered]@{ totalBytes = [int64]$os.TotalVisibleMemorySize * 1024; usedBytes = ([int64]$os.TotalVisibleMemorySize - [int64]$os.FreePhysicalMemory) * 1024 }
  disk          = [ordered]@{ path = $env:SystemDrive; totalBytes = [int64]$disk.Size; freeBytes = [int64]$disk.FreeSpace }
  uptimeSeconds = [int]((Get-Date) - $os.LastBootUpTime).TotalSeconds
  agentsRunning = @($agents)
  localModels   = @($models)
  workspaceRoot = $Root
  projects      = @($projects)
}
# UTF-8 without BOM so the VPS parser is happy in PowerShell 5.1 too
[IO.File]::WriteAllText($Out, ($report | ConvertTo-Json -Depth 6), (New-Object Text.UTF8Encoding $false))
Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] wrote $Out ($Label)"
if ($env:OPS_NO_PUSH -eq '1') { exit 0 }

scp -q -o BatchMode=yes -o ConnectTimeout=10 $Out "${Ssh}:/tmp/.jsf-$Label.json" 2>$null
if ($LASTEXITCODE -eq 0) {
  ssh -o BatchMode=yes -o ConnectTimeout=10 $Ssh "mkdir -p /opt/ops/data/devices && mv /tmp/.jsf-$Label.json /opt/ops/data/devices/$Label.json && chown 1000:1000 /opt/ops/data/devices/$Label.json; true" 2>$null
  Write-Host "  pushed to ${Ssh}:/opt/ops/data/devices/$Label.json"
} else {
  Write-Host "  push failed (Tailscale down or no SSH key for '$Ssh'); will retry next run"
}
exit 0
