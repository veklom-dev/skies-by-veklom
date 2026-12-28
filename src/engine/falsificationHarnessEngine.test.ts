import test from 'node:test';
import assert from 'node:assert/strict';
import { runFullFalsificationSuite } from './falsificationHarnessEngine';
import {
  executeEnterpriseCliCommand,
  isValidQuebecRamqStructure,
  normalizeWslPath,
  parseVekCodeAsd,
  sanitizeLaw25BilingualPii,
} from './wslCliParserEngine';

test('Full 9-Gate Zero-Mock Falsification Suite passes 8 hardened software gates + 1 honest hardware boundary with 0 failures', () => {
  const report = runFullFalsificationSuite({
    runtime: 'node_server',
    platform: process.platform,
    devKvmAvailable: false,
    memfdSecretAvailable: false,
  });

  assert.equal(report.gates.length, 9);
  assert.equal(report.gatesFailed, 0);
  assert.equal(report.gatesProvenHardened, 8);
  assert.equal(report.gatesHonestHardwareBoundary, 1);
  assert.equal(report.overallVerdict, 'ALL_SOFTWARE_PROVEN_HARDWARE_HONESTLY_GATED');
  assert.ok(report.totalCasesExecuted >= 2000, `expected >=2000 real cases, got ${report.totalCasesExecuted}`);
  assert.ok(report.totalMeasuredMs >= 0);

  for (const gate of report.gates) {
    assert.equal(gate.failuresFound, 0, `${gate.gateId} reported ${gate.failuresFound} failures`);
    assert.equal(gate.negativeMutationCaught, true, `${gate.gateId} did not catch negative mutation`);
  }
});

test('Red-team regression checks: Feb 31 RAMQ rejected, zero-width smuggling caught, Cedar & shell injection blocked', () => {
  // Invalid calendar date Feb 31 MUST fail
  assert.equal(isValidQuebecRamqStructure('TREM84023101'), false);
  assert.equal(isValidQuebecRamqStructure('TREM84523101'), false); // female Feb 31 (52 = Feb + 50)
  assert.equal(isValidQuebecRamqStructure('TREM84522901'), true); // female Feb 29 allowed

  // Zero-width character smuggling inside RAMQ & SIN MUST still be caught
  const smuggled = sanitizeLaw25BilingualPii('Assurance maladie TREM\u200B84551201 · NAS 046\u200B-454-286');
  assert.equal(smuggled.findings.length, 2);
  assert.equal(smuggled.tokenized, 'Assurance maladie [RAMQ_1] · NAS [SIN_1]');

  // Cedar injection inside VekCode .asd MUST fail closed
  const cedarInject = parseVekCodeAsd('system ok\ncapability read"); permit(principal, action, resource); //');
  assert.equal(cedarInject.valid, false);
  assert.ok(cedarInject.errors.length >= 1);

  // Shell chaining & percent-encoded path traversal MUST fail closed
  const shellInject = executeEnterpriseCliCommand('veklom policy verify /mnt/c/veklom/a.asd; cat /etc/shadow');
  assert.equal(shellInject.status, 'BLOCKED');
  assert.equal(shellInject.exitCode, 126);

  const pctTraversal = normalizeWslPath('/mnt/c/%2e%2e/%2e%2e/etc/passwd');
  assert.equal(pctTraversal.safeWithinBoundary, false);

  const negativeToolFlood = executeEnterpriseCliCommand('veklom webmcp invoke --tool virtualdb.read --tool-count -5');
  assert.equal(negativeToolFlood.status, 'BLOCKED');
  assert.equal(negativeToolFlood.exitCode, 126);
});
