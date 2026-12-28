import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PCC_ESTOP_FLAG,
  PCC_LUT_BYTE_SIZE,
  evaluatePccCartridgeSuite,
  evaluateRcpt1314Guard,
  evaluateRcpt1316Guard,
  evaluateRcpt1317Guard,
  evaluateRcpt1318Guard,
  evaluateRcpt1319Guard,
} from './pccCartridgeLutGuards';

describe('PCC Constant-Time Bitwise LUT Guards (RCPT-1314..1319)', () => {
  it('RCPT-1314: allows valid pinned SHM + matching RFC-8785 hash + advancing epoch', () => {
    const res = evaluateRcpt1314Guard({
      shmPinned: true,
      recomputedHash: 'sha256:abc123',
      storedHash: 'sha256:abc123',
      intentEpoch: 1423,
      highwaterEpoch: 1422,
    });
    assert.equal(res.decision, 'ALLOW');
    assert.equal(res.allowed, true);
    assert.equal(res.faultMask, 0);
    assert.equal(res.lutBytes, PCC_LUT_BYTE_SIZE);
  });

  it('RCPT-1314: FENCE_DENY on stale epoch and BLOCK on hash mismatch or unpinned SHM', () => {
    const stale = evaluateRcpt1314Guard({
      shmPinned: true,
      recomputedHash: 'sha256:abc123',
      storedHash: 'sha256:abc123',
      intentEpoch: 1422,
      highwaterEpoch: 1422,
    });
    assert.equal(stale.decision, 'FENCE_DENY');
    assert.equal(stale.allowed, false);

    const tampered = evaluateRcpt1314Guard({
      shmPinned: false,
      recomputedHash: 'sha256:bad',
      storedHash: 'sha256:abc123',
      intentEpoch: 1425,
      highwaterEpoch: 1422,
    });
    assert.equal(tampered.decision, 'BLOCK');
    assert.ok(tampered.reasons.includes('SHM_NOT_PINNED'));
    assert.ok(tampered.reasons.includes('RFC8785_HASH_MISMATCH'));
  });

  it('RCPT-1316: enforces frozen prefix hash, pinned memory, and logit mask', () => {
    const ok = evaluateRcpt1316Guard({
      prefixHash: 'blake3:deadbeef',
      expectedPrefixHash: 'blake3:deadbeef',
      memoryPinned: true,
      tokenInsideMask: true,
    });
    assert.equal(ok.decision, 'ALLOW');

    const bad = evaluateRcpt1316Guard({
      prefixHash: 'blake3:mutated',
      expectedPrefixHash: 'blake3:deadbeef',
      memoryPinned: true,
      tokenInsideMask: false,
    });
    assert.equal(bad.decision, 'BLOCK');
    assert.ok(bad.reasons.includes('PREFIX_HASH_MISMATCH'));
    assert.ok(bad.reasons.includes('TOKEN_OUTSIDE_MASK'));
  });

  it('RCPT-1317: enforces FSM branching >= 3, KL <= 0.5, transition latency <= 2.0 us', () => {
    const ok = evaluateRcpt1317Guard({
      fsmBranchingFactor: 4,
      klDivergence: 0.12,
      transitionLatencyUs: 0.98,
    });
    assert.equal(ok.decision, 'ALLOW');

    const bad = evaluateRcpt1317Guard({
      fsmBranchingFactor: 2,
      klDivergence: 0.8,
      transitionLatencyUs: 3.1,
    });
    assert.equal(bad.decision, 'BLOCK');
    assert.equal(bad.reasons.length, 3);
  });

  it('RCPT-1318: enforces two-tier syntax bounds (checker <= 0.5, cache <= 64 MB, no syntax error)', () => {
    const ok = evaluateRcpt1318Guard({
      checkerTriggerRate: 0.18,
      bitmaskCacheSizeMb: 32,
      syntaxErrorDetected: false,
    });
    assert.equal(ok.decision, 'ALLOW');

    const bad = evaluateRcpt1318Guard({
      checkerTriggerRate: 0.65,
      bitmaskCacheSizeMb: 128,
      syntaxErrorDetected: true,
    });
    assert.equal(bad.decision, 'BLOCK');
    assert.equal(bad.reasons.length, 3);
  });

  it('RCPT-1319: allows clean empirical telemetry, ESCALATEs jitter > 500ms, BLOCKs drift/backlog/VCS', () => {
    const ok = evaluateRcpt1319Guard({
      backlogPct: 8.5,
      seedDrift: 0,
      jitterMs: 120,
      vcsScore: 0.92,
    });
    assert.equal(ok.decision, 'ALLOW');

    const jitterOnly = evaluateRcpt1319Guard({
      backlogPct: 5,
      seedDrift: 0,
      jitterMs: 650,
      vcsScore: 0.85,
    });
    assert.equal(jitterOnly.decision, 'ESCALATE');
    assert.equal(jitterOnly.allowed, false);

    const drift = evaluateRcpt1319Guard({
      backlogPct: 25,
      seedDrift: 1,
      jitterMs: 100,
      vcsScore: 0.45,
    });
    assert.equal(drift.decision, 'BLOCK');
    assert.equal(drift.reasons.length, 3);
  });

  it('fails closed on NaN, Infinity, null, and E-Stop (0x40000000)', () => {
    assert.equal(evaluateRcpt1314Guard(null).allowed, false);
    assert.equal(evaluateRcpt1317Guard({ fsmBranchingFactor: NaN, klDivergence: 0, transitionLatencyUs: 0.5 }).allowed, false);
    assert.equal(evaluateRcpt1319Guard({ backlogPct: Infinity, seedDrift: 0, jitterMs: 10, vcsScore: 0.9 }).allowed, false);

    const estop = evaluateRcpt1316Guard({
      prefixHash: 'a',
      expectedPrefixHash: 'a',
      memoryPinned: true,
      tokenInsideMask: true,
      estopActive: true,
    });
    assert.equal(estop.decision, 'ESTOP_HALT');
    assert.equal(estop.faultMask, PCC_ESTOP_FLAG);
  });

  it('evaluates the unified cartridge suite with worst-case severity', () => {
    const suite = evaluatePccCartridgeSuite({
      rcpt1314: { shmPinned: true, recomputedHash: 'h', storedHash: 'h', intentEpoch: 2, highwaterEpoch: 1 },
      rcpt1316: { prefixHash: 'p', expectedPrefixHash: 'p', memoryPinned: true, tokenInsideMask: true },
      rcpt1317: { fsmBranchingFactor: 3, klDivergence: 0.2, transitionLatencyUs: 1.1 },
      rcpt1318: { checkerTriggerRate: 0.1, bitmaskCacheSizeMb: 16, syntaxErrorDetected: false },
      rcpt1319: { backlogPct: 10, seedDrift: 0, jitterMs: 550, vcsScore: 0.8 },
    });
    assert.equal(suite.allAllowed, false);
    assert.equal(suite.worstDecision, 'ESCALATE');
    assert.equal(suite.results.length, 5);
  });
});
