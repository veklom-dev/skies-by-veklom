#!/usr/bin/env node
/**
 * tests/test_source_preservation_audit.mjs
 *
 * Milestone 4 (R4 Source Preservation & Anti-Mock Audit):
 * 1. Reads readonly_baseline_manifest.json (default or via --manifest <path>) and
 *    non-destructively verifies every read-only directory (vchip, virtualdb, mini,
 *    ref (4), raftslab, veklom-sovereign-engine (2), and CapabilityOS absence) has
 *    exact matching file count, total bytes, per-file SHA-256 hashes, and deterministic
 *    SHA-256 directory digest (zero modified, added, or deleted files).
 *    - Exception ONLY for `raftslab` live SQLite WAL files (`data/raftslab.db`,
 *      `data/raftslab.db-shm`, `data/raftslab.db-wal`): if and ONLY if an external
 *      `raftslab` `server.ts` daemon is actively running via Win32_Process AND zero
 *      other files in `raftslab` changed (all 8,739+ non-WAL files match exact SHA-256
 *      and codepoint digest), classify those 3 files as `LIVE_EXTERNAL_DAEMON_WAL`
 *      (non-blocking info) and exit 0. Otherwise fail closed (exit 1).
 * 2. Scans src/ and server.ts to verify zero seedCommunity.ts mock/seed artifacts,
 *    zero hardcoded fake Ed25519 signature checks (sig:ed25519:, length === 64 checks),
 *    and zero weak crypto fallbacks (FALLBACK_DEFAULT_KEY, XOR keystream, Math.random
 *    in crypto/vault modules).
 *
 * Exits 0 only if all checks pass; exits 1 with JSON/stdout diagnostics otherwise.
 */

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const DEFAULT_MANIFEST_PATH =
  'C:\\Users\\veklom\\.gemini\\antigravity\\brain\\d5615056-21c0-4c95-bd28-a5826200e8b8\\scratch\\.agents\\teamwork\\orchestrator_1\\readonly_baseline_manifest.json';

const RAFTSLAB_LIVE_WAL_FILES = new Set([
  'data/raftslab.db',
  'data/raftslab.db-shm',
  'data/raftslab.db-wal',
]);

function parseArgs(argv) {
  let manifestPath = process.env.SKIES_READONLY_MANIFEST || DEFAULT_MANIFEST_PATH;
  let jsonOnly = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--manifest' && argv[i + 1]) {
      manifestPath = argv[++i];
    } else if (arg.startsWith('--manifest=')) {
      manifestPath = arg.slice('--manifest='.length);
    } else if (arg === '--json') {
      jsonOnly = true;
    }
  }
  return { manifestPath, jsonOnly };
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.allocUnsafe(64 * 1024);
    let bytesRead = 0;
    while ((bytesRead = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
      hash.update(bytesRead === buf.length ? buf : buf.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex');
}

function walkFiles(rootDir) {
  const results = [];
  const stack = [rootDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        const stat = fs.statSync(fullPath);
        const rel = path.relative(rootDir, fullPath).replace(/\\/g, '/');
        results.push({
          relative_path: rel,
          bytes: stat.size,
          sha256: sha256File(fullPath),
        });
      }
    }
  }
  return results;
}

function computeCodepointDigest(fileEntries) {
  const lines = fileEntries.map((f) => `${f.sha256}  ${f.relative_path}`).sort();
  return crypto.createHash('sha256').update(lines.join('\n'), 'utf8').digest('hex');
}

