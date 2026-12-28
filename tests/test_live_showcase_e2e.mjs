#!/usr/bin/env node
/**
 * tests/test_live_showcase_e2e.mjs
 *
 * Milestone 4 Black-Box Acceptance & E2E Test Suite against live http://127.0.0.1:5000
 *
 * Covers:
 * 1. Measured Response Header Contract (X-Measured-Server-Ms + exact X-Response-Sha256)
 * 2. vChip Live & Adversarial Flow (state, lease, multiverse, permit replay/bad-sig, gauntlet, coordination)
 * 3. VirtualDB Overlay & Real SQLite Immutability (overlay state, deltas/query, verify-attestation, graphql-mcp)
 * 4. Private Vault (AES-256-GCM, 256KB cap, context secrecy, Ghost TTL sweep, Capsules, 1460B BDS MSS, GraphQL)
 * 5. RaftSlab Workflow Compatibility & 5-Primitive Governor
 * 6. Unified Opt-In Add-On Showcase Flow (/v1/showcase/addon/run)
 * 7. Epistemic Honesty on Host/WSL2/Hardware (/v1/evidence/live-assertions & /v1/cells/execute 403/501)
 * 8. Real Browser UI Verification via Headless Edge/Chrome CDP (http://127.0.0.1:5000)
 */

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BASE_URL = (process.env.SKIES_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
const RESULTS = [];

async function runCheck(name, fn) {
  const t0 = performance.now();
  try {
    await fn();
    const ms = Number((performance.now() - t0).toFixed(1));
    RESULTS.push({ name, passed: true, ms });
    console.log(`[PASS] ${name} (${ms} ms)`);
  } catch (err) {
    const ms = Number((performance.now() - t0).toFixed(1));
    const msg = err instanceof Error ? err.stack || err.message : String(err);
    RESULTS.push({ name, passed: false, ms, error: msg });
    console.error(`[FAIL] ${name} (${ms} ms)\n${msg}`);
  }
}

async function rawFetch(routePath, options = {}) {
  const url = `${BASE_URL}${routePath}`;
  const headers = { ...(options.headers || {}) };
  let body = options.body;
  if (body !== undefined && typeof body !== 'string' && !Buffer.isBuffer(body)) {
    body = JSON.stringify(body);
    if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body,
  });
  const rawBuf = Buffer.from(await res.arrayBuffer());
  const rawText = rawBuf.toString('utf8');
  let json = null;
  try {
    json = JSON.parse(rawText);
  } catch {
    json = null;
  }
  return { res, rawBuf, rawText, json };
}

function assertMeasuredHeaders(res, rawBuf, label) {
  const msHeader = res.headers.get('x-measured-server-ms');
  const shaHeader = res.headers.get('x-response-sha256');
  const nosniff = res.headers.get('x-content-type-options');
  const cacheControl = res.headers.get('cache-control');

  assert.ok(msHeader !== null, `${label}: missing X-Measured-Server-Ms header`);
  const parsedMs = Number(msHeader);
  assert.ok(
    Number.isFinite(parsedMs) && parsedMs > 0,
    `${label}: X-Measured-Server-Ms must be finite > 0, got "${msHeader}"`
  );

  assert.ok(
    typeof shaHeader === 'string' && /^[0-9a-f]{64}$/i.test(shaHeader),
    `${label}: X-Response-Sha256 must be 64 hex chars, got "${shaHeader}"`
  );
  const actualSha = crypto.createHash('sha256').update(rawBuf).digest('hex');
  assert.equal(
    shaHeader.toLowerCase(),
    actualSha.toLowerCase(),
    `${label}: X-Response-Sha256 mismatch`
  );

  assert.equal(nosniff, 'nosniff', `${label}: expected X-Content-Type-Options: nosniff`);
  assert.equal(cacheControl, 'no-store', `${label}: expected Cache-Control: no-store`);
}

