import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  FairUsageQuotaMeter,
  mintSkiesLicenseKey,
  verifySkiesLicenseKey,
  verifyStripeWebhookSignature,
} from './billingEngine.js';

test('mintSkiesLicenseKey and verifySkiesLicenseKey enforce HMAC integrity and expiry', () => {
  const now = Date.now();
  const key = mintSkiesLicenseKey({
    sub: 'buyer@enterprise.ca',
    tier: 'pro',
    issuedAt: now,
    expiresAt: now + 60_000,
    stripeSessionId: 'cs_test_123',
  });

  assert.ok(key.startsWith('vk_skies_pro_'));
  const ok = verifySkiesLicenseKey(key, now + 1000);
  assert.equal(ok.valid, true);
  assert.equal(ok.payload?.tier, 'pro');
  assert.equal(ok.payload?.sub, 'buyer@enterprise.ca');

  // Tampered signature must fail closed
  const tampered = `${key.slice(0, -4)}AAAA`;
  assert.equal(verifySkiesLicenseKey(tampered, now + 1000).valid, false);

  // Expired token must fail closed
  const expired = verifySkiesLicenseKey(key, now + 120_000);
  assert.equal(expired.valid, false);
  assert.equal(expired.reason, 'TOKEN_EXPIRED');
});

test('verifyStripeWebhookSignature validates HMAC-SHA256 and 5-minute replay window', () => {
  const secret = 'whsec_test_skies_veklom_123456';
  const rawBody = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });
  const ts = 1_765_000_000;
  const sig = crypto.createHmac('sha256', secret).update(`${ts}.${rawBody}`, 'utf8').digest('hex');
  const header = `t=${ts},v1=${sig}`;

  assert.equal(verifyStripeWebhookSignature(rawBody, header, secret, ts + 30).valid, true);
  assert.equal(verifyStripeWebhookSignature(rawBody, header, secret, ts + 600).reason, 'TIMESTAMP_OUT_OF_TOLERANCE');
  assert.equal(verifyStripeWebhookSignature(`${rawBody} `, header, secret, ts + 30).reason, 'SIGNATURE_MISMATCH');
});

test('FairUsageQuotaMeter enforces free daily cap and unlocks pro tier', () => {
  const meter = new FairUsageQuotaMeter(2, 5000, 100000);
  const d1 = meter.consume('192.0.2.10', 'free');
  const d2 = meter.consume('192.0.2.10', 'free');
  const d3 = meter.consume('192.0.2.10', 'free');

  assert.equal(d1.allowed, true);
  assert.equal(d1.remaining, 1);
  assert.equal(d2.allowed, true);
  assert.equal(d2.remaining, 0);
  assert.equal(d3.allowed, false);
  assert.equal(d3.remaining, 0);

  const pro = meter.consume('192.0.2.10', 'pro');
  assert.equal(pro.allowed, true);
  assert.equal(pro.limit, 5000);
});
