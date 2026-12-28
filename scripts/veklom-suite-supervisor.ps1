# scripts/veklom-suite-supervisor.ps1
# Seal-gated, single-instance crash-recovery supervisor for the live VEKLOM demo suite:
#   - Skies by Veklom   (:5000)  -> https://veklom.com
#   - Kinetic 3D        (:6000)  -> https://preview.veklom.com
#   - RaftSlab          (:8100)  -> https://command.veklom.com
#   - VGPU Fabric OS    (:8300)  -> https://fabric.veklom.com
#   - Cloudflare Tunnel (QUIC)   -> 0061f2f2-3eaf-4fb6-add3-5916f8cc651c
#
# Enforces:
#   1. Single-instance OS mutex (prevents duplicate supervisors on logon/re-run)
#   2. Cryptographic evidence seal gate (tools/verify-evidence-bundle.mjs --scope=userspace)
#   3. Exponential crash-loop backoff (3s -> 6s -> 12s -> 24s -> 30s cap; resets after 60s healthy)
#   4. Automatic log rotation (>10 MB -> .log.1)
#   5. Atomic JSON status heartbeat (logs/supervisor-status.json)

param(
  [switch]$Once,
  [switch]$SkipSealGate
)

$ErrorActionPreference = "Continue"
try { [System.Diagnostics.Process]::GetCurrentProcess().PriorityClass = "Normal" } catch {}
$SkiesRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$SuiteRoot = (Resolve-Path (Join-Path $SkiesRoot "..\suite")).Path
$VgpuFabricRoot = "C:\Users\veklom\.gemini\antigravity\scratch\vgpu-fabric-os"
$LogsDir = Join-Path $SkiesRoot "logs"
New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null
$SupervisorLog = Join-Path $LogsDir "veklom-supervisor.log"
$StatusFile = Join-Path $LogsDir "supervisor-status.json"

function Write-SupLog([string]$Level, [string]$Message) {
  $ts = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
  $line = "[$ts] [$Level] $Message"
  Add-Content -Path $SupervisorLog -Value $line -Encoding UTF8
}

function Rotate-LogIfNeeded([string]$Path, [int64]$MaxBytes = 10485760) {
  if (Test-Path $Path) {
    $len = (Get-Item $Path).Length
    if ($len -gt $MaxBytes) {
      $bak = "$Path.1"
      Move-Item -Path $Path -Destination $bak -Force -ErrorAction SilentlyContinue
    }
  }
}

# 1. Single-instance OS mutex guard (properly recovers from AbandonedMutexException if prior owner crashed)
$mutex = New-Object System.Threading.Mutex($false, "Local\VeklomLiveSuiteSupervisorV2")
$hasMutex = $false
try {
  $hasMutex = $mutex.WaitOne(0, $false)
} catch [System.Threading.AbandonedMutexException] {
  $hasMutex = $true
  Write-SupLog "WARN" "Recovered abandoned supervisor mutex from terminated previous instance."
}
if (-not $hasMutex) {
  Write-SupLog "INFO" "Another VEKLOM supervisor instance is already active. Exiting cleanly."
  $mutex.Dispose()
  exit 0
}