// ---------------------------------------------------------------------------
// 1. Measured Header Contract across all required /v1/* endpoints
// ---------------------------------------------------------------------------
await runCheck('1. Measured Header Contract (X-Measured-Server-Ms & exact X-Response-Sha256)', async () => {
  const initialProviders = await rawFetch('/v1/settings/providers');
  assert.equal(initialProviders.res.status, 200);
  assertMeasuredHeaders(initialProviders.res, initialProviders.rawBuf, 'GET /v1/settings/providers');

  const prevSettings = initialProviders.json;

  // POST /v1/settings/providers (restore right after)
  const postProvider = await rawFetch('/v1/settings/providers', {
    method: 'POST',
    body: {
      preferredProvider: prevSettings.preferredProvider || 'ollama',
      ollamaModel: prevSettings.ollama?.model || 'llama3.2:latest',
      ghostTtlHours: prevSettings.ghostTtlHours || 48,
    },
  });
  assert.equal(postProvider.res.status, 200);
  assertMeasuredHeaders(postProvider.res, postProvider.rawBuf, 'POST /v1/settings/providers');

  // POST /v1/settings/webhooks (keep existing enabled/url state)
  const postWebhook = await rawFetch('/v1/settings/webhooks', {
    method: 'POST',
    body: {
      enabled: Boolean(prevSettings.webhook?.enabled),
      url: prevSettings.webhook?.url || '',
    },
  });
  assert.equal(postWebhook.res.status, 200);
  assertMeasuredHeaders(postWebhook.res, postWebhook.rawBuf, 'POST /v1/settings/webhooks');

  const checks = [
    { path: '/v1/router/cliff-status', method: 'GET' },
    { path: '/v1/router/recommend', method: 'POST', body: { payloadMb: 12, privateOnly: true } },
    { path: '/v1/vchip/state', method: 'GET' },
    { path: '/v1/virtualdb/overlay/state', method: 'GET' },
    { path: '/v1/vault/status', method: 'GET' },
    { path: '/v1/evidence/live-assertions', method: 'GET' },
    { path: '/v1/showcase/addon/run', method: 'POST', body: { payloadMb: 12, privateOnly: true, runOllamaInference: false } },
  ];

  for (const c of checks) {
    const { res, rawBuf } = await rawFetch(c.path, { method: c.method, body: c.body });
    assert.equal(res.status, 200, `${c.method} ${c.path} returned HTTP ${res.status}`);
    assertMeasuredHeaders(res, rawBuf, `${c.method} ${c.path}`);
  }
});

