import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPqcFirecrackerSpecMarkdown,
  DECENTRALIZED_PQC_PRIMITIVES,
  evaluateThreeDoorAccessRequest,
  QUIC_FIRECRACKER_ORCHESTRATION_SPEC,
  THREE_DOOR_ACCESS_MODEL,
  VIRTUAL_HARDWARE_LAYERS,
} from './pqcControlPlaneSpecEngine';

describe('Decentralized PQC 3-Door Control Plane & Firecracker vChip/vGPU/vDB Spec Engine', () => {
  it('defines all 3 cold-key doors, 4 QUIC/UDP stream classes, 4 PQC primitive layers, and all 3 virtual hardware layers', () => {
    assert.equal(THREE_DOOR_ACCESS_MODEL.length, 3);
    assert.equal(QUIC_FIRECRACKER_ORCHESTRATION_SPEC.length, 4);
    assert.equal(DECENTRALIZED_PQC_PRIMITIVES.length, 4);
    assert.equal(VIRTUAL_HARDWARE_LAYERS.length, 3);
    assert.deepEqual(
      VIRTUAL_HARDWARE_LAYERS.map((l) => l.id),
      ['vchip', 'vgpu', 'vdb']
    );
  });

  it('Door 1 (User) requires hardware cold-key presence for Bucket B->C promotion and rejects root rotation', () => {
    const allowed = evaluateThreeDoorAccessRequest({
      door: 'door_1_user',
      operation: 'promote_bucket_b_to_c',
      coldKeyPresent: true,
      emergencyQuorumSignatures: 0,
      activeMcpTools: 12,
      pqcHandshakeVerified: true,
      tcpBypassActive: true,
    });
    assert.equal(allowed.allowed, true);
    assert.equal(allowed.consequenceDeltaCad, 0);

    const noKey = evaluateThreeDoorAccessRequest({
      door: 'door_1_user',
      operation: 'promote_bucket_b_to_c',
      coldKeyPresent: false,
      emergencyQuorumSignatures: 0,
      activeMcpTools: 12,
      pqcHandshakeVerified: true,
      tcpBypassActive: true,
    });
    assert.equal(noKey.allowed, false);
    assert.ok(noKey.reasons.some((r) => r.includes('DOOR1_COLD_KEY_REQUIRED')));
  });

  it('Door 2 (Emergency) enforces 2-of-3 air-gapped quorum for root PQC rotation', () => {
    const oneSig = evaluateThreeDoorAccessRequest({
      door: 'door_2_emergency',
      operation: 'rotate_root_pqc_epoch',
      coldKeyPresent: true,
      emergencyQuorumSignatures: 1,
      activeMcpTools: 0,
      pqcHandshakeVerified: true,
      tcpBypassActive: true,
    });
    assert.equal(oneSig.allowed, false);
    assert.ok(oneSig.reasons.some((r) => r.includes('DOOR2_QUORUM_INSUFFICIENT')));

    const twoSigs = evaluateThreeDoorAccessRequest({
      door: 'door_2_emergency',
      operation: 'rotate_root_pqc_epoch',
      coldKeyPresent: true,
      emergencyQuorumSignatures: 2,
      activeMcpTools: 0,
      pqcHandshakeVerified: true,
      tcpBypassActive: true,
    });
    assert.equal(twoSigs.allowed, true);
  });

  it('Door 3 (Automated-Agent) allows scoped vGPU/vDB staging under <=25 tools and fails closed on commit, raw container export, or TCP bypass violation', () => {
    const okAgent = evaluateThreeDoorAccessRequest({
      door: 'door_3_agent',
      operation: 'invoke_vgpu_inference',
      coldKeyPresent: false,
      emergencyQuorumSignatures: 0,
      activeMcpTools: 16,
      pqcHandshakeVerified: true,
      tcpBypassActive: true,
    });
    assert.equal(okAgent.allowed, true);

    const escalated = evaluateThreeDoorAccessRequest({
      door: 'door_3_agent',
      operation: 'promote_bucket_b_to_c',
      coldKeyPresent: false,
      emergencyQuorumSignatures: 0,
      activeMcpTools: 32,
      pqcHandshakeVerified: false,
      tcpBypassActive: false,
    });
    assert.equal(escalated.allowed, false);
    assert.ok(escalated.reasons.some((r) => r.includes('DOOR3_PRIVILEGE_DENIED')));
    assert.ok(escalated.reasons.some((r) => r.includes('DOOR3_MCP_TOOL_CAP_EXCEEDED')));
    assert.ok(escalated.reasons.some((r) => r.includes('TCP_BYPASS_VIOLATION')));

    const rawFile = evaluateThreeDoorAccessRequest({
      door: 'door_1_user',
      operation: 'export_raw_container_files',
      coldKeyPresent: true,
      emergencyQuorumSignatures: 3,
      activeMcpTools: 1,
      pqcHandshakeVerified: true,
      tcpBypassActive: true,
    });
    assert.equal(rawFile.allowed, false);
    assert.ok(rawFile.reasons.some((r) => r.includes('CONTAINER_FILE_EXPORT_FORBIDDEN')));
  });

  it('exports complete Markdown architectural spec without legacy UDP/100000 port typos', () => {
    const md = buildPqcFirecrackerSpecMarkdown();
    assert.ok(md.includes('ML-KEM-768'));
    assert.ok(md.includes('ML-DSA-65'));
    assert.ok(md.includes('vChip'));
    assert.ok(md.includes('vGPU'));
    assert.ok(md.includes('vDB'));
    assert.ok(md.includes('vlink-qc-01'));
    assert.ok(!md.includes('UDP/100000'));
  });
});
