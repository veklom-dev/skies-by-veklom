import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import {
  ALLOW,
  DENY_BAD_SIGNATURE,
  DENY_CAPABILITY_EXCEEDED,
  DENY_NODE_REVOKED,
  DENY_REPLAYED_OPERATION,
  DENY_STALE_EPOCH,
  DENY_WRONG_KEY,
  VChipSubstrateRuntime,
  buildCanonicalPermitMessage,
  generateEd25519Keypair,
  signMessage,
  verifySignature,
} from '../src/engine/vchipSubstrateEngine';
import {
  Delta,
  OverlayEngine,
  PipelineManager,
  VirtualDbOverlayRuntime,
  verifyConsequenceAttestation,
} from '../src/engine/virtualDbOverlayEngine';
import { RealSqliteGatewayEngine } from '../src/engine/realSqliteGatewayEngine';
import {
  DecryptionAuthError,
  InputLengthExceededError,
  InvalidPermitError,
  MAX_BUCKET_PAYLOAD_BYTES,
  PrivateVaultEngine,
  StalePermitError,
  TCP_MSS_MAX_BYTES,
} from '../src/engine/privateVaultEngine';
import {
  PILLARS,
  autoBridgeFaultyBus,
  buildFaultDemoGraph,
  evaluateGovernor,
} from '../src/engine/raftslabRuntimeEngine';
import {
  decryptBucket,
  decryptTextAES256,
  encryptBucket,
  encryptTextAES256,
  type EncryptedStorageBucket,
} from '../src/lib/bucketEncryptionService';

// ---------------------------------------------------------------------------
// 1. VChipSubstrateRuntime (Ed25519, CAPPO, Reality Sink, Multiverse, Gauntlet, Coordination)
// ---------------------------------------------------------------------------
test('VChipSubstrateRuntime enforces real Ed25519 signatures and rejects zero/forged signatures', () => {
  const runtime = new VChipSubstrateRuntime('VCHIP-TEST-SIG');
  const receipt = runtime.silicon.opConseqCommit('CAUSAL_SIG_1', 'OP_SIG_1', { step: 'verify' }, 1);
  assert.equal(runtime.silicon.verifyReceiptSignature(receipt), true);

  // Zeroed 64-byte (128 hex chars) signature must FAIL closed
  const zeroReceipt = { ...receipt, signature_hex: '00'.repeat(64) };
  assert.equal(runtime.silicon.verifyReceiptSignature(zeroReceipt), false);

  // Flipped signature nibble must FAIL closed
  const tamperedSig =
    (receipt.signature_hex[0] === 'a' ? 'b' : 'a') + receipt.signature_hex.slice(1);
  assert.equal(runtime.silicon.verifyReceiptSignature({ ...receipt, signature_hex: tamperedSig }), false);

  // 64-char ASCII fake signature (old bug) must FAIL closed
  assert.equal(verifySignature(runtime.keypair.publicKeyPem, 'a'.repeat(64), 'hello'), false);

  // Payload tampering must FAIL closed
  assert.equal(
    runtime.silicon.verifyReceiptSignature({ ...receipt, seq: receipt.seq + 1 }),
    false
  );
});

test('VChipSubstrateRuntime CAPPO leases enforce resource allowlist, max depth, budget & revocation', () => {
  const runtime = new VChipSubstrateRuntime('VCHIP-TEST-CAPPO');
  const lease = runtime.cappo.createLease(
    'LEASE_TEST_01',
    'EXEC_TEST_01',
    1,
    'WORKER_TEST_A',
    100,
    ['storage:commit', 'compute:transform'],
    2
  );
  assert.equal(runtime.cappo.verifyLeaseSignature(lease), true);

  // Allowed action consumes budget
  const ok1 = runtime.cappo.authorizeAction('LEASE_TEST_01', 'storage:commit', 40, 2);
  assert.equal(ok1.allowed, true);
  assert.equal(ok1.verdict, ALLOW);
  assert.equal(ok1.remainingBudget, 60);

  // Disallowed resource
  const badRes = runtime.cappo.authorizeAction('LEASE_TEST_01', 'network:teleport', 10, 1);
  assert.equal(badRes.allowed, false);
  assert.equal(badRes.verdict, 'DENY_RESOURCE_DISALLOWED');

  // Depth exceeded
  const badDepth = runtime.cappo.authorizeAction('LEASE_TEST_01', 'storage:commit', 10, 3);
  assert.equal(badDepth.allowed, false);
  assert.equal(badDepth.verdict, 'DENY_MAX_DEPTH_EXCEEDED');

  // Budget exceeded
  const overBudget = runtime.cappo.authorizeAction('LEASE_TEST_01', 'storage:commit', 61, 1);
  assert.equal(overBudget.allowed, false);
  assert.equal(overBudget.verdict, DENY_CAPABILITY_EXCEEDED);
  assert.equal(overBudget.remainingBudget, 60);

  // Revocation blocks subsequent calls
  runtime.cappo.revokeNode('WORKER_TEST_A');
  const revokedRes = runtime.cappo.authorizeAction('LEASE_TEST_01', 'storage:commit', 1, 1);
  assert.equal(revokedRes.allowed, false);
  assert.equal(revokedRes.verdict, DENY_NODE_REVOKED);
});