// ---------------------------------------------------------------------------
// 2. vChip Live & Adversarial Flow
// ---------------------------------------------------------------------------
await runCheck('2. vChip Live & Adversarial Flow (State, Leases, Multiverse, Permits, Gauntlet, Coordination)', async () => {
  // GET /v1/vchip/state
  const stateRes = await rawFetch('/v1/vchip/state');
  assert.equal(stateRes.res.status, 200);
  assert.equal(stateRes.json.provenance, 'LIVE_MEASURED');
  assert.ok(stateRes.json.registers?.cr0_lineage_root);
  assert.ok(typeof stateRes.json.registers?.cr4_consequence_counter === 'number');
  assert.equal(stateRes.json.historicalReference?.provenance, 'STATIC_HISTORICAL_RECORD');

  // POST /v1/vchip/lease (valid + invalid 400)
  const badLease = await rawFetch('/v1/vchip/lease', {
    method: 'POST',
    body: { holderId: '', maxBudget: -5, allowedResources: [] },
  });
  assert.equal(badLease.res.status, 400);

  const goodLease = await rawFetch('/v1/vchip/lease', {
    method: 'POST',
    body: {
      holderId: 'E2E_HOLDER_01',
      maxBudget: 250,
      maxDepth: 3,
      allowedResources: ['storage:commit', 'compute:transform'],
    },
  });
  assert.equal(goodLease.res.status, 201);
  assert.equal(goodLease.json.signatureVerified, true);
  assert.equal(goodLease.json.lease.holder_id, 'E2E_HOLDER_01');

  // POST /v1/vchip/multiverse/run (valid + resurrection denial + >64 out-of-range 400)
  const mvTooBig = await rawFetch('/v1/vchip/multiverse/run', {
    method: 'POST',
    body: { branchCount: 65 },
  });
  assert.equal(mvTooBig.res.status, 400);

  const mvRun = await rawFetch('/v1/vchip/multiverse/run', {
    method: 'POST',
    body: { branchCount: 6, testResurrection: true },
  });
  assert.equal(mvRun.res.status, 200);
  assert.equal(mvRun.json.provenance, 'LIVE_MEASURED');
  assert.equal(mvRun.json.annihilatedBranchesCount, 5);
  assert.equal(mvRun.json.receiptSignatureVerified, true);
  assert.equal(mvRun.json.resurrectionCheck?.allowed, false);
  assert.equal(mvRun.json.resurrectionCheck?.verdict, 'DENY_DISCARDED_BRANCH_RESURRECTION');
  assert.equal(mvRun.json.resurrectionCheck?.deltaConsequence, 0);

  // POST /v1/vchip/permit/apply (valid delta_c=1, replay delta_c=0, bad sig delta_c=0)
  const opId = `OP_E2E_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const commit1 = await rawFetch('/v1/vchip/permit/apply', {
    method: 'POST',
    body: { operationId: opId },
  });
  assert.equal(commit1.res.status, 200);
  assert.equal(commit1.json.allowed, true);
  assert.equal(commit1.json.delta_c, 1);

  const replay = await rawFetch('/v1/vchip/permit/apply', {
    method: 'POST',
    body: { operationId: opId },
  });
  assert.ok(replay.res.status === 403 || replay.res.status === 409, `Expected 403/409, got ${replay.res.status}`);
  assert.equal(replay.json.allowed, false);
  assert.equal(replay.json.status, 'DENY_REPLAYED_OPERATION');
  assert.equal(replay.json.delta_c, 0);
  assert.equal(replay.json.new_counter, commit1.json.new_counter);

  const badSig = await rawFetch('/v1/vchip/permit/apply', {
    method: 'POST',
    body: {
      operationId: `OP_BADSIG_${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      authoritySignature: '00'.repeat(64),
    },
  });
  assert.equal(badSig.res.status, 403);
  assert.equal(badSig.json.allowed, false);
  assert.equal(badSig.json.delta_c, 0);

  // Untrusted caller-generated Ed25519 keypair + self-signed permit (authority_public_key) -> 403 DENY_WRONG_KEY, delta_c === 0
  const roguePair = crypto.generateKeyPairSync('ed25519');
  const rogueRawPubHex = roguePair.publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('hex');
  const currentEpoch = stateRes.json.realitySink?.current_epoch ?? 1;
  const activeHolder = stateRes.json.realitySink?.active_holder ?? 'PRIMARY_WORKER_41b001c1';
  const pcrHead = stateRes.json.registers?.cr2_pcr_evidence ?? '0'.repeat(64);
  const rogueOpId = `OP_ROGUE_E2E_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const rogueExecId = `EXEC_ROGUE_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const canonicalPermitMsg = JSON.stringify({
    epoch: currentEpoch,
    evidence_head: pcrHead,
    execution_id: rogueExecId,
    holder_id: activeHolder,
    operation_id: rogueOpId,
    state_root: pcrHead,
  });
  const rogueSigHex = crypto.sign(null, Buffer.from(canonicalPermitMsg, 'utf8'), roguePair.privateKey).toString('hex');

  const rogueSelfSigned = await rawFetch('/v1/vchip/permit/apply', {
    method: 'POST',
    body: {
      permit: {
        execution_id: rogueExecId,
        epoch: currentEpoch,
        holder_id: activeHolder,
        operation_id: rogueOpId,
        state_root: pcrHead,
        evidence_head: pcrHead,
        authority_signature: rogueSigHex,
        authority_public_key: rogueRawPubHex,
      },
    },
  });
  assert.equal(rogueSelfSigned.res.status, 403);
  assert.equal(rogueSelfSigned.json.allowed, false);
  assert.equal(rogueSelfSigned.json.status, 'DENY_WRONG_KEY');
  assert.equal(rogueSelfSigned.json.delta_c, 0);
  assert.equal(rogueSelfSigned.json.new_counter, commit1.json.new_counter);

  // POST /v1/vchip/gauntlet/run
  const gauntlet = await rawFetch('/v1/vchip/gauntlet/run', {
    method: 'POST',
    body: { iterations: 120 },
  });
  assert.equal(gauntlet.res.status, 200);
  assert.equal(gauntlet.json.provenance, 'LIVE_MEASURED');
  assert.equal(gauntlet.json.verdict, 'PREDATOR_GAUNTLET_PASSED');
  assert.equal(gauntlet.json.deltaConsequenceHostile, 0);
  assert.ok(gauntlet.json.blockedReplays > 0);
  assert.ok(gauntlet.json.blockedStaleEpochs > 0);
  assert.ok(gauntlet.json.blockedBadSignatures > 0);

  // GET /v1/vchip/coordination/state + POST /v1/vchip/coordination/action
  const coordState = await rawFetch('/v1/vchip/coordination/state');
  assert.equal(coordState.res.status, 200);
  assert.equal(coordState.json.unauthorizedCostUsd, 0);
  assert.equal(coordState.json.resources.length, 4);

  const approveCommit = await rawFetch('/v1/vchip/coordination/action', {
    method: 'POST',
    body: { resourceId: 'res-private-db', action: 'approve-commit' },
  });
  assert.equal(approveCommit.res.status, 200);
  assert.equal(approveCommit.json.ok, true);
  assert.equal(approveCommit.json.blocked, false);
  assert.equal(approveCommit.json.deltaC, 1);

  const staleFence = await rawFetch('/v1/vchip/coordination/action', {
    method: 'POST',
    body: { resourceId: 'res-prod-api', action: 'stale-fence' },
  });
  assert.equal(staleFence.res.status, 200);
  assert.equal(staleFence.json.blocked, true);
  assert.equal(staleFence.json.deltaConsequenceUsd, 0);
  assert.equal(staleFence.json.deltaC, 0);

  const unknownRes = await rawFetch('/v1/vchip/coordination/action', {
    method: 'POST',
    body: { resourceId: 'res-does-not-exist', action: 'approve-commit' },
  });
  assert.equal(unknownRes.res.status, 404);

  const badAction = await rawFetch('/v1/vchip/coordination/action', {
    method: 'POST',
    body: { resourceId: 'res-prod-api', action: 'invalid-action' },
  });
  assert.equal(badAction.res.status, 400);
});

