import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSpatialFabricState, processSpatialCommand } from './spatialFabricEngine';
import {
  approveAndCommitResource,
  buildMicroQr17x17Pointer,
  buildOpticalPacket1460,
  computeSequencerBus,
  computeVirtualDbOverlayStats,
  createInitialResourceCoordinationState,
  emergencyStopResource,
  evaluateActionGate,
  executeGraphQlMcpOperation,
  renewResourceLease,
  simulateStaleOwnerWrite,
} from './switchboardCoordinationEngine';

test('CR0-CR4 hardware sequencer reflects Local Sovereign (0x01), Hybrid Split (0x03), and Cloud Burst (0x02) with 23-byte wire deltas', () => {
  const initial = createInitialSpatialFabricState();
  const hybridBus = computeSequencerBus(initial, 1);
  assert.equal(hybridBus.cr0Code, '0x03');
  assert.equal(hybridBus.cr0Topology, 'Hybrid Split');
  assert.equal(hybridBus.wireDeltaBytes, 23);
  assert.equal(hybridBus.switchLatencyMs, 0.28);
  assert.equal(hybridBus.registers.length, 5);

  const airGap = processSpatialCommand(initial, { type: 'SET_CLOUD_COUPLING', mode: 'separated' });
  assert.equal(airGap.ok, true);
  const localBus = computeSequencerBus(airGap.state, 2);
  assert.equal(localBus.cr0Code, '0x01');
  assert.equal(localBus.cr0Topology, 'Local Sovereign');
  assert.ok(localBus.cr4Epoch > hybridBus.cr4Epoch);
  assert.notEqual(localBus.cr3MerkleRoot, hybridBus.cr3MerkleRoot);

  const surge = processSpatialCommand(airGap.state, {
    type: 'APPLY_SWITCHBOARD_PRESET',
    preset: 'cloud-surge',
  });
  const burstBus = computeSequencerBus(surge.state, 3);
  assert.equal(burstBus.cr0Code, '0x02');
  assert.equal(burstBus.cr0Topology, 'Cloud Burst');
});

test('Resource Coordination enforces 5-predicate gate, rejects stale-owner fences with $0 loss, and promotes waiting actors on commit', () => {
  const coord = createInitialResourceCoordinationState();
  assert.equal(coord.resources.length, 4);

  const privateDb = coord.resources.find((r) => r.id === 'res-private-db');
  assert.ok(privateDb);
  assert.equal(privateDb.state, 'awaiting-approval');
  assert.equal(evaluateActionGate(privateDb.gate), false);

  // Stale owner write must be blocked with $0.00 cost
  const staleRes = simulateStaleOwnerWrite(coord, 'res-private-db');
  assert.equal(staleRes.ok, true);
  assert.equal(staleRes.state.staleWritesBlocked, coord.staleWritesBlocked + 1);
  assert.equal(staleRes.state.unauthorizedCostUsd, 0);

  // Approve & commit must ratchet epoch, release lock, and promote waiting Deployment
  const commitRes = approveAndCommitResource(staleRes.state, 'res-private-db');
  assert.equal(commitRes.ok, true);
  const promotedDb = commitRes.state.resources.find((r) => r.id === 'res-private-db');
  assert.ok(promotedDb);
  assert.equal(promotedDb.currentOwner, 'Deploy agent');
  assert.equal(promotedDb.operation, 'Deployment');
  assert.equal(promotedDb.state, 'held');
  assert.ok(promotedDb.fenceToken > privateDb.fenceToken);

  // Fence-safe E-Stop bumps fence by +2 and clears leaseValid so cancelled task cannot write late
  const estopRes = emergencyStopResource(commitRes.state, 'res-prod-api');
  assert.equal(estopRes.ok, true);
  const stoppedApi = estopRes.state.resources.find((r) => r.id === 'res-prod-api');
  assert.ok(stoppedApi);
  assert.equal(stoppedApi.state, 'fenced-estop');
  assert.equal(evaluateActionGate(stoppedApi.gate), false);

  // Renewing lease restores valid lease with incremented monotonic fence
  const renewRes = renewResourceLease(estopRes.state, 'res-prod-api');
  assert.equal(renewRes.ok, true);
  const renewedApi = renewRes.state.resources.find((r) => r.id === 'res-prod-api');
  assert.ok(renewedApi);
  assert.equal(renewedApi.state, 'held');
  assert.ok(renewedApi.fenceToken > stoppedApi.fenceToken);
});

test('17x17 Micro QR Causal Pointer (15 B), 1460-Byte MSS Packetizer, VirtualDB RAM overlay, and GraphQL MCP gates are deterministic', () => {
  const fabric = createInitialSpatialFabricState();
  const coord = createInitialResourceCoordinationState();
  const bus = computeSequencerBus(fabric, coord.coordinationEpoch);
  const pointer = buildMicroQr17x17Pointer(bus, 7);

  assert.equal(pointer.gridSize, 17);
  assert.equal(pointer.payloadBytes, 15);
  assert.equal(pointer.cells.length, 17);
  assert.equal(pointer.cells[0].length, 17);
  assert.equal(pointer.epochIdHex.length, 6); // 3 bytes
  assert.equal(pointer.sequenceNoHex.length, 8); // 4 bytes
  assert.equal(pointer.truncRootHashHex.length, 16); // 8 bytes
  // ISO Micro QR top-left 7x7 finder corner check
  assert.equal(pointer.cells[0][0], true);
  assert.equal(pointer.cells[3][3], true);
  assert.equal(pointer.cells[1][1], false);

  const packet = buildOpticalPacket1460(bus, fabric, 7);
  assert.equal(packet.totalBytes, 1460);
  assert.equal(packet.mtuBytes - packet.ipTcpHeaderBytes, 1460);
  assert.equal(packet.magicHex, '0x5644');
  assert.equal(packet.payloadBytes, 1450);

  const vdb = computeVirtualDbOverlayStats(fabric, coord);
  assert.equal(vdb.physicalDiskMutatedBytes, 0);

  const verifyOp = executeGraphQlMcpOperation('verify-airgap', bus, packet, coord);
  assert.equal(verifyOp.verdict, 'VERIFIED');
  assert.equal(verifyOp.deltaConsequenceUsd, 0);

  const replayOp = executeGraphQlMcpOperation('replay-attack', bus, packet, coord);
  assert.equal(replayOp.verdict, 'DENY_REPLAYED_OPERATION');
  assert.equal(replayOp.deltaConsequenceUsd, 0);

  const overspendOp = executeGraphQlMcpOperation('cappo-overspend', bus, packet, coord);
  assert.equal(overspendOp.verdict, 'DENY_CAPPO_SPEND_CAP');
  assert.equal(overspendOp.deltaConsequenceUsd, 0);
});
