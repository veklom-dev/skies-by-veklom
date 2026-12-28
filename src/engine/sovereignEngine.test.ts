import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState,
  verifyAuditChain,
  verifyColdKey,
  lockToPeekMode,
  spawnExecutionCell,
  executeAgentCommand,
  reviewPendingArtifact,
  incinerateCell,
  getLeastBurdenedNode,
  quarantineSwarmNode,
  restoreSwarmNode,
  runReconciliationCycle,
  toggleOfflineSovereignMode,
  toggleCloudBridgeRoute,
  triggerTamperLockdown,
  executeDoor3Recovery,
  SOVEREIGN_QUIC_CHANNEL,
  DEMO_COLD_KEY,
  DEMO_DOOR3_OVERRIDE,
} from './sovereignEngine';

test('initial state has valid cryptographic audit chain, zero TCP ports, and exclusive UDP QUIC Channel 100000', () => {
  const state = createInitialState();
  const chainCheck = verifyAuditChain(state.auditLog);
  assert.equal(chainCheck.valid, true);
  assert.equal(chainCheck.brokenAtSequence, null);

  for (const cell of state.cells) {
    assert.equal(cell.tcpPortsExposed, 0);
    assert.equal(cell.quicUdpPort, SOVEREIGN_QUIC_CHANNEL);
  }
  for (const route of state.cloudRoutes) {
    assert.ok(route.endpoint.endsWith(':443/ch/100000'));
    assert.equal(route.protocol, 'HTTP/3 QUIC (UDP)');
  }
  for (const node of state.swarmNodes) {
    assert.equal(node.tcpSockets, 0);
  }
  assert.equal(state.accessMode, 'peek-only');
  assert.equal(state.offlineSovereignMode, true);
});

test('getLeastBurdenedNode selects lowest (cpu, mem) healthy node and skips quarantined nodes', () => {
  const state = createInitialState();
  const best = getLeastBurdenedNode(state.swarmNodes);
  assert.equal(best?.id, 'node-sovereign-03');

  const spawned = spawnExecutionCell(state, 'wasm-edge-01', 'Sub-ms Event Handler', 'wasm');
  assert.equal(spawned.ok, true);
  const newCell = spawned.state.cells[0];
  assert.equal(newCell.nodeId, 'node-sovereign-03');
  assert.equal(newCell.runtime, 'wasm');
  assert.ok(newCell.bootTimeMs < 1.0);
  assert.ok(newCell.meshIp.startsWith('10.42.3.'));
});

test('quarantineSwarmNode reschedules active cells to least-burdened healthy worker and restore rejoins quorum', () => {
  const state = createInitialState();
  const qRes = quarantineSwarmNode(state, 'node-sovereign-01');
  assert.equal(qRes.ok, true);

  const failedNode = qRes.state.swarmNodes.find((n) => n.id === 'node-sovereign-01')!;
  assert.equal(failedNode.consensusState, 'quarantined');
  assert.equal(failedNode.activeCells, 0);

  // Cells previously on node-sovereign-01 should have moved to node-sovereign-03 (lowest CPU/MEM)
  const movedCell = qRes.state.cells.find((c) => c.id === 'cell-fc-01')!;
  assert.equal(movedCell.nodeId, 'node-sovereign-03');
  assert.ok(movedCell.meshIp.startsWith('10.42.3.'));

  const restored = restoreSwarmNode(qRes.state, 'node-sovereign-01');
  assert.equal(restored.ok, true);
  assert.equal(
    restored.state.swarmNodes.find((n) => n.id === 'node-sovereign-01')?.consensusState,
    'quorum-verified'
  );
});

test('30s autonomous reconciliation cycle increments reconcile count and preserves audit integrity', () => {
  const initial = createInitialState();
  const next = runReconciliationCycle(initial);
  assert.equal(next.reconcileCycles, initial.reconcileCycles + 1);
  assert.equal(verifyAuditChain(next.auditLog).valid, true);
});

