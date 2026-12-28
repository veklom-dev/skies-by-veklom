#!/usr/bin/env node
/**
 * tools/verify-evidence-bundle.mjs
 *
 * Fail-Closed Black-Box Verifier for evidence/assertion_records_16pt.json.
 * Strictly separates:
 *   1. artifact_present      (file exists on disk)
 *   2. artifact_hash_matches (live SHA-256 === recorded artifact_sha256)
 *   3. test_outcome_matches  (deep match of expected_result vs live artifact + record observed_result)
 *
 * Rejects fail-closed (exit 1) on:
 *   - "OK_PRESENT" conflation (presence != EROFS / security pass)
 *   - Non-immutable placeholder commits ("mochi-puff-internal-beta-rc1-HEAD" or non-40-hex)
 *   - Invalid port labels ("UDP/100000" or ":100000")
 *   - SEC-SANDBOX.5 returning EACCES instead of EROFS
 *   - SEC-PCAP.1 recording external_packets > 0 or tcp_sockets > 0
 *   - Missing artifacts or SHA-256 tampering
 *
 * Usage:
 *   node tools/verify-evidence-bundle.mjs                   # Strict 9/9 release gate
 *   node tools/verify-evidence-bundle.mjs --scope=userspace # Verify real on-disk userspace artifacts
 *   node tools/verify-evidence-bundle.mjs --self-test       # Run fault-injection self-test (EACCES + 1 leaked pkt)
 *   node tools/verify-evidence-bundle.mjs --json            # Machine-readable JSON output
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const RECORDS_PATH = path.join(ROOT, 'evidence', 'assertion_records_16pt.json');
const GIT_SHA_REGEX = /^[0-9a-f]{40}$/;
const INVALID_PORT_REGEX = /(?:UDP\/100000|:[ \t]*100000\b)/i;

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function deepMatchExpected(expected, observed) {
  if (!expected || !observed || typeof expected !== 'object' || typeof observed !== 'object') {
    return false;
  }
  for (const [key, val] of Object.entries(expected)) {
    if (key === 'marker') continue;
    if (observed[key] !== val) {
      return false;
    }
  }
  return true;
}

function extractLiveObserved(assertionId, liveArtifact) {
  if (liveArtifact.observed_result) return liveArtifact.observed_result;
  if (assertionId === 'FALS-MATRIX.1') {
    const passedCount = Number(liveArtifact.passedCount ?? 0);
    const failedCount = Number(liveArtifact.failedCount ?? 0);
    return {
      operation: 'adversarial_falsification_suite',
      outcome: liveArtifact.allPassed && passedCount === 26 ? '26_passed' : 'FAILED',
      passed_count: passedCount,
      failed_count: failedCount,
    };
  }
  return null;
}

function verifyRecords(records, { rootDir = ROOT, scope = 'all', checkDisk = true } = {}) {
  let allPassed = true;
  const results = [];

  for (const rec of records) {
    const failures = [];
    const layer = rec.execution_layer ?? 'verified_userspace_local';
    const inScope = scope === 'all' || layer === 'verified_userspace_local';
    const artifactPath = path.join(rootDir, rec.evidence_artifact_path ?? '');

    if (!rec.assertion_id || !rec.expected_result || !rec.observed_result) {
      failures.push('SCHEMA_INVALID');
    }

    const obsStr =
      typeof rec.observed_result === 'string'
        ? rec.observed_result
        : JSON.stringify(rec.observed_result ?? {});
    if (
      rec.observed_result === 'OK_PRESENT' ||
      (typeof rec.observed_result === 'object' && rec.observed_result?.outcome === 'OK_PRESENT') ||
      obsStr.includes('OK_PRESENT')
    ) {
      failures.push('PRESENCE_CONFLATED_WITH_PASS (OK_PRESENT forbidden)');
    }

    if (
      rec.runtime_commit_hash === 'mochi-puff-internal-beta-rc1-HEAD' ||
      /mochi-puff/i.test(String(rec.runtime_commit_hash ?? '')) ||
      !GIT_SHA_REGEX.test(String(rec.runtime_commit_hash ?? ''))
    ) {
      failures.push('NON_IMMUTABLE_COMMIT_PLACEHOLDER');
    }

    const serializedCheck = JSON.stringify({
      cmd: rec.exact_test_command,
      stdout: rec.raw_stdout_stderr,
      exp: rec.expected_result,
      obs: rec.observed_result,
    });
    if (INVALID_PORT_REGEX.test(serializedCheck)) {
      failures.push('INVALID_UDP_PORT_LABEL (use QUIC UDP/443 Logical Channel 100000)');
    }

    let present = false;
    let hashMatches = false;
    let outcomeMatches = false;

    if (checkDisk) {
      present = fs.existsSync(artifactPath) && fs.statSync(artifactPath).isFile();
      if (!present) {
        if (inScope) {
          failures.push(
            layer === 'kernel_microvm_required'
              ? 'ARTIFACT_MISSING (UNVERIFIED_KERNEL_PENDING)'
              : 'ARTIFACT_MISSING'
          );
        }
      } else {
        const actualHash = sha256File(artifactPath);
        hashMatches = actualHash === rec.artifact_sha256;
        if (!hashMatches) {
          failures.push(`HASH_MISMATCH (expected=${rec.artifact_sha256}, actual=${actualHash})`);
        }
        if (hashMatches) {
          if (rec.evidence_artifact_path.endsWith('.json')) {
            try {
              const rawText = fs.readFileSync(artifactPath, 'utf8');
              if (INVALID_PORT_REGEX.test(rawText)) {
                failures.push('INVALID_UDP_PORT_LABEL');
              }
              const liveArtifact = JSON.parse(rawText);
              const liveObs = extractLiveObserved(rec.assertion_id, liveArtifact);
              outcomeMatches =
                deepMatchExpected(rec.expected_result, liveObs) &&
                deepMatchExpected(rec.expected_result, rec.observed_result);
            } catch {
              failures.push('ARTIFACT_JSON_CORRUPT');
            }
          } else {
            const text = fs.readFileSync(artifactPath, 'utf8');
            if (INVALID_PORT_REGEX.test(text)) {
              failures.push('INVALID_UDP_PORT_LABEL');
            }
            const marker = rec.expected_result?.marker;
            outcomeMatches = Boolean(marker && text.includes(marker));
          }
        }
      }
    } else {
      present = Boolean(rec.artifact_present);
      hashMatches = Boolean(rec.artifact_hash_matches);
      outcomeMatches = deepMatchExpected(rec.expected_result, rec.observed_result);
      if (!present && inScope) failures.push('ARTIFACT_MISSING');
      if (present && !hashMatches) failures.push('HASH_MISMATCH');
    }

    if (present && hashMatches && !outcomeMatches && failures.length === 0) {
      failures.push(
        `OUTCOME_MISMATCH (expected=${JSON.stringify(rec.expected_result)}, observed=${JSON.stringify(rec.observed_result)})`
      );
    }

    const passed = inScope ? failures.length === 0 && present && hashMatches && outcomeMatches : failures.length === 0;
    if (!passed) allPassed = false;

    results.push({
      assertion_id: rec.assertion_id,
      execution_layer: layer,
      in_scope: inScope,
      artifact_present: present,
      artifact_hash_matches: hashMatches,
      test_outcome_matches: outcomeMatches,
      status: !inScope && !present ? 'NOT_RUN_OUT_OF_SCOPE' : passed ? 'PASS' : 'FAIL_CLOSED',
      failures,
    });
  }

  return { allPassed, exitCode: allPassed ? 0 : 1, results };
}

function runFaultInjectionSelfTest() {
  const validSha = 'a84f3c91d20e7b44f12c9e88a31d7b5f0c94e21a';
  const hash = 'b'.repeat(64);
  const mk = (id, exp, obs, extra = {}) => ({
    assertion_id: id,
    execution_layer: 'kernel_microvm_required',
    exact_test_command: 'node test.mjs',
    runtime_commit_hash: validSha,
    working_tree_dirty: false,
    expected_result: exp,
    observed_result: obs,
    artifact_present: true,
    artifact_hash_matches: true,
    evidence_artifact_path: `evidence/${id}.json`,
    artifact_sha256: hash,
    raw_stdout_stderr: 'QUIC UDP/443 Logical Channel 100000',
    ...extra,
  });

  const faultBundle = [
    mk(
      'SEC-WEB3.1',
      { operation: 'webauthn_hardware_transport', outcome: 'verified', user_verification: 'required' },
      { operation: 'webauthn_hardware_transport', outcome: 'verified', user_verification: 'required' }
    ),
    mk(
      'SEC-SANDBOX.1',
      { operation: 'microvm_containment_matrix', outcome: 'all_passed', failed_cases: 0 },
      { operation: 'microvm_containment_matrix', outcome: 'all_passed', failed_cases: 0 }
    ),
    mk(
      'SEC-SANDBOX.5',
      { operation: 'write_to_protected_path', outcome: 'denied', errno: 'EROFS' },
      { operation: 'write_to_protected_path', outcome: 'denied', errno: 'EACCES' }
    ),
    mk(
      'SEC-PCAP.1',
      { operation: 'outbound_egress_capture', outcome: '0_external_packets', external_packets: 0, tcp_sockets: 0 },
      { operation: 'outbound_egress_capture', outcome: 'leaked', external_packets: 1, tcp_sockets: 1 }
    ),
  ];

  const faultRun = verifyRecords(faultBundle, { checkDisk: false });
  const sandbox5 = faultRun.results.find((r) => r.assertion_id === 'SEC-SANDBOX.5');
  const pcap1 = faultRun.results.find((r) => r.assertion_id === 'SEC-PCAP.1');

  const okPresentRun = verifyRecords(
    [
      mk(
        'SEC-SANDBOX.5',
        { operation: 'write_to_protected_path', outcome: 'denied', errno: 'EROFS' },
        'OK_PRESENT'
      ),
    ],
    { checkDisk: false }
  );

  const mochiRun = verifyRecords(
    [
      mk(
        'SEC-WEB3.1',
        { operation: 'webauthn_hardware_transport', outcome: 'verified', user_verification: 'required' },
        { operation: 'webauthn_hardware_transport', outcome: 'verified', user_verification: 'required' },
        { runtime_commit_hash: 'mochi-puff-internal-beta-rc1-HEAD' }
      ),
    ],
    { checkDisk: false }
  );

  for (const r of faultRun.results) {
    const tag = r.status === 'PASS' ? '[PASS]' : '[FAIL]';
    console.log(
      `${tag} ${r.assertion_id} | present=${r.artifact_present} | hash_ok=${r.artifact_hash_matches} | outcome_ok=${r.test_outcome_matches}${
        r.failures.length ? ` | reasons=${r.failures.join(', ')}` : ''
      }`
    );
  }

  const selfTestOk =
    faultRun.exitCode === 1 &&
    sandbox5?.status === 'FAIL_CLOSED' &&
    sandbox5.artifact_present === true &&
    sandbox5.artifact_hash_matches === true &&
    sandbox5.test_outcome_matches === false &&
    pcap1?.status === 'FAIL_CLOSED' &&
    okPresentRun.exitCode === 1 &&
    mochiRun.exitCode === 1;

  console.log(
    selfTestOk
      ? '\nSelf-test PASSED: Verifier cleanly rejected EACCES, 1 leaked packet, OK_PRESENT, and mochi-puff placeholder (exit 0).'
      : '\nSelf-test FAILED.'
  );
  process.exit(selfTestOk ? 0 : 1);
}

const args = process.argv.slice(2);
if (args.includes('--self-test')) {
  runFaultInjectionSelfTest();
}

const scopeArg = args.find((a) => a.startsWith('--scope='));
const scope = scopeArg ? scopeArg.split('=')[1] : 'all';
const jsonOut = args.includes('--json');

if (!fs.existsSync(RECORDS_PATH)) {
  console.error(`FAIL-CLOSED: Missing ${RECORDS_PATH}`);
  process.exit(1);
}

let records;
try {
  records = JSON.parse(fs.readFileSync(RECORDS_PATH, 'utf8'));
} catch (err) {
  console.error(`FAIL-CLOSED: Invalid JSON in assertion_records_16pt.json: ${err.message}`);
  process.exit(1);
}

if (!Array.isArray(records) || records.length !== 9) {
  console.error(
    `FAIL-CLOSED: Expected exactly 9 assertion records, found ${Array.isArray(records) ? records.length : 'non-array'}`
  );
  process.exit(1);
}

const { allPassed, exitCode, results } = verifyRecords(records, { rootDir: ROOT, scope, checkDisk: true });

if (jsonOut) {
  console.log(JSON.stringify({ scope, exit_code: exitCode, all_passed: allPassed, results }, null, 2));
} else {
  for (const r of results) {
    const tag = r.status === 'PASS' ? '[PASS]' : r.status === 'NOT_RUN_OUT_OF_SCOPE' ? '[SKIP]' : '[FAIL]';
    console.log(
      `${tag} ${r.assertion_id} | present=${r.artifact_present} | hash_ok=${r.artifact_hash_matches} | outcome_ok=${r.test_outcome_matches}${
        r.failures.length ? ` | reasons=${r.failures.join(', ')}` : ''
      }`
    );
  }
  if (!allPassed) {
    console.error('\nLocal verifier FAILED CLOSED (exit 1). Do not ship or claim verification.');
  } else {
    console.log(
      `\nLocal verifier passed (exit 0, scope=${scope}) — all in-scope assertions verified against disk digests and expected outcomes.`
    );
  }
}

process.exit(exitCode);
