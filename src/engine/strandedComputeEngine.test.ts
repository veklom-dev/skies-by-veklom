import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateLayeredRevenueAndGridFlex,
  calculateProviderMarginalPowerEconomics,
  evaluateWorkloadArbitrage,
  FIVE_COMPLIANT_PATHWAYS,
  OPERATIONAL_DECISION_RULES,
  THREE_YEAR_TCO_BENCHMARKS,
} from './strandedComputeEngine';

test('evaluateWorkloadArbitrage approves low-egress batch inference (~74% savings) and kills 120 GB/hr ETL egress trap', () => {
  const batch = evaluateWorkloadArbitrage({
    workloadId: 'batch-inference',
    egressGbPerGpuHr: 0.5,
    onDemandRateUsd: 6.88,
    spotRateUsd: 1.55,
    egressRatePerGbUsd: 0.09,
    preemptionOverheadPct: 8,
    useConfidentialTee: true,
    requiresStrictCanadianCustody: false,
  });
  assert.equal(batch.verdict, 'APPROVE_SPOT_BURST');
  assert.ok(batch.netSavingsPct >= 70 && batch.netSavingsPct <= 78);

  const etl = evaluateWorkloadArbitrage({
    workloadId: 'heavy-etl',
    egressGbPerGpuHr: 120,
    onDemandRateUsd: 6.88,
    spotRateUsd: 1.55,
    egressRatePerGbUsd: 0.09,
    preemptionOverheadPct: 8,
    useConfidentialTee: false,
    requiresStrictCanadianCustody: false,
  });
  assert.equal(etl.verdict, 'KILL_EGRESS_TRAP');
  assert.ok(etl.netSavingsPct < -50);
  assert.ok(etl.egressShareOfTotalPct > 80);

  const regulated = evaluateWorkloadArbitrage({
    workloadId: 'batch-inference',
    egressGbPerGpuHr: 0.5,
    onDemandRateUsd: 6.88,
    spotRateUsd: 1.55,
    egressRatePerGbUsd: 0.09,
    preemptionOverheadPct: 8,
    useConfidentialTee: true,
    requiresStrictCanadianCustody: true,
  });
  assert.equal(regulated.verdict, 'PIN_CANADIAN_SOVEREIGN');
});

test('Provider marginal power economics matches $0.153/GPU-hr floor and 89.8% incremental margin at $1.50/hr', () => {
  const power = calculateProviderMarginalPowerEconomics(1.5, 0.12, 1.4);
  assert.equal(power.marginalElectricityPerGpuHrUsd, 0.153);
  assert.equal(power.incrementalContributionMarginPct, 89.8);
});

test('Layered revenue & Ontario IESO/ICI grid-flex calculator matches 1,000-GPU 60% fill benchmarks', () => {
  const rev = calculateLayeredRevenueAndGridFlex({
    managedGpus: 1000,
    avgFillRatePct: 60,
    ontarioGridFlexMw: 2,
    softwareGridSharePct: 25,
  });
  assert.equal(rev.monthlyGpuHours, 438_000);
  assert.equal(rev.managedSaasAnnualUsd, 1_800_000);
  assert.ok(rev.pureBrokerageAnnualUsd >= 1_000_000 && rev.pureBrokerageAnnualUsd <= 1_100_000);
  assert.ok(rev.gainShareAnnualUsd >= 6_000_000 && rev.gainShareAnnualUsd <= 6_700_000);
  assert.equal(rev.ontarioIesoDrAnnualUsd, 343_200);
  assert.equal(rev.ontarioIciAnnualUsd, 500_000);
  assert.equal(rev.skiesGridFlexShareIciUsd, 125_000);
  assert.equal(THREE_YEAR_TCO_BENCHMARKS.length, 3);
  assert.equal(FIVE_COMPLIANT_PATHWAYS.length, 5);
  assert.equal(OPERATIONAL_DECISION_RULES.length, 3);
});
