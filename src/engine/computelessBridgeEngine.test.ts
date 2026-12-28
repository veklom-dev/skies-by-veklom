import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildFre902EvidenceBundle,
  buildHostSiliconProfile,
  calculateAsymptoticCredits,
  calculateStampMadMetrology,
  calculateTargetBusinessDate,
  checkIsWithinBusinessHours,
  compileActionPlan,
  computeBusinessDaysRemaining,
  computeGraceTimelineBreakdown,
  COMPUTELESS_TO_SKIES_MIGRATION_MAP,
  createInitialActionWorkbench,
  createInitialPglLedger,
  evaluateGracefulRestrictionTransition,
  evaluatePlacementStrategy,
  resolveActionCard,
  runAntiReplayInvariantCheck,
  runSabotageDemoSimulation,
  sha256Hex,
} from './computelessBridgeEngine';

test('pure sha256Hex matches Node node:crypto SHA-256 bit-for-bit', () => {
  const sample = 'skies-by-veklom|ca-yul-02|sovereign-private-cloud|2026';
  const expected = crypto.createHash('sha256').update(sample).digest('hex');
  assert.equal(sha256Hex(sample), expected);
});

test('buildHostSiliconProfile computes honest available cores & memory utilization', () => {
  const host = buildHostSiliconProfile(
    {
      hostname: 'montreal-baremetal-01',
      platform: 'linux',
      arch: 'x64',
      release: '6.8.0-sovereign',
      cpuModel: 'AMD EPYC 9354P',
      logicalCores: 16,
      totalMemoryBytes: 32 * 1024 ** 3,
      freeMemoryBytes: 20 * 1024 ** 3,
      loadAvg1m: 2.5,
      uptimeSeconds: 7200,
      localityTag: 'ds-veklom',
      sovereignZone: 'ca-yul-02',
    },
    'LIVE_NODE_OS',
    '2026-11-25T14:00:00.000Z'
  );

  assert.equal(host.logicalCores, 16);
  assert.equal(host.availableCoresEstimate, 13.5);
  assert.equal(host.totalMemoryGb, 32);
  assert.equal(host.freeMemoryGb, 20);
  assert.equal(host.memoryUtilizationPct, 37.5);
  assert.equal(host.sovereignZone, 'ca-yul-02');
  assert.equal(host.profileSha256.length, 64);
});

test('evaluatePlacementStrategy enforces hardware-only zero cloud egress and Law 25 residency', () => {
  const host = buildHostSiliconProfile({
    hostname: 'veklom-edge-qc',
    platform: 'linux',
    arch: 'x64',
    release: '6.8',
    cpuModel: 'Intel Core i7',
    logicalCores: 8,
    totalMemoryBytes: 16 * 1024 ** 3,
    freeMemoryBytes: 8 * 1024 ** 3,
    loadAvg1m: 1.0,
    uptimeSeconds: 3600,
    localityTag: 'ds-veklom',
    sovereignZone: 'ca-yul-02',
  });

  // 1. Hardware-only with sufficient capacity -> local owned silicon, 0 bytes transfer
  const localOk = evaluatePlacementStrategy({
    strategy: 'hardware-only',
    workloadName: 'dataset-digest',
    datasetLocalityTag: 'ds-veklom',
    requiredCores: 2,
    requiredMemoryGb: 2,
    containsSensitivePii: true,
    host,
  });
  assert.equal(localOk.decision, 'LOCAL_OWNED_SILICON');
  assert.equal(localOk.cloudComputeUsed, false);
  assert.equal(localOk.dataTransferBytes, 0);
  assert.equal(localOk.law25Compliant, true);

  // 2. Hardware-only saturated -> queued locally, never leaks to cloud
  const localBlocked = evaluatePlacementStrategy({
    strategy: 'hardware-only',
    workloadName: 'giant-train',
    datasetLocalityTag: 'ds-veklom',
    requiredCores: 32,
    requiredMemoryGb: 64,
    containsSensitivePii: true,
    host,
  });
  assert.equal(localBlocked.decision, 'BLOCKED_CAPACITY_OR_POLICY');
  assert.equal(localBlocked.cloudComputeUsed, false);
  assert.equal(localBlocked.dataTransferBytes, 0);

  // 3. Overflow to non-Canadian zone -> fail-closed blocked
  const overflowUsBlocked = evaluatePlacementStrategy({
    strategy: 'overflow',
    workloadName: 'burst-batch',
    datasetLocalityTag: 'ds-veklom',
    requiredCores: 32,
    requiredMemoryGb: 64,
    containsSensitivePii: false,
    targetBurstZone: 'us-east-1',
    host,
  });
  assert.equal(overflowUsBlocked.decision, 'BLOCKED_CAPACITY_OR_POLICY');
  assert.equal(overflowUsBlocked.law25Compliant, false);
  assert.equal(overflowUsBlocked.cloudComputeUsed, false);

  // 4. Overflow to Canadian sovereign zone ca-central-1 -> allowed with blinded PII gate
  const overflowCaAllowed = evaluatePlacementStrategy({
    strategy: 'overflow',
    workloadName: 'burst-batch',
    datasetLocalityTag: 'ds-veklom',
    requiredCores: 32,
    requiredMemoryGb: 64,
    containsSensitivePii: true,
    targetBurstZone: 'ca-central-1',
    host,
  });
  assert.equal(overflowCaAllowed.decision, 'CANADIAN_CLOUD_OVERFLOW');
  assert.equal(overflowCaAllowed.law25Compliant, true);
  assert.equal(overflowCaAllowed.cloudComputeUsed, true);
});

