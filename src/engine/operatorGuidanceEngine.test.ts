import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateOperatorDiagnostics,
  mapHttpFailureToDiagnostic,
  OPERATOR_CUE_REFERENCE_MATRIX,
  OperatorStateSnapshot,
} from './operatorGuidanceEngine';

function createNominalSnapshot(): OperatorStateSnapshot {
  return {
    tamperLocked: false,
    quarantinedNodeIds: [],
    cloudCoupling: 'intertwined',
    accessMode: 'cold-key-authorized',
    unackAlertCount: 0,
    pendingArtifactsCount: 0,
    serverHealth: {
      status: 'online',
      measuredServerMs: 1.2,
      rateLimitRemaining: 119,
      rateLimitLimit: 120,
      devKvmAvailable: true,
      checkedAtIso: '2026-11-24T12:00:00.000Z',
    },
    lastHttpIncident: null,
  };
}

test('nominal clean state yields nominal overallSeverity and zero urgent diagnostics', () => {
  const res = evaluateOperatorDiagnostics(createNominalSnapshot());
  assert.equal(res.overallSeverity, 'nominal');
  assert.equal(res.diagnostics.length, 0);
  assert.equal(res.primaryCue, null);
});

test('tamper lockdown surfaces as top critical cue with Door 3 Recovery way out', () => {
  const snap = createNominalSnapshot();
  snap.tamperLocked = true;
  snap.quarantinedNodeIds = ['node-mtl-02'];
  const res = evaluateOperatorDiagnostics(snap);

  assert.equal(res.overallSeverity, 'critical');
  assert.equal(res.primaryCue?.id, 'diag-tamper-lockdown');
  assert.equal(res.primaryCue?.quickFixAction, 'open-door3-recovery');
  assert.ok(res.primaryCue!.recoverySteps.length >= 2);
});

test('offline live Express server surfaces critical cue with retry action', () => {
  const snap = createNominalSnapshot();
  snap.serverHealth.status = 'offline';
  const res = evaluateOperatorDiagnostics(snap);

  assert.equal(res.overallSeverity, 'critical');
  assert.equal(res.primaryCue?.id, 'diag-server-offline');
  assert.equal(res.primaryCue?.quickFixAction, 'retry-server-probe');
});

test('quarantined node and air-gap cut switch produce warning cues with 1-click recovery actions', () => {
  const snap = createNominalSnapshot();
  snap.quarantinedNodeIds = ['node-yyz-01'];
  snap.cloudCoupling = 'separated';
  const res = evaluateOperatorDiagnostics(snap);

  assert.equal(res.overallSeverity, 'warning');
  const ids = res.diagnostics.map((d) => d.id);
  assert.ok(ids.includes('diag-quarantined-nodes'));
  assert.ok(ids.includes('diag-air-gap-active'));
  assert.equal(
    res.diagnostics.find((d) => d.id === 'diag-quarantined-nodes')?.quickFixAction,
    'restore-quarantined-nodes'
  );
  assert.equal(
    res.diagnostics.find((d) => d.id === 'diag-air-gap-active')?.quickFixAction,
    'reintertwine-cloud'
  );
});

test('HTTP 429, 403 SOVEREIGN_ZONE_VIOLATION, 400 INPUT_LENGTH_EXCEEDED, and 501 map to guided recovery', () => {
  const d429 = mapHttpFailureToDiagnostic({
    status: 429,
    endpoint: 'POST /v1/falsification/run',
    errorCode: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests',
    retryAfterSec: 42,
    occurredAtIso: '2026-11-24T12:00:00.000Z',
  });
  assert.equal(d429.severity, 'warning');
  assert.ok(d429.whatIsHappening.includes('42s'));

  const d403 = mapHttpFailureToDiagnostic({
    status: 403,
    endpoint: 'POST /v1/governance/pia/validate',
    errorCode: 'SOVEREIGN_ZONE_VIOLATION',
    message: 'Zone "us-east-1" is outside the Canadian Sovereign Allowlist.',
    occurredAtIso: '2026-11-24T12:00:00.000Z',
  });
  assert.equal(d403.severity, 'warning');
  assert.ok(d403.recoverySteps[0].includes('ca-yul-02'));

  const d400 = mapHttpFailureToDiagnostic({
    status: 400,
    endpoint: 'POST /v1/policies/compile',
    errorCode: 'INPUT_LENGTH_EXCEEDED',
    message: 'source exceeds maximum allowed length',
    occurredAtIso: '2026-11-24T12:00:00.000Z',
  });
  assert.equal(d400.severity, 'warning');
  assert.ok(d400.recoverySteps[0].includes('16,384'));

  const d501 = mapHttpFailureToDiagnostic({
    status: 501,
    endpoint: 'POST /v1/cells/execute',
    errorCode: 'PRIOR_ARTWORK_HARDWARE_REQUIRED',
    message: 'Bare-metal /dev/kvm required',
    occurredAtIso: '2026-11-24T12:00:00.000Z',
  });
  assert.equal(d501.severity, 'inspect');
  assert.ok(d501.whatIsSafe.includes('Nothing is broken'));
});

test('visual cue reference matrix documents all 4 tiers with non-empty operator guarantees', () => {
  const tiers = OPERATOR_CUE_REFERENCE_MATRIX.map((r) => r.severity);
  assert.deepEqual(tiers, ['critical', 'warning', 'inspect', 'nominal']);
  for (const row of OPERATOR_CUE_REFERENCE_MATRIX) {
    assert.ok(row.visualCue.length > 10);
    assert.ok(row.operatorGuarantee.length > 10);
  }
});
