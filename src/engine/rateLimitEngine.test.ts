import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INPUT_FIELD_LIMITS,
  isSovereignCanadianZone,
  ROUTE_RATE_POLICIES,
  SlidingWindowRateLimiter,
  validateStringLength,
} from './rateLimitEngine';

test('SlidingWindowRateLimiter enforces exact RPM cap, emits Retry-After, and recovers after window expiry', () => {
  const limiter = new SlidingWindowRateLimiter(100);
  const t0 = 1_700_000_000_000;

  // 3 requests allowed in a 3-req / 60s window
  assert.equal(limiter.check('client-a:/v1/test', 3, 60_000, t0).allowed, true);
  assert.equal(limiter.check('client-a:/v1/test', 3, 60_000, t0 + 100).remaining, 1);
  assert.equal(limiter.check('client-a:/v1/test', 3, 60_000, t0 + 200).remaining, 0);

  // 4th request inside window MUST be rejected (429)
  const blocked = limiter.check('client-a:/v1/test', 3, 60_000, t0 + 300);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSec >= 59);

  // Separate client key is unaffected
  assert.equal(limiter.check('client-b:/v1/test', 3, 60_000, t0 + 300).allowed, true);

  // After 60s window slides past t0, client-a recovers cleanly
  const recovered = limiter.check('client-a:/v1/test', 3, 60_000, t0 + 60_001);
  assert.equal(recovered.allowed, true);
});

test('Canadian sovereign zone allowlist accepts Canadian IXPs and rejects non-Canadian regions fail-closed', () => {
  assert.equal(isSovereignCanadianZone('ca-yul-02'), true);
  assert.equal(isSovereignCanadianZone('ca-yyz-01'), true);
  assert.equal(isSovereignCanadianZone('ca-yvr-03'), true);
  assert.equal(isSovereignCanadianZone('ca-central-1'), true);
  assert.equal(isSovereignCanadianZone('us-east-1'), false);
  assert.equal(isSovereignCanadianZone('eu-west-1'), false);
  assert.equal(isSovereignCanadianZone(''), false);
  assert.equal(isSovereignCanadianZone(null), false);
});

test('Input length guard rejects oversized strings and route rate policies cover all critical /v1 routes', () => {
  const okRes = validateStringLength('SELECT * FROM customers;', INPUT_FIELD_LIMITS.maxSqlChars, 'sql');
  assert.equal(okRes.ok, true);

  const oversized = validateStringLength('A'.repeat(INPUT_FIELD_LIMITS.maxSqlChars + 1), INPUT_FIELD_LIMITS.maxSqlChars, 'sql');
  assert.equal(oversized.ok, false);

  assert.ok(ROUTE_RATE_POLICIES.length >= 12);
  assert.ok(ROUTE_RATE_POLICIES.some((p) => p.routePattern === 'POST /v1/falsification/run' && p.limitRpm === 20));
});