test('VChipAtomicRealitySink guarantees delta_c === 0 on replay, stale epoch, revocation, and bad signature', () => {
  const runtime = new VChipSubstrateRuntime('VCHIP-TEST-SINK');
  runtime.sink.advanceEpoch(5, 'HOLDER_ALPHA');
  const baseCounter = runtime.sink.state.counter;

  const legitPermit = runtime.issueSignedPermit({
    execution_id: 'EXEC_SINK_1',
    holder_id: 'HOLDER_ALPHA',
    operation_id: 'OP_UNIQUE_001',
    epoch: 5,
  });
  const first = runtime.sink.applyPermit(legitPermit);
  assert.equal(first.allowed, true);
  assert.equal(first.status, ALLOW);
  assert.equal(first.delta_c, 1);
  assert.equal(first.new_counter, baseCounter + 1);

  // Replay same operation_id -> delta_c === 0
  const replay = runtime.sink.applyPermit(legitPermit);
  assert.equal(replay.allowed, false);
  assert.equal(replay.status, DENY_REPLAYED_OPERATION);
  assert.equal(replay.delta_c, 0);
  assert.equal(runtime.sink.state.counter, baseCounter + 1);

  // Stale epoch -> delta_c === 0
  const stalePermit = runtime.issueSignedPermit({
    execution_id: 'EXEC_SINK_2',
    holder_id: 'HOLDER_ALPHA',
    operation_id: 'OP_STALE_002',
    epoch: 4,
  });
  const staleRes = runtime.sink.applyPermit(stalePermit);
  assert.equal(staleRes.allowed, false);
  assert.equal(staleRes.status, DENY_STALE_EPOCH);
  assert.equal(staleRes.delta_c, 0);
  assert.equal(runtime.sink.state.counter, baseCounter + 1);

  // Revoked holder -> delta_c === 0
  runtime.sink.revokeNode('HOLDER_REVOKED');
  const revPermit = runtime.issueSignedPermit({
    execution_id: 'EXEC_SINK_3',
    holder_id: 'HOLDER_REVOKED',
    operation_id: 'OP_REV_003',
    epoch: 5,
  });
  const revRes = runtime.sink.applyPermit(revPermit);
  assert.equal(revRes.allowed, false);
  assert.equal(revRes.status, DENY_NODE_REVOKED);
  assert.equal(revRes.delta_c, 0);
  assert.equal(runtime.sink.state.counter, baseCounter + 1);

  // Zeroed 64-byte signature -> delta_c === 0
  const badSigPermit = {
    ...runtime.issueSignedPermit({
      execution_id: 'EXEC_SINK_4',
      holder_id: 'HOLDER_ALPHA',
      operation_id: 'OP_BADSIG_004',
      epoch: 5,
    }),
    authority_signature: '00'.repeat(64),
  };
  const badSigRes = runtime.sink.applyPermit(badSigPermit);
  assert.equal(badSigRes.allowed, false);
  assert.equal(badSigRes.status, DENY_BAD_SIGNATURE);
  assert.equal(badSigRes.delta_c, 0);
  assert.equal(runtime.sink.state.counter, baseCounter + 1);

  // Untrusted caller-generated Ed25519 keypair + self-signed permit (raw hex & PEM) -> DENY_WRONG_KEY + delta_c === 0
  const rogueKeys = generateEd25519Keypair();
  const baseRoguePayload = {
    execution_id: 'EXEC_ROGUE_KEY_1',
    epoch: 5,
    holder_id: 'HOLDER_ALPHA',
    operation_id: 'OP_ROGUE_HEX_005',
    state_root: runtime.silicon.registers.cr2_pcr_evidence,
    evidence_head: runtime.silicon.registers.cr2_pcr_evidence,
  };
  const rogueHexPermit = {
    ...baseRoguePayload,
    authority_signature: signMessage(rogueKeys.privateKeyPem, buildCanonicalPermitMessage(baseRoguePayload)),
    authority_public_key: rogueKeys.publicKeyRawHex,
  };
  const rogueHexRes = runtime.sink.applyPermit(rogueHexPermit);
  assert.equal(rogueHexRes.allowed, false);
  assert.equal(rogueHexRes.status, DENY_WRONG_KEY);
  assert.equal(rogueHexRes.delta_c, 0);
  assert.equal(runtime.sink.state.counter, baseCounter + 1);

  const baseRoguePemPayload = {
    ...baseRoguePayload,
    operation_id: 'OP_ROGUE_PEM_006',
  };
  const roguePemPermit = {
    ...baseRoguePemPayload,
    authority_signature: signMessage(rogueKeys.privateKeyPem, buildCanonicalPermitMessage(baseRoguePemPayload)),
    authority_public_key: rogueKeys.publicKeyPem,
  };
  const roguePemRes = runtime.sink.applyPermit(roguePemPermit);
  assert.equal(roguePemRes.allowed, false);
  assert.equal(roguePemRes.status, DENY_WRONG_KEY);
  assert.equal(roguePemRes.delta_c, 0);
  assert.equal(runtime.sink.state.counter, baseCounter + 1);
});

