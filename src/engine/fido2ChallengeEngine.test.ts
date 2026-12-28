import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign as cryptoSign } from 'node:crypto';
import { Fido2ChallengeVerifier } from './fido2ChallengeEngine';

test('Fido2ChallengeVerifier verifies real Ed25519 signature, increments monotonic counter, and blocks replay', () => {
  const verifier = new Fido2ChallengeVerifier(60_000);
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ format: 'pem', type: 'spki' }).toString();

  const ch = verifier.issueChallenge('SEAL_PROD_EPOCH', 1_000_000);
  assert.equal(ch.monotonicCounterBefore, 1);

  const payload = Buffer.from(
    `${ch.challengeId}:${ch.challengeBase64Url}:${ch.actionScope}:${ch.monotonicCounterBefore}`,
    'utf8'
  );
  const sig = cryptoSign(null, payload, privateKey).toString('base64url');

  const okRes = verifier.verifySoftwareEd25519Witness(
    { challengeId: ch.challengeId, signatureBase64Url: sig, publicKeyPem },
    1_005_000
  );
  assert.equal(okRes.verified, true);
  assert.equal(okRes.status, 'VERIFIED_SOFTWARE_ED25519_WITNESS');
  assert.equal(okRes.attestationLevel, 'SOFTWARE_ED25519_WITNESS (NOT_PHYSICAL_AAL3)');
  assert.equal(okRes.monotonicCommitCounter, 2);

  // Replaying the exact same challenge MUST fail closed
  const replayRes = verifier.verifySoftwareEd25519Witness(
    { challengeId: ch.challengeId, signatureBase64Url: sig, publicKeyPem },
    1_006_000
  );
  assert.equal(replayRes.verified, false);
  assert.equal(replayRes.status, 'CHALLENGE_REPLAY_BLOCKED');
  assert.equal(replayRes.monotonicCommitCounter, 2);
});

test('Fido2ChallengeVerifier rejects expired challenges and validates WebAuthn clientDataJSON + UP flag', () => {
  const verifier = new Fido2ChallengeVerifier(5_000);
  const expiredCh = verifier.issueChallenge('EXPIRE_TEST', 10_000);
  const expiredRes = verifier.verifySoftwareEd25519Witness(
    { challengeId: expiredCh.challengeId, useServerWitnessSelfTest: true },
    20_000
  );
  assert.equal(expiredRes.verified, false);
  assert.equal(expiredRes.status, 'CHALLENGE_EXPIRED');

  // Valid WebAuthn assertion binding
  const webCh = verifier.issueChallenge('WEBAUTHN_HARDWARE_COMMIT', 30_000);
  const clientDataJSON = Buffer.from(
    JSON.stringify({
      type: 'webauthn.create',
      challenge: webCh.challengeBase64Url,
      origin: 'https://api.veklom.ca',
    }),
    'utf8'
  ).toString('base64url');
  const authData = Buffer.alloc(37);
  authData[32] = 0x05; // UP (0x01) + UV (0x04)

  const webRes = verifier.verifyWebAuthnAssertion(
    {
      challengeId: webCh.challengeId,
      clientDataJSONBase64Url: clientDataJSON,
      authenticatorDataBase64Url: authData.toString('base64url'),
      credentialId: 'cred_demo_yubikey_01',
    },
    31_000
  );
  assert.equal(webRes.verified, true);
  assert.equal(webRes.status, 'VERIFIED_WEBAUTHN_HARDWARE');
  assert.equal(webRes.attestationLevel, 'WEBAUTHN_BROWSER_AUTHENTICATOR');
  assert.equal(webRes.monotonicCommitCounter, 2);
});
