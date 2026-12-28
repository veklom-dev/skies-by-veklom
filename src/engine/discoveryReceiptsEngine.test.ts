import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISCOVERY_RECEIPTS,
  VEKLOM_FLIGHT_BRIEFING,
  verifyFlightBriefingInvariants,
  verifyReceiptLineage,
} from './discoveryReceiptsEngine';

test('RCPT-1185 through RCPT-1190 form a verified 7-receipt cryptographic DAG (6 main + 1 corrected fork)', () => {
  const result = verifyReceiptLineage(DISCOVERY_RECEIPTS);
  assert.equal(result.valid, true);
  assert.equal(result.linkedCount, 7);
  assert.equal(result.mainLineageCount, 6);
  assert.equal(result.forkCount, 1);
  assert.equal(result.totalCount, 7);
  assert.equal(result.brokenAtEpoch, null);

  const byId = new Map(DISCOVERY_RECEIPTS.map((r) => [r.receiptId, r]));
  assert.equal(byId.get('RCPT-1186')?.parentHash, byId.get('RCPT-1185')?.canonicalDigest);
  assert.equal(byId.get('RCPT-1187')?.parentHash, byId.get('RCPT-1186')?.canonicalDigest);
  // Both 1188a (corrected fork) and 1188b (grounded revision) branch cleanly from RCPT-1187
  assert.equal(byId.get('RCPT-1188a')?.parentHash, byId.get('RCPT-1187')?.canonicalDigest);
  assert.equal(byId.get('RCPT-1188a')?.branchRole, 'CORRECTED_FORK');
  assert.equal(byId.get('RCPT-1188a')?.supersededBy, 'RCPT-1188b');
  assert.equal(byId.get('RCPT-1188b')?.parentHash, byId.get('RCPT-1187')?.canonicalDigest);
  assert.equal(byId.get('RCPT-1188b')?.branchRole, 'MAIN_LINEAGE');
  // Main lineage continues 1188b -> 1189 -> 1190
  assert.equal(byId.get('RCPT-1189')?.parentHash, byId.get('RCPT-1188b')?.canonicalDigest);
  assert.equal(byId.get('RCPT-1190')?.parentHash, byId.get('RCPT-1189')?.canonicalDigest);
});

test('verifyReceiptLineage fails closed when a parent hash is tampered at Epoch 1186 or Epoch 1189', () => {
  const tampered1186 = verifyReceiptLineage(DISCOVERY_RECEIPTS, 1186);
  assert.equal(tampered1186.valid, false);
  assert.equal(tampered1186.brokenAtEpoch, 1186);
  assert.equal(tampered1186.expectedParentHash, 'sha256:b1581f4cb269d4ae');
  assert.match(tampered1186.observedParentHash ?? '', /^sha256:tampered_1186_/);

  const tampered1189 = verifyReceiptLineage(DISCOVERY_RECEIPTS, 1189);
  assert.equal(tampered1189.valid, false);
  assert.equal(tampered1189.brokenAtEpoch, 1189);
  assert.equal(tampered1189.expectedParentHash, 'sha256:c8a2db3efc2110f7');
  assert.match(tampered1189.observedParentHash ?? '', /^sha256:tampered_1189_/);
});

test('every receipt includes 3 escalating debate rounds, 3 falsification guards, and 10 audit trail entries', () => {
  for (const rcpt of DISCOVERY_RECEIPTS) {
    assert.equal(rcpt.debateRounds.length, 3);
    assert.equal(rcpt.debateRounds[0].agreedYet, false);
    assert.equal(rcpt.debateRounds[1].agreedYet, false);
    assert.equal(rcpt.debateRounds[2].agreedYet, true);
    assert.equal(rcpt.falsificationGuards.length, 3);
    assert.equal(rcpt.auditTrail.length, 10);
    assert.ok(rcpt.tippingExplosion.peakPressureBar > rcpt.tippingExplosion.tippingMarkBar);
  }
});

test('Veklom Flight Briefing preserves exact arithmetic invariants and zero treasury loss', () => {
  const check = verifyFlightBriefingInvariants(VEKLOM_FLIGHT_BRIEFING);
  assert.equal(check.valid, true);
  assert.equal(check.spendMathBalanced, true);
  assert.equal(check.zeroNetLoss, true);
  assert.equal(check.zeroDeltaC, true);
  assert.equal(check.utilizationPct, 28.4);
  assert.equal(VEKLOM_FLIGHT_BRIEFING.capitalProtectedUsdc, 20450000);
  assert.equal(VEKLOM_FLIGHT_BRIEFING.revertedExploitsCount, 2);
  assert.equal(VEKLOM_FLIGHT_BRIEFING.ensDomain, 'veklom.base.eth');
  assert.equal(VEKLOM_FLIGHT_BRIEFING.chainId, 8453);
});