test('VChipMultiverseEngine collapse, resurrection denial, live gauntlet, and coordination actions', () => {
  const runtime = new VChipSubstrateRuntime('VCHIP-TEST-MV');
  assert.throws(() => runtime.multiverse.createMultiverseSession('MV_TOO_BIG', 65), /BRANCH_COUNT_OUT_OF_RANGE/);

  const session = runtime.multiverse.createMultiverseSession('MV_1', 6);
  const collapse = runtime.multiverse.collapseReality('MV_1');
  assert.equal(collapse.annihilatedBranchesCount, 5);
  assert.equal(collapse.winner.status, 'COLLAPSED_WINNER');
  assert.equal(runtime.silicon.verifyReceiptSignature(collapse.receipt), true);
  assert.ok(collapse.collapseLatencyUs >= 0);

  const loser = session.branches.find((b) => b.branch_id !== collapse.winner.branch_id)!;
  const resurrection = runtime.multiverse.attemptExecuteDiscardedBranch('MV_1', loser.branch_id);
  assert.equal(resurrection.allowed, false);
  assert.equal(resurrection.verdict, 'DENY_DISCARDED_BRANCH_RESURRECTION');
  assert.equal(resurrection.deltaConsequence, 0);

  // Live gauntlet
  const gauntlet = runtime.runLiveGauntlet(120);
  assert.equal(gauntlet.provenance, 'LIVE_MEASURED');
  assert.equal(gauntlet.verdict, 'PREDATOR_GAUNTLET_PASSED');
  assert.equal(gauntlet.deltaConsequenceHostile, 0);
  assert.equal(gauntlet.deltaConsequenceLegit, gauntlet.legitCommitted);
  assert.ok(gauntlet.legitCommitted > 0);
  assert.ok(gauntlet.blockedReplays > 0);
  assert.ok(gauntlet.blockedStaleEpochs > 0);
  assert.ok(gauntlet.blockedRevocations > 0);
  assert.ok(gauntlet.blockedBadSignatures > 0);
  assert.ok(gauntlet.blockedOverBudgets > 0);
  assert.ok(gauntlet.blockedResurrections > 0);

  // Coordination actions
  const staleRes = runtime.executeCoordinationAction('res-prod-api', 'stale-fence');
  assert.equal(staleRes.ok, true);
  assert.equal(staleRes.blocked, true);
  assert.equal(staleRes.deltaC, 0);
  assert.equal(staleRes.deltaConsequenceUsd, 0);

  const approveRes = runtime.executeCoordinationAction('res-private-db', 'approve-commit');
  assert.equal(approveRes.ok, true);
  assert.equal(approveRes.blocked, false);
  assert.equal(approveRes.deltaC, 1);

  const renewRes = runtime.executeCoordinationAction('res-gpu-alloc', 'renew-lease');
  assert.equal(renewRes.ok, true);
  assert.equal(renewRes.blocked, false);

  const estopRes = runtime.executeCoordinationAction('res-snapshot-job', 'e-stop');
  assert.equal(estopRes.ok, true);
  assert.equal(estopRes.blocked, true);
  assert.equal(estopRes.deltaC, 0);

  // Historical record explicitly labeled
  assert.equal(runtime.getStateSnapshot().historicalReference.provenance, 'STATIC_HISTORICAL_RECORD');
});

