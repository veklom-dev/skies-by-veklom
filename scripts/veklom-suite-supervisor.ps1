# scripts/veklom-suite-supervisor.ps1
# Seal-gated, single-instance crash-recovery supervisor for the live VEKLOM suite.
# Zero-Analytics-Pollution Design: ALL health checks hit 127.0.0.1 loopback ONLY (0 external bytes,
# 0 Cloudflare Pages analytics hits). Cloudflare Tunnel health is probed locally at 127.0.0.1:20241/ready.
#
# Supervised Zero-Overlap Canonical Ports:
#   - skies            (:5000)  -> https://veklom.com, api.veklom.com
#   - kinetic3d        (:6000)  -> https://preview.veklom.com
#   - raftslab         (:8100)  -> https://command.veklom.com
#   - vgpu-fabric-os   (:8300)  -> https://fabric.veklom.com
#   - triad            (:7000)  -> https://triad.veklom.com
#   - activecore       (:9500)  -> https://data.veklom.com
#   - vswitch          (:4400)  -> https://terminal.veklom.com
#   - sentinel         (:8200)  -> https://sentinel.veklom.com
#   - perimeter        (:8600)  -> https://perimeter.veklom.com
#   - agent-in-a-box   (:4100)  -> https://box.veklom.com
#   - studio-suite     (:8780)  -> https://studio.veklom.com
#   - vbridge          (:47821) -> local MCP / Browser Agent bridge
#   - cloudflared      (:20241) -> QUIC tunnel 0061f2f2-3eaf-4fb6-add3-5916f8cc651c

param(
  [switch]$Once,
  [switch]$SkipSealGate
)

$ErrorActionPreference = "Continue"
try { [System.Diagnostics.Process]::GetCurrentProcess().PriorityClass = "Normal" } catch {}
$SkiesRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$SuiteRoot = (Resolve-Path (Join-Path $SkiesRoot "..\suite")).Path
$VgpuFabricRoot = "C:\Users\veklom\.gemini\antigravity\scratch\vgpu-fabric-os"
$TriadRoot = "C:\Users\veklom\Downloads\triaidnewzip"
$ActiveCoreRoot = "C:\Users\veklom\.gemini\antigravity\scratch\veklom-activecore-complete"
$VSwitchRoot = "C:\Users\veklom\Downloads\terminalclicurrent"
$SentinelRoot = "C:\Users\veklom\.gemini\antigravity\scratch\v-chip-sentinel"
$PerimeterRoot = "C:\Users\veklom\Downloads\veklom-sovereign-perimeter"
$BoxRoot = "C:\Users\veklom\Downloads\agent-in-a-box"
$StudioRoot = "C:\Users\veklom\.gemini\antigravity\scratch\veklom-studio-suite"
$VBridgeRoot = "C:\Users\veklom\.gemini\antigravity\scratch\veklom-browser-agent"

$LogsDir = Join-Path $SkiesRoot "logs"
New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null
$SupervisorLog = Join-Path $LogsDir "veklom-supervisor.log"
$StatusFile = Join-Path $LogsDir "supervisor-status.json"
$LoopIntervalSec = 15

function Write-SupLog([string]$Level, [string]$Message) {
  $ts = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
  $line = "[$ts] [$Level] $Message"
  Add-Content -Path $SupervisorLog -Value $line -Encoding UTF8
}

function Rotate-LogIfNeeded([string]$Path, [int64]$MaxBytes = 10485760) {
  if ($Path -and (Test-Path $Path)) {
    $len = (Get-Item $Path).Length
    if ($len -gt $MaxBytes) {
      $bak = "$Path.1"
      Move-Item -Path $Path -Destination $bak -Force -ErrorAction SilentlyContinue
    }
  }
}

