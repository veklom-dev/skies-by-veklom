import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BilingualMcpPiiVaultProxy,
  CANADIAN_GPU_BURST_TARGETS,
  DEFAULT_CANADIAN_CUTOVER_CONFIG,
  DEFAULT_LEGACY_US_CONFIG,
  evaluateMcpToolScoping,
  isValidCanadianSin,
  isValidQuebecRamq,
  SIX_CANADIAN_SOVEREIGNTY_GAPS,
  validateSovereignCutoverConfig,
} from './sovereignCutoverAndMcpProxyEngine';

test('Option 1: legacy us-west1 Cloud SQL + Firebase Auth fails Canadian sovereignty audit', () => {
  const report = validateSovereignCutoverConfig(DEFAULT_LEGACY_US_CONFIG);
  assert.equal(report.cutoverReady, false);
  assert.equal(report.verdict, 'SOVEREIGNTY_AUDIT_BLOCKED');
  assert.equal(report.scorePassed, 0);
  assert.ok(report.blockingReasons.some((r) => r.includes('db-canadian-custody')));
  assert.ok(report.blockingReasons.some((r) => r.includes('oidc-self-hosted')));
  assert.ok(report.blockingReasons.some((r) => r.includes('hwy401-fiber-rtt')));
  assert.ok(report.blockingReasons.some((r) => r.includes('sec-pcap-zero-us')));
});

test('Option 1: Canadian CloudNativePG PG17 (QIX<->TorIX) + Keycloak FIDO2 + /run/secrets/db_url passes', () => {
  const report = validateSovereignCutoverConfig(DEFAULT_CANADIAN_CUTOVER_CONFIG);
  assert.equal(report.cutoverReady, true);
  assert.equal(report.verdict, 'CANADIAN_SOVEREIGN_READY');
  assert.equal(report.scorePassed, report.scoreTotal);
  assert.equal(report.blockingReasons.length, 0);
});

test('Option 1: Canadian GPU burst pools carry 66.7% federal subsidy and zero US parent nexus', () => {
  assert.ok(CANADIAN_GPU_BURST_TARGETS.length >= 5);
  for (const pool of CANADIAN_GPU_BURST_TARGETS) {
    assert.equal(pool.usParentNexus, false);
    assert.equal(pool.federalSubsidyPct, 66.7);
    assert.equal(pool.foreignBaselineSubsidyPct, 50);
  }
  assert.equal(SIX_CANADIAN_SOVEREIGNTY_GAPS.length, 6);
});

test('Option 2: Quebec RAMQ/NAM and Canadian SIN/NAS validators reject malformed/non-Luhn strings', () => {
  assert.equal(isValidQuebecRamq('TREM 8456 1209'), true); // Female month 56 (06 + 50)
  assert.equal(isValidQuebecRamq('GAGJ 7908 1403'), true); // Male month 08
  assert.equal(isValidQuebecRamq('ABCD 8425 1209'), false); // Invalid month 25
  assert.equal(isValidQuebecRamq('ABCD 8405 3909'), false); // Invalid day 39
  assert.equal(isValidQuebecRamq('FAKE 9102 2904'), false); // Non-leap year Feb 29

  assert.equal(isValidCanadianSin('046-454-286'), true); // Official Canadian synthetic test SIN
  assert.equal(isValidCanadianSin('130-692-544'), true); // Valid Luhn Canadian SIN
  assert.equal(isValidCanadianSin('130-692-545'), false); // Invalid Luhn check digit
});

test('Option 2: Bilingual FR/EN MCP proxy tokenizes RAMQ, SIN, Person, Email, Phone, Postal with coreference & detokenizes cleanly', () => {
  const proxy = new BilingualMcpPiiVaultProxy();
  const sample =
    'Patiente: Marie-Claire Tremblay (RAMQ TREM 8456 1209), NAS 130-692-544, courriel mc.tremblay@clinique-mtl.ca, tél. 514-555-0192, H2Y 1C6. Suivi pour Patiente: Marie-Claire Tremblay.';

  const res = proxy.tokenize({ text: sample, languageHint: 'fr', mcpToolCount: 14 });
  assert.equal(res.outboundBurstPermitted, true);
  assert.equal(res.plaintextLeakedCount, 0);
  assert.equal(res.toolScoping.status, 'OPTIMAL');
  assert.ok(res.tokenizedText.includes('[RAMQ_1]'));
  assert.ok(res.tokenizedText.includes('[SIN_1]'));
  assert.ok(res.tokenizedText.includes('[PERSON_1]'));
  assert.ok(res.tokenizedText.includes('[EMAIL_1]'));
  assert.ok(res.tokenizedText.includes('[PHONE_1]'));
  assert.ok(res.tokenizedText.includes('[POSTAL_CODE_1]'));
  // Multi-turn coreference: repeated person gets the SAME [PERSON_1] token
  assert.equal((res.tokenizedText.match(/\[PERSON_1\]/g) || []).length, 2);
  assert.ok(!res.tokenizedText.includes('TREM 8456 1209'));
  assert.ok(!res.tokenizedText.includes('130-692-544'));
  assert.ok(!res.tokenizedText.includes('Marie-Claire Tremblay'));

  // Round-trip detokenization inside local Canadian vault
  const restored = proxy.detokenize(
    res.sessionId,
    'Summary for [PERSON_1] (file [RAMQ_1] / [SIN_1]): approved.'
  );
  assert.equal(restored.ok, true);
  assert.equal(restored.tokensRestored, 3);
  assert.ok(restored.restoredText.includes('Marie-Claire Tremblay'));
  assert.ok(restored.restoredText.includes('TREM 8456 1209'));
  assert.ok(restored.restoredText.includes('130-692-544'));

  // Cryptographic session shred erases key and blocks subsequent detokenize
  assert.equal(proxy.shredSession(res.sessionId), true);
  const afterShred = proxy.detokenize(res.sessionId, '[PERSON_1]');
  assert.equal(afterShred.ok, false);
});

test('Option 2: MCP tool-count guard warns at 25-50 tools and fails closed above 50 tools', () => {
  assert.equal(evaluateMcpToolScoping(12).status, 'OPTIMAL');
  assert.equal(evaluateMcpToolScoping(32).status, 'ACCURACY_DEGRADATION_WARNING');
  const blocked = evaluateMcpToolScoping(58);
  assert.equal(blocked.status, 'FAIL_CLOSED_TOOL_OVERLOAD');
  assert.equal(blocked.allowed, false);

  const proxy = new BilingualMcpPiiVaultProxy();
  const res = proxy.tokenize({
    text: 'Patient: Sarah Chen, RAMQ CHES 9153 2201, SIN 130-692-544',
    mcpToolCount: 58,
  });
  assert.equal(res.outboundBurstPermitted, false);
  assert.equal(res.toolScoping.allowed, false);
});
