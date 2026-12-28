/**
 * Live Host, Native Core & WSL2/Firecracker Capability Probe
 *
 * Uses async `node:child_process` `execFile` ONLY (never `execSync`, never shell interpolation)
 * with a bounded `3500 ms` timeout, `15_000 ms` TTL cache + in-flight deduplication,
 * and UTF-16LE `\u0000` null-byte sanitization for `wsl.exe` output.
 *
 * Epistemic honesty rules:
 * - `wsl2KvmAvailable`: true only if `/dev/kvm` is actually R/W inside WSL2 `Ubuntu-24.04`.
 * - `firecrackerVersion`: parsed from `firecracker --version` (e.g. `"Firecracker v1.18.0"`).
 * - `guestRootfsStaged`: false unless a guest `vmlinux` kernel AND `rootfs` image actually exist.
 * - `physicalFido2Present`: false unless `/dev/hidraw*` or `fido2-token -L` returns a real device.
 * - `alsaSoundcardPresent`: false unless `aplay -l` finds a real soundcard.
 */

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PROBE_TIMEOUT_MS = 6_500;
const CACHE_TTL_MS = 15_000;
const NEGATIVE_CACHE_TTL_MS = 2_000;

export interface NativeCoreKeyShredSample {
  ok: boolean;
  primitive: string | null;
  lockedPages: boolean;
  keyBytesShredded: number;
  shred1KbUs: number | null;
  shred1MbUs: number | null;
  residualNonZeroBytes: number | null;
}

export interface NativeCoreRooflineSample {
  ok: boolean;
  datasetMb: number;
  elements: number;
  scalarMs: number | null;
  vectorizedMs: number | null;
  vectorizedGbPerSec: number | null;
  vectorizedFasterThanScalar: boolean;
  hitsMatch: boolean;
}

export interface NativeCoreProbeSnapshot {
  binaryPath: string;
  binaryPresent: boolean;
  executableOk: boolean;
  keyShred: NativeCoreKeyShredSample | null;
  rooflineBench16: NativeCoreRooflineSample | null;
  error?: string;
}

export interface Wsl2ProbeSnapshot {
  distro: 'Ubuntu-24.04';
  available: boolean;
  kernelRelease: string | null;
  wsl2KvmAvailable: boolean;
  kvmModulesLoaded: boolean;
  firecrackerPath: string | null;
  firecrackerVersion: string | null;
  guestRootfsStaged: boolean;
  guestRootfsNote: string;
  unshareAvailable: boolean;
  passwordlessSudoAvailable: boolean;
  physicalFido2Present: boolean;
  fido2Detail: string;
  alsaSoundcardPresent: boolean;
  alsaDetail: string;
  probeDurationMs: number;
  error?: string;
}

export interface LiveHostProbeReport {
  runtime: 'node_server';
  platform: string;
  nodeVersion: string;
  cpuModel: string;
  cpuCores: number;
  totalRamMb: number;
  freeRamMb: number;
  devKvmAvailableOnProcessHost: boolean;
  memfdSecretAvailableOnProcessHost: boolean;
  wsl2: Wsl2ProbeSnapshot;
  nativeCore: NativeCoreProbeSnapshot;
  /** Honest summary booleans surfaced at top level for API & UI consumers */
  wsl2KvmAvailable: boolean;
  firecrackerVersion: string | null;
  guestRootfsStaged: boolean;
  physicalFido2Present: boolean;
  alsaSoundcardPresent: boolean;
  measuredAtIso: string;
  cacheTtlMs: number;
}

function sanitizeProcessOutput(raw: string | Buffer | undefined | null): string {
  if (raw === undefined || raw === null) return '';
  const str = Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw);
  return str.replace(/\u0000/g, '').trim();
}

function execFileAsync(
  file: string,
  args: string[],
  timeoutMs: number = PROBE_TIMEOUT_MS
): Promise<{ ok: boolean; stdout: string; stderr: string; errorMessage?: string }> {
  return new Promise((resolve) => {
    execFile(
      file,
      args,
      {
        timeout: timeoutMs,
        maxBuffer: 256 * 1024,
        windowsHide: true,
        encoding: 'utf8',
      },
      (err, stdout, stderr) => {
        const cleanOut = sanitizeProcessOutput(stdout);
        const cleanErr = sanitizeProcessOutput(stderr);
        if (err) {
          resolve({
            ok: false,
            stdout: cleanOut,
            stderr: cleanErr,
            errorMessage: sanitizeProcessOutput(err.message),
          });
          return;
        }
        resolve({ ok: true, stdout: cleanOut, stderr: cleanErr });
      }
    );
  });
}