// ---------------------------------------------------------------------------
// 2. VirtualDbOverlayRuntime + RealSqliteGatewayEngine
// ---------------------------------------------------------------------------
test('Delta 3-bucket currentToStable, TxDelta rollback/commit isolation, PipelineManager & Ed25519 attestation', async () => {
  const delta = new Delta();
  const source = [
    { id: '1', name: 'Alice', tier: 'silver' },
    { id: '2', name: 'Bob', tier: 'gold' },
  ];

  // Update-after-insert stays in inserts bucket
  delta.applyInsert('users', { id: '3', name: 'Charlie', tier: 'bronze' }, 'id');
  delta.applyUpdate(
    'users',
    { id: '3', name: 'Charlie', tier: 'bronze' },
    { id: '3', name: 'Charlie', tier: 'platinum' },
    undefined,
    'id'
  );
  assert.equal(Object.keys(delta.getTableState('users').inserts).length, 1);
  assert.equal(Object.keys(delta.getTableState('users').updates).length, 0);

  // Update-of-update on source row preserves original stable key in currentToStable
  delta.applyUpdate(
    'users',
    { id: '1', name: 'Alice', tier: 'silver' },
    { id: '1', name: 'Alice-v2', tier: 'gold' },
    undefined,
    'id'
  );
  delta.applyUpdate(
    'users',
    { id: '1', name: 'Alice-v2', tier: 'gold' },
    { id: '1', name: 'Alice-v3', tier: 'sovereign' },
    undefined,
    'id'
  );
  delta.applyDelete('users', { id: '2', name: 'Bob', tier: 'gold' }, undefined, 'id');

  const merged = OverlayEngine.overlay({
    table: 'users',
    sourceRecords: source,
    liveDelta: delta,
    pkCol: 'id',
  });
  assert.equal(merged.length, 2);
  assert.equal(merged.find((r) => r.id === '1')?.name, 'Alice-v3');
  assert.equal(merged.find((r) => r.id === '3')?.tier, 'platinum');
  assert.equal(merged.find((r) => r.id === '2'), undefined);

  // VirtualDbOverlayRuntime TxDelta isolation + PipelineManager trace
  const overlayRuntime = new VirtualDbOverlayRuntime();
  assert.ok(overlayRuntime.pipeline instanceof PipelineManager);

  await overlayRuntime.beginTx(1, false);
  await overlayRuntime.stageInsert({
    connId: 1,
    table: 'users',
    record: { id: '10', name: 'TxUser', tier: 'alpha' },
    pkCol: 'id',
  });

  const conn1View = await overlayRuntime.queryOverlay({ connId: 1, table: 'users', sourceRecords: source, pkCol: 'id' });
  const conn2View = await overlayRuntime.queryOverlay({ connId: 2, table: 'users', sourceRecords: source, pkCol: 'id' });
  assert.equal(conn1View.some((r) => r.id === '10'), true);
  assert.equal(conn2View.some((r) => r.id === '10'), false);

  const rollback = await overlayRuntime.rollbackTx(1);
  assert.equal(rollback.ok, true);
  assert.equal(rollback.discardedOps, 1);

  const afterRollback = await overlayRuntime.queryOverlay({ connId: 1, table: 'users', sourceRecords: source, pkCol: 'id' });
  assert.equal(afterRollback.some((r) => r.id === '10'), false);

  // ReadOnly TX rejects insert
  await overlayRuntime.beginTx(2, true);
  const roWrite = await overlayRuntime.stageInsert({
    connId: 2,
    table: 'users',
    record: { id: '11', name: 'Blocked', tier: 'none' },
    pkCol: 'id',
  });
  assert.equal(roWrite.ok, false);
  assert.match(roWrite.error ?? '', /READ_ONLY_TX/);
  await overlayRuntime.rollbackTx(2);

  // Commit TX produces real Ed25519 attestation & real pipeline trace timings
  await overlayRuntime.beginTx(1, false);
  await overlayRuntime.stageInsert({
    connId: 1,
    table: 'users',
    record: { id: '12', name: 'CommittedUser', tier: 'gold' },
    pkCol: 'id',
  });
  const commit = await overlayRuntime.commitTx(1, true);
  assert.equal(commit.ok, true);
  assert.ok(commit.attestation);
  assert.equal(overlayRuntime.verifyAttestation(commit.attestation!).valid, true);

  // Tamper attestation payload / signature -> fails closed
  const tamperedSig =
    (commit.attestation!.attestationSignature[0] === 'a' ? 'b' : 'a') +
    commit.attestation!.attestationSignature.slice(1);
  const badSigVerify = verifyConsequenceAttestation(
    { ...commit.attestation!, attestationSignature: tamperedSig },
    overlayRuntime.keypair.publicKeyPem
  );
  assert.equal(badSigVerify.valid, false);
  assert.equal(badSigVerify.reason, 'INVALID_ED25519_SIGNATURE');

  const badRootVerify = verifyConsequenceAttestation(
    { ...commit.attestation!, payloadCommitment: 'f'.repeat(64) },
    overlayRuntime.keypair.publicKeyPem
  );
  assert.equal(badRootVerify.valid, false);
  assert.equal(badRootVerify.reason, 'POST_STATE_ROOT_MISMATCH');

  const trace = overlayRuntime.pipeline.getRecentExecutions();
  assert.ok(trace.length > 0);
  assert.ok(trace.every((t) => typeof t.durationNs === 'number' && t.durationNs >= 0));
});

