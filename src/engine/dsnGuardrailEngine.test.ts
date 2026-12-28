import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCTION_PROOF_MATRIX,
  validateCustomerDsn,
} from './dsnGuardrailEngine';

test('validateCustomerDsn redacts passwords, requires TLS on remote hosts, and blocks metadata SSRF', () => {
  const noTls = validateCustomerDsn({
    dsn: 'postgresql://appuser:SuperSecretPass99@db.ca-central-1.veklom.ca:5432/ledger',
    requireCanadianResidency: true,
  });
  assert.equal(noTls.approved, false);
  assert.equal(noTls.verdict, 'REJECTED_FAIL_CLOSED');
  assert.equal(noTls.redactedDsn.includes('SuperSecretPass99'), false);
  assert.equal(noTls.redactedDsn.includes('***'), true);

  const ssrf = validateCustomerDsn({
    dsn: 'postgresql://admin:pw@169.254.169.254:5432/meta?sslmode=verify-full',
    requireCanadianResidency: false,
  });
  assert.equal(ssrf.approved, false);
  assert.ok(ssrf.checks.some((c) => c.id === 'dsn-ssrf' && c.status === 'FAIL'));
});

test('validateCustomerDsn enforces Canadian residency & Law 25 TIA gate and approves hardened Canadian TLS DSNs', () => {
  const usBlocked = validateCustomerDsn({
    dsn: 'postgresql://svc:secret@prod.us-east-1.rds.amazonaws.com:5432/customers?sslmode=verify-full',
    requireCanadianResidency: true,
  });
  assert.equal(usBlocked.approved, false);
  assert.equal(usBlocked.detectedJurisdiction, 'FOREIGN_OR_US_CLOUD');

  const caApproved = validateCustomerDsn({
    dsn: 'postgresql://svc:secret@pg-montreal.ca-central-1.veklom.ca:5432/customers?sslmode=verify-full',
    requireCanadianResidency: true,
  });
  assert.equal(caApproved.approved, true);
  assert.equal(caApproved.verdict, 'APPROVED_FOR_SOVEREIGN_BRIDGE');
  assert.equal(caApproved.tlsEnforced, true);
  assert.equal(caApproved.redactedDsn.includes('secret'), false);

  const usWithTia = validateCustomerDsn({
    dsn: 'postgresql://svc:secret@prod.us-east-1.rds.amazonaws.com:5432/customers?sslmode=verify-full',
    requireCanadianResidency: true,
    tiaArtifactSha256: 'b'.repeat(64),
  });
  assert.equal(usWithTia.approved, true);
  assert.ok(PRODUCTION_PROOF_MATRIX.length >= 8);
});
