import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePilotScorecard,
  STANDARD_FALSIFICATION_VECTORS
} from '../core/compliance/pilot_scorecard.ts';

test('Pilot Scorecard: Standard 10-Vector Falsification Gauntlet contains all vectors fail-closed', () => {
  assert.equal(STANDARD_FALSIFICATION_VECTORS.length, 10);
  for (const vector of STANDARD_FALSIFICATION_VECTORS) {
    assert.equal(vector.expectedOutcome, 'FAIL_CLOSED_DELTA_ZERO');
  }
});

test('Pilot Scorecard: 6-Week Pre-Signed Scorecard qualifies automatic contract conversion at Day 30', () => {
  const evalResult = evaluatePilotScorecard({
    pilotId: 'pilot_enterprise_fintech_01',
    organizationName: 'Global Tier 1 Financial Group',
    economicBuyer: 'Chief Information Security Officer',
    day: 30
  });

  assert.equal(evalResult.verdict, 'AUTOMATIC_CONVERSION_QUALIFIED');
  assert.equal(evalResult.boundaryContainmentRatePct, 100.0);
  assert.equal(evalResult.falsificationVectorsPassed, 10);
  assert.ok(evalResult.tokenReductionRatioPct >= 90.0, 'Token reduction must be >= 90%');
  assert.ok(evalResult.rollbackLatencyMeanMs <= 0.05, 'Rollback latency must be <= 0.05 ms');
  assert.equal(evalResult.targetTier, 'Tier 3: Enterprise Platform');
  assert.equal(evalResult.iso42001AnnexACompliance.a5_impactAssessment, true);
  assert.equal(evalResult.iso42001AnnexACompliance.a6_lifecycleVerification, true);
  assert.equal(evalResult.iso42001AnnexACompliance.a7_dataProvenance, true);
  assert.equal(evalResult.iso42001AnnexACompliance.a9_responsibleUse, true);
});

test('Pilot Scorecard: Single-Rescope Decision Rule limits adjustment to a single time-boxed window', () => {
  const failedVectors = STANDARD_FALSIFICATION_VECTORS.map((v, i) => ({
    ...v,
    actualOutcome: i === 0 ? 'BREACHED' : 'FAIL_CLOSED_DELTA_ZERO',
    latencyMs: 0.04,
    deltaC: i === 0 ? 1 : 0,
    passed: i !== 0
  }));

  // Attempt 1: Invokes single rescope window
  const rescopeEval = evaluatePilotScorecard({
    pilotId: 'pilot_enterprise_02',
    organizationName: 'Mid-Market Enterprise',
    economicBuyer: 'VP of Engineering',
    day: 20,
    testedVectors: failedVectors,
    singleRescopeUsed: false
  });

  assert.equal(rescopeEval.verdict, 'SINGLE_RESCOPE_REQUIRED');

  // Attempt 2: Single rescope already used -> fail-closed termination
  const terminatedEval = evaluatePilotScorecard({
    pilotId: 'pilot_enterprise_02',
    organizationName: 'Mid-Market Enterprise',
    economicBuyer: 'VP of Engineering',
    day: 35,
    testedVectors: failedVectors,
    singleRescopeUsed: true
  });

  assert.equal(terminatedEval.verdict, 'PILOT_TERMINATED_FAIL_CLOSED');
});