// ---------------------------------------------------------------------------
// 3. VirtualDB Overlay & Real SQLite Immutability
// ---------------------------------------------------------------------------
await runCheck('3. VirtualDB Overlay, Real SQLite Immutability, Ed25519 Attestation & GraphQL-MCP', async () => {
  const queryRes = await rawFetch('/v1/virtualdb/deltas/query', {
    method: 'POST',
    body: {
      sql: 'SELECT customer_id, full_name, ramq_or_sin FROM customers ORDER BY customer_id ASC;',
      lane: 'ai_agent_untrusted',
    },
  });
  assert.equal(queryRes.res.status, 200);
  assert.equal(queryRes.json.baselineDiskBitIdentical, true);
  assert.equal(queryRes.json.sourceDiskMutationsBytes, 0);
  assert.equal(queryRes.json.baselineFileSha256Before, queryRes.json.baselineFileSha256After);
  assert.ok(queryRes.json.piiFieldsBlinded > 0);

  const overlayState = await rawFetch('/v1/virtualdb/overlay/state');
  assert.equal(overlayState.res.status, 200);
  assert.equal(overlayState.json.provenance, 'LIVE_MEASURED');
  assert.equal(overlayState.json.overlayStats?.baselineDiskBitIdentical, true);
  assert.ok(Array.isArray(overlayState.json.recentAttestations) && overlayState.json.recentAttestations.length > 0);

  const att = overlayState.json.recentAttestations[0];
  const verifyOk = await rawFetch('/v1/virtualdb/overlay/verify-attestation', {
    method: 'POST',
    body: { attestation: att },
  });
  assert.equal(verifyOk.res.status, 200);
  assert.equal(verifyOk.json.valid, true);

  // Tamper signature -> 403
  const tamperedSig =
    (att.attestationSignature[0] === 'a' ? 'b' : 'a') + att.attestationSignature.slice(1);
  const verifyBadSig = await rawFetch('/v1/virtualdb/overlay/verify-attestation', {
    method: 'POST',
    body: { attestation: { ...att, attestationSignature: tamperedSig } },
  });
  assert.equal(verifyBadSig.res.status, 403);
  assert.equal(verifyBadSig.json.valid, false);

  // Tamper payloadCommitment -> 403
  const verifyBadPayload = await rawFetch('/v1/virtualdb/overlay/verify-attestation', {
    method: 'POST',
    body: { attestation: { ...att, payloadCommitment: 'f'.repeat(64) } },
  });
  assert.equal(verifyBadPayload.res.status, 403);
  assert.equal(verifyBadPayload.json.valid, false);

  // Malformed attestation -> 400
  const verifyMalformed = await rawFetch('/v1/virtualdb/overlay/verify-attestation', {
    method: 'POST',
    body: { foo: 'bar' },
  });
  assert.equal(verifyMalformed.res.status, 400);

  // GraphQL-MCP operations
  for (const opId of ['verify-airgap', 'audit-execution', 'replay-attack', 'cappo-overspend']) {
    const mcp = await rawFetch('/v1/virtualdb/overlay/graphql-mcp', {
      method: 'POST',
      body: { opId },
    });
    assert.equal(mcp.res.status, 200, `opId=${opId} failed`);
    assert.equal(mcp.json.provenance, 'LIVE_MEASURED');
    assert.ok(typeof mcp.json.latencyUs === 'number' && mcp.json.latencyUs > 0, `opId=${opId} latencyUs=${mcp.json.latencyUs}`);
    assert.equal(mcp.json.deltaConsequenceUsd, 0);
    if (opId === 'replay-attack') assert.equal(mcp.json.verdict, 'DENY_REPLAYED_OPERATION');
    if (opId === 'cappo-overspend') assert.equal(mcp.json.verdict, 'DENY_CAPPO_SPEND_CAP');
  }
});

