import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSpatialFabricState } from './spatialFabricEngine';
import {
  ACTIVE_SECURITY_ADVISORIES,
  analyzeRedisLockOutlier,
  CANADIAN_REGULATORY_CONTROLS,
  CLOUD_ENDPOINT_DISCLOSURES,
  computeEconomicsCrossover,
  computeEgressEconomics,
  evaluateSpatialIntent,
  GSC_EDGE_OBSERVABILITY,
  NOV23_REDIS_LOCK_EVENTS,
  PLATFORM_FUSION_MATRIX,
  SKIES_CLI_SPATIAL_CONTRACT,
  SPATIAL_LANDMARKS,
  VEKLOM_SUBSYSTEM_BLUEPRINTS,
  VGPU_PATHS,
} from './spatialWorkspaceEngine';

test('Nov 23 5-event Redis lock telemetry calculates exact 17.66x outlier multiplier (12.80 ms vs 0.725 ms mean and 3.14 ms 5-event mean)', () => {
  assert.equal(NOV23_REDIS_LOCK_EVENTS.length, 5);
  assert.equal(NOV23_REDIS_LOCK_EVENTS[0].lockKey, 'lock:payment_charge:115');
  assert.equal(NOV23_REDIS_LOCK_EVENTS[4].lockKey, 'lock:db_backup_worker');

  const analysis = analyzeRedisLockOutlier();
  assert.equal(analysis.totalEvents, 5);
  assert.equal(analysis.normalMeanMs, 0.725);
  assert.equal(analysis.fiveEventMeanMs, 3.14);
  assert.equal(analysis.outlierKey, 'lock:inventory_sku_993');
  assert.equal(analysis.outlierLatencyMs, 12.8);
  assert.equal(analysis.outlierMultiplier, 17.66);
  assert.equal(analysis.failFastKey, 'lock:user_auth:9021');
  assert.equal(analysis.failFastLatencyMs, 0.35);
});

test('Mode A vs Mode B utilization crossover and late-2026 $/1M token unit economics switch cleanly around 25%-50%', () => {
  const low = computeEconomicsCrossover(10);
  assert.match(low.recommendedMode, /Mode A/);
  assert.equal(low.modeACachedPer1MUsd, 2.64);
  assert.equal(low.modeAUncachedPer1MUsd, 3.98);
  assert.ok(low.modeBH100Per1MUsd > low.modeAUncachedPer1MUsd);

  const mid = computeEconomicsCrossover(35);
  assert.match(mid.recommendedMode, /Crossover Band/);

  const high = computeEconomicsCrossover(80);
  assert.match(high.recommendedMode, /Mode B/);
  assert.ok(high.modeBH100Per1MUsd < high.modeACachedPer1MUsd);
  assert.ok(high.modeBB200Per1MUsd < high.modeBH100Per1MUsd);
});

test('Egress economics calculator matches 2026 Rackdog 100 TB figures, AWS Direct Connect, and Azure 30.6 TB ExpressRoute Local breakeven', () => {
  const at100 = computeEgressEconomics(100);
  assert.equal(at100.awsInternetUsd, 7800);
  assert.equal(at100.azureInternetUsd, 6400);
  assert.equal(at100.gcpInternetUsd, 6254);
  assert.equal(at100.awsDirectConnectUsd, 2241);
  assert.equal(at100.azureExpressRouteLocalUsd, 1200);
  assert.equal(at100.ovhTorIxUnmeteredUsd, 0);
  assert.equal(at100.expressRouteBreakevenTb, 30.6);
});

test('All Three-Zone landmarks, Azure 6 residency traps, Fusion Matrix, VGPU paths, CLI contract, and Canadian regulatory controls are complete and honest', () => {
  assert.equal(Object.keys(SPATIAL_LANDMARKS).length, 8);
  assert.ok(SPATIAL_LANDMARKS['tokenization-bridge']);
  assert.ok(SPATIAL_LANDMARKS['private-data-keys']);

  for (const lm of Object.values(SPATIAL_LANDMARKS)) {
    assert.ok(['AVAILABLE', 'PREVIEW', 'PLANNED', 'SIMULATED'].includes(lm.provenance));
    assert.ok(lm.residencyDisclosure.length > 10);
  }
  assert.match(SPATIAL_LANDMARKS['hardware-key-dock'].secondaryMetric, /Pending/i);
  assert.match(CLOUD_ENDPOINT_DISCLOSURES.aws.residencyDisclosure, /US-parented/i);
  assert.equal(CLOUD_ENDPOINT_DISCLOSURES.azure.residencyTraps.length, 6);

  assert.equal(PLATFORM_FUSION_MATRIX.length, 5);
  assert.equal(VEKLOM_SUBSYSTEM_BLUEPRINTS.length, 4);
  assert.equal(VEKLOM_SUBSYSTEM_BLUEPRINTS[0].provenance, 'AVAILABLE');
  assert.equal(VGPU_PATHS.length, 4);
  assert.equal(SKIES_CLI_SPATIAL_CONTRACT.length, 7);
  assert.equal(CANADIAN_REGULATORY_CONTROLS.length, 6);
  assert.equal(GSC_EDGE_OBSERVABILITY.dailyQuotaLimit, 2000);
  assert.equal(GSC_EDGE_OBSERVABILITY.perMinQuotaLimit, 600);

  const nginx = ACTIVE_SECURITY_ADVISORIES.find((a) => a.cveIds.includes('CVE-2026-123633'));
  assert.ok(nginx);
  assert.equal(nginx?.cvss, 9.2);
});

test('Intent command engine executes deterministic 5-stage loop for lock forensics, RAMQ/Law 25 bridge, key-shred, air-gap, NGINX CVE, and hybrid burst', () => {
  const fabric = createInitialSpatialFabricState();

  const lockPlan = evaluateSpatialIntent('Show why inventory lock spiked 12.80 ms', fabric);
  assert.equal(lockPlan.stages.length, 5);
  assert.equal(lockPlan.recommendedDockTab, 'locks');
  assert.deepEqual(lockPlan.focusEntity, { kind: 'landmark', landmarkId: 'bucket-b-staging' });

  const bridgePlan = evaluateSpatialIntent('Inspect Mode A RAMQ/SIN tokenization bridge & Law 25 TIA', fabric);
  assert.deepEqual(bridgePlan.focusEntity, { kind: 'landmark', landmarkId: 'tokenization-bridge' });

  const shredPlan = evaluateSpatialIntent('Trigger O(1) key-shred wipe', fabric);
  assert.equal(shredPlan.suggestedCommands[0]?.type, 'SIMULATE_ATTACK');
  assert.deepEqual(shredPlan.focusEntity, { kind: 'landmark', landmarkId: 'key-shred-plinth' });

  const airgapPlan = evaluateSpatialIntent('Air-gap private vault only', fabric);
  assert.deepEqual(airgapPlan.suggestedCommands[0], {
    type: 'SET_CLOUD_COUPLING',
    mode: 'separated',
  });

  const cvePlan = evaluateSpatialIntent('Check NGINX CVE-2026-123633', fabric);
  assert.match(cvePlan.matchedScenario, /CVE-2026-123633/);

  const burstPlan = evaluateSpatialIntent(
    'Use cloud GPUs for this approved job, keep private database local',
    fabric
  );
  assert.equal(burstPlan.suggestedCommands.length, 2);
  assert.equal(burstPlan.recommendedDockTab, 'switchboard');
  assert.deepEqual(burstPlan.focusEntity, { kind: 'landmark', landmarkId: 'tokenization-bridge' });
});