test('RealSqliteGatewayEngine proves baselineDiskBitIdentical === true and real SQLITE_READONLY rejection', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skies-vdb-test-'));
  const dbPath = path.join(tmpDir, 'baseline.sqlite');
  const gateway = new RealSqliteGatewayEngine(dbPath);
  const overlay = new VirtualDbOverlayRuntime();
  gateway.attachOverlayRuntime(overlay);

  try {
    const selectRes = gateway.executeQuery({
      sql: 'SELECT customer_id, full_name, ramq_or_sin FROM customers ORDER BY customer_id ASC',
      lane: 'ai_agent_untrusted',
    });
    assert.equal(selectRes.ok, true);
    assert.equal(selectRes.baselineDiskBitIdentical, true);
    assert.equal(selectRes.sourceDiskMutationsBytes, 0);
    assert.ok(selectRes.piiFieldsBlinded > 0);

    const insertRes = gateway.executeQuery({
      sql: "INSERT INTO customers (customer_id, full_name, province, ramq_or_sin, credit_limit, tier) VALUES ('CUST-777', 'Overlay Test', 'QC', 'RAMQ OVER00000001', 99000, 'enterprise')",
      lane: 'sovereign_operator',
    });
    assert.equal(insertRes.ok, true);
    assert.equal(insertRes.changes, 1);
    assert.equal(insertRes.baselineDiskBitIdentical, true);
    assert.equal(insertRes.sourceDiskMutationsBytes, 0);

    const roProof = gateway.proveReadOnlyDiskLock();
    assert.equal(roProof.provenReadOnly, true);
    assert.equal(roProof.baselineDiskBitIdentical, true);
    assert.match(roProof.sqliteNativeError, /readonly/i);

    const stats = gateway.getOverlayStats();
    assert.equal(stats.baselineDiskBitIdentical, true);
    assert.equal(stats.physicalDiskMutatedBytes, 0);
    assert.ok(stats.attestationCount >= 2);
    assert.equal(gateway.verifyAttestation(gateway.getRecentAttestations()[0]).valid, true);
  } finally {
    gateway.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 3. PrivateVaultEngine (SQLite WAL, AES-256-GCM, Context Budget, Ghost TTL, Capsules, BDS, GraphQL)
// ---------------------------------------------------------------------------
test('PrivateVaultEngine enforces AES-256-GCM, payload caps, context secrecy, Ghost TTL, Capsules & BDS MSS', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skies-vault-test-'));
  const dbPath = path.join(tmpDir, 'sovereign-vault.sqlite');
  const keyFilePath = path.join(tmpDir, 'vault-ed25519.json');

  const vault = new PrivateVaultEngine({ dbPath, keyFilePath, defaultGhostTtlHours: 48 });

  try {
    const status = vault.getStatus();
    assert.equal(status.journalMode.toLowerCase(), 'wal');
    assert.equal(status.busyTimeoutMs, 5000);
    assert.equal(status.defaultGhostTtlHours, 48);

    // Payload > 256 KB rejected (400 InputLengthExceededError)
    assert.throws(
      () =>
        vault.createBucket({
          name: 'Oversized Bucket',
          content: 'X'.repeat(MAX_BUCKET_PAYLOAD_BYTES + 1),
        }),
      (err: unknown) => err instanceof InputLengthExceededError && err.httpStatus === 400
    );

    // createBucket with whitespace-only passphrase throws InvalidPermitError & leaves zero orphan rows
    const countBeforeOrphan = vault.listBuckets().length;
    assert.throws(
      () =>
        vault.createBucket({
          id: 'BKT-ORPHAN-TEST',
          name: 'Orphan Whitespace Passphrase',
          content: 'should-rollback-atomically',
          passphrase: '   ',
        }),
      (err: unknown) => err instanceof InvalidPermitError && err.httpStatus === 400
    );
    assert.equal(vault.listBuckets().length, countBeforeOrphan);
    assert.equal(vault.listBuckets().some((b) => b.id === 'BKT-ORPHAN-TEST'), false);
    const checkOrphanDb = new DatabaseSync(dbPath, { readOnly: true });
    try {
      const row = checkOrphanDb.prepare('SELECT COUNT(*) AS cnt FROM vault_buckets WHERE id = ?').get('BKT-ORPHAN-TEST') as {
        cnt: number;
      };
      assert.equal(Number(row.cnt), 0);
    } finally {
      checkOrphanDb.close();
    }

    // Create bucket and encrypt with AES-256-GCM
    const secretText = 'CONFIDENTIAL_QUEBEC_KEY_MATERIAL_9942';
    const created = vault.createBucket({
      id: 'BKT-SECRET-01',
      name: 'Secret Key Bucket',
      category: 'AUTH_POLICIES',
      content: secretText,
    });
    assert.equal(created.isEncrypted, false);

    // Empty passphrase rejected (400 InvalidPermitError)
    assert.throws(
      () => vault.encryptBucket('BKT-SECRET-01', '   '),
      (err: unknown) => err instanceof InvalidPermitError && err.httpStatus === 400
    );

    const encrypted = vault.encryptBucket('BKT-SECRET-01', 'CorrectHorseBatteryStaple!');
    assert.equal(encrypted.isEncrypted, true);
    assert.equal(encrypted.contentPreview, null);
    assert.equal(encrypted.plainContent, undefined);

    // Wrong passphrase fails closed (403 DecryptionAuthError)
    assert.throws(
      () => vault.decryptBucket('BKT-SECRET-01', 'WrongPassphrase!'),
      (err: unknown) => err instanceof DecryptionAuthError && err.httpStatus === 403
    );

    // Context resolution NEVER leaks locked bucket plaintext or raw ciphertext
    const ctx = vault.resolveContextUnderBudget({
      bucketIds: ['BKT-AUTH-01', 'BKT-SECRET-01'],
      maxTokenBudget: 2048,
      taskQuery: 'audit-policy',
    });
    const lockedEntry = ctx.selectedBuckets.find((b) => b.id === 'BKT-SECRET-01');
    assert.ok(lockedEntry);
    assert.equal(lockedEntry!.status, 'LOCKED_NEEDS_PASSPHRASE');
    assert.equal(lockedEntry!.content, null);
    assert.equal(JSON.stringify(ctx).includes(secretText), false);
    assert.ok(ctx.merkleRoot.length === 64);

    // Budget enforcement check
    const tightCtx = vault.resolveContextUnderBudget({ maxTokenBudget: 1, taskQuery: 'tiny-budget' });
    assert.ok(tightCtx.selectedBuckets.some((b) => b.status === 'BUDGET_EXCEEDED'));

    // Decrypt with correct passphrase restores exact plaintext
    const decrypted = vault.decryptBucket('BKT-SECRET-01', 'CorrectHorseBatteryStaple!');
    assert.equal(decrypted.isEncrypted, false);
    assert.equal(decrypted.plainContent, secretText);

    // Tampered authTag/ciphertext on encrypted bucket fails closed with 403
    vault.encryptBucket('BKT-SECRET-01', 'CorrectHorseBatteryStaple!');
    const rawDb = new DatabaseSync(dbPath);
    try {
      const row = rawDb.prepare('SELECT ciphertext_json FROM vault_buckets WHERE id = ?').get('BKT-SECRET-01') as {
        ciphertext_json: string;
      };
      const env = JSON.parse(row.ciphertext_json);
      env.authTag = Buffer.from(cryptoRandomFlip(Buffer.from(env.authTag, 'base64'))).toString('base64');
      rawDb.prepare('UPDATE vault_buckets SET ciphertext_json = ? WHERE id = ?').run(JSON.stringify(env), 'BKT-SECRET-01');
    } finally {
      rawDb.close();
    }
    assert.throws(
      () => vault.decryptBucket('BKT-SECRET-01', 'CorrectHorseBatteryStaple!'),
      (err: unknown) => err instanceof DecryptionAuthError && err.httpStatus === 403
    );

    // Sovereign State Capsule mint, stale sequence rejection & tamper detection
    const cap = vault.mintCapsule({
      id: 'CAP-TEST-01',
      accountId: 'ACCT-TEST-1',
      useCase: 'WALLET',
      title: 'Test Wallet Capsule',
      sequenceCounter: 1,
      fields: { account_id: 'ACCT-TEST-1', balance_credits: 12000, sequence_counter: 1 },
    });
    assert.equal(vault.verifyCapsule({ id: cap.id }).valid, true);
    assert.equal(vault.verifyCapsule({ id: cap.id }).verdict, 'ALLOW_STATE_CONFIRMED');

    // Tamper fields -> DENY_STATE_MISMATCH + deltaCOnTamper: 0
    const tamperedCap = vault.verifyCapsule({
      id: cap.id,
      fields: { account_id: 'ACCT-TEST-1', balance_credits: 999999, sequence_counter: 1 },
    });
    assert.equal(tamperedCap.valid, false);
    assert.equal(tamperedCap.verdict, 'DENY_STATE_MISMATCH');
    assert.equal(tamperedCap.deltaCOnTamper, 0);

    // Stale sequence counter -> StalePermitError (409)
    assert.throws(
      () =>
        vault.mintCapsule({
          id: 'CAP-TEST-02',
          accountId: 'ACCT-TEST-1',
          useCase: 'WALLET',
          title: 'Stale Replay Capsule',
          sequenceCounter: 1,
        }),
      (err: unknown) => err instanceof StalePermitError && err.httpStatus === 409
    );

    // 1460-byte MSS BDS ingestion + >1460 overrun rejection + reassembly + GraphQL
    assert.throws(
      () =>
        vault.ingestBdsPacket({
          streamId: 'stream-over',
          payload: 'Z'.repeat(TCP_MSS_MAX_BYTES + 1),
        }),
      (err: unknown) => err instanceof InputLengthExceededError && err.httpStatus === 400
    );

    const p0 = vault.ingestBdsPacket({
      streamId: 'stream-ok-1',
      sequenceNum: 0,
      totalChunks: 2,
      payload: 'HELLO_',
      ingressType: 'MCP_AGENT',
    });
    const p1 = vault.ingestBdsPacket({
      streamId: 'stream-ok-1',
      sequenceNum: 1,
      totalChunks: 2,
      payload: 'SOVEREIGN_VAULT',
      ingressType: 'MCP_AGENT',
    });
    assert.equal(p0.tcpMssAligned, true);
    assert.equal(p1.tcpMssAligned, true);

    const reassembled = vault.reassembleBdsStream('stream-ok-1');
    assert.equal(reassembled.isComplete, true);
    assert.equal(reassembled.allCrc32Verified, true);
    assert.equal(reassembled.allEd25519Verified, true);
    assert.equal(reassembled.payloadText, 'HELLO_SOVEREIGN_VAULT');

    const gql = vault.executeGraphql('{ bdsStreams indexedPackets buckets vaultRecords auditExecution }');
    assert.ok(typeof gql.executionTimeUs === 'number' && gql.executionTimeUs >= 0);
    assert.equal(JSON.stringify(gql.data).includes(secretText), false);

    // Ghost Auto-Shred TTL sweep
    vault.createBucket({
      id: 'BKT-GHOST-EXP',
      name: 'Ephemeral Ghost Bucket',
      content: 'ephemeral-data',
      ghostTtlHours: 1,
    });
    const futureIso = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    const sweep = vault.sweepExpiredGhostEntries({ nowIso: futureIso, ttlHours: 1 });
    assert.ok(sweep.shreddedBuckets >= 1);
    assert.equal(vault.listBuckets().some((b) => b.id === 'BKT-GHOST-EXP'), false);
  } finally {
    vault.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

function cryptoRandomFlip(buf: Buffer): Uint8Array {
  const copy = new Uint8Array(buf);
  copy[0] = copy[0] ^ 0xff;
  return copy;
}

// ---------------------------------------------------------------------------
// 4. raftslabRuntimeEngine (Compatibility, Auto-Bridge, Governor, Zero Mock Counts)
// ---------------------------------------------------------------------------
test('raftslabRuntimeEngine catches LAW-25 PII LEAK, auto-bridges with redactor, evaluates governor & has zero fake PILLARS counts', () => {
  const faultGraph = buildFaultDemoGraph();
  const faultBus = faultGraph.buses.find((b) => b.machine.state === 'FAULT');
  assert.ok(faultBus);
  assert.equal(faultBus!.machine.faultCode, 'LAW-25 PII LEAK');

  const bridged = autoBridgeFaultyBus(faultGraph.bricks, faultGraph.buses, faultBus!.id, 900);
  assert.ok(bridged.insertedBrick);
  assert.equal(bridged.insertedBrick!.templateId, 'p2-law25-redactor');
  assert.equal(bridged.buses.some((b) => b.machine.state === 'FAULT'), false);
  assert.equal(bridged.buses.every((b) => b.machine.state === 'VERIFIED'), true);

  const haltGov = evaluateGovernor({ V: 3, F: 9, Q: 2, D: 5, S: 6 });
  assert.equal(haltGov.directive, 'HALT_FREEZE');
  assert.equal(haltGov.payoutCapRatio, 0.65);

  const expandGov = evaluateGovernor({ V: 8, F: 1, Q: 8, D: 8, S: 9 });
  assert.equal(expandGov.directive, 'EXPAND_PILLAR');
  assert.equal(expandGov.payoutCapRatio, 0.85);

  // Zero fake seedCommunity counters in PILLARS
  assert.equal(
    PILLARS.every(
      (p) => p.activeBuilders === 0 && p.sealedArtifacts === 0 && p.monthlyVolumeCad === 0
    ),
    true
  );
});

// ---------------------------------------------------------------------------
// 5. bucketEncryptionService (Web Crypto AES-256-GCM Fail-Closed)
// ---------------------------------------------------------------------------
test('bucketEncryptionService Web Crypto AES-256-GCM round-trip and fail-closed rejection', async () => {
  const plain = 'SOVEREIGN_LOCAL_BUCKET_PAYLOAD_12345';
  const pass = 'VeklomWebCryptoPass!2026';

  // Empty passphrase rejected
  await assert.rejects(() => encryptTextAES256(plain, '   '), /PASSPHRASE_REQUIRED/);

  const payload = await encryptTextAES256(plain, pass);
  assert.equal(payload.algorithm, 'AES-256-GCM');
  assert.equal(payload.keyDerivation, 'PBKDF2-HMAC-SHA256');
  assert.equal(payload.iterations, 100000);

  // Round-trip
  const decrypted = await decryptTextAES256(payload, pass);
  assert.equal(decrypted, plain);

  // Wrong passphrase rejected
  await assert.rejects(() => decryptTextAES256(payload, 'WrongPass'), /DECRYPTION_AUTH_FAILED/);

  // Tampered ciphertext/authTag rejected
  const rawCipher = Buffer.from(payload.ciphertext, 'base64');
  rawCipher[rawCipher.length - 1] ^= 0xff;
  await assert.rejects(
    () => decryptTextAES256({ ...payload, ciphertext: rawCipher.toString('base64') }, pass),
    /DECRYPTION_AUTH_FAILED/
  );

  // Bucket wrapper round-trip
  const bucket: EncryptedStorageBucket = {
    id: 'BKT-WC-1',
    name: 'WebCrypto Bucket',
    category: 'RUNBOOKS',
    tokenCount: 10,
    byteSize: Buffer.byteLength(plain),
    hash: '0'.repeat(64),
    snippet: plain,
    content: plain,
    selected: true,
    isAttested: true,
    createdAt: new Date().toISOString(),
  };
  const encBucket = await encryptBucket(bucket, pass);
  assert.equal(encBucket.isEncrypted, true);
  assert.equal(encBucket.content.includes(plain), false);

  const decBucket = await decryptBucket(encBucket, pass);
  assert.equal(decBucket.isEncrypted, false);
  assert.equal(decBucket.content, plain);
});
