import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateClopperPearsonDetectionBound,
  evaluateMoneyWheelEconomics,
} from './verifiableMoneyWheelEngine';

test('RTX 5090 sunk-capex ULO overnight clears >=40% H100 Spot gate and beats DeepInfra on both 8B and 32B', () => {
  const res8b = evaluateMoneyWheelEconomics({
    gpuId: 'rtx-5090',
    modelId: 'llama-3.1-8b',
    capexMode: 'sunk-capex',
    tariffWindowId: 'ulo-overnight',
    sovereigntyTier: 'tier-0-public',
    monthlyOutputMillions: 1000,
    controlPlaneMonthlyUsd: 0,
    x402SellPricePer1MUsd: 0.032,
  });
  assert.equal(res8b.routeDecision, 'SPIN_MONEY_WHEEL_TIER0');
  assert.equal(res8b.clears40PctH100Gate, true);
  assert.equal(res8b.beatsDeepInfra, true);
  assert.ok(res8b.residentialCostPer1MUsd < 0.015, `expected <$0.015/1M, got ${res8b.residentialCostPer1MUsd}`);

  const res32b = evaluateMoneyWheelEconomics({
    gpuId: 'rtx-5090',
    modelId: 'qwen-32b-int4',
    capexMode: 'sunk-capex',
    tariffWindowId: 'ulo-overnight',
    sovereigntyTier: 'tier-0-public',
    monthlyOutputMillions: 750,
    controlPlaneMonthlyUsd: 150,
    x402SellPricePer1MUsd: 0.22,
  });
  assert.equal(res32b.routeDecision, 'SPIN_MONEY_WHEEL_TIER0');
  assert.equal(res32b.clears40PctH100Gate, true);
  assert.equal(res32b.beatsDeepInfra, true);
  assert.equal(res32b.clears20PctPilotGate, true);
  assert.ok(res32b.breakEvenMillionsTokens !== null && res32b.breakEvenMillionsTokens > 750);

  const res32bScaled = evaluateMoneyWheelEconomics({
    gpuId: 'rtx-5090',
    modelId: 'qwen-32b-int4',
    capexMode: 'sunk-capex',
    tariffWindowId: 'ulo-overnight',
    sovereigntyTier: 'tier-0-public',
    monthlyOutputMillions: 1500,
    controlPlaneMonthlyUsd: 150,
    x402SellPricePer1MUsd: 0.22,
  });
  assert.ok(res32bScaled.monthlyNetProfitUsd > 100);
});

test('Ontario ULO weekday evening peak (4-9 PM) pauses residential dispatch and Tier 2 PII blocks residential GPUs', () => {
  const peak = evaluateMoneyWheelEconomics({
    gpuId: 'rtx-4090',
    modelId: 'qwen-32b-int4',
    capexMode: 'sunk-capex',
    tariffWindowId: 'ulo-evening-peak',
    sovereigntyTier: 'tier-0-public',
    monthlyOutputMillions: 750,
    controlPlaneMonthlyUsd: 150,
    x402SellPricePer1MUsd: 0.22,
  });
  assert.equal(peak.routeDecision, 'PAUSE_ULO_PEAK_ROUTE_CLOUD');

  const tier2 = evaluateMoneyWheelEconomics({
    gpuId: 'rtx-5090',
    modelId: 'llama-3.1-8b',
    capexMode: 'sunk-capex',
    tariffWindowId: 'ulo-overnight',
    sovereigntyTier: 'tier-2-regulated-pii',
    monthlyOutputMillions: 750,
    controlPlaneMonthlyUsd: 0,
    x402SellPricePer1MUsd: 0.032,
  });
  assert.equal(tier2.routeDecision, 'BLOCK_SOVEREIGNTY_TIER_CLOUD_ONLY');
});

test('Market-parity RTX 4090 fails >=40% H100 Spot gate and small 200M-token pilot with $150 VPS control plane misses 20% net gate', () => {
  const parity4090 = evaluateMoneyWheelEconomics({
    gpuId: 'rtx-4090',
    modelId: 'qwen-32b-int4',
    capexMode: 'market-parity',
    tariffWindowId: 'ulo-overnight',
    sovereigntyTier: 'tier-0-public',
    monthlyOutputMillions: 200,
    controlPlaneMonthlyUsd: 150,
    x402SellPricePer1MUsd: 0.22,
  });
  assert.equal(parity4090.clears40PctH100Gate, false);
  assert.equal(parity4090.routeDecision, 'BLOCK_CAPEX_GATE_FAILED');
  assert.equal(parity4090.clears20PctPilotGate, false);
});

test('Clopper-Pearson 95% LCB requires N >= 598 with 0 misses to clear >=99.50% detection gate', () => {
  const below = evaluateClopperPearsonDetectionBound(300, 0);
  assert.equal(below.clears995Gate, false);

  const exact = evaluateClopperPearsonDetectionBound(598, 0);
  assert.equal(exact.clears995Gate, true);
  assert.ok(exact.lcb95Pct >= 99.5);

  const budgeted = evaluateClopperPearsonDetectionBound(1549, 3);
  assert.equal(budgeted.clears995Gate, true);
});