function probeLiveExternalRaftslabDaemon() {
  if (process.platform !== 'win32') {
    return { active: false, processes: [], reason: 'non-win32 host' };
  }
  try {
    const psScript = [
      "$procs = Get-CimInstance Win32_Process -Filter \"Name = 'node.exe'\" | Where-Object { $_.CommandLine -match 'raftslab' -and $_.CommandLine -match 'server\\.ts' }",
      '$procs | Select-Object ProcessId, Name, CommandLine | ConvertTo-Json -Compress',
    ].join('; ');
    const stdout = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-InputFormat', 'None', '-Command', psScript],
      {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 20000,
      }
    ).trim();
    if (!stdout) {
      return { active: false, processes: [] };
    }
    const parsed = JSON.parse(stdout);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    const valid = list.filter(
      (p) =>
        p &&
        typeof p.CommandLine === 'string' &&
        /raftslab/i.test(p.CommandLine) &&
        /server\.ts/i.test(p.CommandLine)
    );
    return {
      active: valid.length > 0,
      processes: valid.map((p) => ({
        pid: p.ProcessId,
        name: p.Name,
        commandLine: p.CommandLine,
      })),
    };
  } catch (err) {
    return {
      active: false,
      processes: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function verifyReadOnlyManifest(manifestPath) {
  if (!fs.existsSync(manifestPath)) {
    return {
      passed: false,
      manifestPath,
      error: `MANIFEST_NOT_FOUND: ${manifestPath}`,
      targets: [],
    };
  }

  const raw = fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, '');
  const manifest = JSON.parse(raw);
  const targetResults = [];
  let allPassed = true;

  for (const expectedTarget of manifest.read_only_targets ?? []) {
    const targetPath = expectedTarget.path;
    const currentlyExists = fs.existsSync(targetPath);

    if (!expectedTarget.exists) {
      const passed = !currentlyExists;
      if (!passed) allPassed = false;
      targetResults.push({
        label: expectedTarget.label,
        path: targetPath,
        expected_exists: false,
        actual_exists: currentlyExists,
        passed,
        reason: passed ? 'ABSENT_AS_EXPECTED' : 'UNEXPECTED_DIRECTORY_CREATED',
      });
      continue;
    }

    if (!currentlyExists) {
      allPassed = false;
      targetResults.push({
        label: expectedTarget.label,
        path: targetPath,
        expected_exists: true,
        actual_exists: false,
        passed: false,
        reason: 'READONLY_TARGET_MISSING',
      });
      continue;
    }

    const liveFiles = walkFiles(targetPath);
    const liveTotalBytes = liveFiles.reduce((acc, f) => acc + f.bytes, 0);
    const expectedFiles = expectedTarget.files ?? [];

    const expectedMap = new Map(expectedFiles.map((f) => [f.relative_path, f]));
    const liveMap = new Map(liveFiles.map((f) => [f.relative_path, f]));

    const added = [];
    const deleted = [];
    const modified = [];

    for (const [rel, liveFile] of liveMap.entries()) {
      const exp = expectedMap.get(rel);
      if (!exp) {
        added.push(rel);
      } else if (exp.bytes !== liveFile.bytes || exp.sha256 !== liveFile.sha256) {
        modified.push({
          relative_path: rel,
          expected_bytes: exp.bytes,
          actual_bytes: liveFile.bytes,
          expected_sha256: exp.sha256,
          actual_sha256: liveFile.sha256,
        });
      }
    }

    for (const rel of expectedMap.keys()) {
      if (!liveMap.has(rel)) {
        deleted.push(rel);
      }
    }

    const expectedCodepointDigest = computeCodepointDigest(expectedFiles);
    const liveCodepointDigest = computeCodepointDigest(liveFiles);

    let passed =
      liveFiles.length === expectedTarget.file_count &&
      liveTotalBytes === expectedTarget.total_bytes &&
      added.length === 0 &&
      deleted.length === 0 &&
      modified.length === 0 &&
      liveCodepointDigest === expectedCodepointDigest;

    let liveExternalWalInfo = null;

    // Narrow, fail-closed allowance ONLY for `raftslab` live SQLite WAL files when
    // an external `raftslab` `server.ts` daemon is actively running on the host AND
    // 100% of all non-WAL files match exact count, total bytes, and SHA-256 digest.
    if (
      !passed &&
      expectedTarget.label === 'raftslab' &&
      liveFiles.length === expectedTarget.file_count &&
      added.length === 0 &&
      deleted.length === 0 &&
      modified.length > 0 &&
      modified.every((m) => RAFTSLAB_LIVE_WAL_FILES.has(m.relative_path))
    ) {
      const expectedNonWal = expectedFiles.filter((f) => !RAFTSLAB_LIVE_WAL_FILES.has(f.relative_path));
      const liveNonWal = liveFiles.filter((f) => !RAFTSLAB_LIVE_WAL_FILES.has(f.relative_path));
      const expectedNonWalBytes = expectedNonWal.reduce((acc, f) => acc + f.bytes, 0);
      const liveNonWalBytes = liveNonWal.reduce((acc, f) => acc + f.bytes, 0);
      const expectedNonWalDigest = computeCodepointDigest(expectedNonWal);
      const liveNonWalDigest = computeCodepointDigest(liveNonWal);

      const daemonProbe = probeLiveExternalRaftslabDaemon();
      const nonWalExactMatch =
        expectedNonWal.length === liveNonWal.length &&
        expectedNonWalBytes === liveNonWalBytes &&
        expectedNonWalDigest === liveNonWalDigest;

      if (daemonProbe.active && nonWalExactMatch) {
        passed = true;
        liveExternalWalInfo = {
          classification: 'LIVE_EXTERNAL_DAEMON_WAL',
          non_blocking_info: true,
          daemon_processes: daemonProbe.processes,
          non_wal_file_count: liveNonWal.length,
          non_wal_total_bytes: liveNonWalBytes,
          non_wal_codepoint_digest_sha256: liveNonWalDigest,
          wal_files_changed: modified.map((m) => m.relative_path),
        };
      } else {
        liveExternalWalInfo = {
          classification: 'RAFT_WAL_MISMATCH_FAIL_CLOSED',
          daemon_active: daemonProbe.active,
          non_wal_exact_match: nonWalExactMatch,
        };
      }
    }

    if (!passed) allPassed = false;

    targetResults.push({
      label: expectedTarget.label,
      path: targetPath,
      expected_exists: true,
      actual_exists: true,
      passed,
      expected_file_count: expectedTarget.file_count,
      actual_file_count: liveFiles.length,
      expected_total_bytes: expectedTarget.total_bytes,
      actual_total_bytes: liveTotalBytes,
      baseline_manifest_digest_sha256: expectedTarget.directory_digest_sha256,
      expected_codepoint_digest_sha256: expectedCodepointDigest,
      actual_codepoint_digest_sha256: liveCodepointDigest,
      ...(liveExternalWalInfo ? { live_external_daemon_wal: liveExternalWalInfo } : {}),
      added_files: added.slice(0, 25),
      deleted_files: deleted.slice(0, 25),
      modified_files: modified.slice(0, 25),
      added_count: added.length,
      deleted_count: deleted.length,
      modified_count: modified.length,
    });
  }

  // Extra CapabilityOS absence guard across Downloads, parent workspace, and user home
  const capabilityOsCandidates = [
    'C:\\Users\\veklom\\Downloads\\CapabilityOS',
    'C:\\Users\\veklom\\skiesbyveklom\\CapabilityOS',
    'C:\\Users\\veklom\\CapabilityOS',
  ];
  const unexpectedCapabilityOs = capabilityOsCandidates.filter((p) => fs.existsSync(p));
  if (unexpectedCapabilityOs.length > 0) {
    allPassed = false;
  }

  return {
    passed: allPassed,
    manifestPath,
    unexpectedCapabilityOs,
    targets: targetResults,
  };
}

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts']);

function collectRepoSourceFiles() {
  const files = [];
  const serverTs = path.join(REPO_ROOT, 'server.ts');
  if (fs.existsSync(serverTs)) {
    files.push(serverTs);
  }
  const srcDir = path.join(REPO_ROOT, 'src');
  if (fs.existsSync(srcDir)) {
    const stack = [srcDir];
    while (stack.length > 0) {
      const dir = stack.pop();
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
          files.push(full);
        }
      }
    }
  }
  return files.sort();
}

