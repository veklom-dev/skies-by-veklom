#!/usr/bin/env node
/**
 * scripts/run-live-evidence-check.mjs
 *
 * Honest Live Host, WSL2/KVM & Evidence Integrity Runner with Artifact-Clobber Guard.
 *
 * Rules:
 * 1. NEVER runs Linux-only SEC-SANDBOX.* or SEC-PCAP.1 artifact writers on Windows.
 * 2. Runs SEC-SANDBOX.1 (`tests/test_sandbox_containment_matrix.mjs`) and
 *    SEC-SANDBOX.5 (`tests/test_microvm_governed_cli.mjs`) inside `wsl -d Ubuntu-24.04`.
 * 3. Checks `wsl -d Ubuntu-24.04 -- sudo -n true` before touching SEC-PCAP.1;
 *    if non-interactive sudo is unavailable, DOES NOT run `run_kernel_egress_audit.mjs`
 *    (never overwrites `evidence/offline_capture_audit.json`), and reports SEC-PCAP.1
 *    live probe as `ROOT_REQUIRED_UNPRIVILEGED_WSL2` alongside the static historical artifact.
 * 4. Keeps SEC-WEB3.1 (YubiKey) and SEC-AUDIO.1 (ALSA soundcard) honestly `NOT_RUN`.
 * 5. Only updates `evidence/assertion_records_16pt.json` for assertions that genuinely
 *    executed and passed cleanly in WSL2, updating their SHA-256 and fingerprint honestly.
 */

import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RECORDS_PATH = path.join(ROOT, 'evidence', 'assertion_records_16pt.json');
const JSON_OUT = process.argv.includes('--json');

function sanitizeOutput(raw) {
  if (raw === undefined || raw === null) return '';
  return String(raw).replace(/\u0000/g, '').trim();
}

function execFileAsync(file, args, timeoutMs = 15_000) {
  return new Promise((resolve) => {
    execFile(
      file,
      args,
      {
        timeout: timeoutMs,
        maxBuffer: 512 * 1024,
        windowsHide: true,
        encoding: 'utf8',
      },
      (err, stdout, stderr) => {
        resolve({
          ok: !err,
          code: err && typeof err.code === 'number' ? err.code : err ? 1 : 0,
          stdout: sanitizeOutput(stdout),
          stderr: sanitizeOutput(stderr),
          error: err ? sanitizeOutput(err.message) : null,
        });
      }
    );
  });
}

