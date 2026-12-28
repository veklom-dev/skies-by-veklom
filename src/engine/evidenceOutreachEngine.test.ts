import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSERTION_GENERATOR_SCRIPT,
  AUDIO_BRIEFING_CHAPTERS,
  buildMasterPlaybookMarkdown,
  CONSTRUCTION_MINDSET_QUOTE,
  evaluateEvidenceBundle,
  FOUR_STEP_MASTER_PLAYBOOK,
  NINE_DUE_DILIGENCE_ASSERTIONS,
  OUTREACH_TARGETS,
  SOURCE_REVISION,
} from './evidenceOutreachEngine';

test('All 9 assertions emit 16 structured fields, match exact measured outcomes (never OK_PRESENT), and exit 0 when clean', () => {
  assert.equal(NINE_DUE_DILIGENCE_ASSERTIONS.length, 9);
  assert.equal(SOURCE_REVISION.git_commit_sha.length, 40);
  assert.equal(SOURCE_REVISION.working_tree_dirty, false);

  const res = evaluateEvidenceBundle({});
  assert.equal(res.status, 'LOCAL_VERIFIER_PASSED');
  assert.equal(res.exitCode, 0);
  assert.equal(res.passedCount, 9);
  assert.equal(res.totalCount, 9);
  assert.deepEqual(res.failedAssertionIds, []);

  // Verify 5 distinct verification scopes with honest pending status on external checks
  assert.equal(res.verificationScopes.length, 5);
  assert.equal(res.verificationScopes.find((s) => s.id === 'schema-valid')?.status, 'passed');
  assert.equal(res.verificationScopes.find((s) => s.id === 'artifact-hash-matches')?.status, 'passed');
  assert.equal(res.verificationScopes.find((s) => s.id === 'test-outcome-matches')?.status, 'passed');
  assert.equal(res.verificationScopes.find((s) => s.id === 'peer-reproduced')?.status, 'pending');
  assert.equal(res.verificationScopes.find((s) => s.id === 'independent-assessment')?.status, 'pending');

  // Verify every record has all 16 required fields and separates presence/hash/test_passed
  for (const record of res.records) {
    assert.equal(Object.keys(record).length, 16);
    assert.equal(record.failure_mode, 'fail_closed');
    assert.equal(record.reproducible, true);
    assert.equal(record.verification_checks.artifact_present, true);
    assert.equal(record.verification_checks.artifact_hash_matches, true);
    assert.equal(record.verification_checks.test_passed, true);
    assert.equal(record.artifact_sha256.length, 64);
    assert.notEqual(record.observed_result.outcome, 'OK_PRESENT');
  }

  // SEC-SANDBOX.5 specifically matches EROFS on both expected and observed
  const erofs = res.records.find((r) => r.assertion_id === 'SEC-SANDBOX.5');
  assert.equal(erofs?.expected_result.errno, 'EROFS');
  assert.equal(erofs?.observed_result.errno, 'EROFS');
  assert.equal(erofs?.observed_result.outcome, 'denied');

  const pcap = res.records.find((r) => r.assertion_id === 'SEC-PCAP.1');
  assert.equal(pcap?.expected_result.observed_value, 0);
  assert.equal(pcap?.observed_result.observed_value, 0);
});

test('evaluateEvidenceBundle fails closed (exit 1) when any single artifact is missing or tampered', () => {
  const missingRes = evaluateEvidenceBundle({ 'SEC-SANDBOX.5': 'missing' });
  assert.equal(missingRes.status, 'FAIL_CLOSED');
  assert.equal(missingRes.exitCode, 1);
  assert.equal(missingRes.passedCount, 8);
  assert.deepEqual(missingRes.failedAssertionIds, ['SEC-SANDBOX.5']);
  assert.equal(
    missingRes.verificationScopes.find((s) => s.id === 'artifact-hash-matches')?.status,
    'failed'
  );
  assert.equal(
    missingRes.verificationScopes.find((s) => s.id === 'test-outcome-matches')?.status,
    'failed'
  );

  const failedRec = missingRes.records.find((r) => r.assertion_id === 'SEC-SANDBOX.5');
  assert.equal(failedRec?.observed_result.errno, 'ENOENT');
  assert.equal(failedRec?.artifact_sha256, 'FILE_MISSING');
  assert.equal(failedRec?.verification_checks.artifact_present, false);
  assert.equal(failedRec?.verification_checks.test_passed, false);

  const tamperedRes = evaluateEvidenceBundle({ 'SEC-PCAP.1': 'tampered' });
  assert.equal(tamperedRes.status, 'FAIL_CLOSED');
  assert.equal(tamperedRes.exitCode, 1);
  const tamperedRec = tamperedRes.records.find((r) => r.assertion_id === 'SEC-PCAP.1');
  assert.equal(tamperedRec?.observed_result.errno, 'HASH_MISMATCH');
  assert.equal(tamperedRec?.verification_checks.artifact_present, true);
  assert.equal(tamperedRec?.verification_checks.artifact_hash_matches, false);
  assert.equal(tamperedRec?.verification_checks.test_passed, false);
});

test('Outreach targets, 4 audio chapters, 4 execution steps, generator script, and markdown export use honest claims and valid transport notation', () => {
  const tier1 = OUTREACH_TARGETS.filter((t) => t.tier.startsWith('Tier 1'));
  const tier2 = OUTREACH_TARGETS.filter((t) => t.tier.startsWith('Tier 2'));
  assert.equal(tier1.length, 3);
  assert.equal(tier2.length, 5);
  assert.equal(AUDIO_BRIEFING_CHAPTERS.length, 4);
  assert.equal(FOUR_STEP_MASTER_PLAYBOOK.length, 4);
  assert.ok(ASSERTION_GENERATOR_SCRIPT.includes('assertion_records_16pt.json'));
  assert.ok(!ASSERTION_GENERATOR_SCRIPT.includes('OK_PRESENT'));
  assert.ok(CONSTRUCTION_MINDSET_QUOTE.includes('try to break it'));

  const bundle = evaluateEvidenceBundle({});
  const md = buildMasterPlaybookMarkdown(bundle);
  assert.ok(md.includes('SKIES'));
  assert.ok(md.includes('SEC-WEB3.1'));
  assert.ok(md.includes('EROFS'));
  assert.ok(md.includes('UDP/443'));
  assert.ok(!md.includes('UDP/100000'));
  assert.ok(md.includes('Verification Scope Separation'));
});
