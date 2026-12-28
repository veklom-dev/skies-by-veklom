import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ArefRingBridge,
  AREF_SLOT_BYTES,
  RingLane,
  RingBackendTarget,
  evaluateSollyaExp2,
  encodeUE5M3Scale,
  runVgpuFabricBenchmark,
} from './vgpuFabricEngine';

describe('vGPU Fabric OS Engine (ArefRingBridge + Sollya + UE5M3)', () => {
  it('enforces 64-byte lock-free SharedArrayBuffer ring backpressure and parity toggle', () => {
    const ring = new ArefRingBridge(4);
    assert.equal(AREF_SLOT_BYTES, 64);

    for (let i = 0; i < 4; i++) {
      assert.equal(ring.tryPut(RingLane.Fast, RingBackendTarget.CpuSimd, i, BigInt(i * 64), 1024, BigInt(i + 1)), true);
    }
    // 5th put must backpressure (ring full)
    assert.equal(ring.tryPut(RingLane.Fast, RingBackendTarget.CpuSimd, 0, 0n, 1024, 99n), false);

    const d0 = ring.tryGet();
    assert.ok(d0);
    assert.equal(d0.parity, 0);
    assert.equal(ring.consumed(d0.slotIndex), true);

    // Push & consume around full wrap to verify parity toggled to 1
    assert.equal(ring.tryPut(RingLane.Attested, RingBackendTarget.SrIovVulkan, 1, 256n, 2048, 5n), true);
    for (let i = 0; i < 3; i++) {
      const d = ring.tryGet();
      assert.ok(d);
      assert.equal(ring.consumed(d.slotIndex), true);
    }
    const wrapped = ring.tryGet();
    assert.ok(wrapped);
    assert.equal(wrapped.parity, 1);
    assert.equal(ring.consumed(wrapped.slotIndex), true);
  });

  it('evaluates Sollya order-3 2^x within strict relative error (< 0.0005) and UE5M3 137.14x headroom', () => {
    const s = evaluateSollyaExp2(3.37, 3);
    assert.ok(s.relativeError < 0.0005, `Relative error too high: ${s.relativeError}`);
    const u = encodeUE5M3Scale(4096.0);
    assert.equal(u.overflowPrevented, true);
    assert.equal(u.headroomVsE4m3, 137.14);
  });

  it('executes live SharedArrayBuffer + Sollya + UE5M3 benchmark with SHA-256 receipt', () => {
    const res = runVgpuFabricBenchmark(2048);
    assert.equal(res.provenance, 'LIVE_MEASURED_ON_HOST');
    assert.equal(res.ringIterations, 2048);
    assert.equal(res.ringParityToggled, true);
    assert.ok(res.ringOpsPerSec > 0);
    assert.match(res.receiptSha256, /^[0-9a-f]{64}$/);
  });
});