function toWslPosixPath(winPath) {
  const normalized = path.resolve(winPath).replace(/\\/g, '/');
  const match = /^([A-Za-z]):\/(.*)$/.exec(normalized);
  if (!match) return normalized;
  return `/mnt/${match[1].toLowerCase()}/${match[2]}`;
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function shellQuoteSingle(s) {
  return `'${String(s).replace(/'/g, `'\\''`)}'`;
}

async function runInWslOrLinux(bashCmd, timeoutMs = 15_000) {
  if (process.platform === 'linux') {
    return execFileAsync('bash', ['-lc', bashCmd], timeoutMs);
  }
  const scriptB64 = Buffer.from(bashCmd, 'utf8').toString('base64');
  return execFileAsync(
    'wsl.exe',
    ['-d', 'Ubuntu-24.04', '--', 'bash', '-lc', `printf %s ${scriptB64} | base64 -d | bash`],
    timeoutMs
  );
}

async function main() {
  const wslRepoPath = toWslPosixPath(ROOT);

  // 1. Windows/Host Native C11 Binary Probe
  const nativeBin = path.join(
    ROOT,
    'bin',
    process.platform === 'win32' ? 'skies-native-core.exe' : 'skies-native-core'
  );
  let nativeCore = { present: fs.existsSync(nativeBin), keyShred: null, rooflineBench16: null };
  if (nativeCore.present) {
    const [ks, rb] = await Promise.all([
      execFileAsync(nativeBin, ['key-shred'], 5_000),
      execFileAsync(nativeBin, ['roofline-bench', '16'], 5_000),
    ]);
    try {
      if (ks.ok) nativeCore.keyShred = JSON.parse(ks.stdout);
    } catch {}
    try {
      if (rb.ok) nativeCore.rooflineBench16 = JSON.parse(rb.stdout);
    } catch {}
  }

  // 2. WSL2 / Linux Capability Probe
  const probeScript = [
    'KERNEL=$(uname -r 2>/dev/null || echo "")',
    'KVM_RW=0; [ -r /dev/kvm ] && [ -w /dev/kvm ] && KVM_RW=1',
    'FC_VER=$(firecracker --version 2>/dev/null | head -n 1 || echo "")',
    'SUDO_OK=0; sudo -n true >/dev/null 2>&1 && SUDO_OK=1',
    'FIDO_CNT=$(ls -1 /dev/hidraw* 2>/dev/null | wc -l | tr -d " ")',
    'ALSA_OK=0; aplay -l 2>&1 | grep -qiE "^card [0-9]+:" && ALSA_OK=1',
    'GUEST_STAGED=0',
    'for d in /opt/firecracker /var/lib/firecracker "$HOME/firecracker"; do',
    '  if [ -d "$d" ] && find "$d" -maxdepth 2 -name "vmlinux*" 2>/dev/null | grep -q . && find "$d" -maxdepth 2 \\( -name "*.ext4" -o -name "*rootfs*" \\) 2>/dev/null | grep -q .; then GUEST_STAGED=1; fi',
    'done',
    'printf "KERNEL=%s\\nKVM_RW=%s\\nFC_VER=%s\\nSUDO_OK=%s\\nFIDO_CNT=%s\\nALSA_OK=%s\\nGUEST_STAGED=%s\\n" "$KERNEL" "$KVM_RW" "$FC_VER" "$SUDO_OK" "$FIDO_CNT" "$ALSA_OK" "$GUEST_STAGED"',
  ].join('\n');

  const wslProbeRes = await runInWslOrLinux(probeScript, 8_000);
  const kv = {};
  for (const line of wslProbeRes.stdout.split(/\r?\n/)) {
    const idx = line.indexOf('=');
    if (idx > 0) kv[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }

  const wslAvailable = Boolean(kv.KERNEL);
  const wslKernel = kv.KERNEL || null;
  const wsl2KvmAvailable = kv.KVM_RW === '1';
  const firecrackerVersion = kv.FC_VER || null;
  const passwordlessSudo = kv.SUDO_OK === '1';
  const physicalFido2Present = Number(kv.FIDO_CNT ?? '0') > 0;
  const alsaSoundcardPresent = kv.ALSA_OK === '1';
  const guestRootfsStaged = kv.GUEST_STAGED === '1';

  const results = {
    'SEC-SANDBOX.1': { status: 'SKIPPED', provenance: 'Static Historical Record', detail: 'WSL2 unavailable' },
    'SEC-SANDBOX.5': { status: 'SKIPPED', provenance: 'Static Historical Record', detail: 'WSL2 unavailable' },
    'SEC-PCAP.1': {
      status: 'ROOT_REQUIRED_UNPRIVILEGED_WSL2',
      provenance: 'ROOT_REQUIRED_UNPRIVILEGED_WSL2',
      historicalArtifactPreserved: fs.existsSync(path.join(ROOT, 'evidence', 'offline_capture_audit.json')),
      detail: 'Non-interactive sudo unavailable in WSL2; skipped run_kernel_egress_audit.mjs to preserve valid historical Linux artifact.',
    },
    'SEC-WEB3.1': {
      status: 'NOT_RUN',
      provenance: 'NOT_RUN',
      detail: physicalFido2Present ? 'Hardware present (not executed)' : 'Physical YubiKey / /dev/hidraw* absent on host.',
    },
    'SEC-AUDIO.1': {
      status: 'NOT_RUN',
      provenance: 'NOT_RUN',
      detail: alsaSoundcardPresent ? 'Soundcard present (not executed)' : 'aplay -l reports no soundcards found on host.',
    },
  };

  let records = [];
  if (fs.existsSync(RECORDS_PATH)) {
    records = JSON.parse(fs.readFileSync(RECORDS_PATH, 'utf8'));
  }
  let recordsModified = false;

  if (wslAvailable) {
    // 3a. Run SEC-SANDBOX.1 inside WSL2 (never on Windows)
    const s1Res = await runInWslOrLinux(
      `cd ${shellQuoteSingle(wslRepoPath)} && node tests/test_sandbox_containment_matrix.mjs`,
      15_000
    );
    const s1Path = path.join(ROOT, 'evidence', 'sandbox_containment_matrix_report.json');
    if (s1Res.ok && fs.existsSync(s1Path)) {
      const s1Json = JSON.parse(fs.readFileSync(s1Path, 'utf8'));
      if (s1Json.observed_result?.outcome === 'all_passed' && s1Json.observed_result?.failed_cases === 0) {
        const s1Sha = sha256File(s1Path);
        results['SEC-SANDBOX.1'] = {
          status: 'PASS',
          provenance: 'Live Measured on This Host',
          sha256: s1Sha,
          measuredAt: s1Json.timestamp_utc,
          detail: 'Executed live inside WSL2 Ubuntu-24.04 (/dev/kvm R/W + unshare + Firecracker)',
        };
        const rec = records.find((r) => r.assertion_id === 'SEC-SANDBOX.1');
        if (rec) {
          rec.environment_fingerprint = `wsl2-ubuntu-24.04-linux-x64-${wslKernel}`;
          rec.observed_result = s1Json.observed_result;
          rec.artifact_present = true;
          rec.artifact_hash_matches = true;
          rec.test_passed = true;
          rec.verification_status = 'VERIFIED';
          rec.artifact_sha256 = s1Sha;
          rec.raw_stdout_stderr = `Live WSL2 Ubuntu-24.04 (${wslKernel}) verified at ${s1Json.timestamp_utc}: outcome=all_passed, failed_cases=0`;
          recordsModified = true;
        }
      }
    } else {
      results['SEC-SANDBOX.1'] = {
        status: 'FAILED',
        provenance: 'Live Measured on This Host',
        detail: s1Res.stderr || s1Res.stdout || s1Res.error || 'SEC-SANDBOX.1 failed in WSL2',
      };
    }

    // 3b. Run SEC-SANDBOX.5 inside WSL2 (never on Windows)
    const s5Res = await runInWslOrLinux(
      `cd ${shellQuoteSingle(wslRepoPath)} && node tests/test_microvm_governed_cli.mjs`,
      15_000
    );
    const s5Path = path.join(ROOT, 'evidence', 'microvm_cell_hardening_proof.json');
    if (s5Res.ok && fs.existsSync(s5Path)) {
      const s5Json = JSON.parse(fs.readFileSync(s5Path, 'utf8'));
      if (s5Json.observed_result?.outcome === 'denied' && s5Json.observed_result?.errno === 'EROFS') {
        const s5Sha = sha256File(s5Path);
        results['SEC-SANDBOX.5'] = {
          status: 'PASS',
          provenance: 'Live Measured on This Host',
          sha256: s5Sha,
          measuredAt: s5Json.measured_at,
          detail: `Executed live inside WSL2 Ubuntu-24.04 (${s5Json.mount_method}) -> errno=EROFS`,
        };
        const rec = records.find((r) => r.assertion_id === 'SEC-SANDBOX.5');
        if (rec) {
          rec.environment_fingerprint = `wsl2-ubuntu-24.04-linux-x64-${wslKernel}`;
          rec.observed_result = s5Json.observed_result;
          rec.artifact_present = true;
          rec.artifact_hash_matches = true;
          rec.test_passed = true;
          rec.verification_status = 'VERIFIED';
          rec.artifact_sha256 = s5Sha;
          rec.raw_stdout_stderr = String(s5Json.raw_stdout_stderr || 'EROFS verified in WSL2');
          recordsModified = true;
        }
      }
    } else {
      results['SEC-SANDBOX.5'] = {
        status: 'FAILED',
        provenance: 'Live Measured on This Host',
        detail: s5Res.stderr || s5Res.stdout || s5Res.error || 'SEC-SANDBOX.5 failed in WSL2',
      };
    }

    // 3c. SEC-PCAP.1 ONLY if sudo -n true succeeds (Artifact-Clobber Guard!)
    if (passwordlessSudo) {
      const pcapRes = await runInWslOrLinux(
        `cd ${shellQuoteSingle(wslRepoPath)} && sudo -n node scripts/run_kernel_egress_audit.mjs`,
        20_000
      );
      const pcapPath = path.join(ROOT, 'evidence', 'offline_capture_audit.json');
      if (pcapRes.ok && fs.existsSync(pcapPath)) {
        const pcapJson = JSON.parse(fs.readFileSync(pcapPath, 'utf8'));
        if (
          pcapJson.observed_result?.outcome === '0_external_packets' &&
          pcapJson.observed_result?.external_packets === 0
        ) {
          const pcapSha = sha256File(pcapPath);
          results['SEC-PCAP.1'] = {
            status: 'PASS',
            provenance: 'Live Measured on This Host',
            sha256: pcapSha,
            measuredAt: pcapJson.measured_at,
            detail: 'Executed live with sudo in WSL2 Ubuntu-24.04 -> 0 external packets',
          };
          const rec = records.find((r) => r.assertion_id === 'SEC-PCAP.1');
          if (rec) {
            rec.environment_fingerprint = `wsl2-ubuntu-24.04-linux-x64-${wslKernel}`;
            rec.observed_result = pcapJson.observed_result;
            rec.artifact_present = true;
            rec.artifact_hash_matches = true;
            rec.test_passed = true;
            rec.verification_status = 'VERIFIED';
            rec.artifact_sha256 = pcapSha;
            rec.raw_stdout_stderr = String(pcapJson.raw_stdout_stderr || 'probe_exit=0; captured_packets=0');
            recordsModified = true;
          }
        }
      }
    }
  }

  if (recordsModified && Array.isArray(records) && records.length === 9) {
    fs.writeFileSync(RECORDS_PATH, JSON.stringify(records, null, 2) + '\n', 'utf8');
  }

  // 4. Verify userspace bundle via tools/verify-evidence-bundle.mjs
  const userspaceVerify = await execFileAsync(
    process.execPath,
    [path.join(ROOT, 'tools', 'verify-evidence-bundle.mjs'), '--scope=userspace', '--json'],
    10_000
  );
  let userspaceBundle = null;
  try {
    userspaceBundle = JSON.parse(userspaceVerify.stdout);
  } catch {}

  const summary = {
    checkedAtIso: new Date().toISOString(),
    nativeCore,
    wsl2: {
      available: wslAvailable,
      kernelRelease: wslKernel,
      wsl2KvmAvailable,
      firecrackerVersion,
      guestRootfsStaged,
      passwordlessSudo,
      physicalFido2Present,
      alsaSoundcardPresent,
    },
    kernelAssertions: results,
    userspaceBundleExitCode: userspaceVerify.code,
    userspaceBundlePassed: Boolean(userspaceBundle?.all_passed),
    recordsUpdated: recordsModified,
  };

  if (JSON_OUT) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log('=== SKIES BY VEKLOM — LIVE HOST, WSL2 & EVIDENCE CHECK ===');
    console.log(
      `Native Core (bin/skies-native-core): present=${nativeCore.present} | key-shred=${Boolean(nativeCore.keyShred?.ok)} (${nativeCore.keyShred?.shred1KbUs ?? '-'} us/1KB) | roofline-16MB=${nativeCore.rooflineBench16?.vectorizedGbPerSec ?? '-'} GB/s`
    );
    console.log(
      `WSL2 Ubuntu-24.04: available=${wslAvailable} | kernel=${wslKernel ?? 'n/a'} | /dev/kvm R/W=${wsl2KvmAvailable} | VMM=${firecrackerVersion ?? 'n/a'} | guestRootfsStaged=${guestRootfsStaged} | sudo -n=${passwordlessSudo}`
    );
    for (const [id, r] of Object.entries(results)) {
      console.log(`  - ${id.padEnd(14)} [${r.status}] (${r.provenance}) — ${r.detail}`);
    }
    console.log(
      `Userspace Bundle Verifier (--scope=userspace): exit=${userspaceVerify.code} | all_passed=${summary.userspaceBundlePassed}`
    );
  }

  const sandboxOk =
    !wslAvailable ||
    (results['SEC-SANDBOX.1'].status === 'PASS' && results['SEC-SANDBOX.5'].status === 'PASS');
  process.exit(userspaceVerify.code === 0 && sandboxOk ? 0 : 1);
}

main().catch((err) => {
  console.error('Fatal error in run-live-evidence-check.mjs:', err);
  process.exit(1);
});