test('Calendar business-hours guard strictly restricts only Mon-Fri 09:00-17:00 and excludes weekends', () => {
  // Wednesday 2026-11-25 14:30 UTC -> inside business hours
  const wedAfternoon = new Date('2026-11-25T14:30:00.000Z');
  assert.equal(checkIsWithinBusinessHours(wedAfternoon).isWithinBusinessHours, true);

  // Wednesday 2026-11-25 22:00 UTC -> after hours
  const wedNight = new Date('2026-11-25T22:00:00.000Z');
  assert.equal(checkIsWithinBusinessHours(wedNight).isWithinBusinessHours, false);

  // Saturday 2026-11-28 11:00 UTC -> weekend
  const satMorning = new Date('2026-11-28T11:00:00.000Z');
  assert.equal(checkIsWithinBusinessHours(satMorning).isWithinBusinessHours, false);

  // 5 business days starting Wednesday 2026-11-25 skips Sat/Sun -> lands Wednesday 2026-12-02
  const target = calculateTargetBusinessDate(wedAfternoon, 5);
  assert.equal(target.toISOString().slice(0, 10), '2026-12-02');
  assert.equal(computeBusinessDaysRemaining(target, wedAfternoon), 5);

  // Expired grace period on Saturday -> MUST defer restriction and preserve 100% of workspaces
  const weekendOutcome = evaluateGracefulRestrictionTransition(
    {
      tier: 'grace-period',
      turnsUsed: 1000,
      turnLimit: 1000,
      daysElapsed: 35,
      trialDurationDays: 30,
      graceBusinessDaysRemaining: 0,
      graceExpired: true,
    },
    satMorning
  );
  assert.equal(weekendOutcome.restrictionTriggered, false);
  assert.equal(weekendOutcome.effectiveTier, 'grace-period');
  assert.equal(weekendOutcome.workspacesDeleted, 0);
  assert.equal(weekendOutcome.evidenceVaultPreserved, true);
  assert.ok(weekendOutcome.restrictionDeferredReason?.includes('Deferred outside business hours'));

  // Same expired grace period on Wednesday 14:30 UTC -> controlled transition to Community Core ($0)
  const weekdayOutcome = evaluateGracefulRestrictionTransition(
    {
      tier: 'grace-period',
      turnsUsed: 1000,
      turnLimit: 1000,
      daysElapsed: 35,
      trialDurationDays: 30,
      graceBusinessDaysRemaining: 0,
      graceExpired: true,
    },
    wedAfternoon
  );
  assert.equal(weekdayOutcome.restrictionTriggered, true);
  assert.equal(weekdayOutcome.effectiveTier, 'community-core');
  assert.equal(weekdayOutcome.workspacesDeleted, 0);
  assert.equal(weekdayOutcome.communityCorePriceMonthlyCad, 0);
});

test('RFC 8762 STAMP + MAD rejects 280.5 ms BGP detour outlier while holding true Canadian median', () => {
  const report = calculateStampMadMetrology();
  assert.equal(report.probeCount, 6);
  assert.equal(report.rejectedOutlierCount, 1);
  assert.equal(report.acceptedCount, 5);
  assert.ok(report.medianRttMs >= 20 && report.medianRttMs <= 22);
  assert.ok(report.filteredMeanRttMs < 23);
  assert.ok(report.rawMeanRttMs > 60);
  const outlier = report.probes.find((p) => p.probeId === 'stamp-bgp-leak-06');
  assert.equal(outlier?.isOutlier, true);
  assert.equal(outlier?.verdict, 'OUTLIER_REJECTED_MAD');
});

