import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ALERT_RULES,
  DEFAULT_DROPPER_CONFIG,
  NOV23_REDIS_LOCK_TRACE,
  SEC_SANDBOX_5_RECORD,
  aggregateDroppedPackets,
  canonicalizeJsonRfc8785,
  computeModeCrossoverEconomics,
  computeRedisBaselineStats,
  evaluateLatencyAlertRule,
  evaluatePacketWithDropper,
  filterDroppedPackets,
  generateSeedDroppedPackets,
  generateSeedLatencySeries,
  parseLoadTestJsonLog,
  transitionSwitchboardState,
  type RingBufferSlot,
  type SovereignSwitchboardState,
} from './telemetryLogic';

test('Redis Nov 23 lock trace accurately identifies 0.725 ms baseline and 17.66x outlier', () => {
  const stats = computeRedisBaselineStats(NOV23_REDIS_LOCK_TRACE);
  assert.equal(stats.totalEvents, 5);
  assert.equal(stats.nonOutlierMeanMs, 0.725);
  assert.equal(stats.outlierEvent?.key, 'lock:inventory_sku_993');
  assert.equal(stats.outlierMultiplier, 17.66);
  assert.deepEqual(stats.statusCounts, { success: 3, failed: 1, released: 1 });
});

test('Priority-Weighted Dropper drops sub-0.8mm deadband ambient vibrations', () => {
  const outcome = evaluatePacketWithDropper(
    {
      id: 'p1',
      nodeId: 'torix-ca-01',
      timestampMs: 1000,
      lastPosMm: 10.0,
      currentPosMm: 10.42,
      predictedPosMm: 10.3,
      timeSinceLastSyncMs: 16,
      isImpulse: false,
      lossRoll: 99,
    },
    [],
    { ...DEFAULT_DROPPER_CONFIG, simulatedPacketLossPct: 0 },
  );

  assert.equal(outcome.accepted, false);
  assert.equal(outcome.droppedEvent?.reason, 'deadband');
  assert.equal(outcome.nextBuffer.length, 0);
});

test('Priority-Weighted Dropper enforces >15mm drift reset bypass and clears stale ring buffer', () => {
  const existingBuffer: RingBufferSlot[] = Array.from({ length: 10 }, (_, idx) => ({
    packetId: `old-${idx}`,
    energyMm: 1.5,
    isImpulse: false,
    nodeId: 'torix-ca-01',
  }));

  const outcome = evaluatePacketWithDropper(
    {
      id: 'p-reset',
      nodeId: 'qix-ca-02',
      timestampMs: 2000,
      lastPosMm: 0,
      currentPosMm: 22.5,
      predictedPosMm: 2.0,
      timeSinceLastSyncMs: 50,
      isImpulse: false,
      lossRoll: 99,
    },
    existingBuffer,
    { ...DEFAULT_DROPPER_CONFIG, simulatedPacketLossPct: 0 },
  );

  assert.equal(outcome.accepted, true);
  assert.equal(outcome.driftResetTriggered, true);
  assert.equal(outcome.nextBuffer.length, 1);
  assert.equal(outcome.nextBuffer[0].packetId, 'p-reset');
});

test('Priority-Weighted Dropper evicts lowest-energy non-impulse when 24-slot buffer is full', () => {
  const fullBuffer: RingBufferSlot[] = Array.from({ length: 24 }, (_, idx) => ({
    packetId: `slot-${idx}`,
    energyMm: idx === 5 ? 0.85 : 3.0 + idx * 0.1,
    isImpulse: idx < 4,
    nodeId: 'torix-ca-01',
  }));

  const outcome = evaluatePacketWithDropper(
    {
      id: 'p-impulse',
      nodeId: 'qix-ca-02',
      timestampMs: 3000,
      lastPosMm: 0,
      currentPosMm: 6.4,
      predictedPosMm: 4.1,
      timeSinceLastSyncMs: 16,
      isImpulse: true,
      lossRoll: 99,
    },
    fullBuffer,
    { ...DEFAULT_DROPPER_CONFIG, simulatedPacketLossPct: 0 },
  );

  assert.equal(outcome.accepted, true);
  assert.equal(outcome.evictedEvent?.reason, 'buffer_full');
  assert.equal(outcome.evictedEvent?.packetId, 'slot-5');
  assert.equal(outcome.nextBuffer.length, 24);
});

test('Latency alert evaluator triggers only when sustained > 5 minutes above 10% threshold', () => {
  const nowMs = Date.UTC(2026, 10, 24, 12, 0, 0);
  const rule = DEFAULT_ALERT_RULES[0]; // baseline 0.73ms, +10% => 0.803ms, >= 5 min

  const healthySeries = generateSeedLatencySeries(nowMs, 'sharded_atomic_set', false);
  const healthyEval = evaluateLatencyAlertRule(rule, healthySeries);
  assert.equal(healthyEval.triggered, false);

  const breachingSeries = generateSeedLatencySeries(nowMs, 'evalsha_legacy', true);
  const breachEval = evaluateLatencyAlertRule(rule, breachingSeries);
  assert.equal(breachEval.triggered, true);
  assert.ok(breachEval.sustainedMinutes >= 5);
  assert.ok(breachEval.deviationPercent > 10);
  assert.ok(breachEval.subject.includes('Redis Lock Acquisition'));
});

