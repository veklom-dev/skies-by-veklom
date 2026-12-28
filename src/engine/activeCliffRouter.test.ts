import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ActiveCliffRouter } from './activeCliffRouter';

describe('Active Cliff-Hunting Workload Router', () => {
  it('routes small payloads to free zero-config ollama-local by default', () => {
    const router = new ActiveCliffRouter();
    const rec = router.recommendRoute({ payloadMb: 12 });
    assert.equal(rec.recommendedTier, 'ollama-local');
    assert.equal(rec.estimatedCostUsd, 0);
    assert.equal(rec.avoidedCliff, false);
  });

  it('learns a failure cliff on ollama-local and proactively routes around it', () => {
    const router = new ActiveCliffRouter();
    router.recordObservation({
      tier: 'ollama-local',
      payloadMb: 30,
      latencyMs: 3200,
      estimatedCostUsd: 0,
      failed: true,
    });
    const rec = router.recommendRoute({ payloadMb: 28 });
    assert.equal(rec.recommendedTier, 'private-vault');
    assert.equal(rec.avoidedCliff, true);
  });

  it('respects privateOnly mode and never bursts to cloud-burst', () => {
    const router = new ActiveCliffRouter();
    const rec = router.recommendRoute({ payloadMb: 1024, privateOnly: true });
    assert.equal(rec.recommendedTier, 'private-vault');
  });
});
