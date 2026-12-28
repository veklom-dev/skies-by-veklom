# scripts/install-skies-service.ps1
# Installs and launches the seal-gated VEKLOM Live Suite Supervisor detached from any IDE
# session and registered for automatic Windows logon startup (no Admin UAC required):
#   - Skies by Veklom   (:5000) -> https://veklom.com
#   - Kinetic 3D        (:6000) -> https://preview.veklom.com
#   - RaftSlab          (:8100) -> https://command.veklom.com
#   - Cloudflare Tunnel (QUIC)  -> 0061f2f2-3eaf-4fb6-add3-5916f8cc651c

param(
  [switch]$TakeOverPorts,
  [switch]$InstallOnly
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$NodeExe = (Get-Command node).Source
$TsxCli = Join-Path $RepoRoot "node_modules\tsx\dist\cli.mjs"
$SupervisorScript = Join-Path $RepoRoot "scripts\veklom-suite-supervisor.ps1"

if (!(Test-Path $TsxCli)) {
  throw "Missing tsx CLI at $TsxCli. Run npm install first."
}
if (!(Test-Path $SupervisorScript)) {
  throw "Missing supervisor script at $SupervisorScript."
}

# 1. Enforce the real cryptographic evidence seal gate BEFORE installing/launching
Push-Location $RepoRoot
& $NodeExe "tools/verify-evidence-bundle.mjs" "--scope=userspace"
if ($LASTEXITCODE -ne 0) {
  Pop-Location
  throw "Cryptographic evidence seal gate failed (exit $LASTEXITCODE). Aborting supervisor install."
}
Pop-Location

$LogsDir = Join-Path $RepoRoot "logs"
New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null

# 2. Register detached logon auto-start in BOTH per-user Startup folder AND Windows Task Scheduler
#    (Task Scheduler spawns outside any IDE/terminal Job Object and survives battery/sleep/reboots)
$StartupDir = [Environment]::GetFolderPath("Startup")
$StartupVbs = Join-Path $StartupDir "VeklomSkiesProduction.vbs"
$PsExe = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$LaunchCmd = "`"$PsExe`" -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$SupervisorScript`""

@"
Set WshShell = CreateObject("WScript.Shell")
WshShell.Run "$($LaunchCmd.Replace('"', '""'))", 0, False
"@ | Set-Content -Encoding ASCII -Path $StartupVbs

$TaskName = "VeklomLiveSuiteSupervisor"
$TaskAction = New-ScheduledTaskAction -Execute "wscript.exe" -Argument "`"$StartupVbs`"" -WorkingDirectory $RepoRoot
$TaskTrigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$TaskSettings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Seconds 0) -MultipleInstances IgnoreNew
$TaskSettings.Priority = 4
Register-ScheduledTask -TaskName $TaskName -Action $TaskAction -Trigger $TaskTrigger -Settings $TaskSettings -Description "Seal-gated crash-recovery supervisor for VEKLOM live suite (Skies :5000, Kinetic3D :6000, RaftSlab :8100, cloudflared QUIC)" -Force | Out-Null

Write-Output "[OK] Registered seal-gated Windows logon supervisor ($StartupVbs + Scheduled Task '$TaskName')."

if ($InstallOnly) {
  Write-Output "[OK] -InstallOnly set; leaving currently running processes untouched."
  exit 0
}

# 3. Stop any previous supervisor instance + optionally take over existing listeners on :5000, :6000, :8100 and cloudflared
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'veklom-suite-supervisor\.ps1' } | ForEach-Object {
  Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
}
if ($TakeOverPorts) {
  foreach ($port in @(5000, 6000, 8100)) {
    $pids = (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)
    foreach ($p in $pids) {
      if ($p -and $p -gt 4) {
        Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
      }
    }
  }
  Get-Process -Name "cloudflared" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
}

# 4. Launch via Windows Task Scheduler (completely outside IDE/Antigravity Job Object)
Start-ScheduledTask -TaskName $TaskName
Write-Output "[OK] Started detached Windows Task '$TaskName' (Skies :5000, Kinetic3D :6000, RaftSlab :8100, cloudflared QUIC)."
