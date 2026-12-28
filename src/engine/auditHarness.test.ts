import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AuditHarness,
  NinePointAuditHarness,
  type Law25ComplianceExportRequest,
} from './auditHarness';

describe('NinePointAuditHarness — SHA-256 Integrity Checks (Real Web Crypto)', () => {
  const harness = new NinePointAuditHarness();

  it('computes the exact NIST FIPS 180-4 SHA-256 test vector for "abc"', async () => {
    const digest = await harness.computeSha256Hex('abc');
    assert.equal(
      digest,
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  it('produces identical SHA-256 digests regardless of JSON object key insertion order (RFC 8785 JCS)', async () => {
    const a = await harness.computeSha256Hex({ z: 1, a: { d: true, b: 'ok' } });
    const b = await harness.computeSha256Hex({ a: { b: 'ok', d: true }, z: 1 });
    assert.equal(a, b);
    assert.equal(a.length, 64);
  });

  it('verifies matching artifacts and builds a deterministic Merkle root, then fails closed on 1-byte tamper', async () => {
    const contentA = 'VEKLOM-EVIDENCE-PAYLOAD-ALPHA';
    const contentB = { gate: 'SEC-WEB3.1', outcome: 'verified', up: true, uv: true };
    const expectedA = await harness.computeSha256Hex(contentA);
    const expectedB = await harness.computeSha256Hex(contentB);

    const cleanResult = await harness.verifySha256Integrity([
      { id: 'evidence/alpha.txt', content: contentA, expectedSha256: expectedA },
      { id: 'evidence/beta.json', content: contentB, expectedSha256: expectedB },
    ]);

    assert.equal(cleanResult.passed, true);
    assert.equal(cleanResult.verifiedCount, 2);
    assert.equal(cleanResult.failedCount, 0);
    assert.match(cleanResult.merkleRootSha256, /^[0-9a-f]{64}$/);
    assert.match(cleanResult.bundleDigestSha256, /^[0-9a-f]{64}$/);

    // 1-byte tamper on contentA must fail closed
    const tamperedResult = await harness.verifySha256Integrity([
      { id: 'evidence/alpha.txt', content: 'VEKLOM-EVIDENCE-PAYLOAD-ALPHB', expectedSha256: expectedA },
      { id: 'evidence/beta.json', content: contentB, expectedSha256: expectedB },
    ]);

    assert.equal(tamperedResult.passed, false);
    assert.equal(tamperedResult.failedCount, 1);
    assert.equal(tamperedResult.entries[0].status, 'FAIL_CLOSED_MISMATCH');
  });

  it('rejects empty 0-byte artifacts fail-closed', async () => {
    const emptyResult = await harness.verifySha256Integrity([
      { id: 'evidence/empty.bin', content: new Uint8Array(0) },
    ]);
    assert.equal(emptyResult.passed, false);
    assert.equal(emptyResult.entries[0].status, 'FAIL_CLOSED_EMPTY');
  });
});

describe('NinePointAuditHarness — Quebec Law 25 Sovereign Compliance Exports', () => {
  const harness = new AuditHarness();

  it('rejects non-Canadian sovereign zones fail-closed (e.g. us-east-1)', async () => {
    const invalidReq: Law25ComplianceExportRequest = {
      organizationName: 'Sovereign Health QC',
      privacyOfficerContact: 'dpo@sovereignhealth.ca',
      sovereignZone: 'us-east-1',
      assessmentScope: 'Clinical AI triage audit',
      records: [],
    };

    await assert.rejects(
      () => harness.exportLaw25Compliance(invalidReq),
      /LAW25_SOVEREIGN_ZONE_DENIED/
    );
  });

  it('tokenizes Quebec RAMQ (male & female +50) and valid Luhn SIN so zero plaintext PII appears in JSON or Markdown exports', async () => {
    const rawMaleRamq = 'TREM85041201';
    const rawFemaleRamq = 'LAPI88561502';
    const rawLuhnSin = '046-454-286';

    const pkg = await harness.exportLaw25Compliance({
      organizationName: 'Centre Hospitalier Souverain QC',
      privacyOfficerContact: 'privacy@chs-qc.ca',
      sovereignZone: 'ca-yul-02',
      assessmentScope: 'Law 25 PIA & Bilingual PII Redaction Verification',
      exportedAtIso: '2026-11-24T12:00:00.000Z',
      records: [
        {
          recordId: 'REC-001',
          category: 'PIA_ASSESSMENT',
          actorRole: 'privacy_officer',
          payloadText: `Dossier RAMQ ${rawMaleRamq} et patiente assurance maladie ${rawFemaleRamq}.`,
        },
        {
          recordId: 'REC-002',
          category: 'INCIDENT_REGISTER',
          actorRole: 'security_auditor',
          payloadText: `Blocked egress containing NAS/SIN ${rawLuhnSin} at Montreal IXP.`,
        },
      ],
    });

    assert.equal(pkg.sovereignZone, 'ca-yul-02');
    assert.equal(pkg.retentionPolicy.retentionYears, 5);
    assert.equal(pkg.retentionPolicy.wormLocked, true);
    assert.equal(pkg.retentionPolicy.retainUntilIso, '2031-11-24T12:00:00.000Z');
    assert.equal(pkg.piiGovernance.zeroPlaintextPiiEnforced, true);
    assert.equal(pkg.piiGovernance.ramqTokensRedacted, 2);
    assert.equal(pkg.piiGovernance.sinTokensRedacted, 1);
    assert.equal(pkg.piiGovernance.totalPiiTokensRedacted, 3);
    assert.match(pkg.piaDigestSha256, /^[0-9a-f]{64}$/);
    assert.match(pkg.packageSha256, /^[0-9a-f]{64}$/);

    // Zero plaintext PII may survive anywhere in serialized JSON or Markdown exports
    for (const secret of [rawMaleRamq, rawFemaleRamq, rawLuhnSin]) {
      assert.equal(pkg.jsonExport.includes(secret), false, `Plaintext PII leaked in JSON: ${secret}`);
      assert.equal(
        pkg.markdownExport.includes(secret),
        false,
        `Plaintext PII leaked in Markdown: ${secret}`
      );
    }
  });
});

describe('NinePointAuditHarness — 9-Point Audit & Cryptographically Signed Production Summaries', () => {
  const harness = new NinePointAuditHarness({ defaultIssuer: 'veklom-prod-auditor' });

  it('runs the full 9-point evidence & adversarial falsification harness and signs with ECDSA-P256-SHA256', async () => {
    const signed = await harness.generateSignedAuditSummary({
      law25Request: {
        organizationName: 'Veklom Enterprise Pilot',
        privacyOfficerContact: 'dpo@veklom.ca',
        sovereignZone: 'ca-yyz-01',
        assessmentScope: 'Production release 9-point compliance audit',
        records: [
          {
            recordId: 'LAW25-1',
            category: 'ACCESS_AUDIT',
            actorRole: 'ciso',
            payloadText: 'Verified RAMQ BOUD90112203 masked prior to ledger commit.',
          },
        ],
      },
      signing: {
        algorithm: 'ECDSA-P256-SHA256',
      },
    });

    assert.equal(signed.auditReport.overallVerdict, 'PASSED_SOFTWARE_HARDENED_HARDWARE_DISCLOSED');
    assert.equal(signed.auditReport.exitCode, 0);
    assert.equal(signed.auditReport.ninePointEvidence.passedCount, 9);
    assert.equal(signed.auditReport.ninePointEvidence.totalCount, 9);
    assert.equal(signed.auditReport.adversarialFalsification.gatesFailed, 0);
    assert.ok(signed.auditReport.hardwareBoundaryDisclosures.length >= 2);
    assert.equal(signed.payload.law25Compliance.included, true);
    assert.equal(signed.payload.law25Compliance.totalPiiTokensRedacted, 1);
    assert.equal(signed.signature.algorithm, 'ECDSA-P256-SHA256');
    assert.ok(signed.signature.publicKeyJwk);

    // Independent cryptographic verification must pass
    const verification = await NinePointAuditHarness.verifySignedAuditSummary(signed);
    assert.equal(verification.valid, true);
    assert.equal(verification.digestMatches, true);
    assert.equal(verification.signatureValid, true);

    // Any 1-field tamper to the signed payload must fail closed
    const tamperedSummary = {
      ...signed,
      payload: {
        ...signed.payload,
        ninePointPassedCount: 8,
      },
    };
    const tamperedVerification = await NinePointAuditHarness.verifySignedAuditSummary(
      tamperedSummary
    );
    assert.equal(tamperedVerification.valid, false);
    assert.equal(tamperedVerification.digestMatches, false);
  });

  it('supports HMAC-SHA256 signing with caller-supplied 256-bit key and rejects weak keys or wrong verifier secrets', async () => {
    // Reject weak secret (< 32 bytes) fail-closed
    await assert.rejects(
      () =>
        harness.generateSignedAuditSummary({
          signing: { algorithm: 'HMAC-SHA256', hmacSecret: 'too-short' },
        }),
      /minimum required is 32 bytes/
    );

    const testSecret = 'ephemeral-test-only-hmac-key-0123456789abcdef-not-a-prod-secret';
    const wrongSecret = 'different-test-only-hmac-key-fedcba9876543210-not-a-prod-secret';

    const signed = await harness.generateSignedAuditSummary({
      signing: {
        algorithm: 'HMAC-SHA256',
        hmacSecret: testSecret,
        keyId: 'kms-test-key-01',
      },
    });

    assert.equal(signed.signature.algorithm, 'HMAC-SHA256');
    assert.equal(signed.signature.keyId, 'kms-test-key-01');

    const validCheck = await NinePointAuditHarness.verifySignedAuditSummary(signed, testSecret);
    assert.equal(validCheck.valid, true);
    assert.equal(validCheck.signatureValid, true);

    const wrongKeyCheck = await NinePointAuditHarness.verifySignedAuditSummary(signed, wrongSecret);
    assert.equal(wrongKeyCheck.valid, false);
    assert.equal(wrongKeyCheck.signatureValid, false);

    const missingKeyCheck = await NinePointAuditHarness.verifySignedAuditSummary(signed);
    assert.equal(missingKeyCheck.valid, false);
    assert.match(missingKeyCheck.failureReason ?? '', /FAIL_CLOSED_KEY_REQUIRED/);
  });

  it('fails closed when any of the 9 evidence assertions has a tampered or missing artifact', async () => {
    const report = await harness.runNinePointAudit({
      assertionFaults: { 'SEC-WEB3.1': 'tampered' },
    });
    assert.equal(report.overallVerdict, 'FAIL_CLOSED_DEFECTS_DETECTED');
    assert.equal(report.exitCode, 1);
    assert.equal(report.ninePointEvidence.passedCount, 8);
    assert.deepEqual(report.ninePointEvidence.failedAssertionIds, ['SEC-WEB3.1']);
  });
});