test('destructive agent command inside Firecracker cell leaves Golden Master byte-identical', () => {
  const initial = createInitialState();
  const originalHashes = initial.goldenFiles.map((f) => f.sha256);

  const res = executeAgentCommand(initial, 'cell-fc-02', 'rm -rf /vault/golden/production.env.enc');
  assert.equal(res.ok, true);

  const afterHashes = res.state.goldenFiles.map((f) => f.sha256);
  assert.deepEqual(afterHashes, originalHashes);

  const cell = res.state.cells.find((c) => c.id === 'cell-fc-02')!;
  assert.equal(cell.mirrorChanges.length, 1);
  assert.equal(cell.mirrorChanges[0].operation, 'delete-blocked-on-master');
});

test('Peek-Only mode blocks artifact approval and cloud bridge changes until Cold Key is verified', () => {
  const initial = createInitialState();

  const blockedApproval = reviewPendingArtifact(initial, 'art-01', 'approved');
  assert.equal(blockedApproval.ok, false);

  const blockedOffline = toggleOfflineSovereignMode(initial);
  assert.equal(blockedOffline.ok, false);

  const badKey = verifyColdKey(initial, 'WRONG-KEY');
  assert.equal(badKey.ok, false);
  assert.equal(badKey.state.accessMode, 'peek-only');

  const goodKey = verifyColdKey(initial, DEMO_COLD_KEY);
  assert.equal(goodKey.ok, true);
  assert.equal(goodKey.state.accessMode, 'cold-key-authorized');

  const allowedApproval = reviewPendingArtifact(goodKey.state, 'art-01', 'approved');
  assert.equal(allowedApproval.ok, true);
  const art = allowedApproval.state.pendingArtifacts.find((a) => a.id === 'art-01')!;
  assert.equal(art.status, 'approved');

  const lockedBack = lockToPeekMode(allowedApproval.state);
  assert.equal(lockedBack.accessMode, 'peek-only');
});

test('Hybrid Cloud route elevation requires disabling Offline Sovereign Mode and keeps Master Container access NEVER', () => {
  const authed = verifyColdKey(createInitialState(), DEMO_COLD_KEY).state;
  const blockedWhileOffline = toggleCloudBridgeRoute(authed, 'route-inference');
  assert.equal(blockedWhileOffline.ok, false);

  const hybrid = toggleOfflineSovereignMode(authed).state;
  assert.equal(hybrid.offlineSovereignMode, false);

  const elevated = toggleCloudBridgeRoute(hybrid, 'route-inference');
  assert.equal(elevated.ok, true);
  const route = elevated.state.cloudRoutes.find((r) => r.id === 'route-inference')!;
  assert.equal(route.elevatedPermission, true);
  assert.equal(route.masterContainerAccess, 'NEVER');
});

test('tamper event breaks audit chain, permanently locks vault, incinerates cells, and recovers via Door 3', () => {
  const initial = createInitialState();
  const locked = triggerTamperLockdown(initial, 'Chassis intrusion & audit digest mismatch');

  assert.equal(locked.tamperLocked, true);
  assert.equal(locked.ephemeralKeysZeroized, true);
  assert.equal(locked.offlineSovereignMode, true);
  assert.equal(verifyAuditChain(locked.auditLog).valid, false);
  for (const cell of locked.cells) {
    assert.equal(cell.status, 'incinerated');
    assert.equal(cell.lifecyclePhase, 5);
  }

  const badRecover = executeDoor3Recovery(locked, 'BAD-CODE');
  assert.equal(badRecover.ok, false);

  const recovered = executeDoor3Recovery(locked, DEMO_DOOR3_OVERRIDE);
  assert.equal(recovered.ok, true);
  assert.equal(recovered.state.tamperLocked, false);
  assert.equal(verifyAuditChain(recovered.state.auditLog).valid, true);
});

test('incinerating an active cell moves it to Phase 5, clears CoW usage, and rejects pending artifacts', () => {
  const initial = createInitialState();
  const res = incinerateCell(initial, 'cell-fc-01');
  assert.equal(res.ok, true);
  const cell = res.state.cells.find((c) => c.id === 'cell-fc-01')!;
  assert.equal(cell.status, 'incinerated');
  assert.equal(cell.lifecyclePhase, 5);
  assert.equal(cell.cowUsageMb, 0);
  const art = res.state.pendingArtifacts.find((a) => a.id === 'art-01')!;
  assert.equal(art.status, 'rejected');
});