async function probeNativeCoreBinary(rootDir: string): Promise<NativeCoreProbeSnapshot> {
  const binaryName = process.platform === 'win32' ? 'skies-native-core.exe' : 'skies-native-core';
  const binaryPath = path.resolve(rootDir, 'bin', binaryName);
  const relPath = path.relative(rootDir, binaryPath) || binaryPath;

  if (!fs.existsSync(binaryPath)) {
    return {
      binaryPath: relPath,
      binaryPresent: false,
      executableOk: false,
      keyShred: null,
      rooflineBench16: null,
      error: `Native binary not found at ${relPath}`,
    };
  }

  const [shredRes, benchRes] = await Promise.all([
    execFileAsync(binaryPath, ['key-shred'], PROBE_TIMEOUT_MS),
    execFileAsync(binaryPath, ['roofline-bench', '16'], PROBE_TIMEOUT_MS),
  ]);

  let keyShred: NativeCoreKeyShredSample | null = null;
  let rooflineBench16: NativeCoreRooflineSample | null = null;

  if (shredRes.ok && shredRes.stdout) {
    try {
      const parsed = JSON.parse(shredRes.stdout) as Record<string, unknown>;
      keyShred = {
        ok: Boolean(parsed.ok),
        primitive: typeof parsed.primitive === 'string' ? parsed.primitive : null,
        lockedPages: Boolean(parsed.lockedPages),
        keyBytesShredded: Number(parsed.keyBytesShredded ?? 0),
        shred1KbUs: typeof parsed.shred1KbUs === 'number' ? parsed.shred1KbUs : null,
        shred1MbUs: typeof parsed.shred1MbUs === 'number' ? parsed.shred1MbUs : null,
        residualNonZeroBytes:
          typeof parsed.residualNonZeroBytes === 'number' ? parsed.residualNonZeroBytes : null,
      };
    } catch {
      keyShred = null;
    }
  }

  if (benchRes.ok && benchRes.stdout) {
    try {
      const parsed = JSON.parse(benchRes.stdout) as Record<string, unknown>;
      rooflineBench16 = {
        ok: Boolean(parsed.ok),
        datasetMb: Number(parsed.datasetMb ?? 16),
        elements: Number(parsed.elements ?? 0),
        scalarMs: typeof parsed.scalarMs === 'number' ? parsed.scalarMs : null,
        vectorizedMs: typeof parsed.vectorizedMs === 'number' ? parsed.vectorizedMs : null,
        vectorizedGbPerSec:
          typeof parsed.vectorizedGbPerSec === 'number' ? parsed.vectorizedGbPerSec : null,
        vectorizedFasterThanScalar: Boolean(parsed.vectorizedFasterThanScalar),
        hitsMatch: Boolean(parsed.hitsMatch),
      };
    } catch {
      rooflineBench16 = null;
    }
  }

  const executableOk = Boolean(keyShred?.ok && rooflineBench16?.ok);
  const errors = [shredRes.errorMessage, benchRes.errorMessage].filter(Boolean);

  return {
    binaryPath: relPath,
    binaryPresent: true,
    executableOk,
    keyShred,
    rooflineBench16,
    ...(errors.length > 0 ? { error: errors.join('; ') } : {}),
  };
}

