import test from 'node:test';
import assert from 'node:assert/strict';
import { assertColdKeyPolicy, signWithDevSoftwareColdKey } from './coldKeyGate';

test('DevSoftwareColdKey signs via Web Crypto ECDSA P-256 and passes dev-any while failing closed under roaming-only AAL3', async () => {
  const assertion = await signWithDevSoftwareColdKey('vchip-route-001');
  assert.equal(assertion.assurance, 'dev-software');
  assert.equal(assertion.userPresent, true);
  assert.equal(assertion.userVerified, true);
  assert.ok(assertion.signatureHex.length >= 24);

  const devCheck = assertColdKeyPolicy(assertion, 'dev-any');
  assert.equal(devCheck.allowed, true);
  assert.equal(devCheck.up, true);
  assert.equal(devCheck.uv, true);

  const strictCheck = assertColdKeyPolicy(assertion, 'roaming-only');
  assert.equal(strictCheck.allowed, false);
  assert.ok(strictCheck.reason.includes('roaming-fido2-aal3'));
});

test('assertColdKeyPolicy fails closed whenever UP or UV is false even on roaming-fido2-aal3', () => {
  const noUv = assertColdKeyPolicy(
    {
      credentialId: 'yubi-c-nfc-01',
      challenge: 'c1',
      assurance: 'roaming-fido2-aal3',
      userPresent: true,
      userVerified: false,
      signatureHex: 'deadbeef',
      issuedAt: new Date().toISOString(),
    },
    'roaming-only'
  );
  assert.equal(noUv.allowed, false);
  assert.equal(noUv.uv, false);

  const validAal3 = assertColdKeyPolicy(
    {
      credentialId: 'yubi-c-nfc-01',
      challenge: 'c2',
      assurance: 'roaming-fido2-aal3',
      userPresent: true,
      userVerified: true,
      signatureHex: 'deadbeef',
      issuedAt: new Date().toISOString(),
    },
    'roaming-only'
  );
  assert.equal(validAal3.allowed, true);
  assert.equal(validAal3.assurance, 'roaming-fido2-aal3');
});