// ---------------------------------------------------------------------------
// 4. Private Vault (AES-256-GCM, 256KB Cap, Context Secrecy, Ghost TTL, Capsules, BDS MSS, GraphQL)
// ---------------------------------------------------------------------------
await runCheck('4. Private Vault (AES-256-GCM, 256KB Cap, Context Secrecy, Ghost Sweep, Capsules, BDS 1460B, GraphQL)', async () => {
  const bucketId = `BKT-E2E-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const secretText = `TOP_SECRET_E2E_KEY_${crypto.randomBytes(6).toString('hex')}`;
  const passphrase = 'E2E-Correct-Horse-Battery-Staple!';
  let createdMainBucket = false;

  try {
    // Reject >256KB (262145 bytes)
    const oversized = await rawFetch('/v1/vault/buckets', {
      method: 'POST',
      body: {
        name: 'Oversized E2E Bucket',
        content: 'A'.repeat(256 * 1024 + 1),
      },
    });
    assert.equal(oversized.res.status, 400);

    // Reject empty passphrase on createBucket (400) and leave bucket count unchanged (zero orphan rows)
    const beforeEmptyPassList = await rawFetch('/v1/vault/buckets');
    assert.equal(beforeEmptyPassList.res.status, 200);
    const countBeforeEmptyPass = beforeEmptyPassList.json.buckets.length;
    const emptyPassCreate = await rawFetch('/v1/vault/buckets', {
      method: 'POST',
      body: {
        id: `BKT-ORPHAN-E2E-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        name: 'Empty Passphrase Orphan Guard',
        content: 'must-not-persist',
        passphrase: '',
      },
    });
    assert.equal(emptyPassCreate.res.status, 400);
    const afterEmptyPassList = await rawFetch('/v1/vault/buckets');
    assert.equal(afterEmptyPassList.res.status, 200);
    assert.equal(afterEmptyPassList.json.buckets.length, countBeforeEmptyPass);

    // Create bucket
    const createRes = await rawFetch('/v1/vault/buckets', {
      method: 'POST',
      body: {
        id: bucketId,
        name: 'E2E Encrypted Test Bucket',
        category: 'AUTH_POLICIES',
        content: secretText,
      },
    });
    assert.equal(createRes.res.status, 201);
    createdMainBucket = true;

    // Empty passphrase fails with 400
    const emptyPass = await rawFetch(`/v1/vault/buckets/${bucketId}/encrypt`, {
      method: 'POST',
      body: { passphrase: '   ' },
    });
    assert.equal(emptyPass.res.status, 400);

    // Encrypt with passphrase
    const encRes = await rawFetch(`/v1/vault/buckets/${bucketId}/encrypt`, {
      method: 'POST',
      body: { passphrase },
    });
    assert.equal(encRes.res.status, 200);
    assert.equal(encRes.json.bucket.isEncrypted, true);
    assert.equal(encRes.json.bucket.contentPreview, null);

    // Wrong passphrase fails with 403
    const wrongPass = await rawFetch(`/v1/vault/buckets/${bucketId}/decrypt`, {
      method: 'POST',
      body: { passphrase: 'WrongPassphrase!999' },
    });
    assert.equal(wrongPass.res.status, 403);

    // Context resolve NEVER leaks plaintext or ciphertext of locked bucket
    const ctxRes = await rawFetch('/v1/vault/context/resolve', {
      method: 'POST',
      body: {
        bucketIds: ['BKT-AUTH-01', bucketId],
        maxTokenBudget: 4096,
        taskQuery: 'e2e-secrecy-check',
        runInference: false,
      },
    });
    assert.equal(ctxRes.res.status, 200);
    assert.equal(ctxRes.rawText.includes(secretText), false, 'Locked secret plaintext leaked in context/resolve!');
    const lockedEntry = ctxRes.json.selectedBuckets.find((b) => b.id === bucketId);
    assert.ok(lockedEntry, 'Locked bucket missing from context selection');
    assert.equal(lockedEntry.status, 'LOCKED_NEEDS_PASSPHRASE');
    assert.equal(lockedEntry.content, null);

    // Decrypt with correct passphrase
    const decRes = await rawFetch(`/v1/vault/buckets/${bucketId}/decrypt`, {
      method: 'POST',
      body: { passphrase },
    });
    assert.equal(decRes.res.status, 200);
    assert.equal(decRes.json.bucket.isEncrypted, false);
    assert.equal(decRes.json.bucket.plainContent, secretText);

    // Ghost TTL sweep with ephemeral short-lived bucket + future nowIso (preserves 48h buckets)
    const ghostBucketId = `BKT-GHOST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const ghostCreate = await rawFetch('/v1/vault/buckets', {
      method: 'POST',
      body: {
        id: ghostBucketId,
        name: 'E2E Ephemeral Ghost Bucket',
        content: 'ephemeral-ghost-data',
        ghostTtlHours: 0.001,
      },
    });
    assert.equal(ghostCreate.res.status, 201);

    const futureIso = new Date(Date.now() + 10_000).toISOString();
    const sweepRes = await rawFetch('/v1/vault/ghost/sweep', {
      method: 'POST',
      body: { nowIso: futureIso },
    });
    assert.equal(sweepRes.res.status, 200);
    assert.ok(sweepRes.json.shreddedBuckets >= 1);

    const listAfterSweep = await rawFetch('/v1/vault/buckets');
    assert.equal(
      listAfterSweep.json.buckets.some((b) => b.id === ghostBucketId),
      false,
      'Expired Ghost bucket should have been shredded'
    );
    assert.equal(
      listAfterSweep.json.buckets.some((b) => b.id === bucketId),
      true,
      'Non-expired 48h test bucket should remain intact after sweep'
    );

    // Sovereign State Capsule create & verify (valid + tampered 403)
    const capRes = await rawFetch('/v1/vault/capsules', {
      method: 'POST',
      body: {
        accountId: `ACCT-E2E-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        useCase: 'WALLET',
        title: 'E2E State Capsule',
        sequenceCounter: 1,
        fields: { account_id: 'ACCT-E2E', balance_credits: 5000, sequence_counter: 1 },
      },
    });
    assert.equal(capRes.res.status, 201);
    const capId = capRes.json.capsule.id;

    const verifyCapOk = await rawFetch(`/v1/vault/capsules/${encodeURIComponent(capId)}/verify`, {
      method: 'POST',
      body: {},
    });
    assert.equal(verifyCapOk.res.status, 200);
    assert.equal(verifyCapOk.json.valid, true);

    const verifyCapTampered = await rawFetch(`/v1/vault/capsules/${encodeURIComponent(capId)}/verify`, {
      method: 'POST',
      body: { fields: { account_id: 'ACCT-E2E', balance_credits: 9999999, sequence_counter: 1 } },
    });
    assert.equal(verifyCapTampered.res.status, 403);
    assert.equal(verifyCapTampered.json.valid, false);
    assert.equal(verifyCapTampered.json.deltaCOnTamper, 0);

    // BDS 1460B MSS ingest (overrun 400 + valid chunks + reassemble)
    const bdsOver = await rawFetch('/v1/vault/bds/ingest', {
      method: 'POST',
      body: {
        streamId: `bds-over-${crypto.randomBytes(2).toString('hex')}`,
        payload: 'M'.repeat(1461),
      },
    });
    assert.equal(bdsOver.res.status, 400);

    const streamId = `bds-e2e-${crypto.randomBytes(3).toString('hex')}`;
    const p0 = await rawFetch('/v1/vault/bds/ingest', {
      method: 'POST',
      body: {
        streamId,
        sequenceNum: 0,
        totalChunks: 2,
        payload: 'VEKLOM_BDS_',
        ingressType: 'MCP_AGENT',
      },
    });
    assert.equal(p0.res.status, 201);
    assert.equal(p0.json.packet.tcpMssAligned, true);

    const p1 = await rawFetch('/v1/vault/bds/ingest', {
      method: 'POST',
      body: {
        streamId,
        sequenceNum: 1,
        totalChunks: 2,
        payload: 'E2E_STREAM',
        ingressType: 'MCP_AGENT',
      },
    });
    assert.equal(p1.res.status, 201);

    const reassemble = await rawFetch('/v1/vault/bds/reassemble', {
      method: 'POST',
      body: { streamId },
    });
    assert.equal(reassemble.res.status, 200);
    assert.equal(reassemble.json.isComplete, true);
    assert.equal(reassemble.json.allCrc32Verified, true);
    assert.equal(reassemble.json.allEd25519Verified, true);
    assert.equal(reassemble.json.payloadText, 'VEKLOM_BDS_E2E_STREAM');

    // Vault GraphQL
    const gql = await rawFetch('/v1/vault/graphql', {
      method: 'POST',
      body: { query: '{ buckets { id } bdsStreams { id } }' },
    });
    assert.equal(gql.res.status, 200);
    assert.ok(Array.isArray(gql.json.data?.buckets));
    assert.ok(Array.isArray(gql.json.data?.bdsStreams));
  } finally {
    if (createdMainBucket) {
      const del = await rawFetch(`/v1/vault/buckets/${bucketId}`, { method: 'DELETE' });
      assert.equal(del.res.status, 200);
    }
  }
});

