import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialMiniMarkets,
  createMiniMarketEntry,
  evaluateLockerPhycerChain,
  evaluateX402Precheck,
  NEXUS_DEPLOYMENT_META,
} from './nexusDiscoveryLockerEngine';

test('NEXUS_DEPLOYMENT_META pins the exact Vercel deployment URL and main@e0930d9 commit', () => {
  assert.equal(NEXUS_DEPLOYMENT_META.url, 'https://anthony-millwater-property.vercel.app/');
  assert.equal(NEXUS_DEPLOYMENT_META.branch, 'main');
  assert.equal(NEXUS_DEPLOYMENT_META.commitSha, 'e0930d9');
  assert.equal(NEXUS_DEPLOYMENT_META.commitMessage, 'feat: integrate discovery and locker subsystems');
});

test('evaluateX402Precheck enforces HTTP 402 unpaid challenge, $50 cap, 5m TTL, and txHash replay denial', () => {
  const seen = new Set<string>();
  const now = 1_764_160_000_000;

  // 1. Unpaid probe returns HTTP 402 with zero consequence
  const unpaid = evaluateX402Precheck(
    {
      routePath: '/v1/nexus/markets/law25-blind-eval',
      amountUsdc: 0.01,
      spendCapUsdc: 50,
      authorityGranted: true,
      authorityIssuedAtMs: now - 10_000,
    },
    seen,
    now
  );
  assert.equal(unpaid.httpStatus, 402);
  assert.equal(unpaid.code, 'HTTP_402_PAYMENT_REQUIRED');
  assert.equal(unpaid.consequenceDeltaUsdc, 0);
  assert.equal(unpaid.accepts?.[0]?.scheme, 'exact');
  assert.equal(unpaid.accepts?.[0]?.extra.protocol, 'veklom-nexus-vnp');

  // 1b. Vault Frozen kill switch blocks settlement fail-closed with 403 (ΔC = 0)
  const frozen = evaluateX402Precheck(
    {
      routePath: '/v1/nexus/markets/law25-blind-eval',
      amountUsdc: 0.01,
      spendCapUsdc: 50,
      authorityGranted: true,
      authorityIssuedAtMs: now - 10_000,
      vaultFrozen: true,
      txHash: '0x99998888777766665555444433332222',
    },
    seen,
    now
  );
  assert.equal(frozen.httpStatus, 403);
  assert.equal(frozen.code, 'DENY_VAULT_FROZEN');
  assert.equal(frozen.consequenceDeltaUsdc, 0);

  // 2. Overspend above Lock VNP $50 cap fails closed with 403
  const overspend = evaluateX402Precheck(
    {
      routePath: '/v1/nexus/markets/law25-blind-eval',
      amountUsdc: 55,
      spendCapUsdc: 50,
      authorityGranted: true,
      authorityIssuedAtMs: now - 10_000,
      txHash: '0x11112222333344445555666677778888',
    },
    seen,
    now
  );
  assert.equal(overspend.httpStatus, 403);
  assert.equal(overspend.code, 'DENY_SPEND_CAP_EXCEEDED');

  // 3. Valid txHash within 5m TTL settles cleanly
  const validTx = '0xabcdef1234567890abcdef1234567890';
  const settled = evaluateX402Precheck(
    {
      routePath: '/v1/nexus/markets/law25-blind-eval',
      amountUsdc: 0.01,
      spendCapUsdc: 50,
      authorityGranted: true,
      authorityIssuedAtMs: now - 30_000,
      txHash: validTx,
    },
    seen,
    now
  );
  assert.equal(settled.httpStatus, 200);
  assert.equal(settled.settled, true);
  seen.add(validTx.toLowerCase());

  // 4. Replaying identical txHash fails closed with 409 DENY_TX_HASH_REPLAY
  const replay = evaluateX402Precheck(
    {
      routePath: '/v1/nexus/markets/law25-blind-eval',
      amountUsdc: 0.01,
      spendCapUsdc: 50,
      authorityGranted: true,
      authorityIssuedAtMs: now - 25_000,
      txHash: validTx,
    },
    seen,
    now
  );
  assert.equal(replay.httpStatus, 409);
  assert.equal(replay.code, 'DENY_TX_HASH_REPLAY');
  assert.equal(replay.consequenceDeltaUsdc, 0);
});

test('evaluateLockerPhycerChain enforces strict 6-of-6 truth boundary before leaving NOT_VERIFIED', () => {
  const partial = evaluateLockerPhycerChain({
    discoverySpecsLive: true,
    lockVnpCapArmed: true,
    agreementsAccepted: true,
    outboxCanaryDelivered: true,
    p0CellTraceRecorded: true,
    externalLocker8092Attested: false,
  });
  assert.equal(partial.passedLinks, 5);
  assert.equal(partial.totalLinks, 6);
  assert.equal(partial.verifiedRuntimeState, 'NOT_VERIFIED');

  const full = evaluateLockerPhycerChain({
    discoverySpecsLive: true,
    lockVnpCapArmed: true,
    agreementsAccepted: true,
    outboxCanaryDelivered: true,
    p0CellTraceRecorded: true,
    externalLocker8092Attested: true,
  });
  assert.equal(full.passedLinks, 6);
  assert.equal(full.verifiedRuntimeState, 'VERIFIED');
});

test('createMiniMarketEntry validates price floor and creates x402 route cleanly', () => {
  const initial = createInitialMiniMarkets();
  assert.equal(initial.length, 2);

  const badPrice = createMiniMarketEntry({
    name: 'Too Cheap',
    routeSlug: 'too-cheap',
    priceUsdc: 0.001,
    category: 'compute',
    sovereignZone: 'ca-yul-02',
    description: 'Invalid price',
  });
  assert.equal(badPrice.ok, false);

  const created = createMiniMarketEntry({
    name: 'Quebec TIA Evidence Pack',
    routeSlug: 'quebec-tia-pack',
    priceUsdc: 0.05,
    category: 'compliance',
    sovereignZone: 'ca-yul-02',
    description: 'Signed Law 25 Section 17 evidence bundle.',
  });
  assert.equal(created.ok, true);
  if (created.ok) {
    assert.equal(created.market.routePath, '/v1/nexus/markets/quebec-tia-pack');
    assert.equal(created.market.priceUsdc, 0.05);
  }
});