const FORBIDDEN_RULES = [
  {
    id: 'RAFT_SEED_COMMUNITY_ARTIFACT',
    description: 'raftslab seedCommunity.ts mock/seed artifacts must never be present in src/ or server.ts',
    regex: /\b(?:SEED_LIVE_ROOMS|SEED_LOBBY_POSTS|SEED_SPRINTS|SEED_NOTIFICATIONS|seedCommunity)\b|@nora\.k\b|@marc\.tremblay\b|Stateless MCP v2 Gateway \+ Biscuit Attenuation Bench/,
  },
  {
    id: 'FAKE_SIG_PREFIX_OR_MOCK_ED25519',
    description: 'Hardcoded fake Ed25519 signature prefixes (sig:ed25519:, ed25519:veklom:hw-) are forbidden',
    regex: /sig:ed25519:|ed25519:veklom:hw-/,
  },
  {
    id: 'FAKE_SIGNATURE_LENGTH_64_CHECK',
    description: 'Signature verification must not pass on length === 64 / !== 64 checks',
    regex: /(?:signature|sig|attestationSignature)\s*\.\s*length\s*(?:===|!==|==|!=)\s*64\b/,
  },
  {
    id: 'WEAK_CRYPTO_FALLBACK_KEY_OR_XOR',
    description: 'FALLBACK_DEFAULT_KEY, VCHIP_ENCLAVE_ROOT, and XOR keystream crypto fallbacks are forbidden',
    regex: /\b(?:FALLBACK_DEFAULT_KEY|VCHIP_ENCLAVE_ROOT)\b|XOR keystream derived from SHA-256|textBytes\[i\]\s*\^\s*byteMask/,
  },
];

const CRYPTO_NO_MATH_RANDOM_FILES = new Set([
  'src/lib/bucketEncryptionService.ts',
  'src/engine/privateVaultEngine.ts',
  'src/engine/vchipSubstrateEngine.ts',
  'src/engine/virtualDbOverlayEngine.ts',
]);

