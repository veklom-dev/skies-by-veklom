import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADVERSARIAL_BITS,
  NATIVE_STATE_SCHEMA,
  evaluateNativeStateActionGate,
  verifyActionReceiptChain,
} from '../src/engine/nativeStateActionGate';
import { PCC_ESTOP_FLAG } from '../src/engine/pccCartridgeLutGuards';

function validSuite() {
  return {
    rcpt1314: {
      shmPinned: true,
      recomputedHash: 'abc123',
      storedHash: 'abc123',
      intentEpoch: 11,
      highwaterEpoch: 10,
    },
    rcpt1316: {
      prefixHash: 'pfx',
      expectedPrefixHash: 'pfx',
      memoryPinned: true,
      tokenInsideMask: true,
    },
    rcpt1319: {
      backlogPct: 5,
      seedDrift: 0,
      vcsScore: 0.92,
      jitterMs: 12,
    },
  };
}

function validInput(overrides: Record<string, unknown> = {}) {
  const hash = 'd'.repeat(64);
  return {
    sessionId: 'skies-sess-1',
    actionName: 'cloud_action',
    expectedStateHash: hash,
    expectedTargetId: 'res-42',
    expectedEpoch: 11,
    highwaterEpoch: 10,
    observed: {
      snapshotId: 'snap-11',
      epoch: 11,
      stateHash: hash,
      targetId: 'res-42',
      duplicateBidCount: 1,
      inShadow: false,
      overlayDetected: false,
      occluded: false,
    },
    pccSuite: validSuite(),
    ...overrides,
  };
}

test('nativeStateActionGate composes RCPT-1314..1319 PCC LUT with RCPT-1425/1428', () => {
  const res = evaluateNativeStateActionGate(validInput());
  assert.equal(res.schema, NATIVE_STATE_SCHEMA);
  assert.equal(res.decision, 'ALLOW');
  assert.equal(res.allowed, true);
  assert.equal(res.httpStatus, 200);
  assert.equal(res.receipt.lutBytes, 48);
  assert.equal(verifyActionReceiptChain([res.receipt]).valid, true);
});

test('nativeStateActionGate blocks failing PCC LUT, all 4 adversarial substitutions, stale hash', () => {
  const badPcc = evaluateNativeStateActionGate(
    validInput({ pccSuite: { ...validSuite(), rcpt1316: { prefixHash: 'x', expectedPrefixHash: 'y', memoryPinned: true, tokenInsideMask: true } } })
  );
  assert.equal(badPcc.allowed, false);
  assert.ok((badPcc.faultMask & ADVERSARIAL_BITS.PCC_LUT_REJECTED) !== 0);

  for (const [bit, patch] of [
    [ADVERSARIAL_BITS.DOM_NODE_SPOOFING, { expectedTargetId: 'wrong' }],
    [ADVERSARIAL_BITS.BID_HIJACKING, { observed: { ...validInput().observed, duplicateBidCount: 2 } }],
    [ADVERSARIAL_BITS.SHADOW_DOM_OCCLUSION, { observed: { ...validInput().observed, inShadow: true } }],
    [ADVERSARIAL_BITS.TRANSPARENT_VISUAL_OVERLAY, { observed: { ...validInput().observed, overlayDetected: true } }],
    [ADVERSARIAL_BITS.STALE_STATE_HASH, { expectedStateHash: 'e'.repeat(64) }],
  ] as const) {
    const r = evaluateNativeStateActionGate(validInput(patch as any));
    assert.equal(r.allowed, false);
    assert.equal(r.httpStatus, 403);
    assert.ok((r.faultMask & bit) !== 0);
  }
});

test('nativeStateActionGate enforces E-Stop 423 and detects receipt tampering', () => {
  const estop = evaluateNativeStateActionGate(validInput({ estopActive: true }));
  assert.equal(estop.decision, 'ESTOP_HALT');
  assert.equal(estop.httpStatus, 423);
  assert.equal(estop.faultMask, PCC_ESTOP_FLAG);

  const ok = evaluateNativeStateActionGate(validInput());
  assert.equal(verifyActionReceiptChain([{ ...ok.receipt, actionName: 'tampered' }]).valid, false);
});
