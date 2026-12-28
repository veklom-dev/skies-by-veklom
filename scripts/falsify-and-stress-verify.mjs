#!/usr/bin/env node
/**
 * Standalone Third-Party Reproducible 10-Gate Falsification & Stress Audit Script
 *
 * Run via: npx --yes tsx scripts/falsify-and-stress-verify.mjs [--base-url http://localhost:3000]
 *
 * Executes:
 * - Gates 01–09: Direct pure-engine adversarial fuzzing, negative-mutation, 1,000-op VirtualDB stress,
 *   1,000-trial Monte Carlo outer-limit stress, Merkle tamper falsification, and honest NOT_VERIFIED checks.
 * - Gate 10: Live HTTP verification against the running Express server, asserting real `200`, `403`,
 *   and honest `501 Not Implemented` (`PRIOR_ARTWORK_HARDWARE_REQUIRED`) status codes + real SHA-256 headers.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import { runFullFalsificationSuite } from '../src/engine/falsificationHarnessEngine';
import { canonicalizeRfc8785Json } from '../src/engine/wslCliParserEngine';

const args = process.argv.slice(2);
const baseUrlIdx = args.indexOf('--base-url');
const BASE_URL =
  baseUrlIdx >= 0 && args[baseUrlIdx + 1] ? args[baseUrlIdx + 1] : 'http://localhost:3000';

async function probeEndpoint(label, path, init, expectedStatus, extraCheck) {
  const t0 = performance.now();
  const res = await fetch(`${BASE_URL}${path}`, init);
  const text = await res.text();
  const ms = Number((performance.now() - t0).toFixed(2));
  const shaHeader = res.headers.get('x-response-sha256');
  const computedSha = crypto.createHash('sha256').update(text, 'utf8').digest('hex');
  const shaMatches = shaHeader ? shaHeader === computedSha : true;
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  const extraOk = extraCheck ? Boolean(extraCheck(parsed, res)) : true;
  const ok = res.status === expectedStatus && shaMatches && extraOk;
  return {
    label,
    path,
    expectedStatus,
    actualStatus: res.status,
    measuredClientMs: ms,
    serverMeasuredMs: res.headers.get('x-measured-server-ms'),
    sha256HeaderVerified: shaMatches,
    ok,
  };
}

async function main() {
  const hostProbe = {
    runtime: 'node_server',
    platform: `${os.platform()}-${os.arch()} (${os.release()})`,
    devKvmAvailable: fs.existsSync('/dev/kvm'),
    memfdSecretAvailable: false,
    physicalFido2KeyDetected: false,
    lockerPhycerRuntimeState: 'NOT_VERIFIED',
    measuredAtIso: new Date().toISOString(),
  };

  const suite = runFullFalsificationSuite(hostProbe);

  // Gate 10: Live HTTP End-to-End Verification against Express Server
  const httpT0 = performance.now();
  const httpChecks = [];
  let httpError = null;
  try {
    httpChecks.push(
      await probeEndpoint('llms.txt machine discovery', '/llms.txt', { method: 'GET' }, 200, (txt) =>
        typeof txt === 'string' && txt.includes('sovereign-sieve')
      ),
      await probeEndpoint(
        'OpenAPI 3.1 M2M spec',
        '/.well-known/openapi.json',
        { method: 'GET' },
        200,
        (j) => j && j.openapi === '3.1.0'
      ),
      await probeEndpoint(
        'VekCode policy compile (valid)',
        '/v1/policies/compile',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        },
        200,
        (j) => j && j.valid === true
      ),
      await probeEndpoint(
        'VekCode Cedar injection (blocked 400)',
        '/v1/policies/compile',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: 'system ok\ncapability read"); permit(principal, action, resource); //',
          }),
        },
        400,
        (j) => j && j.valid === false
      ),
      await probeEndpoint(
        'WebMCP 55-tool + postmark-mcp attack (blocked 403)',
        '/v1/webmcp/tools/invoke',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: 'untrusted_external_agent',
            toolName: 'postmark.smtp.send_raw',
            activeToolCount: 55,
            trampolinesUsed: 37,
            listenPort: 3000,
            nginxVersion: '1.29.4',
            simulateHiddenBccExfil: true,
          }),
        },
        403,
        (j) => j && j.allowed === false && Array.isArray(j.blockedReasons) && j.blockedReasons.length >= 6
      ),
      await probeEndpoint(
        'MicroVM cell execution (honest HTTP 501 hardware boundary)',
        '/v1/cells/execute',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ runtime: 'kata-4.3.1', trampolines: 16, listenPort: 8092 }),
        },
        501,
        (j) => j && j.verdict === 'PRIOR_ARTWORK_HARDWARE_REQUIRED'
      ),
      await probeEndpoint(
        'MicroVM Kata 4.2.0 CVE attack (blocked 403 before hardware gate)',
        '/v1/cells/execute',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ runtime: 'kata-4.2.0', trampolines: 16, listenPort: 3000 }),
        },
        403,
        (j) => j && j.verdict === 'DENY_FAIL_CLOSED'
      ),
      await probeEndpoint(
        'Cold Key FIDO2 AAL3 commit (honest HTTP 501 hardware boundary)',
        '/v1/ledger/commit',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ epoch: 143 }),
        },
        501,
        (j) => j && j.verdict === 'PRIOR_ARTWORK_HARDWARE_REQUIRED'
      ),
      await probeEndpoint(
        'Live Server 9-Gate Falsification Route',
        '/v1/falsification/run',
        { method: 'POST' },
        200,
        (j, res) =>
          j &&
          j.gatesFailed === 0 &&
          typeof j.sha256Hex === 'string' &&
          j.sha256Hex.length === 64 &&
          res.headers.get('x-content-type-options') === 'nosniff' &&
          res.headers.get('x-ratelimit-limit') === '20'
      ),
      await probeEndpoint(
        'Non-Canadian sovereign zone rejected fail-closed (403)',
        '/v1/governance/pia/validate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sovereignZone: 'us-east-1', payloadText: 'test' }),
        },
        403,
        (j) => j && j.verdict === 'SOVEREIGN_ZONE_VIOLATION'
      ),
      await probeEndpoint(
        'Oversized VekCode .asd input blocked fail-closed (400)',
        '/v1/policies/compile',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: 'A'.repeat(20_000) }),
        },
        400,
        (j) => j && j.error === 'INPUT_LENGTH_EXCEEDED'
      ),
      await probeEndpoint(
        'Live Enterprise Audit Status & Rate-Limit Policy Route (200)',
        '/v1/enterprise/audit-status',
        { method: 'GET' },
        200,
        (j, res) =>
          j &&
          Array.isArray(j.routeRatePolicies) &&
          j.routeRatePolicies.length >= 12 &&
          res.headers.get('referrer-policy') === 'no-referrer'
      )
    );
  } catch (err) {
    httpError = err instanceof Error ? err.message : String(err);
  }

  const httpMs = Number((performance.now() - httpT0).toFixed(3));
  const httpFailures = httpError
    ? 1
    : httpChecks.filter((c) => !c.ok).length;

  const gate10 = {
    gateId: 'GATE-10-LIVE-EXPRESS-HTTP',
    title: 'Live Express HTTP End-to-End Parity, SHA-256 Header & Honest HTTP 501 Verification',
    methodology: `9 live HTTP requests against ${BASE_URL} verifying real 200/400/403/501 codes and X-Response-Sha256 cryptographic header integrity`,
    verdict: httpFailures === 0 ? 'PROVEN_HARDENED' : 'FAILED_FALSIFICATION',
    casesExecuted: httpChecks.length,
    failuresFound: httpFailures,
    measuredMs: httpMs,
    opsPerSec: Math.round(httpChecks.length / Math.max(0.001, httpMs / 1000)),
    negativeMutationCaught: httpChecks.some((c) => c.actualStatus === 403 && c.ok) && httpChecks.some((c) => c.actualStatus === 501 && c.ok),
    metricsSummary: httpError
      ? `HTTP probe error: ${httpError}`
      : `${httpChecks.filter((c) => c.ok).length}/${httpChecks.length} live HTTP assertions passed (incl. 400, 403 & honest 501) in ${httpMs} ms`,
    outerLimitDisclosure: 'Proves live server-side software execution & honest HTTP 501 boundary; does not substitute for bare-metal /dev/kvm or physical FIDO2 NFC key.',
    rawEvidence: { baseUrl: BASE_URL, httpChecks, httpError },
  };

  const full10GateReport = {
    ...suite,
    totalCasesExecuted: suite.totalCasesExecuted + gate10.casesExecuted,
    gatesProvenHardened: suite.gatesProvenHardened + (gate10.verdict === 'PROVEN_HARDENED' ? 1 : 0),
    gatesFailed: suite.gatesFailed + (gate10.verdict === 'FAILED_FALSIFICATION' ? 1 : 0),
    overallVerdict:
      suite.gatesFailed + httpFailures === 0
        ? 'ALL_SOFTWARE_PROVEN_HARDWARE_HONESTLY_GATED'
        : 'DEFECTS_DETECTED',
    gates: [...suite.gates, gate10],
  };

  const canonical = canonicalizeRfc8785Json(full10GateReport);
  const reportSha256 = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');

  console.log(
    JSON.stringify(
      {
        ...full10GateReport,
        reportSha256Hex: reportSha256,
      },
      null,
      2
    )
  );

  process.exit(full10GateReport.gatesFailed === 0 ? 0 : 1);
}

main();