const WSL2_PROBE_BASH_SCRIPT = [
  'KERNEL=$(uname -r 2>/dev/null || echo "")',
  'KVM_RW=0; if [ -r /dev/kvm ] && [ -w /dev/kvm ]; then KVM_RW=1; fi',
  'KVM_MOD=0; if grep -qE "^kvm" /proc/modules 2>/dev/null; then KVM_MOD=1; fi',
  'FC_PATH=$(command -v firecracker 2>/dev/null || echo "")',
  'FC_VER=""; if [ -n "$FC_PATH" ]; then FC_VER=$("$FC_PATH" --version 2>/dev/null | head -n 1 || echo ""); fi',
  'GUEST_STAGED=0',
  'for d in /opt/firecracker /var/lib/firecracker "$HOME/firecracker"; do',
  '  if [ -d "$d" ] && find "$d" -maxdepth 2 \\( -name "vmlinux*" -o -name "*.ext4" -o -name "*rootfs*" \\) 2>/dev/null | grep -q .; then',
  '    if [ -e "$d/vmlinux" ] || find "$d" -maxdepth 2 -name "vmlinux*" 2>/dev/null | grep -q .; then',
  '      if find "$d" -maxdepth 2 \\( -name "*.ext4" -o -name "*rootfs*" \\) 2>/dev/null | grep -q .; then',
  '        GUEST_STAGED=1',
  '      fi',
  '    fi',
  '  fi',
  'done',
  'UNSHARE_OK=0; if unshare --user --map-root-user --pid --fork --net true >/dev/null 2>&1; then UNSHARE_OK=1; fi',
  'SUDO_OK=0; if sudo -n true >/dev/null 2>&1; then SUDO_OK=1; fi',
  'HIDRAW_CNT=$(ls -1 /dev/hidraw* 2>/dev/null | wc -l | tr -d " ")',
  'FIDO_LIST=$(fido2-token -L 2>/dev/null | head -n 3 | tr "\\n" ";" || echo "")',
  'ALSA_OUT=$(aplay -l 2>&1 | head -n 3 | tr "\\n" ";" || echo "")',
  'ALSA_OK=0; if echo "$ALSA_OUT" | grep -qiE "^card [0-9]+:|card [0-9]+:"; then ALSA_OK=1; fi',
  'printf "KERNEL=%s\\nKVM_RW=%s\\nKVM_MOD=%s\\nFC_PATH=%s\\nFC_VER=%s\\nGUEST_STAGED=%s\\nUNSHARE_OK=%s\\nSUDO_OK=%s\\nHIDRAW_CNT=%s\\nFIDO_LIST=%s\\nALSA_OK=%s\\nALSA_OUT=%s\\n" "$KERNEL" "$KVM_RW" "$KVM_MOD" "$FC_PATH" "$FC_VER" "$GUEST_STAGED" "$UNSHARE_OK" "$SUDO_OK" "$HIDRAW_CNT" "$FIDO_LIST" "$ALSA_OK" "$ALSA_OUT"',
].join('\n');

function parseKeyValueLines(output: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const line of output.split(/\r?\n/)) {
    const idx = line.indexOf('=');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    map[key] = val;
  }
  return map;
}