test('Packet filtering and aggregation correctly slice by time range and node', () => {
  const nowMs = Date.UTC(2026, 10, 24, 12, 0, 0);
  const seed = generateSeedDroppedPackets(nowMs, 180);
  const last15m = filterDroppedPackets(seed, { timeRange: '15m', nodeId: 'all', reason: 'all' }, nowMs);
  const last7d = filterDroppedPackets(seed, { timeRange: '7d', nodeId: 'all', reason: 'all' }, nowMs);
  const torixOnly = filterDroppedPackets(
    seed,
    { timeRange: '24h', nodeId: 'torix-ca-01', reason: 'all' },
    nowMs,
  );

  assert.ok(last15m.length > 0 && last15m.length < last7d.length);
  assert.ok(torixOnly.every((p) => p.nodeId === 'torix-ca-01'));

  const agg = aggregateDroppedPackets(last15m, '15m', nowMs, 12);
  const bucketSum = agg.buckets.reduce((sum, b) => sum + b.total, 0);
  assert.equal(bucketSum, agg.totalDropped);
});

test('Sovereign switchboard state transitions preserve ΔC = $0.00 on O(1) key shred', () => {
  const initial: SovereignSwitchboardState = {
    cr0Mode: '0x03',
    cr1FenceLocked: true,
    cr4Epoch: 142,
    cloudOffloadCeilingPct: 45,
    gpuAllocationVgpu: 8,
    privateCpuCores: 64,
    dailyBudgetUsd: 500,
    spend24hUsd: 142.1,
    bucketBStagedKb: 0,
    isolationCellsActive: 4,
    isolationCellsMax: 12,
    unauthorizedDeltaC: 0,
    lastKeyShredCount: 0,
  };

  const staged = transitionSwitchboardState(initial, { type: 'STAGE_BUCKET_B', kb: 64 });
  assert.equal(staged.bucketBStagedKb, 64);
  assert.equal(staged.cr4Epoch, 143);

  const shredded = transitionSwitchboardState(staged, { type: 'KEY_SHRED_WIPE' });
  assert.equal(shredded.bucketBStagedKb, 0);
  assert.equal(shredded.unauthorizedDeltaC, 0);
  assert.equal(shredded.lastKeyShredCount, 1);

  const econLow = computeModeCrossoverEconomics(10);
  assert.equal(econLow.recommendedMode, 'Mode A (Blinded Frontier API)');
  const econHigh = computeModeCrossoverEconomics(60);
  assert.equal(econHigh.recommendedMode, 'Mode B (Confidential TEE)');

  assert.equal(canonicalizeJsonRfc8785({ b: 2, a: 1 }), '{"a":1,"b":2}');
});

test('Python load-test JSON log parser and evidence schema separate presence from outcome', () => {
  const sampleJson = JSON.stringify({
    schema_version: '1.0',
    generated_at_utc: '2026-12-03T15:00:00Z',
    strategy: 'evalsha_legacy',
    total_packets_evaluated: 640,
    simulated_packet_loss_rate: 0.3,
    p99_threshold_ms: 2.0,
    metrics: {
      p50_latency_ms: 0.95,
      p95_latency_ms: 11.9,
      p99_latency_ms: 12.8,
      threshold_breached: true,
    },
    dropped_packets: [
      {
        id: 'py-1',
        packetId: 'PY-00-0001',
        timestampMs: 1796310000000,
        nodeId: 'torix-ca-01',
        reason: 'packet_loss',
        deviationMm: 4.2,
        driftMm: 1.1,
        bufferOccupancy: 24,
        bufferCapacity: 24,
        isImpulse: true,
        detail: 'Python load test transit loss (30% simulated drop)',
      },
    ],
  });

  const parsed = parseLoadTestJsonLog(sampleJson);
  assert.equal(parsed.thresholdBreached, true);
  assert.equal(parsed.p99LatencyMs, 12.8);
  assert.equal(parsed.droppedPackets.length, 1);
  assert.equal(parsed.droppedPackets[0].reason, 'packet_loss');

  // Verify evidence schema never confuses artifact_present with test_passed
  assert.equal(SEC_SANDBOX_5_RECORD.artifact_present, true);
  assert.equal(SEC_SANDBOX_5_RECORD.test_passed, false);
  assert.equal(SEC_SANDBOX_5_RECORD.verification_status, 'NOT_RUN');
  assert.equal(SEC_SANDBOX_5_RECORD.observed_result.outcome, 'NOT_YET_MEASURED');
});

