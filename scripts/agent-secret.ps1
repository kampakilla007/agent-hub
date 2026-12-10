# Fetch a secret from the tailnet secrets broker.
# Auth is the machine's Tailscale identity — no token, nothing to rotate.
param([Parameter(Mandatory=$true)][string]$Name, [string]$Export)
$url = if ($env:AGENT_SECRETS_URL) { $env:AGENT_SECRETS_URL } else { 'http://100.104.79.55:8089' }
try {
  $r = Invoke-RestMethod -Uri "$url/secret/$Name" -TimeoutSec 8
} catch {
  Write-Error "agent-secret: denied or broker unreachable for '$Name'"
  exit 1
}
if ($Export) { Set-Item -Path "env:$Export" -Value $r.value; Write-Output "$Export set" }
else { Write-Output $r.value }