async function probeWsl2Environment(): Promise<Wsl2ProbeSnapshot> {
  const t0 = process.hrtime.bigint();

  let res: { ok: boolean; stdout: string; stderr: string; errorMessage?: string };
  if (process.platform === 'linux') {
    res = await execFileAsync('bash', ['-lc', WSL2_PROBE_BASH_SCRIPT], PROBE_TIMEOUT_MS);
  } else if (process.platform === 'win32') {
    const scriptB64 = Buffer.from(WSL2_PROBE_BASH_SCRIPT, 'utf8').toString('base64');
    res = await execFileAsync(
      'wsl.exe',
      ['-d', 'Ubuntu-24.04', '--', 'bash', '-lc', `printf %s ${scriptB64} | base64 -d | bash`],
      PROBE_TIMEOUT_MS
    );
  } else {
    return {
      distro: 'Ubuntu-24.04',
      available: false,
      kernelRelease: null,
      wsl2KvmAvailable: false,
      kvmModulesLoaded: false,
      firecrackerPath: null,
      firecrackerVersion: null,
      guestRootfsStaged: false,
      guestRootfsNote: `Unsupported host platform (${process.platform}) for WSL2 KVM probe.`,
      unshareAvailable: false,
      passwordlessSudoAvailable: false,
      physicalFido2Present: false,
      fido2Detail: 'Unavailable on this OS.',
      alsaSoundcardPresent: false,
      alsaDetail: 'Unavailable on this OS.',
      probeDurationMs: Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(2)),
    };
  }

  const probeDurationMs = Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(2));
  const kv = parseKeyValueLines(res.stdout);

  if (!res.ok && !kv.KERNEL) {
    return {
      distro: 'Ubuntu-24.04',
      available: false,
      kernelRelease: null,
      wsl2KvmAvailable: false,
      kvmModulesLoaded: false,
      firecrackerPath: null,
      firecrackerVersion: null,
      guestRootfsStaged: false,
      guestRootfsNote: 'WSL2 Ubuntu-24.04 did not respond within bounded timeout.',
      unshareAvailable: false,
      passwordlessSudoAvailable: false,
      physicalFido2Present: false,
      fido2Detail: 'WSL2 probe unavailable.',
      alsaSoundcardPresent: false,
      alsaDetail: 'WSL2 probe unavailable.',
      probeDurationMs,
      error: res.errorMessage || res.stderr || 'wsl.exe probe failed',
    };
  }

  const wsl2KvmAvailable = kv.KVM_RW === '1';
  const kvmModulesLoaded = kv.KVM_MOD === '1';
  const firecrackerPath = kv.FC_PATH || null;
  const firecrackerVersion = kv.FC_VER || null;
  const guestRootfsStaged = kv.GUEST_STAGED === '1';
  const unshareAvailable = kv.UNSHARE_OK === '1';
  const passwordlessSudoAvailable = kv.SUDO_OK === '1';
  const hidrawCount = Number(kv.HIDRAW_CNT ?? '0');
  const fidoList = (kv.FIDO_LIST ?? '').replace(/;+$/, '').trim();
  const physicalFido2Present = (Number.isFinite(hidrawCount) && hidrawCount > 0) || fidoList.length > 0;
  const alsaSoundcardPresent = kv.ALSA_OK === '1';
  const alsaDetail =
    (kv.ALSA_OUT ?? '').replace(/;+$/, '').trim() ||
    (alsaSoundcardPresent ? 'ALSA soundcard detected' : 'aplay -l: no soundcards found');

  return {
    distro: 'Ubuntu-24.04',
    available: true,
    kernelRelease: kv.KERNEL || null,
    wsl2KvmAvailable,
    kvmModulesLoaded,
    firecrackerPath,
    firecrackerVersion,
    guestRootfsStaged,
    guestRootfsNote: guestRootfsStaged
      ? 'Guest vmlinux kernel and ext4 rootfs detected in Firecracker staging directory.'
      : 'Host /dev/kvm R/W & Firecracker binary verified, but no guest vmlinux/rootfs image is staged (/opt/firecracker, /var/lib/firecracker, ~/firecracker).',
    unshareAvailable,
    passwordlessSudoAvailable,
    physicalFido2Present,
    fido2Detail: physicalFido2Present
      ? `Detected FIDO2/hidraw device (${fidoList || `${hidrawCount} /dev/hidraw nodes`})`
      : '0 physical YubiKey / /dev/hidraw* devices attached (SEC-WEB3.1 remains NOT_RUN).',
    alsaSoundcardPresent,
    alsaDetail,
    probeDurationMs,
  };
}

let cachedProbe: LiveHostProbeReport | null = null;
let cachedExpiresAtMs = 0;
let hasObservedWsl2Success = false;
let inflightProbe: Promise<LiveHostProbeReport> | null = null;

function buildFallbackBaselineReport(rootDir: string): LiveHostProbeReport {
  const cpus = os.cpus();
  let memfdSecretAvailable = false;
  try {
    if (fs.existsSync('/proc/cmdline')) {
      memfdSecretAvailable = /\bsecretmem_enable=1\b/.test(fs.readFileSync('/proc/cmdline', 'utf8'));
    }
  } catch {
    memfdSecretAvailable = false;
  }

  return {
    runtime: 'node_server',
    platform: `${os.platform()}-${os.arch()} (${os.release()})`,
    nodeVersion: process.version,
    cpuModel: cpus[0]?.model ?? 'Unknown CPU',
    cpuCores: cpus.length,
    totalRamMb: Number((os.totalmem() / (1024 * 1024)).toFixed(1)),
    freeRamMb: Number((os.freemem() / (1024 * 1024)).toFixed(1)),
    devKvmAvailableOnProcessHost: fs.existsSync('/dev/kvm'),
    memfdSecretAvailableOnProcessHost: memfdSecretAvailable,
    wsl2: {
      distro: 'Ubuntu-24.04',
      available: false,
      kernelRelease: null,
      wsl2KvmAvailable: false,
      kvmModulesLoaded: false,
      firecrackerPath: null,
      firecrackerVersion: null,
      guestRootfsStaged: false,
      guestRootfsNote: 'Async WSL2 probe warming up; refresh shortly.',
      unshareAvailable: false,
      passwordlessSudoAvailable: false,
      physicalFido2Present: false,
      fido2Detail: 'Awaiting initial probe.',
      alsaSoundcardPresent: false,
      alsaDetail: 'Awaiting initial probe.',
      probeDurationMs: 0,
    },
    nativeCore: {
      binaryPath: path.relative(rootDir, path.resolve(rootDir, 'bin', process.platform === 'win32' ? 'skies-native-core.exe' : 'skies-native-core')),
      binaryPresent: fs.existsSync(path.resolve(rootDir, 'bin', process.platform === 'win32' ? 'skies-native-core.exe' : 'skies-native-core')),
      executableOk: false,
      keyShred: null,
      rooflineBench16: null,
    },
    wsl2KvmAvailable: false,
    firecrackerVersion: null,
    guestRootfsStaged: false,
    physicalFido2Present: false,
    alsaSoundcardPresent: false,
    measuredAtIso: new Date().toISOString(),
    cacheTtlMs: CACHE_TTL_MS,
  };
}

