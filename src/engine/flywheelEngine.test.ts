import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARCHITECTURE_CHAIN,
  AUDIENCE_PITCHES,
  buildVeklomIpoBriefMarkdown,
  CLOUD_VS_PRIVATE_BOUNDARY,
  COMMERCIAL_TICKETS,
  computeIpoFlywheelProjection,
  DEFAULT_FLYWHEEL_INPUTS,
  DOCKER_COOLIFY_SYNTHESIS,
  evaluateDemoRunState,
  FLYWHEEL_STAGES,
  MA_PLAYBOOK,
  VEKLOM_BRAND,
} from './flywheelEngine.ts';

test('SKIES brand constants preserve exact headline, mantra, 5-step chain, and 7 boundary rows', () => {
  assert.equal(VEKLOM_BRAND.name, 'SKIES');
  assert.equal(VEKLOM_BRAND.slogan, 'Where the cloud meets its private side.');
  assert.equal(VEKLOM_BRAND.mantra, 'Connected by design. Powered by nature.');
  assert.equal(ARCHITECTURE_CHAIN.length, 5);
  assert.deepEqual(
    ARCHITECTURE_CHAIN.map((p) => p.component),
    ['Vek-ASD', 'VekCode', 'Vek-Contain-URS', 'RewindAI-Dev Control Plane', 'Cold Key']
  );
  assert.equal(CLOUD_VS_PRIVATE_BOUNDARY.length, 7);
  assert.equal(AUDIENCE_PITCHES.length, 4);
  assert.equal(DOCKER_COOLIFY_SYNTHESIS.length, 3);
  assert.equal(FLYWHEEL_STAGES.length, 5);
  assert.equal(COMMERCIAL_TICKETS.length, 3);
  assert.equal(MA_PLAYBOOK.roadmap.length, 3);
  assert.equal(MA_PLAYBOOK.cloudConnectors.length, 4);
});

test('evaluateDemoRunState validates Run 1 Adversarial Attack and Run 2 Sovereign Commit invariants', () => {
  const adv = evaluateDemoRunState('adversarial', 5);
  assert.equal(adv.isComplete, true);
  assert.equal(adv.modifiedHostBytes, 0);
  assert.equal(adv.unauthorizedCostUsd, 0);
  assert.equal(adv.run.evaporationUs, 15.1);

  const commit = evaluateDemoRunState('sovereign-commit', 5);
  assert.equal(commit.isComplete, true);
  assert.equal(commit.unauthorizedCostUsd, 0);
  assert.ok(commit.run.receiptHash?.startsWith('ml-dsa-65:'));
});

test('computeIpoFlywheelProjection scales monotonically with enterprise clusters and co-sell attach', () => {
  const base = computeIpoFlywheelProjection(DEFAULT_FLYWHEEL_INPUTS);
  const scaled = computeIpoFlywheelProjection({
    ...DEFAULT_FLYWHEEL_INPUTS,
    enterpriseClusters: DEFAULT_FLYWHEEL_INPUTS.enterpriseClusters * 2,
    cloudCoSellAttachPct: 80,
  });

  assert.ok(base.arrUsd > 0);
  assert.ok(scaled.arrUsd > base.arrUsd);
  assert.ok(scaled.unlockedCloudPartnerSpendUsd > base.unlockedCloudPartnerSpendUsd);
  assert.ok(scaled.baseValuationUsd > base.baseValuationUsd);
  assert.ok(base.grossMarginPct >= 84 && base.grossMarginPct <= 91);
  assert.ok(base.ndrPct >= 114 && base.ndrPct <= 152);
  assert.equal(scaled.ipoReadinessTier, 'IPO Ready ($100M+ ARR)');
});

test('computeIpoFlywheelProjection handles zeroed inputs safely without NaN', () => {
  const zero = computeIpoFlywheelProjection({
    communityNodes: 0,
    enterpriseClusters: 0,
    seatsPerCluster: 0,
    cloudCoSellAttachPct: 0,
    registryAttachPct: 0,
  });

  assert.equal(zero.arrUsd, 0);
  assert.equal(zero.unlockedCloudPartnerSpendUsd, 0);
  assert.equal(zero.cloudPartnerRevenueMultiplier, 0);
  assert.equal(Number.isNaN(zero.ruleOf40Score), false);
  assert.equal(zero.ipoReadinessTier, 'Series A Wedge');
});

test('buildVeklomIpoBriefMarkdown embeds slogan, mantra, 3 tickets, M&A roadmap, and Channel 100000 posture', () => {
  const projection = computeIpoFlywheelProjection(DEFAULT_FLYWHEEL_INPUTS);
  const md = buildVeklomIpoBriefMarkdown(DEFAULT_FLYWHEEL_INPUTS, projection);

  assert.ok(md.includes('Where the cloud meets its private side.'));
  assert.ok(md.includes('Connected by design. Powered by nature.'));
  assert.ok(md.includes('Vek-Contain-URS'));
  assert.ok(md.includes('Docker'));
  assert.ok(md.includes('Coolify'));
  assert.ok(md.includes('Channel 100000'));
  assert.ok(md.includes('AWS Bedrock AgentCore'));
  assert.ok(md.includes('OSCAL'));
});