function stripCommentsPreservingLineNumbers(source) {
  let out = '';
  let i = 0;
  const n = source.length;
  let state = 'code'; // code | line_comment | block_comment | single | double | template

  while (i < n) {
    const ch = source[i];
    const next = i + 1 < n ? source[i + 1] : '';

    if (state === 'code') {
      if (ch === '/' && next === '/') {
        state = 'line_comment';
        out += '  ';
        i += 2;
        continue;
      }
      if (ch === '/' && next === '*') {
        state = 'block_comment';
        out += '  ';
        i += 2;
        continue;
      }
      if (ch === "'") {
        state = 'single';
      } else if (ch === '"') {
        state = 'double';
      } else if (ch === '`') {
        state = 'template';
      }
      out += ch;
      i += 1;
    } else if (state === 'line_comment') {
      if (ch === '\n' || ch === '\r') {
        if (ch === '\n') state = 'code';
        out += ch;
      } else {
        out += ' ';
      }
      i += 1;
    } else if (state === 'block_comment') {
      if (ch === '*' && next === '/') {
        state = 'code';
        out += '  ';
        i += 2;
      } else if (ch === '\n' || ch === '\r') {
        out += ch;
        i += 1;
      } else {
        out += ' ';
        i += 1;
      }
    } else if (state === 'single' || state === 'double' || state === 'template') {
      out += ch;
      if (ch === '\\' && i + 1 < n) {
        out += source[i + 1];
        i += 2;
        continue;
      }
      if (
        (state === 'single' && ch === "'") ||
        (state === 'double' && ch === '"') ||
        (state === 'template' && ch === '`')
      ) {
        state = 'code';
      }
      i += 1;
    }
  }
  return out;
}

function scanRepoForForbiddenArtifacts() {
  const files = collectRepoSourceFiles();
  const findings = [];

  for (const filePath of files) {
    const rel = path.relative(REPO_ROOT, filePath).replace(/\\/g, '/');
    const rawContent = fs.readFileSync(filePath, 'utf8');
    const content = stripCommentsPreservingLineNumbers(rawContent);
    const lines = content.split(/\r?\n/);

    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx];
      for (const rule of FORBIDDEN_RULES) {
        if (rule.regex.test(line)) {
          findings.push({
            rule: rule.id,
            file: rel,
            line: idx + 1,
            excerpt: line.trim().slice(0, 180),
          });
        }
      }
      if (CRYPTO_NO_MATH_RANDOM_FILES.has(rel) && /\bMath\.random\s*\(/.test(line)) {
        findings.push({
          rule: 'MATH_RANDOM_IN_CRYPTO_MODULE',
          file: rel,
          line: idx + 1,
          excerpt: line.trim().slice(0, 180),
        });
      }
    }
  }

  return {
    passed: findings.length === 0,
    filesScanned: files.length,
    findings,
  };
}

function main() {
  const { manifestPath, jsonOnly } = parseArgs(process.argv.slice(2));
  const manifestAudit = verifyReadOnlyManifest(manifestPath);
  const sourceAudit = scanRepoForForbiddenArtifacts();

  const overallPassed = manifestAudit.passed && sourceAudit.passed;
  const report = {
    audit: 'R4_SOURCE_PRESERVATION_AND_ANTI_MOCK_AUDIT',
    timestamp_utc: new Date().toISOString(),
    overall_passed: overallPassed,
    manifest_audit: manifestAudit,
    source_scan_audit: sourceAudit,
  };

  if (jsonOnly) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('=== R4 Source Preservation & Anti-Mock Audit ===');
    console.log(`Manifest: ${manifestAudit.manifestPath}`);
    for (const t of manifestAudit.targets) {
      if (!t.expected_exists) {
        console.log(
          `[${t.passed ? 'PASS' : 'FAIL'}] ${t.label} (${t.path}) -> absent=${!t.actual_exists}`
        );
      } else if (t.live_external_daemon_wal?.classification === 'LIVE_EXTERNAL_DAEMON_WAL') {
        const pids = t.live_external_daemon_wal.daemon_processes.map((p) => p.pid).join(',');
        console.log(
          `[PASS] ${t.label} | nonWalFiles=${t.live_external_daemon_wal.non_wal_file_count}/${t.live_external_daemon_wal.non_wal_file_count} | nonWalDigestMatch=true | LIVE_EXTERNAL_DAEMON_WAL (pid=${pids}, walChanged=${t.live_external_daemon_wal.wal_files_changed.join(', ')})`
        );
      } else {
        console.log(
          `[${t.passed ? 'PASS' : 'FAIL'}] ${t.label} | files=${t.actual_file_count}/${t.expected_file_count} | bytes=${t.actual_total_bytes}/${t.expected_total_bytes} | added=${t.added_count} deleted=${t.deleted_count} modified=${t.modified_count} | codepointDigestMatch=${t.actual_codepoint_digest_sha256 === t.expected_codepoint_digest_sha256}`
        );
      }
    }
    console.log(
      `[${sourceAudit.passed ? 'PASS' : 'FAIL'}] Source scan (${sourceAudit.filesScanned} files in src/ + server.ts) -> findings=${sourceAudit.findings.length}`
    );
    if (!overallPassed) {
      console.error(JSON.stringify(report, null, 2));
    }
  }

  process.exit(overallPassed ? 0 : 1);
}

main();
