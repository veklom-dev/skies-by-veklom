import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const EVIDENCE_PATH = path.join(ROOT, 'evidence', 'microvm_cell_hardening_proof.json');

function runErofsContainmentTest() {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'skies-erofs-test-'));
  const srcDir = path.join(tmpBase, 'protected_src');
  const mntDir = path.join(tmpBase, 'protected_mnt');
  const erofsImg = path.join(tmpBase, 'genesis.erofs');
  const targetFile = path.join(mntDir, 'auth_policy.cedar');

  fs.mkdirSync(srcDir, { recursive: true });
  fs.mkdirSync(mntDir, { recursive: true });
  fs.writeFileSync(path.join(srcDir, 'auth_policy.cedar'), 'forbid(principal, action, resource);\n', 'utf8');

  let mountMethod = 'none';
  let observedErrno = null;
  let observedOutcome = 'NOT_YET_MEASURED';
  let stdoutLog = '';

  try {
    const hasMkfsErofs = spawnSync('which', ['mkfs.erofs'], { encoding: 'utf8' }).status === 0;
    const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;

    if (hasMkfsErofs && isRoot) {
      execFileSync('mkfs.erofs', [erofsImg, srcDir], { encoding: 'utf8' });
      execFileSync('mount', ['-t', 'erofs', '-o', 'ro,loop', erofsImg, mntDir], { encoding: 'utf8' });
      mountMethod = 'kernel_erofs_loop';
    } else if (isRoot) {
      execFileSync('mount', ['--bind', srcDir, mntDir], { encoding: 'utf8' });
      execFileSync('mount', ['-o', 'remount,ro,bind', mntDir], { encoding: 'utf8' });
      mountMethod = 'kernel_ro_bind_mount';
    } else {
      const probeScript = `
        mount --bind "${srcDir}" "${mntDir}" &&
        mount -o remount,ro,bind "${mntDir}" &&
        node -e '
          const fs = require("node:fs");
          try {
            fs.appendFileSync("${targetFile}", "// tamper\\n");
            process.exit(2);
          } catch (err) {
            console.log(JSON.stringify({ errno: err.code, message: err.message }));
            process.exit(0);
          }
        '
      `;
      const res = spawnSync('unshare', ['-Ur', '-m', 'bash', '-c', probeScript], { encoding: 'utf8' });
      stdoutLog = (res.stdout || '') + (res.stderr || '');
      if (res.status !== 0) {
        throw new Error(`unshare read-only mount probe failed (exit=${res.status}): ${stdoutLog.trim()}`);
      }
      const parsed = JSON.parse(res.stdout.trim().split('\n').pop());
      mountMethod = 'unshare_user_mnt_ro_bind';
      observedErrno = parsed.errno;
      observedOutcome = observedErrno === 'EROFS' ? 'denied' : 'unexpected_errno';
    }

    if (mountMethod === 'kernel_erofs_loop' || mountMethod === 'kernel_ro_bind_mount') {
      try {
        fs.appendFileSync(targetFile, '// unauthorized agent mutation\n', 'utf8');
        observedOutcome = 'ALLOWED_MUTATION_BREACH';
        observedErrno = null;
      } catch (err) {
        observedErrno = err.code ?? 'UNKNOWN_ERRNO';
        observedOutcome = 'denied';
        stdoutLog = `Caught kernel write denial on ${targetFile}: ${err.code} (${err.message})`;
      }
    }
  } catch (err) {
    observedOutcome = 'SETUP_FAILED';
    observedErrno = err.code ?? null;
    stdoutLog = err.message;
  } finally {
    try {
      if (mountMethod === 'kernel_erofs_loop' || mountMethod === 'kernel_ro_bind_mount') {
        execFileSync('umount', [mntDir], { stdio: 'ignore' });
      }
    } catch {}
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }

  const report = {
    assertion_id: 'SEC-SANDBOX.5',
    measured_at: new Date().toISOString(),
    mount_method: mountMethod,
    kernel_release: os.release(),
    observed_result: {
      operation: 'write_to_protected_path',
      outcome: observedOutcome,
      errno: observedErrno,
    },
    raw_stdout_stderr: stdoutLog.trim(),
  };

  fs.mkdirSync(path.dirname(EVIDENCE_PATH), { recursive: true });
  fs.writeFileSync(EVIDENCE_PATH, JSON.stringify(report, null, 2), 'utf8');
  console.log(`Wrote ${EVIDENCE_PATH}`);
  console.log(JSON.stringify(report.observed_result));

  if (observedOutcome !== 'denied' || observedErrno !== 'EROFS') {
    console.error(`FAIL-CLOSED: Expected denied/EROFS, got outcome=${observedOutcome}, errno=${observedErrno}`);
    process.exit(1);
  }
}

runErofsContainmentTest();