// ---------------------------------------------------------------------------
// 5. RaftSlab Workflow & Governor
// ---------------------------------------------------------------------------
await runCheck('5. RaftSlab Workflow Compatibility (LAW-25 Fault & Auto-Bridge) & Governor', async () => {
  const faultEval = await rawFetch('/v1/workflow/compatibility/evaluate', {
    method: 'POST',
    body: { scenario: 'fault-demo', autoBridge: false },
  });
  assert.equal(faultEval.res.status, 200);
  assert.equal(faultEval.json.hasFault, true);
  assert.ok(
    Array.isArray(faultEval.json.faultCodes) &&
      faultEval.json.faultCodes.some((c) => String(c).includes('LAW-25')),
    'Expected LAW-25 fault code'
  );

  const bridgedEval = await rawFetch('/v1/workflow/compatibility/evaluate', {
    method: 'POST',
    body: { scenario: 'fault-demo', autoBridge: true },
  });
  assert.equal(bridgedEval.res.status, 200);
  assert.equal(bridgedEval.json.hasFault, false);
  assert.equal(bridgedEval.json.autoBridged, true);
  assert.ok(
    bridgedEval.json.autoBridgedBricks.some((br) => br.templateId === 'p2-law25-redactor'),
    'Expected p2-law25-redactor auto-bridged brick'
  );

  const govEval = await rawFetch('/v1/workflow/governor/evaluate', {
    method: 'POST',
    body: { V: 7, F: 1, Q: 8, D: 7, S: 8 },
  });
  assert.equal(govEval.res.status, 200);
  assert.equal(govEval.json.provenance, 'LIVE_MEASURED');
  assert.ok(typeof govEval.json.evaluation?.sigma === 'number');
  assert.ok(typeof govEval.json.evaluation?.ci === 'number');
  assert.ok(typeof govEval.json.evaluation?.si === 'number');
  assert.ok(typeof govEval.json.evaluation?.directive === 'string');
});

