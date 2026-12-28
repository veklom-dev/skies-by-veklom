import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBIENT_AUTHORITY_INCIDENTS_2025_2026,
  buildChlorineWashSynthesisMarkdown,
  CLASSIC_CS_LINEAGE,
  evaluateEnterpriseChlorineWashSavings,
  evaluateOperationUncertaintyFence,
  FIVE_ERAS_OF_COMPUTING,
  FIVE_UNLOCKED_MARKETS,
  NINETY_DAY_BUILD_PLAN,
  runSovereignSinkAdversarialHarness,
  UNIFIED_FOUR_PLANES,
  X402_HARDENING_INVARIANTS,
  X402_PRODUCTION_TRACTION_2026,
} from './chlorineWashEngine';

describe('chlorineWashEngine — Operation Uncertainty Fence, Four-Plane Synthesis & Enterprise Savings', () => {
  it('reproduces the exact 154 ms calibrated freeze threshold (1200 mm/s^2) vs under-calibrated 600 mm/s^2 failure', () => {
    const calibrated = evaluateOperationUncertaintyFence({
      deadbandMm: 0.8,
      assumedEnvelopeMmS2: 1200,
      trueMaxAccelMmS2: 1050,
      safetyCeilingMm: 15.0,
      dropoutMs: 154,
    });
    assert.equal(calibrated.properlyCalibrated, true);
    assert.equal(calibrated.verdict, 'CALIBRATED_ZERO_UNSAFE_FRAMES');
    assert.ok(calibrated.freezeTriggerMs >= 153 && calibrated.freezeTriggerMs <= 155);
    assert.ok(calibrated.predictedUncertaintyMm >= calibrated.trueWorstCaseDriftMm);

    const underCalibrated = evaluateOperationUncertaintyFence({
      deadbandMm: 0.8,
      assumedEnvelopeMmS2: 600,
      trueMaxAccelMmS2: 1050,
      safetyCeilingMm: 15.0,
      dropoutMs: 200,
    });
    assert.equal(underCalibrated.properlyCalibrated, false);
    assert.equal(underCalibrated.verdict, 'UNDER_CALIBRATED_DRIFT_BREACH');
    assert.ok(underCalibrated.trueWorstCaseDriftMm > underCalibrated.predictedUncertaintyMm);
  });

  it('reproduces the Cast AI 5%->35% GPU pooling (~85.7%) and Merkle dedup enterprise savings benchmarks', () => {
    const res = evaluateEnterpriseChlorineWashSavings({
      gpuCount: 1000,
      blendedGpuRateUsdHr: 2.5,
      baselineUtilPct: 5,
      pooledTargetUtilPct: 35,
      monthlyAgentCallsMillions: 100,
      rawInputTokensPerCall: 12_000,
      tokenPricePerMillionUsd: 0.68,
      merkleCompressionPct: 68,
    });
    assert.equal(res.clusterAnnualCostUsd, 21_900_000);
    assert.equal(res.pooledGpusRequired, 143);
    assert.ok(res.gpuSavingsPct >= 85.5 && res.gpuSavingsPct <= 86.0);
    assert.ok(res.rawTokenAnnualCostUsd >= 9_790_000 && res.rawTokenAnnualCostUsd <= 9_800_000);
    assert.ok(res.tokenAnnualSavingsUsd >= 6_650_000 && res.tokenAnnualSavingsUsd <= 6_670_000);
  });

  it('proves 0 stale zombie leaks across 1,000 randomized Plane 4 Sovereign Sink adversarial trials', () => {
    const report = runSovereignSinkAdversarialHarness(1000, 1847);
    assert.equal(report.totalTrials, 1000);
    assert.equal(report.staleZombieLeaks, 0);
    assert.ok(report.validAtomicCommits > 250);
    assert.ok(report.staleFenceDenies > 250);
    assert.ok(report.tamperedOrDuplicateConflicts > 180);
  });

  it('ships complete Four Planes + x402 overlay, Five Eras, Five Markets, 8 CS Lineage anchors, 6 postmortems, 5 x402 invariants, and Markdown brief', () => {
    assert.equal(UNIFIED_FOUR_PLANES.length, 5);
    assert.equal(FIVE_ERAS_OF_COMPUTING.length, 5);
    assert.equal(FIVE_UNLOCKED_MARKETS.length, 5);
    assert.equal(CLASSIC_CS_LINEAGE.length, 8);
    assert.equal(NINETY_DAY_BUILD_PLAN.length, 4);
    assert.equal(AMBIENT_AUTHORITY_INCIDENTS_2025_2026.length, 6);
    assert.equal(X402_HARDENING_INVARIANTS.length, 5);
    assert.equal(X402_PRODUCTION_TRACTION_2026.length, 4);
    const md = buildChlorineWashSynthesisMarkdown();
    assert.match(md, /The Chlorine Wash for Autonomous Computing/);
    assert.match(md, /PocketOS/);
    assert.match(md, /I3 · Context Binding/);
  });
});