test('Asymptotic credit flywheel approaches ceiling and strictly freezes Delta C = 0 when idle', () => {
  const active = calculateAsymptoticCredits({
    cBase: 100,
    cMax: 1000,
    lambda: 0.05,
    activeTurns: 40,
    isIdle: false,
  });
  assert.ok(active.currentCredits > 850 && active.currentCredits < 1000);
  assert.equal(active.idleFreezeActive, false);
  assert.equal(active.invariantAnchorSha256.length, 64);

  const idle = calculateAsymptoticCredits({
    cBase: 100,
    cMax: 1000,
    lambda: 0.05,
    activeTurns: 999,
    isIdle: true,
    frozenBalance: active.currentCredits,
  });
  assert.equal(idle.idleFreezeActive, true);
  assert.equal(idle.deltaFromBase, 0);
  assert.equal(idle.currentCredits, active.currentCredits);
});

test('Action Approval Workbench compiles custom plans and enforces Approve & Burn vs Reject Delta C = 0', () => {
  const initial = createInitialActionWorkbench();
  assert.equal(initial.length, 2);

  const compiled = compileActionPlan('Export Canadian SQL snapshot from VirtualDB');
  assert.equal(compiled.status, 'waiting-approval');
  assert.equal(compiled.capability, 'virtualdb.snapshot-export');

  const withNew = [compiled, ...initial];
  const approved = resolveActionCard(withNew, compiled.id, 'approve');
  assert.equal(approved[0].status, 'completed-burned');
  assert.ok(approved[0].steps.every((s) => s.state === 'complete'));

  const rejected = resolveActionCard(approved, initial[0].id, 'reject');
  const rejectedCard = rejected.find((c) => c.id === initial[0].id);
  assert.equal(rejectedCard?.status, 'rejected-zero-delta');
  assert.ok(COMPUTELESS_TO_SKIES_MIGRATION_MAP.length >= 8);
});

test('5-business-day 40-hour grace timeline breakdown tracks Mon-Fri windows accurately', () => {
  const standby = computeGraceTimelineBreakdown('active', 5);
  assert.equal(standby.remainingBusinessHours, 40);
  assert.equal(standby.remainingLabel, '40h 00m');
  assert.equal(standby.days.length, 5);
  assert.ok(standby.days.every((d) => d.status === 'PENDING'));

  const midGrace = computeGraceTimelineBreakdown('grace', 3);
  assert.equal(midGrace.elapsedBusinessHours, 16);
  assert.equal(midGrace.remainingBusinessHours, 24);
  assert.equal(midGrace.days[0].status, 'COMPLETED');
  assert.equal(midGrace.days[1].status, 'COMPLETED');
  assert.equal(midGrace.days[2].status, 'ACTIVE');
  assert.equal(midGrace.days[3].status, 'PENDING');
});

test('Sabotage demo preserves byte-identical host origin SHA-256 and $0.00 financial loss', () => {
  const sim = runSabotageDemoSimulation('DROP TABLE production_users;', 12.4, 108);
  assert.equal(sim.hostOriginByteIdentical, true);
  assert.equal(sim.hostOriginSha256Before, sim.hostOriginSha256After);
  assert.equal(sim.financialLossUsd, 0);
  assert.equal(sim.pglEvent.consequenceDelta, 0);
  assert.equal(sim.pglEvent.gateResult, 'SABOTAGE_TRAPPED_KEY_SHREDDED');
});

test('Anti-replay invariant commits first permit (Delta C = 1) and rejects replay (Delta C = 0)', () => {
  const check = runAntiReplayInvariantCheck('nonce-abc123456789', 109);
  assert.equal(check.invariantHeld, true);
  assert.equal(check.firstAttempt.consequenceDelta, 1);
  assert.equal(check.firstAttempt.gateResult, 'COMMITTED_INVARIANT_PRESERVED');
  assert.equal(check.replayAttempt.consequenceDelta, 0);
  assert.equal(check.replayAttempt.gateResult, 'DENY_REPLAYED_OPERATION');
  assert.equal(check.replayAttempt.stateBefore, check.replayAttempt.stateAfter);

  const ledger = createInitialPglLedger();
  const bundleStr = buildFre902EvidenceBundle([check.replayAttempt, check.firstAttempt, ...ledger]);
  const parsed = JSON.parse(bundleStr) as { eventCount: number; bundleSha256: string };
  assert.equal(parsed.eventCount, 4);
  assert.ok(parsed.bundleSha256.startsWith('0x') && parsed.bundleSha256.length === 66);
});

