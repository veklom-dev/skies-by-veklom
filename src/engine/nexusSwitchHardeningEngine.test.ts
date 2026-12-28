import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  NexusSwitchPipelineEngine,
  SWITCH_ARCHITECTURAL_REMEDIATIONS,
  SWITCH_TRACE_PRESETS,
} from './nexusSwitchHardeningEngine';

describe('NexusSwitchPipelineEngine — 7 Audit Remediations & 6-Tier Switch Trace', () => {
  it('commits regulated entity-rich LLM calls via Confidential GPU with real verified Ed25519 single-MTU VFRAC-1 receipt (<= 1460 B)', () => {
    const engine = new NexusSwitchPipelineEngine();
    const res = engine.executeSixTierTrace(SWITCH_TRACE_PRESETS.happy_confidential_gpu_x402.request);

    assert.equal(res.outcome, 'COMMITTED_ATOMIC');
    assert.equal(res.cr0Mode, '0x02');
    assert.equal(res.cr1WriteFence, 'OPEN_COMMITTED');
    assert.equal(res.escrowState, 'CLEARED_SESSION_BATCH');
    assert.ok(res.vfracReceipt);
    assert.equal(res.vfracReceipt!.hotPathSignatureBytes, 64);
    assert.equal(res.vfracReceipt!.ed25519Verified, true);
    assert.equal(res.vfracReceipt!.fitsSingleTcpSegment, true);
    assert.ok(res.vfracReceipt!.hotPathReceiptBytes <= 1460);
    assert.equal(res.vfracReceipt!.postQuantumSignatureBytes, 3309);
    assert.equal(SWITCH_ARCHITECTURAL_REMEDIATIONS.length, 7);
  });

  it('rejects single-use CAPPO lease replay fail-closed ("one grant, one action, once")', () => {
    const engine = new NexusSwitchPipelineEngine();
    const first = engine.executeSixTierTrace({
      ...SWITCH_TRACE_PRESETS.happy_local_cupbop_sql.request,
      leaseId: 'lease_cap_998124',
    });
    assert.equal(first.outcome, 'COMMITTED_ATOMIC');

    const replay = engine.executeSixTierTrace({
      ...SWITCH_TRACE_PRESETS.happy_local_cupbop_sql.request,
      leaseId: 'lease_cap_998124',
    });
    assert.equal(replay.outcome, 'ABORTED_LEASE_REPLAY');
    assert.equal(replay.fundsMovedUsd, 0);
    assert.equal(replay.diskBytesWritten, 0);
  });

  it('triggers Abort Gate A on spend cap breach, Abort Gate B on Bucket B failure (0 loss), and blocks unanchored software-only CR4 rollback risk', () => {
    const engine = new NexusSwitchPipelineEngine();

    const gateA = engine.executeSixTierTrace(SWITCH_TRACE_PRESETS.abort_gate_a_spend_cap.request);
    assert.equal(gateA.outcome, 'ABORTED_GATE_A_SPEND_CAP');
    assert.equal(gateA.fundsMovedUsd, 0);
    assert.equal(gateA.cr1WriteFence, 'LOCKED_CLOSED');

    const gateB = engine.executeSixTierTrace(SWITCH_TRACE_PRESETS.abort_gate_b_bucket_b_drop.request);
    assert.equal(gateB.outcome, 'ABORTED_GATE_B_CONSEQUENCE_LAW_ZERO');
    assert.equal(gateB.fundsMovedUsd, 0);
    assert.equal(gateB.diskBytesWritten, 0);
    assert.equal(gateB.escrowState, 'DROPPED_UNBROADCAST_0_LOSS');

    const unanchored = engine.executeSixTierTrace(SWITCH_TRACE_PRESETS.abort_software_only_rollback.request);
    assert.equal(unanchored.outcome, 'ABORTED_UNANCHORED_ROLLBACK_POLICY');
    assert.equal(unanchored.fundsMovedUsd, 0);
    assert.equal(unanchored.cr1WriteFence, 'LOCKED_CLOSED');
  });

  it('tracks queued Ed25519 receipts in the PQ Merkle queue and flushes them into a verified Merkle batch anchor', () => {
    const engine = new NexusSwitchPipelineEngine();
    engine.executeSixTierTrace(SWITCH_TRACE_PRESETS.happy_confidential_gpu_x402.request);
    engine.executeSixTierTrace(SWITCH_TRACE_PRESETS.happy_local_cupbop_sql.request);

    const beforeFlush = engine.getStatus();
    assert.equal(beforeFlush.pqBatchQueueCount, 2);
    assert.equal(beforeFlush.queuedPqItems.length, 2);

    const sealed = engine.flushPostQuantumMerkleBatch();
    assert.ok(sealed);
    assert.equal(sealed!.receiptCount, 2);
    assert.equal(sealed!.merkleRootSha256.length, 64);
    assert.equal(sealed!.anchorVerified, true);
    assert.equal(sealed!.amortizedBytesPerReceipt, Math.round(3309 / 2));

    const afterFlush = engine.getStatus();
    assert.equal(afterFlush.pqBatchQueueCount, 0);
    assert.equal(afterFlush.sealedBatchCount, 1);
    assert.equal(engine.flushPostQuantumMerkleBatch(), null);
  });
});
