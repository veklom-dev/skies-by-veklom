import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendQuicRttSample,
  buildJitterSparklineGeometry,
  buildQuicSampleFromHealthSnapshot,
  classifyQuicRttBand,
  computeQuicJitterStats,
  QUIC_JITTER_WINDOW_MS,
  type QuicRttSample,
} from './quicTunnelTelemetryEngine';
import type { LiveServerHealthSnapshot } from './operatorGuidanceEngine';

const baseHealth: LiveServerHealthSnapshot = {
  status: 'online',
  measuredServerMs: 3.4,
  rateLimitRemaining: 118,
  rateLimitLimit: 120,
  devKvmAvailable: false,
  checkedAtIso: '2026-11-26T11:30:00.000Z',
};

test('classifyQuicRttBand enforces Canadian IXP <15ms GREEN, 15-25ms AMBER, >=25ms RED, and OFFLINE', () => {
  assert.equal(classifyQuicRttBand(4.2, 'online').band, 'GREEN');
  assert.equal(classifyQuicRttBand(14.99, 'online').band, 'GREEN');
  assert.equal(classifyQuicRttBand(15.0, 'online').band, 'AMBER');
  assert.equal(classifyQuicRttBand(24.5, 'online').band, 'AMBER');
  assert.equal(classifyQuicRttBand(25.0, 'online').band, 'RED');
  assert.equal(classifyQuicRttBand(8.0, 'degraded').band, 'AMBER');
  assert.equal(classifyQuicRttBand(0, 'offline').band, 'OFFLINE');
});

test('appendQuicRttSample computes inter-sample jitter and prunes samples older than 60 seconds', () => {
  const t0 = 1_764_156_600_000;
  let history: QuicRttSample[] = [];

  history = appendQuicRttSample(
    history,
    buildQuicSampleFromHealthSnapshot(baseHealth, { clientProbeRttMs: 5.0, timestampMs: t0 })
  );
  assert.equal(history.length, 1);
  assert.equal(history[0].jitterMs, 0);
  assert.equal(history[0].tunnelRttMs, 5.0);

  history = appendQuicRttSample(
    history,
    buildQuicSampleFromHealthSnapshot(baseHealth, { clientProbeRttMs: 8.6, timestampMs: t0 + 2_000 })
  );
  assert.equal(history.length, 2);
  assert.equal(history[1].jitterMs, 3.6);

  // Add sample 65 seconds after t0 -> t0 sample must be pruned while t0+2000s (63s old) also pruned
  history = appendQuicRttSample(
    history,
    buildQuicSampleFromHealthSnapshot(baseHealth, { clientProbeRttMs: 6.1, timestampMs: t0 + 65_000 }),
    QUIC_JITTER_WINDOW_MS
  );
  assert.equal(history.length, 1);
  assert.equal(history[0].timestampMs, t0 + 65_000);
  assert.equal(history[0].jitterMs, 2.5);
});

test('computeQuicJitterStats calculates RFC 3550 EWMA jitter, p95 RTT, min/max, and gauge ratio', () => {
  const t0 = 1_764_156_600_000;
  const rtts = [4.0, 6.0, 5.0, 9.0, 7.0, 11.0];
  let history: QuicRttSample[] = [];
  rtts.forEach((rtt, idx) => {
    history = appendQuicRttSample(
      history,
      buildQuicSampleFromHealthSnapshot(
        { ...baseHealth, measuredServerMs: 2.0 },
        { clientProbeRttMs: rtt, timestampMs: t0 + idx * 5_000 }
      )
    );
  });

  const stats = computeQuicJitterStats(history, 'online', 40);
  assert.equal(stats.band, 'GREEN');
  assert.equal(stats.currentRttMs, 11.0);
  assert.equal(stats.currentJitterMs, 4.0);
  assert.equal(stats.minRttMs, 4.0);
  assert.equal(stats.maxRttMs, 11.0);
  assert.equal(stats.maxJitterMs, 4.0);
  assert.equal(stats.sampleCount, 6);
  assert.equal(stats.windowSpanSec, 25);
  assert.equal(stats.gaugeRatio, 0.275);
  assert.equal(stats.rfc3550JitterMs > 0 && stats.rfc3550JitterMs < 4.0, true);
});

test('buildJitterSparklineGeometry maps 60s window timestamps cleanly into bounded SVG coordinates', () => {
  const t0 = 1_764_156_600_000;
  let history: QuicRttSample[] = [];
  history = appendQuicRttSample(
    history,
    buildQuicSampleFromHealthSnapshot(baseHealth, { clientProbeRttMs: 4.5, timestampMs: t0 })
  );
  history = appendQuicRttSample(
    history,
    buildQuicSampleFromHealthSnapshot(baseHealth, { clientProbeRttMs: 9.5, timestampMs: t0 + 30_000 })
  );
  history = appendQuicRttSample(
    history,
    buildQuicSampleFromHealthSnapshot(baseHealth, { clientProbeRttMs: 6.5, timestampMs: t0 + 60_000 })
  );

  const geom = buildJitterSparklineGeometry(history, 420, 112, t0 + 60_000, 60_000);
  assert.equal(geom.points.length, 3);
  assert.equal(geom.points[0].x, 8);
  assert.equal(geom.points[1].x, 210);
  assert.equal(geom.points[2].x, 412);
  assert.equal(geom.jitterLinePath.startsWith('M '), true);
  assert.equal(geom.jitterAreaPath.endsWith('Z'), true);
  assert.equal(geom.rttLinePath.startsWith('M '), true);
});