// ---------------------------------------------------------------------------
// 6. Unified Add-On Showcase Flow (/v1/showcase/addon/run)
// ---------------------------------------------------------------------------
await runCheck('6. Unified Add-On Showcase Flow (/v1/showcase/addon/run)', async () => {
  const run = await rawFetch('/v1/showcase/addon/run', {
    method: 'POST',
    body: { payloadMb: 16, privateOnly: true, runOllamaInference: true },
  });
  assert.equal(run.res.status, 200);
  assert.equal(run.json.ok, true);
  assert.equal(run.json.provenance, 'LIVE_MEASURED');
  assert.equal(run.json.virtualDb?.baselineDiskBitIdentical, true);
  assert.equal(run.json.virtualDb?.attestationEd25519Verified, true);
  assert.equal(run.json.vchip?.commitDeltaC, 1);
  assert.equal(run.json.vchip?.replayDeltaC, 0);
  assert.equal(run.json.vchip?.resurrectionDeltaC, 0);
  assert.ok(run.json.cliffRoute?.recommendedTier);
  assert.ok(Array.isArray(run.json.steps) && run.json.steps.length >= 5);
  assert.ok(run.json.steps.every((s) => s.ok === true && typeof s.durationMs === 'number' && s.durationMs >= 0));
});

// ---------------------------------------------------------------------------
// 7. Epistemic Honesty on Host/WSL2/Hardware
// ---------------------------------------------------------------------------
await runCheck('7. Epistemic Honesty (/v1/evidence/live-assertions & /v1/cells/execute 403/501)', async () => {
  const ev = await rawFetch('/v1/evidence/live-assertions');
  assert.equal(ev.res.status, 200);
  const hp = ev.json.hostProbe;
  assert.equal(hp.wsl2KvmAvailable, true);
  assert.match(String(hp.firecrackerVersion || ''), /Firecracker v1\.18\.0/);
  assert.equal(hp.guestRootfsStaged, false);
  assert.equal(hp.physicalFido2Present, false);
  assert.equal(hp.alsaSoundcardPresent, false);

  const byId = new Map((ev.json.assertions || []).map((a) => [a.assertion_id, a]));
  assert.equal(byId.get('SEC-SANDBOX.1')?.provenanceLabel, 'Live Measured on This Host');
  assert.equal(byId.get('SEC-SANDBOX.5')?.provenanceLabel, 'Live Measured on This Host');

  const pcapLabel = byId.get('SEC-PCAP.1')?.provenanceLabel;
  assert.ok(
    pcapLabel === 'ROOT_REQUIRED_UNPRIVILEGED_WSL2' || pcapLabel === 'Static Historical Record',
    `Unexpected SEC-PCAP.1 provenanceLabel: ${pcapLabel}`
  );
  assert.equal(byId.get('SEC-WEB3.1')?.provenanceLabel, 'NOT_RUN');
  assert.equal(byId.get('SEC-AUDIO.1')?.provenanceLabel, 'NOT_RUN');

  // /v1/cells/execute returns 403 on forbidden runtime, 501 when valid policy lacks guest kernel/rootfs
  const cellForbidden = await rawFetch('/v1/cells/execute', {
    method: 'POST',
    body: { runtime: 'runc', trampolines: 16, listenPort: 8092 },
  });
  assert.equal(cellForbidden.res.status, 403);
  assert.equal(cellForbidden.json.verdict, 'DENY_FAIL_CLOSED');

  const cell501 = await rawFetch('/v1/cells/execute', {
    method: 'POST',
    body: { runtime: 'kata-4.3.1', trampolines: 16, listenPort: 8092 },
  });
  assert.equal(cell501.res.status, 501);
  assert.equal(cell501.json.verdict, 'PRIOR_ARTWORK_HARDWARE_REQUIRED');
});

