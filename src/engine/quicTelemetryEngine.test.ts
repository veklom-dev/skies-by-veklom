import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState,
  quarantineSwarmNode,
  SOVEREIGN_QUIC_CHANNEL,
  triggerTamperLockdown,
} from './sovereignEngine.ts';
import {
  advanceTelemetryTick,
  createInitialTelemetrySeries,
  simulateTcpProbeBlocked,
  summarizeTelemetry,
} from './quicTelemetryEngine.ts';

test('createInitialTelemetrySeries strictly enforces 0 TCP sockets and Channel 100000 on every sample', () => {
  const state = createInitialState();
  const series = createInitialTelemetrySeries(state, 16);

  assert.equal(series.samples.length, 16);
  for (const s of series.samples) {
    assert.equal(s.tcpSocketsOpen, 0);
    assert.equal(s.standardPortsExposed, 0);
    assert.equal(s.channelId, SOVEREIGN_QUIC_CHANNEL);
    assert.ok(s.udpRttMs > 0 && s.udpRttMs < 2.0);
    assert.ok(s.udpPacketsPerSec > 0);
  }

  const summary = summarizeTelemetry(series, state);
  assert.equal(summary.channelStatus, 'CHANNEL_100000_ACTIVE');
  assert.equal(summary.tcpSocketsOpen, 0);
  assert.equal(summary.standardPortsExposed, 0);
  assert.ok(summary.p99RttMs >= summary.avgRttMs);
});

test('advanceTelemetryTick maintains rolling window size and increments delivered UDP packets', () => {
  const state = createInitialState();
  const initial = createInitialTelemetrySeries(state, 20);
  const next = advanceTelemetryTick(initial, state, 20);

  assert.equal(next.samples.length, 20);
  assert.equal(next.samples[19].tick, initial.samples[19].tick + 1);
  assert.ok(next.totalUdpDelivered > initial.totalUdpDelivered);
});

test('simulateTcpProbeBlocked increments blocked TCP count and logs DROP_ZERO_TCP event', () => {
  const state = createInitialState();
  const initial = createInitialTelemetrySeries(state, 10);
  const afterProbe = simulateTcpProbeBlocked(initial, 443);

  assert.equal(afterProbe.totalTcpBlocked, initial.totalTcpBlocked + 1);
  assert.equal(afterProbe.events[0].verdict, 'DROP_ZERO_TCP');
  assert.ok(afterProbe.events[0].route.includes(':443/TCP'));
});

test('telemetry reacts cleanly to node quarantine and tamper lockdown states', () => {
  const state = createInitialState();
  const quar = quarantineSwarmNode(state, 'node-sovereign-01');
  assert.equal(quar.ok, true);
  const degradedSeries = createInitialTelemetrySeries(quar.state, 10);
  const degradedSummary = summarizeTelemetry(degradedSeries, quar.state);
  assert.equal(degradedSummary.channelStatus, 'DEGRADED_QUORUM');

  const locked = triggerTamperLockdown(state, 'Test tamper');
  const sealedSeries = advanceTelemetryTick(degradedSeries, locked, 10);
  const sealedSummary = summarizeTelemetry(sealedSeries, locked);
  assert.equal(sealedSummary.channelStatus, 'DARK_SEALED');
  assert.equal(sealedSummary.currentUdpPps, 0);
  assert.equal(sealedSummary.latestRttMs, 0);
});
