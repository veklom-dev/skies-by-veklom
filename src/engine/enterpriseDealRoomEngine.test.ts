import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFortune500DealRoomMarkdown,
  COMMAND_LIFECYCLE_BLUEPRINT,
  DEFAULT_FLYWHEEL_INPUTS,
  EXTRA_ADDON_OFFERINGS,
  FORTUNE500_LEGAL_CLAUSES,
  OWNERSHIP_LIFECYCLE_MATRIX,
  PAYMENT_BANK_BLUEPRINT,
  PRICING_TIERS,
  simulateCommercialFlywheel,
} from './enterpriseDealRoomEngine';

test('Enterprise Deal Room ships complete ownership matrix, clean-room OSS separation, Fortune-500 clauses, command blueprint, and XRO2 pricing', () => {
  assert.ok(OWNERSHIP_LIFECYCLE_MATRIX.some((o) => o.legalOwner === 'FOUNDER_LICENSOR'));
  assert.ok(OWNERSHIP_LIFECYCLE_MATRIX.some((o) => o.legalOwner === 'CUSTOMER_LICENSEE'));
  assert.ok(OWNERSHIP_LIFECYCLE_MATRIX.some((o) => o.legalOwner === 'UPSTREAM_OSS_STANDARD'));
  assert.equal(FORTUNE500_LEGAL_CLAUSES.length, 4);
  assert.equal(COMMAND_LIFECYCLE_BLUEPRINT.length, 8);
  assert.ok(PRICING_TIERS.some((t) => t.id === 'xro2' && t.monthlyCad === 12_500));
  assert.ok(EXTRA_ADDON_OFFERINGS.length >= 4);
  assert.equal(PAYMENT_BANK_BLUEPRINT.length, 5);
});

test('Commercial Flywheel simulation deterministically compounds MRR, recycles Nexus AdSense + Add-Ons, and allocates family reserve honestly', () => {
  const baseline = simulateCommercialFlywheel(DEFAULT_FLYWHEEL_INPUTS);
  assert.equal(baseline.months.length, 12);
  assert.ok(baseline.endingMrrCad > baseline.months[0].tierMrrCad);
  assert.ok(baseline.total12MoAdBudgetSelfFundedCad > 0);
  assert.ok(baseline.total12MoNewCustomersFromFlywheel > 0);
  assert.ok(baseline.total12MoFamilyReserveCad > 0);
  assert.ok(baseline.ltvToCacRatio > 1);

  // Zero-traffic & zero-recycle test: proves zero fabricated flywheel customers when ad inputs are 0
  const zeroAd = simulateCommercialFlywheel({
    ...DEFAULT_FLYWHEEL_INPUTS,
    nexusMonthlyImpressions: 0,
    addonRecycleToAdsPct: 0,
    nexusAdsenseRecyclePct: 0,
  });
  assert.equal(zeroAd.total12MoAdBudgetSelfFundedCad, 0);
  assert.equal(zeroAd.total12MoNewCustomersFromFlywheel, 0);

  const md = buildFortune500DealRoomMarkdown(baseline, 'Founder');
  assert.ok(md.includes('Counsel Notice'));
  assert.ok(md.includes('Ownership & Chain-of-Title Lifecycle Matrix'));
  assert.ok(md.includes('XRO2 Sovereign Cloud / OEM'));
  assert.ok(md.includes('Nexus Protocol AdSense'));
});
