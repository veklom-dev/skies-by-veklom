import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getOperationalLimitsInvariants,
  runFalsificationLimitsMatrix26,
  runHermeticCleanroomAudit,
  runMasterCertificationSuite,
} from './certificationEvidenceEngine';

test('HERMETIC.1 cleanroom audit verifies flake.nix, BUILD.bazel, and zero leaked secrets', () => {
  const audit = runHermeticCleanroomAudit(process.cwd());
  assert.equal(audit.artifactId, 'HERMETIC.1');
  assert.equal(audit.status, 'CLEANROOM_VERIFIED_ZERO_LEAKS');
  assert.equal(audit.leaksFound.length, 0);
  assert.ok(audit.filesScanned >= 10);
  assert.equal(audit.descriptors.every((d) => d.present && d.sha256.length === 64), true);
});

test('FALS-MATRIX.1 passes all 26 adversarial falsification checks including O(1) key-shred wipe', () => {
  const report = runFalsificationLimitsMatrix26(process.cwd());
  assert.equal(report.artifactId, 'FALS-MATRIX.1');
  assert.equal(report.totalPasses, 26);
  assert.equal(report.failedCount, 0, `Failed passes: ${report.passes.filter((p) => !p.passed).map((p) => p.id + ':' + p.evidenceSummary).join('; ')}`);
  assert.equal(report.passedCount, 26);
  assert.equal(report.allPassed, true);
  assert.match(report.reportSha256, /^[a-f0-9]{64}$/);
});

test('DOSSIER.1 and SPEC.1 generate complete Law 25 / AMF / OSFI certification artifacts synced to invariants', () => {
  const invariants = getOperationalLimitsInvariants();
  assert.equal(invariants.length, 12);

  const bundle = runMasterCertificationSuite({ rootDir: process.cwd(), writeToDisk: false });
  assert.equal(bundle.falsificationReport.allPassed, true);
  assert.ok(bundle.dossierMarkdown.includes('Quebec Law 25'));
  assert.ok(bundle.dossierMarkdown.includes('AMF AI Guideline'));
  assert.ok(bundle.dossierMarkdown.includes('OSFI E-23'));
  assert.ok(bundle.dossierMarkdown.includes('WebGPURenderer and TSL architectural restraint'));
  assert.ok(bundle.specMarkdown.includes('INV-01'));
  assert.ok(bundle.specMarkdown.includes('W3C WebXR Block-Up Stubbing Contract'));
  assert.equal(bundle.registry.length, 4);
  assert.equal(bundle.registry.every((r) => r.verified), true);
});