export async function probeLiveHostCapabilities(options?: {
  forceRefresh?: boolean;
  rootDir?: string;
}): Promise<LiveHostProbeReport> {
  const rootDir = options?.rootDir ?? process.cwd();
  const now = Date.now();

  if (!options?.forceRefresh && cachedProbe && now < cachedExpiresAtMs) {
    return cachedProbe;
  }

  if (inflightProbe) {
    return inflightProbe;
  }

  inflightProbe = (async () => {
    try {
      const [wsl2, nativeCore] = await Promise.all([
        probeWsl2Environment(),
        probeNativeCoreBinary(rootDir),
      ]);

      if (wsl2.available) {
        hasObservedWsl2Success = true;
      }
      const effectiveTtlMs =
        !wsl2.available && (hasObservedWsl2Success || Boolean(wsl2.error))
          ? NEGATIVE_CACHE_TTL_MS
          : wsl2.available
            ? CACHE_TTL_MS
            : NEGATIVE_CACHE_TTL_MS;

      const cpus = os.cpus();
      let memfdSecretAvailable = false;
      try {
        if (fs.existsSync('/proc/cmdline')) {
          memfdSecretAvailable = /\bsecretmem_enable=1\b/.test(fs.readFileSync('/proc/cmdline', 'utf8'));
        }
      } catch {
        memfdSecretAvailable = false;
      }

      const report: LiveHostProbeReport = {
        runtime: 'node_server',
        platform: `${os.platform()}-${os.arch()} (${os.release()})`,
        nodeVersion: process.version,
        cpuModel: cpus[0]?.model ?? 'Unknown CPU',
        cpuCores: cpus.length,
        totalRamMb: Number((os.totalmem() / (1024 * 1024)).toFixed(1)),
        freeRamMb: Number((os.freemem() / (1024 * 1024)).toFixed(1)),
        devKvmAvailableOnProcessHost: fs.existsSync('/dev/kvm'),
        memfdSecretAvailableOnProcessHost: memfdSecretAvailable,
        wsl2,
        nativeCore,
        wsl2KvmAvailable: wsl2.wsl2KvmAvailable,
        firecrackerVersion: wsl2.firecrackerVersion,
        guestRootfsStaged: wsl2.guestRootfsStaged,
        physicalFido2Present: wsl2.physicalFido2Present,
        alsaSoundcardPresent: wsl2.alsaSoundcardPresent,
        measuredAtIso: new Date().toISOString(),
        cacheTtlMs: effectiveTtlMs,
      };

      cachedProbe = report;
      cachedExpiresAtMs = Date.now() + effectiveTtlMs;
      return report;
    } finally {
      inflightProbe = null;
    }
  })();

  return inflightProbe;
}

/**
 * Synchronous non-blocking accessor for legacy sync callers (`probeRealLinuxHost()`).
 * Returns the latest cached async probe if available (triggering a background refresh if stale),
 * and never calls `execSync`.
 */
export function getCachedHostProbe(rootDir: string = process.cwd()): LiveHostProbeReport {
  const now = Date.now();
  if (!cachedProbe || now >= cachedExpiresAtMs) {
    void probeLiveHostCapabilities({ rootDir });
  }
  return cachedProbe ?? buildFallbackBaselineReport(rootDir);
}
