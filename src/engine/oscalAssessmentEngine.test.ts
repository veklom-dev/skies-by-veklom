import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCoupledOscalExport,
  DEFAULT_LOCKERPHYCER_VERIFICATION_INPUT,
  evaluateLockerPhycerTruthGate,
  LOCKERPHYCER_REPO_CONTRACT,
  OSCAL_FRAMEWORK_MAPPINGS,
  SKIES_OSCAL_ASSESSMENT,
  verifyOscalAssessment,
} from './oscalAssessmentEngine';

test('OSCAL 1.1.2 Assessment Results package verifies evt-140 -> evt-141 -> evt-142 against CR3 Merkle Root and CR4 Epoch 142', () => {
  const res = verifyOscalAssessment(SKIES_OSCAL_ASSESSMENT);
  assert.equal(res.valid, true);
  assert.equal(res.eventsVerified, 3);
  assert.equal(res.totalEvents, 3);
  assert.equal(res.tipRootMatchesCr3, true);
  assert.equal(res.tipEpochMatchesCr4, true);
  assert.equal(res.lawZeroZeroLoss, true);
  assert.equal(res.fenceLocked, true);
  assert.equal(res.hostMemoryConsistent, true);
  assert.equal(res.brokenAtEpoch, null);
  assert.equal(OSCAL_FRAMEWORK_MAPPINGS.length, 4);
  assert.ok(OSCAL_FRAMEWORK_MAPPINGS.every((m) => m.status === 'SNAPSHOT_MAPPED_ONLY'));
});

test('verifyOscalAssessment fails closed when evt-141 prevRoot is tampered', () => {
  const tampered = verifyOscalAssessment(SKIES_OSCAL_ASSESSMENT, 141);
  assert.equal(tampered.valid, false);
  assert.equal(tampered.brokenAtEpoch, 141);
  assert.equal(
    tampered.expectedRoot,
    '91b4c7d2e5f08a31c6b94e2d7f1a05c8b3e69d2a4f7c10e8b5d2a9c4f6e10b72'
  );
  assert.match(tampered.observedRoot ?? '', /^tampered_141_/);
});

test('buildCoupledOscalExport reflects live Air-Gap CR0=0x01 and VirtualDB zero-mutation overlay cleanly', () => {
  const coupled = buildCoupledOscalExport(SKIES_OSCAL_ASSESSMENT, {
    cloudCoupling: 'separated',
    virtualDbQueries: 4,
    virtualDbSourceMutationsBytes: 0,
    virtualDbBaselineDigest: 'sha256:testbaseline',
    latestReceiptDigest: 'sha256:testreceipt',
  });
  assert.equal(coupled['assessment-results']['sovereign-registers'].cr0Mode, '0x01');
  assert.equal(
    coupled['assessment-results']['coupled-virtualdb-companion'].sourceDiskMutationsBytes,
    0
  );
  assert.equal(
    coupled['assessment-results']['coupled-virtualdb-companion'].virtualDbQueriesExecuted,
    4
  );
});

test('Locker Phycer truth boundary defaults to NOT_VERIFIED, rejects forbidden ports 3000/8000, and requires all 6 gates', () => {
  const defaultGate = evaluateLockerPhycerTruthGate(DEFAULT_LOCKERPHYCER_VERIFICATION_INPUT);
  assert.equal(defaultGate.verifiedRuntimeState, 'NOT_VERIFIED');
  assert.equal(defaultGate.forbiddenPortDetected, false);
  assert.equal(defaultGate.passedGates, 1); // only default port 8092 matches; deployment evidence remains NOT_VERIFIED
  assert.equal(LOCKERPHYCER_REPO_CONTRACT.canonicalPort, 8092);
  assert.equal(LOCKERPHYCER_REPO_CONTRACT.capiPort, 3003);

  const forbidden3000 = evaluateLockerPhycerTruthGate({
    ...DEFAULT_LOCKERPHYCER_VERIFICATION_INPUT,
    deployedCommitSha: 'ab12f73',
    listenerPort: 3000,
    protocolIdentityVerified: true,
    traefikRouteMatches8092: true,
    interlinkHandshakesVerified: true,
    ciAndOutboxTestsPassing: true,
  });
  assert.equal(forbidden3000.verifiedRuntimeState, 'FORBIDDEN_PORT_REJECTED');
  assert.equal(forbidden3000.forbiddenPortDetected, true);

  const fullVerified = evaluateLockerPhycerTruthGate({
    deployedCommitSha: 'ab12f73',
    listenerPort: 8092,
    protocolIdentityVerified: true,
    traefikRouteMatches8092: true,
    interlinkHandshakesVerified: true,
    ciAndOutboxTestsPassing: true,
  });
  assert.equal(fullVerified.verifiedRuntimeState, 'VERIFIED');
  assert.equal(fullVerified.passedGates, 6);
});