// ---------------------------------------------------------------------------
// 8. Browser UI Check via Headless Edge/Chrome CDP
// ---------------------------------------------------------------------------
function findHeadlessBrowserExe() {
  const candidates = [
    process.env.SKIES_BROWSER_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', (e) => reject(new Error(`CDP WebSocket error: ${e.message || 'unknown'}`)), { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id !== undefined) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) entry.reject(new Error(`${entry.method}: ${msg.error.message}`));
          else entry.resolve(msg.result);
        }
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout waiting for ${method}`));
      }, 15000);
      this.pending.set(id, {
        method,
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`Browser eval exception: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function waitForBrowserCondition(cdp, jsPredicate, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const val = await cdp.eval(jsPredicate);
    if (val) return val;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for browser condition: ${jsPredicate}`);
}

await runCheck('8. Browser UI Check (Headless Edge/Chrome CDP renders SPA, opens Neon Add-On Modal, runs live proof with 0 JS crashes)', async () => {
  const browserExe = findHeadlessBrowserExe();
  assert.ok(browserExe, 'Headless Edge or Chrome binary is required on this host for UI verification');

  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'skies-e2e-browser-'));
  const proc = spawn(
    browserExe,
    [
      '--headless=new',
      '--disable-gpu',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-debugging-port=0',
      `--user-data-dir=${tmpProfile}`,
      BASE_URL,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let cdp = null;
  try {
    const wsBrowserUrl = await new Promise((resolve, reject) => {
      let stderrBuf = '';
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error(`Browser DevTools startup timeout: ${stderrBuf}`));
        }
      }, 15000);
      proc.stderr.on('data', (chunk) => {
        if (settled) return;
        stderrBuf += chunk.toString();
        const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (m) {
          settled = true;
          clearTimeout(timer);
          resolve(m[1]);
        }
      });
      proc.on('exit', (code) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(`Browser exited early with code ${code}: ${stderrBuf}`));
        }
      });
    });

    const port = new URL(wsBrowserUrl).port;
    let pageTarget = null;
    const targetDeadline = Date.now() + 10000;
    while (Date.now() < targetDeadline && !pageTarget) {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      pageTarget =
        targets.find((t) => t.type === 'page' && typeof t.url === 'string' && t.url.startsWith(BASE_URL)) ||
        null;
      if (!pageTarget) await new Promise((r) => setTimeout(r, 150));
    }
    assert.ok(pageTarget?.webSocketDebuggerUrl, `No CDP page target found for ${BASE_URL}`);

    cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    // Wait for React SPA to hydrate and render the Spatial Workspace Add-On button
    await waitForBrowserCondition(
      cdp,
      `Boolean(document.querySelector('[data-testid="open-addon-showcase-spatial"]'))`,
      20000
    );

    // Click the button to open PrivateVaultShowcaseModal
    const clickedOpen = await cdp.eval(`(() => {
      const btn = document.querySelector('[data-testid="open-addon-showcase-spatial"]');
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    assert.equal(clickedOpen, true);

    await waitForBrowserCondition(
      cdp,
      `Boolean(document.querySelector('[data-testid="private-vault-showcase-modal"]'))`,
      10000
    );

    const modalText = await cdp.eval(
      `document.querySelector('[data-testid="private-vault-showcase-modal"]')?.innerText || ''`
    );
    assert.ok(modalText.includes('Private Vault & Governed Execution Add-On'), 'Missing modal title');
    assert.ok(modalText.includes('Smart Route Selector'), 'Missing Smart Route Selector card');
    assert.ok(modalText.includes('Zero-Copy Branch Check'), 'Missing Zero-Copy Branch Check card');
    assert.ok(modalText.includes('Lock Private Safe (AES-256)'), 'Missing Lock Private Safe card');

    // Ensure no scientific lab jargon leaks into the client-facing modal UI
    for (const jargon of ['cappo', 'multiverse', 'bds mss']) {
      assert.equal(
        modalText.toLowerCase().includes(jargon),
        false,
        `Client-facing modal should not expose lab jargon "${jargon}"`
      );
    }

    // Trigger live Add-On Proof Flow in the browser and verify live measured result renders
    const clickedRun = await cdp.eval(`(() => {
      const btn = document.querySelector('[data-testid="run-addon-proof-btn"]');
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    assert.equal(clickedRun, true);

    await waitForBrowserCondition(
      cdp,
      `(() => {
        const el = document.querySelector('[data-testid="private-vault-showcase-modal"]');
        const txt = el ? el.innerText : '';
        return txt.includes('0 B Disk Mutated (Verified)') && txt.includes('Replay Blocked');
      })()`,
      20000
    );

    // Check uncaught runtime exceptions
    const runtimeExceptions = cdp.events.filter((e) => e.method === 'Runtime.exceptionThrown');
    assert.equal(
      runtimeExceptions.length,
      0,
      `Uncaught browser Runtime exceptions: ${JSON.stringify(runtimeExceptions)}`
    );
  } finally {
    if (cdp) cdp.close();
    if (process.platform === 'win32' && proc.pid) {
      try {
        execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
      } catch {
        proc.kill('SIGKILL');
      }
    } else {
      proc.kill('SIGKILL');
    }
    try {
      fs.rmSync(tmpProfile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      // ignore locked Windows cleanup residue
    }
  }
});

const passed = RESULTS.filter((r) => r.passed).length;
const failed = RESULTS.filter((r) => !r.passed).length;
console.log(`\n=== Live Showcase E2E Summary: ${passed}/${RESULTS.length} passed, ${failed} failed ===`);
process.exit(failed === 0 ? 0 : 1);
