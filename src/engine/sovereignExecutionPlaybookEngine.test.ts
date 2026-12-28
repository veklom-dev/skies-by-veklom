import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSovereignExecutionPlaybookMarkdown,
  CCPC_CAPITAL_STACK,
  computeCanadianEgressSavings,
  evaluateGoldenSetPilotBar,
  FIVE_CANADIAN_REGULATORY_REGIMES,
  FIVE_SKIESD_CONTAINMENT_MILESTONES,
  FOUR_PHASE_EXECUTION_FLYWHEEL,
  getPhysicsCorrectionsAppendix,
  PARTNER_COSELL_CHANNELS,
  STRATEGIC_MA_COMPARABLES,
} from './sovereignExecutionPlaybookEngine';

describe('Veklom / Skies Sovereign Execution Playbook & Physics Corrections Engine', () => {
  it('encodes all 5 binding Canadian regulatory regimes and all 7 physics/math corrections', () => {
    assert.equal(FIVE_CANADIAN_REGULATORY_REGIMES.length, 5);
    assert.ok(FIVE_CANADIAN_REGULATORY_REGIMES.some((r) => r.id === 'bill-c8-ccspa'));
    assert.ok(FIVE_CANADIAN_REGULATORY_REGIMES.some((r) => r.id === 'osfi-e23-amf'));
    assert.ok(FIVE_CANADIAN_REGULATORY_REGIMES.some((r) => r.id === 'quebec-law-25'));
    assert.ok(FIVE_CANADIAN_REGULATORY_REGIMES.some((r) => r.id === 'pipeda-bill-c36'));
    assert.ok(FIVE_CANADIAN_REGULATORY_REGIMES.some((r) => r.id === 'ontario-phipa'));

    const corrections = getPhysicsCorrectionsAppendix();
    assert.equal(corrections.length, 7);
    assert.ok(corrections.some((c) => c.id === 'dram-zero-fill'));
    assert.ok(corrections.some((c) => c.id === 'token58b-shannon'));
    assert.ok(corrections.some((c) => c.id === 'tee-bus-ntp'));
  });

  it('computes exact Canadian bare-metal vs hyperscaler egress savings at 100 TB and 300 TB', () => {
    const e100 = computeCanadianEgressSavings(100);
    assert.equal(e100.hyperscalerListLowUsd, 7683);
    assert.equal(e100.hyperscalerListHighUsd, 7812);
    assert.equal(e100.canadianBareMetalUsd, 0);

    const e300 = computeCanadianEgressSavings(300);
    assert.equal(e300.hyperscalerListLowUsd, 18685);
    assert.equal(e300.hyperscalerListHighUsd, 22669);
    assert.equal(e300.awsNatMeteredUsd, 32324);
    assert.equal(e300.annualSavingsVsNatUsd, 32324 * 12);
  });

  it('enforces the Golden-Set pilot bar fail-closed on accuracy, Law Zero, evidence IDs, and teardown', () => {
    const pass = evaluateGoldenSetPilotBar({
      verifiedTaskAccuracyPct: 97,
      unauthorizedExternalActions: 0,
      resolvableEvidenceIdsPct: 100,
      cleanTeardownOnFailPct: 100,
    });
    assert.equal(pass.pilotGatePassed, true);
    assert.equal(pass.failures.length, 0);

    const fail = evaluateGoldenSetPilotBar({
      verifiedTaskAccuracyPct: 91,
      unauthorizedExternalActions: 1,
      resolvableEvidenceIdsPct: 98,
      cleanTeardownOnFailPct: 95,
    });
    assert.equal(fail.pilotGatePassed, false);
    assert.equal(fail.failures.length, 4);
  });

  it('covers 5 skiesd milestones, 4 CCPC capital programs, 4 co-sell channels, 7 M&A comps, 4 flywheel phases, and clean Markdown export', () => {
    assert.equal(FIVE_SKIESD_CONTAINMENT_MILESTONES.length, 5);
    assert.equal(CCPC_CAPITAL_STACK.length, 4);
    assert.equal(PARTNER_COSELL_CHANNELS.length, 4);
    assert.equal(STRATEGIC_MA_COMPARABLES.length, 7);
    assert.equal(FOUR_PHASE_EXECUTION_FLYWHEEL.length, 4);

    const md = buildSovereignExecutionPlaybookMarkdown();
    assert.ok(md.includes('Bill C-8 (CCSPA)'));
    assert.ok(md.includes('May 1, 2027'));
    assert.ok(md.includes('Protect AI'));
    assert.ok(md.includes('Phase 4'));
  });
});
