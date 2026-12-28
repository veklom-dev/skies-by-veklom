import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSecAuditReportMarkdown,
  COMMIT_GATE_EPSILON,
  computePhysicalBounds,
  CONSOLIDATED_RECOMMENDATIONS,
  DEFAULT_COMMIT_GATE_INPUTS,
  evaluateCommitGate,
  FEASIBILITY_AUDIT_MATRIX,
  SIZE_AUDIT_VECTOR,
  SOVEREIGN_SDK_PACKAGES,
  VCHIP_REGISTERS,
} from './secAuditEngine.ts';

test('evaluateCommitGate commits only when all 5 predicates hold and telemetry anchor is fresh', () => {
  const okRes = evaluateCommitGate(DEFAULT_COMMIT_GATE_INPUTS);
  assert.equal(okRes.outcome, 'COMMIT');
  assert.equal(okRes.failedPredicates.length, 0);
  assert.equal(okRes.unauthorizedCostUsd, 0);
  assert.equal(okRes.uncertaintyFenceLocked, false);

  // Failing drift > epsilon triggers OutcomeUnknown & 15.1 us evaporation
  const driftFail = evaluateCommitGate({
    ...DEFAULT_COMMIT_GATE_INPUTS,
    driftValue: COMMIT_GATE_EPSILON * 10,
  });
  assert.equal(driftFail.outcome, 'OUTCOME_UNKNOWN_EVAPORATED');
  assert.equal(driftFail.unauthorizedCostUsd, 0);
  assert.equal(driftFail.evaporationUs, 15.1);

  // OPERATION UNCERTAINTY FENCE locks on 30% packet loss or stale frames
  const fenceFail = evaluateCommitGate({
    ...DEFAULT_COMMIT_GATE_INPUTS,
    packetLossPct: 30,
    staleFrames: 4,
  });
  assert.equal(fenceFail.outcome, 'OUTCOME_UNKNOWN_EVAPORATED');
  assert.equal(fenceFail.uncertaintyFenceLocked, true);
  assert.equal(fenceFail.unauthorizedCostUsd, 0);
});

test('computePhysicalBounds matches audited first-principles KV, DDR5/HBM3, and AVX2 calculations', () => {
  const b = computePhysicalBounds();
  assert.equal(b.llama8bFp16KvMib, 64.38);
  assert.equal(b.llama8bQ4KvMib, 18.11);
  assert.equal(b.llama70bBf16KvMib, 160.94);
  assert.equal(b.compressionRatio8bFp16Vs58B, 1163829);
  assert.equal(b.bitsPerTokenIn58B, 0.901);
  assert.equal(b.maxDdr5OverwriteMibAt40Us, 3.05);
  assert.equal(b.maxHbm3OverwriteMibAt40Us, 114.44);
  assert.equal(b.sekedDeterminant, 1.0);
  assert.equal(b.avx2Fp64Lanes, 4);
  assert.equal(b.avx2Int4Lanes, 64);
});

test('SEC v2 blueprint & feasibility audit data structures are complete and exportable', () => {
  assert.equal(VCHIP_REGISTERS.length, 5);
  assert.equal(SOVEREIGN_SDK_PACKAGES.length, 5);
  assert.equal(SIZE_AUDIT_VECTOR.length, 8);
  assert.equal(FEASIBILITY_AUDIT_MATRIX.length, 6);
  assert.equal(CONSOLIDATED_RECOMMENDATIONS.length, 5);

  const md = buildSecAuditReportMarkdown();
  assert.ok(md.includes('1,163,829x'));
  assert.ok(md.includes('3.05 MiB'));
  assert.ok(md.includes('TEE.fail'));
  assert.ok(md.includes('OPERATION UNCERTAINTY FENCE'));
});
