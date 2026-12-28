import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_SECURITY_MA_COMPS,
  buildDueDiligenceAuditMarkdown,
  COMPETITIVE_LANDSCAPE_2026,
  COMPLIANCE_COST_COMPARISON,
  COMPLIANCE_MANDATES_2026,
  computeSingleCoreEvaporationBounds,
  DEFAULT_DILIGENCE_STATES,
  DILIGENCE_PILLARS,
  evaluateDueDiligenceReadiness,
  FIVE_TECHNICAL_LANDMINES,
  FOUR_TIER_CONTAINMENT_STACK,
  HYBRID_SILICON_SPLIT,
  ML_DSA_PARAMETER_SETS,
  TOKEN_58B_LAYOUT,
} from './dueDiligenceEngine.ts';

test('First-principles due-diligence bounds match audited hardware, Shannon, and framing math', () => {
  const b = computeSingleCoreEvaporationBounds();
  assert.equal(b.token58BTotalBytes, 58);
  assert.equal(b.maxMibAt40Us, 1.14);
  assert.equal(b.zeroFill112MibMs, 3.65);
  assert.equal(b.slowdownVs04Ms, 91);
  assert.equal(b.ninePRoundTripBytes, 61);
  assert.equal(b.ninePActualRatio, 10.36);

  assert.equal(TOKEN_58B_LAYOUT.length, 5);
  assert.equal(ML_DSA_PARAMETER_SETS.length, 3);
  assert.deepEqual(
    ML_DSA_PARAMETER_SETS.map((m) => m.sigBytes),
    [2420, 3309, 4627]
  );
  assert.deepEqual(
    ML_DSA_PARAMETER_SETS.map((m) => m.avgRejectionIterations),
    [4.25, 5.1, 3.85]
  );
});

test('Due-diligence architecture, competitive landscape, M&A comps, and compliance matrices are complete', () => {
  assert.equal(FIVE_TECHNICAL_LANDMINES.length, 5);
  assert.equal(HYBRID_SILICON_SPLIT.length, 5);
  assert.equal(FOUR_TIER_CONTAINMENT_STACK.length, 4);
  assert.equal(COMPETITIVE_LANDSCAPE_2026.length, 5);
  assert.equal(AI_SECURITY_MA_COMPS.length, 10);
  assert.equal(COMPLIANCE_MANDATES_2026.length, 4);
  assert.equal(COMPLIANCE_COST_COMPARISON.length, 4);
  assert.equal(DILIGENCE_PILLARS.length, 6);
});

test('evaluateDueDiligenceReadiness advances valuation positioning monotonically from gaps to acquisition-ready', () => {
  const allGaps = evaluateDueDiligenceReadiness({
    'technical-integrity': 'gap',
    'isolation-security': 'gap',
    'crypto-standards': 'gap',
    'ip-license-hygiene': 'gap',
    'team-continuity': 'gap',
    'commercial-proof': 'gap',
  });
  assert.equal(allGaps.readyCount, 0);
  assert.equal(allGaps.readinessPct, 0);
  assert.equal(allGaps.valuationBand, 'Cost-to-Duplicate / Acqui-Hire Risk');

  const defaultState = evaluateDueDiligenceReadiness(DEFAULT_DILIGENCE_STATES);
  assert.equal(defaultState.readyCount, 2);
  assert.equal(defaultState.inProgressCount, 2);
  assert.equal(defaultState.gapCount, 2);
  assert.equal(defaultState.valuationBand, 'Seed-Ready Technical Package ($6M Benchmark)');

  const allReady = evaluateDueDiligenceReadiness({
    'technical-integrity': 'ready',
    'isolation-security': 'ready',
    'crypto-standards': 'ready',
    'ip-license-hygiene': 'ready',
    'team-continuity': 'ready',
    'commercial-proof': 'ready',
  });
  assert.equal(allReady.readyCount, 6);
  assert.equal(allReady.readinessPct, 100);
  assert.equal(allReady.valuationBand, 'Strategic Acquisition Ready ($180M–$1B+ Comps)');
});

test('buildDueDiligenceAuditMarkdown includes key 2026 diligence evidence and checklist status', () => {
  const md = buildDueDiligenceAuditMarkdown(DEFAULT_DILIGENCE_STATES);
  assert.ok(md.includes('67.7%'));
  assert.ok(md.includes('3.65 ms'));
  assert.ok(md.includes('Protect AI'));
  assert.ok(md.includes('Wiz'));
  assert.ok(md.includes('RFC 8949'));
});