try {
  $NodeExe = (Get-Command node -ErrorAction Stop).Source
  $CloudflaredExe = "C:\Users\veklom\.cloudflared\cloudflared.exe"
  $CloudflaredCfg = "C:\Users\veklom\.cloudflared\config.yml"
  $CloudflaredCreds = "C:\Users\veklom\.cloudflared\0061f2f2-3eaf-4fb6-add3-5916f8cc651c.json"

  # 2. Fail-closed cryptographic evidence seal gate
  $sealVerified = $false
  if (-not $SkipSealGate) {
    Push-Location $SkiesRoot
    $sealOut = & $NodeExe "tools/verify-evidence-bundle.mjs" "--scope=userspace" 2>&1
    $sealExit = $LASTEXITCODE
    Pop-Location
    if ($sealExit -ne 0) {
      Write-SupLog "FATAL" "Evidence seal gate FAILED (exit=$sealExit). Refusing to boot unverified build."
      ($sealOut | Out-String).Trim() | ForEach-Object { Write-SupLog "FATAL" $_ }
      exit 2
    }
    $sealVerified = $true
    Write-SupLog "INFO" "Evidence seal gate PASSED (verify-evidence-bundle.mjs --scope=userspace, exit 0)."
  } else {
    Write-SupLog "WARN" "Seal gate skipped via -SkipSealGate."
  }

  # 3. Canonical zero-overlap service registry (direct tsx loader: 1-to-1 PID tracking, -150 MB RAM)
  $skiesTsxPre = Join-Path $SkiesRoot "node_modules\tsx\dist\preflight.cjs"
  $skiesTsxMod = "file:///" + ((Join-Path $SkiesRoot "node_modules\tsx\dist\loader.mjs") -replace '\\','/')
  $kinTsxPre   = Join-Path $SuiteRoot "kinetic3d\node_modules\tsx\dist\preflight.cjs"
  $kinTsxMod   = "file:///" + ((Join-Path $SuiteRoot "kinetic3d\node_modules\tsx\dist\loader.mjs") -replace '\\','/')
  $raftTsxPre  = Join-Path $SuiteRoot "raftslab\node_modules\tsx\dist\preflight.cjs"
  $raftTsxMod  = "file:///" + ((Join-Path $SuiteRoot "raftslab\node_modules\tsx\dist\loader.mjs") -replace '\\','/')
  $vgpuTsxPre  = Join-Path $VgpuFabricRoot "node_modules\tsx\dist\preflight.cjs"
  $vgpuTsxMod  = "file:///" + ((Join-Path $VgpuFabricRoot "node_modules\tsx\dist\loader.mjs") -replace '\\','/')
  $cfLog       = Join-Path $LogsDir "cloudflared-tunnel.log"

  $services = @(
    @{
      Name = "skies"
      Port = 5000
      WorkDir = $SkiesRoot
      Exe = $NodeExe
      Args = "--require `"$skiesTsxPre`" --import `"$skiesTsxMod`" server.ts"
      Env = @{ NODE_ENV = "production"; PORT = "5000" }
      Log = (Join-Path $LogsDir "skies-prod.log")
      ErrLog = (Join-Path $LogsDir "skies-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:5000/api/ready"
    },
    @{
      Name = "kinetic3d"
      Port = 6000
      WorkDir = (Join-Path $SuiteRoot "kinetic3d")
      Exe = $NodeExe
      Args = "--require `"$kinTsxPre`" --import `"$kinTsxMod`" server.ts"
      Env = @{ NODE_ENV = "production"; PORT = "6000"; KINETIC3D_DB_PATH = ".skies-state/kinetic3d/kinetic3d.db" }
      Log = (Join-Path $LogsDir "kinetic3d-prod.log")
      ErrLog = (Join-Path $LogsDir "kinetic3d-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:6000/"
    },
    @{
      Name = "raftslab"
      Port = 8100
      WorkDir = (Join-Path $SuiteRoot "raftslab")
      Exe = $NodeExe
      Args = "--require `"$raftTsxPre`" --import `"$raftTsxMod`" server.ts --prod"
      Env = @{ NODE_ENV = "production"; PORT = "8100" }
      Log = (Join-Path $LogsDir "raftslab-prod.log")
      ErrLog = (Join-Path $LogsDir "raftslab-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:8100/"
    },
    @{
      Name = "vgpu-fabric-os"
      Port = 8300
      WorkDir = $VgpuFabricRoot
      Exe = $NodeExe
      Args = "--require `"$vgpuTsxPre`" --import `"$vgpuTsxMod`" server.ts"
      Env = @{ NODE_ENV = "production"; PORT = "8300" }
      Log = (Join-Path $VgpuFabricRoot "logs\vgpu-fabric-os-prod.log")
      ErrLog = (Join-Path $VgpuFabricRoot "logs\vgpu-fabric-os-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:8300/healthz"
    },
    @{
      Name = "cloudflared"
      Port = 0
      WorkDir = "C:\Users\veklom\.cloudflared"
      Exe = $CloudflaredExe
      Args = "tunnel --protocol quic --logfile `"$cfLog`" --config `"$CloudflaredCfg`" run 0061f2f2-3eaf-4fb6-add3-5916f8cc651c"
      Env = @{}
      Log = $cfLog
      ErrLog = (Join-Path $LogsDir "cloudflared-tunnel.err.log")
      RedirectLogs = $false
      HealthUrl = $null
      RequiresFiles = @($CloudflaredExe, $CloudflaredCfg, $CloudflaredCreds)
    }
  )

  # Per-service runtime tracking
  $state = @{}
  foreach ($svc in $services) {
    $state[$svc.Name] = [PSCustomObject]@{
      Process = $null
      Pid = $null
      Starts = 0
      ConsecutiveFailures = 0
      BackoffSec = 3
      NextAllowedStart = [DateTime]::MinValue
      LastStartUtc = $null
      Status = "INIT"
    }
  }

  function Is-PortListening([int]$Port) {
    if ($Port -le 0) { return $false }
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    return ($null -ne $conn)
  }

  function Is-CloudflaredRunning() {
    $proc = Get-Process -Name "cloudflared" -ErrorAction SilentlyContinue | Select-Object -First 1
    return ($null -ne $proc)
  }

  function Start-SupervisedService($svc, $st) {
    if ($svc.RequiresFiles) {
      foreach ($f in $svc.RequiresFiles) {
        if (-not (Test-Path $f)) {
          $st.Status = "MISSING_PREREQ"
          Write-SupLog "ERROR" "$($svc.Name): missing required file $f"
          return
        }
      }
    }
    if (-not (Test-Path $svc.WorkDir)) {
      $st.Status = "MISSING_WORKDIR"
      Write-SupLog "ERROR" "$($svc.Name): missing workdir $($svc.WorkDir)"
      return
    }

    if ($svc.RedirectLogs) {
      $logDir = Split-Path $svc.Log -Parent
      if ($logDir) { New-Item -ItemType Directory -Force -Path $logDir | Out-Null }
    }
    Rotate-LogIfNeeded $svc.Log
    Rotate-LogIfNeeded $svc.ErrLog

    $savedEnv = @{}
    foreach ($k in $svc.Env.Keys) {
      $savedEnv[$k] = [Environment]::GetEnvironmentVariable($k, "Process")
      [Environment]::SetEnvironmentVariable($k, $svc.Env[$k], "Process")
    }
    try {
      if ($svc.RedirectLogs) {
        $p = Start-Process -FilePath $svc.Exe -ArgumentList $svc.Args -WorkingDirectory $svc.WorkDir -WindowStyle Hidden -RedirectStandardOutput $svc.Log -RedirectStandardError $svc.ErrLog -PassThru
      } else {
        $p = Start-Process -FilePath $svc.Exe -ArgumentList $svc.Args -WorkingDirectory $svc.WorkDir -WindowStyle Hidden -PassThru
      }
      try { $p.PriorityClass = "Normal" } catch {}
    } finally {
      foreach ($k in $savedEnv.Keys) {
        [Environment]::SetEnvironmentVariable($k, $savedEnv[$k], "Process")
      }
    }

    $st.Process = $p
    $st.Pid = $p.Id
    $st.Starts++
    $st.LastStartUtc = (Get-Date).ToUniversalTime()
    $st.Status = "RUNNING"
    Write-SupLog "INFO" "Started $($svc.Name) (PID=$($p.Id), port=$($svc.Port), start #$($st.Starts))."
  }

  function Write-StatusSnapshot() {
    $snap = [ordered]@{
      supervisorPid = $PID
      sealGateVerified = $sealVerified
      updatedUtc = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
      services = [ordered]@{}
    }
    foreach ($svc in $services) {
      $st = $state[$svc.Name]
      $alive = ($null -ne $st.Process -and -not $st.Process.HasExited)
      $snap.services[$svc.Name] = [ordered]@{
        port = $svc.Port
        pid = $st.Pid
        alive = $alive
        status = $st.Status
        starts = $st.Starts
        consecutiveFailures = $st.ConsecutiveFailures
        lastStartUtc = if ($st.LastStartUtc) { $st.LastStartUtc.ToString("yyyy-MM-ddTHH:mm:ssZ") } else { $null }
      }
    }
    $tmp = "$StatusFile.tmp"
    $jsonOut = ($snap | ConvertTo-Json -Depth 5)
    [System.IO.File]::WriteAllText($tmp, $jsonOut, (New-Object System.Text.UTF8Encoding($false)))
    Move-Item -Path $tmp -Destination $StatusFile -Force
  }

  Write-SupLog "INFO" "VEKLOM Live Suite Supervisor online (PID=$PID)."

  while ($true) {
    $now = (Get-Date).ToUniversalTime()
    Rotate-LogIfNeeded $SupervisorLog

    foreach ($svc in $services) {
      $st = $state[$svc.Name]
      $procAlive = ($null -ne $st.Process -and -not $st.Process.HasExited)

      if ($procAlive) {
        # Reset backoff after 60s of stable uptime
        if ($st.LastStartUtc -and (($now - $st.LastStartUtc).TotalSeconds -ge 60) -and $st.ConsecutiveFailures -gt 0) {
          $st.ConsecutiveFailures = 0
          $st.BackoffSec = 3
        }
        $st.Status = "RUNNING"
        continue
      }

      # If we previously launched a process and it exited, apply exponential backoff
      if ($null -ne $st.Process -and $st.Process.HasExited) {
        $exitCode = $st.Process.ExitCode
        $uptimeSec = if ($st.LastStartUtc) { [math]::Round(($now - $st.LastStartUtc).TotalSeconds, 1) } else { 0 }
        $st.Process.Dispose()
        $st.Process = $null
        $st.Pid = $null

        if ($uptimeSec -lt 60) {
          $st.ConsecutiveFailures++
          $st.BackoffSec = [math]::Min(30, [int](3 * [math]::Pow(2, [math]::Min(4, $st.ConsecutiveFailures - 1))))
        } else {
          $st.ConsecutiveFailures = 0
          $st.BackoffSec = 3
        }
        $st.NextAllowedStart = $now.AddSeconds($st.BackoffSec)
        $st.Status = "BACKOFF_$($st.BackoffSec)S"
        Write-SupLog "WARN" "$($svc.Name) exited (code=$exitCode, uptime=${uptimeSec}s). Restarting in $($st.BackoffSec)s."
      }

      # Respect backoff window
      if ($now -lt $st.NextAllowedStart) {
        continue
      }

      # Do not collide with an externally-owned healthy port/tunnel
      if ($svc.Port -gt 0 -and (Is-PortListening $svc.Port)) {
        $st.Status = "EXTERNAL_LISTENER"
        continue
      }
      if ($svc.Name -eq "cloudflared" -and (Is-CloudflaredRunning)) {
        $st.Status = "EXTERNAL_TUNNEL"
        continue
      }

      Start-SupervisedService $svc $st
    }

    Write-StatusSnapshot

    if ($Once) { break }
    Start-Sleep -Seconds 5
  }
} finally {
  if ($hasMutex) {
    try { $mutex.ReleaseMutex() } catch {}
  }
  $mutex.Dispose()
}