function Build-TsxArgs([string]$RootDir, [string]$EntryArgs) {
  $pre = Join-Path $RootDir "node_modules\tsx\dist\preflight.cjs"
  $mod = Join-Path $RootDir "node_modules\tsx\dist\loader.mjs"
  $cli = Join-Path $RootDir "node_modules\tsx\dist\cli.mjs"
  if ((Test-Path $pre) -and (Test-Path $mod)) {
    $modUri = "file:///" + ($mod -replace '\\','/')
    return "--require `"$pre`" --import `"$modUri`" $EntryArgs"
  }
  return "`"$cli`" $EntryArgs"
}

function Test-LocalHealth([string]$Url, [int]$TimeoutMs = 1500) {
  if ([string]::IsNullOrWhiteSpace($Url)) { return $true }
  # Hard guardrail: refuse any non-loopback URL to guarantee zero Cloudflare analytics pollution
  if ($Url -notmatch '^http://127\.0\.0\.1[:/]') {
    Write-SupLog "WARN" "Refused non-loopback health probe: $Url"
    return $false
  }
  try {
    $req = [System.Net.HttpWebRequest]::Create($Url)
    $req.Method = "GET"
    $req.Timeout = $TimeoutMs
    $req.ReadWriteTimeout = $TimeoutMs
    $req.AllowAutoRedirect = $false
    $resp = $req.GetResponse()
    try {
      $code = [int]$resp.StatusCode
      return ($code -ge 200 -and $code -lt 500)
    } finally {
      $resp.Close()
    }
  } catch [System.Net.WebException] {
    if ($_.Exception.Response) {
      try {
        $code = [int]$_.Exception.Response.StatusCode
        return ($code -ge 200 -and $code -lt 500)
      } finally {
        $_.Exception.Response.Close()
      }
    }
    return $false
  } catch {
    return $false
  }
}

# 1. Single-instance OS mutex guard (properly recovers from AbandonedMutexException)
$mutex = New-Object System.Threading.Mutex($false, "Local\VeklomLiveSuiteSupervisorV2")
$hasMutex = $false
try {
  $hasMutex = $mutex.WaitOne(0, $false)
} catch [System.Threading.AbandonedMutexException] {
  $hasMutex = $true
  Write-SupLog "WARN" "Recovered abandoned supervisor mutex from terminated previous instance."
}
if (-not $hasMutex) {
  $mutex.Dispose()
  exit 0
}

try {
  $NodeExe = (Get-Command node -ErrorAction Stop).Source
  $SystemPythonExe = (Get-Command python -ErrorAction SilentlyContinue).Source
  if (-not $SystemPythonExe) { $SystemPythonExe = "C:\Users\veklom\AppData\Local\Programs\Python\Python312\python.exe" }
  $SentinelPythonExe = Join-Path $SentinelRoot ".venv\Scripts\python.exe"
  $CloudflaredExe = "C:\Users\veklom\.cloudflared\cloudflared.exe"
  $CloudflaredCfg = "C:\Users\veklom\.cloudflared\config.yml"
  $CloudflaredCreds = "C:\Users\veklom\.cloudflared\0061f2f2-3eaf-4fb6-add3-5916f8cc651c.json"
  $cfLog = Join-Path $LogsDir "cloudflared-tunnel.log"

  # 2. Fail-closed cryptographic evidence seal gate
  Write-SupLog "INFO" "Supervisor PID=$PID acquired mutex. Starting evidence seal gate..."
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

  # 3. Canonical zero-overlap service registry (12 local origins + cloudflared)
  $services = @(
    @{
      Name = "skies"
      Port = 5000
      Domain = "veklom.com"
      WorkDir = $SkiesRoot
      Exe = $NodeExe
      Args = (Build-TsxArgs $SkiesRoot "server.ts")
      Env = @{ NODE_ENV = "production"; PORT = "5000" }
      Log = (Join-Path $LogsDir "skies-prod.log")
      ErrLog = (Join-Path $LogsDir "skies-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:5000/api/ready"
    },
    @{
      Name = "kinetic3d"
      Port = 6000
      Domain = "preview.veklom.com"
      WorkDir = (Join-Path $SuiteRoot "kinetic3d")
      Exe = $NodeExe
      Args = (Build-TsxArgs (Join-Path $SuiteRoot "kinetic3d") "server.ts")
      Env = @{ NODE_ENV = "production"; PORT = "6000"; KINETIC3D_DB_PATH = ".skies-state/kinetic3d/kinetic3d.db" }
      Log = (Join-Path $LogsDir "kinetic3d-prod.log")
      ErrLog = (Join-Path $LogsDir "kinetic3d-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:6000/"
    },
    @{
      Name = "raftslab"
      Port = 8100
      Domain = "command.veklom.com"
      WorkDir = (Join-Path $SuiteRoot "raftslab")
      Exe = $NodeExe
      Args = (Build-TsxArgs (Join-Path $SuiteRoot "raftslab") "server.ts --prod")
      Env = @{ NODE_ENV = "production"; PORT = "8100" }
      Log = (Join-Path $LogsDir "raftslab-prod.log")
      ErrLog = (Join-Path $LogsDir "raftslab-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:8100/"
    },
    @{
      Name = "vgpu-fabric-os"
      Port = 8300
      Domain = "fabric.veklom.com"
      WorkDir = $VgpuFabricRoot
      Exe = $NodeExe
      Args = (Build-TsxArgs $VgpuFabricRoot "server.ts")
      Env = @{ NODE_ENV = "production"; PORT = "8300" }
      Log = (Join-Path $VgpuFabricRoot "logs\vgpu-fabric-os-prod.log")
      ErrLog = (Join-Path $VgpuFabricRoot "logs\vgpu-fabric-os-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:8300/healthz"
    },
    @{
      Name = "triad"
      Port = 7000
      Domain = "triad.veklom.com"
      WorkDir = $TriadRoot
      Exe = $NodeExe
      Args = (Build-TsxArgs $TriadRoot "server.ts")
      Env = @{ NODE_ENV = "production"; PORT = "7000" }
      EnvFile = (Join-Path $TriadRoot ".env")
      Log = (Join-Path $LogsDir "triad-prod.log")
      ErrLog = (Join-Path $LogsDir "triad-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:7000/"
      RequiresFiles = @(
        (Join-Path $TriadRoot "server.ts"),
        (Join-Path $TriadRoot "dist\index.html"),
        (Join-Path $TriadRoot ".env")
      )
    },
    @{
      Name = "activecore"
      Port = 9500
      Domain = "data.veklom.com"
      WorkDir = $ActiveCoreRoot
      Exe = $NodeExe
      Args = (Build-TsxArgs $ActiveCoreRoot "server.ts")
      Env = @{ NODE_ENV = "production"; PORT = "9500" }
      Log = (Join-Path $LogsDir "activecore-prod.log")
      ErrLog = (Join-Path $LogsDir "activecore-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:9500/"
    },
    @{
      Name = "vswitch"
      Port = 4400
      Domain = "terminal.veklom.com"
      WorkDir = $VSwitchRoot
      Exe = $NodeExe
      Args = (Build-TsxArgs $VSwitchRoot "server.ts")
      Env = @{ NODE_ENV = "production"; PORT = "4400"; VEKLOM_LOCAL_MODE = "true" }
      Log = (Join-Path $LogsDir "vswitch-prod.log")
      ErrLog = (Join-Path $LogsDir "vswitch-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:4400/"
    },
    @{
      Name = "sentinel"
      Port = 8200
      Domain = "sentinel.veklom.com"
      WorkDir = $SentinelRoot
      Exe = $SentinelPythonExe
      Args = "-m backend.server"
      Env = @{ SENTINEL_PORT = "8200"; PORT = "8200" }
      Log = (Join-Path $LogsDir "sentinel-prod.log")
      ErrLog = (Join-Path $LogsDir "sentinel-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:8200/"
      RequiresFiles = @($SentinelPythonExe)
    },
    @{
      Name = "perimeter"
      Port = 8600
      Domain = "perimeter.veklom.com"
      WorkDir = $PerimeterRoot
      Exe = $NodeExe
      Args = (Build-TsxArgs $PerimeterRoot "server.ts")
      Env = @{ NODE_ENV = "production"; PORT = "8600" }
      Log = (Join-Path $LogsDir "perimeter-prod.log")
      ErrLog = (Join-Path $LogsDir "perimeter-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:8600/"
    },
    @{
      Name = "agent-in-a-box"
      Port = 4100
      Domain = "box.veklom.com"
      WorkDir = $BoxRoot
      Exe = $NodeExe
      Args = (Build-TsxArgs $BoxRoot "server.ts")
      Env = @{ NODE_ENV = "production"; PORT = "4100" }
      Log = (Join-Path $LogsDir "box-prod.log")
      ErrLog = (Join-Path $LogsDir "box-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:4100/"
    },
    @{
      Name = "studio-suite"
      Port = 8780
      Domain = "studio.veklom.com"
      WorkDir = $StudioRoot
      Exe = $SystemPythonExe
      Args = "server.py"
      Env = @{}
      Log = (Join-Path $LogsDir "studio-prod.log")
      ErrLog = (Join-Path $LogsDir "studio-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:8780/"
    },
    @{
      Name = "vbridge"
      Port = 47821
      Domain = "127.0.0.1:47821"
      WorkDir = $VBridgeRoot
      Exe = $NodeExe
      Args = "bridge/bin/vbridge.mjs serve"
      Env = @{}
      Log = (Join-Path $LogsDir "vbridge-prod.log")
      ErrLog = (Join-Path $LogsDir "vbridge-prod.err.log")
      RedirectLogs = $true
      HealthUrl = "http://127.0.0.1:47821/health"
    },
    @{
      Name = "cloudflared"
      Port = 0
      Domain = "cf-tunnel-quic"
      WorkDir = "C:\Users\veklom\.cloudflared"
      Exe = $CloudflaredExe
      Args = "tunnel --protocol quic --logfile `"$cfLog`" --config `"$CloudflaredCfg`" run 0061f2f2-3eaf-4fb6-add3-5916f8cc651c"
      Env = @{}
      Log = $cfLog
      ErrLog = (Join-Path $LogsDir "cloudflared-tunnel.err.log")
      RedirectLogs = $false
      HealthUrl = "http://127.0.0.1:20241/ready"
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
      ConsecutiveHealthFailures = 0
      BackoffSec = 3
      NextAllowedStart = [DateTime]::MinValue
      LastStartUtc = $null
      LastHealthOk = $false
      Status = "INIT"
    }
  }

  function Get-ListeningPortSet() {
    $set = New-Object 'System.Collections.Generic.HashSet[int]'
    try {
      [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() |
        ForEach-Object { [void]$set.Add($_.Port) }
    } catch {}
    return $set
  }

  function Is-CloudflaredRunning() {
    $proc = Get-Process -Name "cloudflared" -ErrorAction SilentlyContinue | Select-Object -First 1
    return ($null -ne $proc)
  }

  function Read-EnvFile([string]$Path) {
    $map = @{}
    if (-not $Path -or -not (Test-Path $Path)) { return $map }
    Get-Content $Path | ForEach-Object {
      $line = $_.Trim()
      if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
        $parts = $line.Split("=", 2)
        $k = $parts[0].Trim()
        $v = $parts[1].Trim()
        if ($k) { $map[$k] = $v }
      }
    }
    return $map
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

    $combinedEnv = @{}
    if ($svc.EnvFile) {
      $fileVars = Read-EnvFile $svc.EnvFile
      foreach ($k in $fileVars.Keys) { $combinedEnv[$k] = $fileVars[$k] }
    }
    if ($svc.Env) {
      foreach ($k in $svc.Env.Keys) { $combinedEnv[$k] = $svc.Env[$k] }
    }

    $savedEnv = @{}
    foreach ($k in $combinedEnv.Keys) {
      $savedEnv[$k] = [Environment]::GetEnvironmentVariable($k, "Process")
      [Environment]::SetEnvironmentVariable($k, $combinedEnv[$k], "Process")
    }
    try {
      if ($svc.RedirectLogs) {
        $p = Start-Process -FilePath $svc.Exe -ArgumentList $svc.Args -WorkingDirectory $svc.WorkDir -WindowStyle Hidden -RedirectStandardOutput $svc.Log -RedirectStandardError $svc.ErrLog -PassThru
      } else {
        $p = Start-Process -FilePath $svc.Exe -ArgumentList $svc.Args -WorkingDirectory $svc.WorkDir -WindowStyle Hidden -PassThru
      }
      try { $p.PriorityClass = "Normal" } catch {}
    } catch {
      $st.Status = "START_ERROR"
      $st.ConsecutiveFailures++
      $st.BackoffSec = [math]::Min(30, [int](3 * [math]::Pow(2, [math]::Min(4, $st.ConsecutiveFailures - 1))))
      $st.NextAllowedStart = (Get-Date).ToUniversalTime().AddSeconds($st.BackoffSec)
      Write-SupLog "ERROR" "$($svc.Name): Start-Process failed ($($_.Exception.Message)). Retry in $($st.BackoffSec)s."
      return
    } finally {
      foreach ($k in $savedEnv.Keys) {
        [Environment]::SetEnvironmentVariable($k, $savedEnv[$k], "Process")
      }
    }

    $st.Process = $p
    $st.Pid = $p.Id
    $st.Starts++
    $st.ConsecutiveHealthFailures = 0
    $st.LastStartUtc = (Get-Date).ToUniversalTime()
    $st.Status = "STARTING"
    Write-SupLog "INFO" "Started $($svc.Name) (PID=$($p.Id), port=$($svc.Port), start #$($st.Starts))."
  }

  function Write-StatusSnapshot() {
    $snap = [ordered]@{
      supervisorPid = $PID
      sealGateVerified = $sealVerified
      updatedUtc = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
      telemetryPolicy = [ordered]@{
        zeroExternalPolling = $true
        cloudflareAnalyticsPollution = "ZERO"
        probeScope = "127.0.0.1 loopback only"
        loopIntervalSec = $LoopIntervalSec
      }
      services = [ordered]@{}
    }
    foreach ($svc in $services) {
      $st = $state[$svc.Name]
      $alive = ($null -ne $st.Process -and -not $st.Process.HasExited)
      $snap.services[$svc.Name] = [ordered]@{
        port = $svc.Port
        domain = $svc.Domain
        pid = $st.Pid
        alive = $alive
        healthOk = $st.LastHealthOk
        status = $st.Status
        starts = $st.Starts
        consecutiveFailures = $st.ConsecutiveFailures
        consecutiveHealthFailures = $st.ConsecutiveHealthFailures
        lastStartUtc = if ($st.LastStartUtc) { $st.LastStartUtc.ToString("yyyy-MM-ddTHH:mm:ssZ") } else { $null }
      }
    }
    $tmp = "$StatusFile.tmp"
    $jsonOut = ($snap | ConvertTo-Json -Depth 6)
    [System.IO.File]::WriteAllText($tmp, $jsonOut, (New-Object System.Text.UTF8Encoding($false)))
    Move-Item -Path $tmp -Destination $StatusFile -Force
  }

  Write-SupLog "INFO" "VEKLOM Live Suite Supervisor V2 online (PID=$PID, services=$($services.Count), loopback-only zero-pollution)."

  while ($true) {
    $now = (Get-Date).ToUniversalTime()
    Rotate-LogIfNeeded $SupervisorLog
    $listeningPorts = Get-ListeningPortSet

    foreach ($svc in $services) {
      $st = $state[$svc.Name]
      $procAlive = ($null -ne $st.Process -and -not $st.Process.HasExited)

      if ($procAlive) {
        $graceDone = ($null -eq $st.LastStartUtc) -or (($now - $st.LastStartUtc).TotalSeconds -ge 90)
        $healthy = Test-LocalHealth $svc.HealthUrl
        $st.LastHealthOk = $healthy
        if ($healthy) {
          $st.ConsecutiveHealthFailures = 0
          $st.Status = "RUNNING"
          if ($st.LastStartUtc -and (($now - $st.LastStartUtc).TotalSeconds -ge 60) -and $st.ConsecutiveFailures -gt 0) {
            $st.ConsecutiveFailures = 0
            $st.BackoffSec = 3
          }
        } elseif ($graceDone) {
          $st.ConsecutiveHealthFailures++
          $maxFail = if ($svc.Name -eq "cloudflared") { 4 } else { 3 }
          $st.Status = "DEGRADED_$($st.ConsecutiveHealthFailures)"
          if ($st.ConsecutiveHealthFailures -ge $maxFail) {
            Write-SupLog "WARN" "$($svc.Name) (PID=$($st.Pid)) failed $maxFail consecutive loopback health probes ($($svc.HealthUrl)). Recycling."
            try { Stop-Process -Id $st.Pid -Force -ErrorAction SilentlyContinue } catch {}
          }
        } else {
          $st.Status = "STARTING"
        }
        continue
      }

      # If we previously launched a process and it exited, apply exponential backoff
      if ($null -ne $st.Process -and $st.Process.HasExited) {
        $exitCode = $st.Process.ExitCode
        $uptimeSec = if ($st.LastStartUtc) { [math]::Round(($now - $st.LastStartUtc).TotalSeconds, 1) } else { 0 }
        $st.Process.Dispose()
        $st.Process = $null
        $st.Pid = $null
        $st.LastHealthOk = $false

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

      # Do not collide with an externally-owned healthy listener/tunnel
      if ($svc.Port -gt 0 -and $listeningPorts.Contains($svc.Port)) {
        $healthy = Test-LocalHealth $svc.HealthUrl
        $st.LastHealthOk = $healthy
        $st.Status = if ($healthy) { "EXTERNAL_HEALTHY" } else { "EXTERNAL_UNHEALTHY" }
        continue
      }
      if ($svc.Name -eq "cloudflared" -and (Is-CloudflaredRunning)) {
        $healthy = Test-LocalHealth $svc.HealthUrl
        $st.LastHealthOk = $healthy
        $st.Status = if ($healthy) { "EXTERNAL_HEALTHY" } else { "EXTERNAL_UNHEALTHY" }
        continue
      }

      Start-SupervisedService $svc $st
    }

    Write-StatusSnapshot

    if ($Once) { break }
    Start-Sleep -Seconds $LoopIntervalSec
  }
} finally {
  if ($hasMutex) {
    try { $mutex.ReleaseMutex() } catch {}
  }
  $mutex.Dispose()
}
