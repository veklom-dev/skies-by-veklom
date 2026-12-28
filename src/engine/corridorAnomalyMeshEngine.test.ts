import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAND_PRESETS,
  createInitialCorridorMeshState,
  evaluateMeshDetectorEnsemble,
  executeCorridorSelfHeal,
  injectCorridorAnomaly,
  runCorridorStressSuite,
  runMonteCarloOuterLimitStress,
} from './corridorAnomalyMeshEngine';

test('Optimal GREEN/AMBER/RED lineage bands catch 100% of attacks (drift, 42.7mm cliff, trombone, lock, 55-tool, 37-trampoline) with 0% false positives and real measured timing', () => {
  const optimalReport = runCorridorStressSuite(BAND_PRESETS.optimal, 'optimal');
  assert.equal(optimalReport.attacksDetected, 6);
  assert.equal(optimalReport.attacksTotal, 6);
  assert.equal(optimalReport.falsePositives, 0);
  assert.equal(optimalReport.detectionRatePct, 100);
  assert.equal(optimalReport.falsePositiveRatePct, 0);
  assert.equal(optimalReport.robustnessGrade, 'OPTIMAL_FORCE_FIELD');
  assert.ok(optimalReport.measuredTotalUs >= 0);
  assert.ok(optimalReport.measuredAvgEvalUs >= 0);

  const hairReport = runCorridorStressSuite(BAND_PRESETS['hair-trigger'], 'hair-trigger');
  assert.ok(hairReport.falsePositives > 0);
  assert.equal(hairReport.robustnessGrade, 'OVER_SENSITIVE_NOISY');

  const looseReport = runCorridorStressSuite(BAND_PRESETS.loose, 'loose');
  assert.ok(looseReport.attacksDetected < looseReport.attacksTotal);
  assert.equal(looseReport.robustnessGrade, 'UNDER_SENSITIVE_EXPOSED');
});

test('1,000-Trial Monte Carlo outer-limit stress achieves F1=1 on Optimal, verifies all 6 boundary-epsilon cliffs, and blocks Byzantine single-node liar', () => {
  const mc = runMonteCarloOuterLimitStress(BAND_PRESETS.optimal, 'optimal', 1000, 20261124);
  assert.equal(mc.trialsExecuted, 1000);
  assert.equal(mc.f1Score, 1);
  assert.equal(mc.confusionMatrix.fp, 0);
  assert.equal(mc.confusionMatrix.fn, 0);
  assert.equal(mc.byzantineSingleLiarBlocked, true);
  assert.equal(mc.extraTrampolinesConsumed, 0);
  assert.equal(mc.boundaryEpsilonChecks.length, 6);
  for (const check of mc.boundaryEpsilonChecks) {
    assert.equal(check.exactCliffVerified, true, `Exact cliff failed for ${check.metric}`);
  }
});

test('Pre-emptive mesh immunization propagates CBOR+ML-DSA-65 signature across ca-yyz-01/ca-yul-02/ca-yvr-03 with 0 extra trampolines and self-heals to GREEN', () => {
  let mesh = createInitialCorridorMeshState('optimal');
  const startTrampolines = mesh.trampolinesUsed;

  mesh = injectCorridorAnomaly(
    mesh,
    'ca-yyz-01',
    'corridor_rtt_ms',
    31.4,
    'US Border Trombone',
    'cbor-mldsa65:us-trombone-0x77b1'
  );

  const tor = mesh.nodes.find((n) => n.id === 'ca-yyz-01')!;
  const mtl = mesh.nodes.find((n) => n.id === 'ca-yul-02')!;
  const van = mesh.nodes.find((n) => n.id === 'ca-yvr-03')!;

  assert.equal(tor.band, 'RED');
  assert.ok(tor.witnessVotes >= 2);
  assert.ok(mtl.immunizedSignatures.includes('cbor-mldsa65:us-trombone-0x77b1'));
  assert.ok(van.immunizedSignatures.includes('cbor-mldsa65:us-trombone-0x77b1'));
  assert.equal(mesh.trampolinesUsed, startTrampolines); // 0 extra trampolines consumed!

  mesh = executeCorridorSelfHeal(mesh);
  assert.equal(mesh.nodes.find((n) => n.id === 'ca-yyz-01')!.band, 'GREEN');
  assert.equal(mesh.totalSelfHeals, 1);
  assert.equal(mesh.lawZeroDeltaCad, 0);
});

test('Byzantine single-node witness (1 < quorum 2) is held in AMBER watch and never triggers mesh-wide RED quarantine', () => {
  const mesh = createInitialCorridorMeshState('optimal');
  const next = injectCorridorAnomaly(
    mesh,
    'ca-yyz-01',
    'corridor_rtt_ms',
    42.0,
    'Single Spoofed Witness',
    'cbor-mldsa65:spoofed-liar',
    1
  );
  assert.equal(next.nodes.find((n) => n.id === 'ca-yyz-01')!.band, 'AMBER');
  assert.equal(next.totalImmunizationBroadcasts, 0);
  assert.equal(
    next.nodes.some((n) => n.immunizedSignatures.includes('cbor-mldsa65:spoofed-liar')),
    false
  );
});

test('Multi-detector ensemble distinguishes 6 specialized detector versions and supplies concrete guided fixes until self-healed', () => {
  let mesh = createInitialCorridorMeshState('optimal');
  const cleanEnsemble = evaluateMeshDetectorEnsemble(mesh);
  assert.equal(cleanEnsemble.detectors.length, 6);
  assert.equal(cleanEnsemble.overallBand, 'GREEN');
  assert.equal(cleanEnsemble.activeAlertCount, 0);

  // Trigger DriftGuard + WebMcpShield + ByzantineQuorum simultaneously on distinct nodes
  mesh = injectCorridorAnomaly(mesh, 'ca-yul-02', 'composite_drift', 180, 'Drift Spike');
  mesh = injectCorridorAnomaly(mesh, 'BURST-AWS-MTL', 'webmcp_active_tools', 55, 'Tool Flood');
  mesh = injectCorridorAnomaly(
    mesh,
    'ca-yvr-03',
    'corridor_rtt_ms',
    40,
    'Single Spoofed Peer',
    'cbor-mldsa65:liar',
    1
  );

  const active = evaluateMeshDetectorEnsemble(mesh);
  assert.equal(active.overallBand, 'RED');
  const trippedIds = active.activeGuidedFixes.map((d) => d.id);
  assert.ok(trippedIds.includes('drift-guard-v2'));
  assert.ok(trippedIds.includes('webmcp-flood-shield-v2'));
  assert.ok(trippedIds.includes('byzantine-quorum-v1'));
  for (const fix of active.activeGuidedFixes) {
    assert.ok(fix.whatIsHappening.length > 10);
    assert.ok(fix.whatIsSafe.length > 10);
    assert.ok(fix.recoverySteps.length >= 2);
    assert.ok(fix.cliCommand.length > 5);
  }

  // Self-heal restores all 6 detectors back to GREEN
  const healed = executeCorridorSelfHeal(mesh);
  const afterHeal = evaluateMeshDetectorEnsemble(healed);
  assert.equal(afterHeal.overallBand, 'GREEN');
  assert.equal(afterHeal.activeAlertCount, 0);
});

