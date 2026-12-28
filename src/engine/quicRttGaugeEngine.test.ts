import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  appendQuicRttSample,
  buildJitterSparklineGeometry,
  classifyQuicRttBand,
  deriveTunnelRttFromHealth,
  describeGaugeArc,
  QUIC_RTT_WINDOW_MS,
  summarizeQuicRttWindow,
  type QuicRttSample,
} from './quicRttGaugeEngine';
import type { LiveServerHealthSnapshot } from './operatorGuidanceEngine';

const ONLINE_HEALTH: LiveServerHealthSnapshot = {
  status: 'online',
  measuredServerMs: 2.4,
  rateLimitRemaining: 118,
  rateLimitLimit: 120,
  devKvmAvailable: false,
  checkedAtIso: '2026-11-26T11:30:00.000Z',
};

describe('quicRttGaugeEngine — QUIC UDP/443 Tunnel RTT Gauge & 60s Jitter Sparkline', () => {
  it('classifies RTT cleanly into GREEN (<15ms), AMBER (15–25ms), RED (>=25ms), and OFFLINE', () => {
    assert.equal(classifyQuicRttBand(8.4, 'online').band, 'GREEN');
    assert.equal(classifyQuicRttBand(18.2, 'online').band, 'AMBER');
    assert.equal(classifyQuicRttBand(31.4, 'online').band, 'RED');
    assert.equal(classifyQuicRttBand(null, 'offline').band, 'OFFLINE');
    assert.equal(classifyQuicRttBand(6.0, 'degraded').band, 'RED');
  });

  it('prunes samples older than 60 seconds and computes real IPDV + RFC 3550 jitter', () => {
    const t0 = 1_764_156_600_000;
    let samples: QuicRttSample[] = [];
    // Old sample at t0 - 65s should be pruned when t0 arrives
    samples = appendQuicRttSample(samples, {
      timestampMs: t0 - 65_000,
      tunnelRttMs: 99.0,
      serverComputeMs: 5.0,
      serverStatus: 'online',
    });
    samples = appendQuicRttSample(samples, {
      timestampMs: t0 - 4_000,
      tunnelRttMs: 6.0,
      serverComputeMs: 1.8,
      serverStatus: 'online',
    });
    samples = appendQuicRttSample(samples, {
      timestampMs: t0 - 2_000,
      tunnelRttMs: 8.5,
      serverComputeMs: 2.1,
      serverStatus: 'online',
    });
    samples = appendQuicRttSample(samples, {
      timestampMs: t0,
      tunnelRttMs: 7.0,
      serverComputeMs: 1.9,
      serverStatus: 'online',
    });

    // Stale >60s sample pruned
    assert.equal(samples.length, 3);
    assert.equal(samples[0].tunnelRttMs, 6.0);
    assert.equal(samples[1].jitterDeltaMs, 2.5);
    assert.equal(samples[2].jitterDeltaMs, 1.5);

    const summary = summarizeQuicRttWindow(samples, ONLINE_HEALTH);
    assert.equal(summary.currentRttMs, 7.0);
    assert.equal(summary.band, 'GREEN');
    assert.equal(summary.meanJitterMs, 2.0);
    assert.equal(summary.peakJitterMs, 2.5);
    assert.equal(summary.minRttMs, 6.0);
    assert.equal(summary.maxRttMs, 8.5);
    assert.equal(summary.windowSpanSec, 4);
    assert.ok(summary.rfc3550JitterMs > 0);
    assert.ok(summary.needleAngleDeg > -90 && summary.needleAngleDeg < 0);
    assert.ok(summary.uncertaintyMarginMm > 0.8 && summary.uncertaintyMarginMm < 1.0);
  });

  it('derives RTT honestly from LiveServerHealthSnapshot and builds valid SVG gauge arc & sparkline paths', () => {
    const derived = deriveTunnelRttFromHealth(ONLINE_HEALTH, 9.42);
    assert.equal(derived.tunnelRttMs, 9.42);
    assert.equal(derived.serverComputeMs, 2.4);

    const fallback = deriveTunnelRttFromHealth(ONLINE_HEALTH);
    assert.equal(fallback.tunnelRttMs, 2.4);

    const arc = describeGaugeArc(130, 120, 96, 0, 0.375);
    assert.ok(arc.startsWith('M '));
    assert.ok(arc.includes(' A 96 96 '));

    const nowMs = 1_764_156_660_000;
    const samples: QuicRttSample[] = [
      {
        id: 's1',
        timestampMs: nowMs - QUIC_RTT_WINDOW_MS / 2,
        timestampLabel: '11:30:30',
        tunnelRttMs: 5.2,
        serverComputeMs: 1.5,
        jitterDeltaMs: 0,
        serverStatus: 'online',
      },
      {
        id: 's2',
        timestampMs: nowMs,
        timestampLabel: '11:31:00',
        tunnelRttMs: 6.8,
        serverComputeMs: 1.9,
        jitterDeltaMs: 1.6,
        serverStatus: 'online',
      },
    ];

    const geo = buildJitterSparklineGeometry(samples, nowMs);
    assert.equal(geo.points.length, 2);
    assert.ok(geo.points[1].x > geo.points[0].x);
    assert.ok(geo.areaPath.startsWith('M ') && geo.areaPath.endsWith(' Z'));
  });
});
