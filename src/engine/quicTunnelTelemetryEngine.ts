/**
 * QUIC UDP/443 Tunnel RTT & 60-Second Latency Jitter Telemetry Engine
 *
 * Pure deterministic calculations for:
 *  - Mapping real LiveServerHealthSnapshot probes into QUIC UDP/443 tunnel RTT samples
 *  - Maintaining a strict 60-second sliding time window
 *  - Computing instantaneous inter-sample jitter (|RTT_n - RTT_{n-1}|) and RFC 3550 EWMA jitter
 *  - Classifying Canadian IXP lineage bands (GREEN <15ms, AMBER 15–25ms, RED >=25ms, OFFLINE)
 *  - Generating exact SVG arc & 60-second sparkline coordinates
 */

import type { LiveServerHealthSnapshot } from './operatorGuidanceEngine';

export const QUIC_TUNNEL_PORT = 443;
export const QUIC_TUNNEL_CHANNEL_ID = 100000;
export const QUIC_JITTER_WINDOW_MS = 60_000;
export const QUIC_GAUGE_MAX_MS = 40;
export const QUIC_GREEN_THRESHOLD_MS = 15;
export const QUIC_AMBER_THRESHOLD_MS = 25;

export type QuicTunnelBand = 'GREEN' | 'AMBER' | 'RED' | 'OFFLINE';

export interface QuicRttSample {
  timestampMs: number;
  timestampLabel: string;
  measuredServerMs: number;
  clientProbeRttMs: number;
  tunnelRttMs: number;
  jitterMs: number;
  status: LiveServerHealthSnapshot['status'];
}

export interface QuicJitterStats {
  band: QuicTunnelBand;
  bandLabel: string;
  currentRttMs: number;
  currentServerMs: number;
  currentJitterMs: number;
  rfc3550JitterMs: number;
  minRttMs: number;
  avgRttMs: number;
  p95RttMs: number;
  maxRttMs: number;
  maxJitterMs: number;
  gaugeRatio: number;
  sampleCount: number;
  windowSpanSec: number;
}

export interface SparklinePoint {
  x: number;
  y: number;
  sample: QuicRttSample;
}

export interface SparklineGeometry {
  jitterLinePath: string;
  jitterAreaPath: string;
  rttLinePath: string;
  yMaxJitterMs: number;
  yMaxRttMs: number;
  points: SparklinePoint[];
}

export function formatUtcTimeLabel(timestampMs: number): string {
  const d = new Date(timestampMs);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function classifyQuicRttBand(
  rttMs: number,
  status: LiveServerHealthSnapshot['status']
): { band: QuicTunnelBand; bandLabel: string } {
  if (status === 'offline') {
    return { band: 'OFFLINE', bandLabel: 'TUNNEL OFFLINE' };
  }
  if (rttMs >= QUIC_AMBER_THRESHOLD_MS) {
    return { band: 'RED', bandLabel: 'RED FENCE (>=25 ms)' };
  }
  if (rttMs >= QUIC_GREEN_THRESHOLD_MS || status === 'degraded') {
    return { band: 'AMBER', bandLabel: 'AMBER WATCH (15–25 ms)' };
  }
  return { band: 'GREEN', bandLabel: 'NOMINAL (<15 ms IXP)' };
}

/**
 * Converts a live server health snapshot and optional measured client HTTP probe duration
 * into a concrete QUIC UDP/443 tunnel RTT sample.
 */
export function buildQuicSampleFromHealthSnapshot(
  snapshot: LiveServerHealthSnapshot,
  options?: {
    clientProbeRttMs?: number;
    timestampMs?: number;
  }
): QuicRttSample {
  const parsedSnapshotTs = snapshot.checkedAtIso ? Date.parse(snapshot.checkedAtIso) : NaN;
  const timestampMs =
    options?.timestampMs ?? (Number.isFinite(parsedSnapshotTs) ? parsedSnapshotTs : Date.now());

  const measuredServerMs =
    typeof snapshot.measuredServerMs === 'number' && Number.isFinite(snapshot.measuredServerMs)
      ? Math.max(0, Number(snapshot.measuredServerMs.toFixed(2)))
      : 0;

  const clientProbeRttMs =
    typeof options?.clientProbeRttMs === 'number' && Number.isFinite(options.clientProbeRttMs)
      ? Math.max(0, Number(options.clientProbeRttMs.toFixed(2)))
      : measuredServerMs;

  // Use the real end-to-end probe RTT when available, bounded below by the server's own hrtime measurement.
  const tunnelRttMs =
    snapshot.status === 'offline'
      ? 0
      : Number(Math.max(measuredServerMs, clientProbeRttMs).toFixed(2));

  return {
    timestampMs,
    timestampLabel: formatUtcTimeLabel(timestampMs),
    measuredServerMs,
    clientProbeRttMs,
    tunnelRttMs,
    jitterMs: 0,
    status: snapshot.status,
  };
}

/**
 * Appends a new RTT sample, computes instantaneous jitter against the prior sample,
 * and prunes samples older than the rolling 60-second window.
 */
export function appendQuicRttSample(
  history: QuicRttSample[],
  incoming: Omit<QuicRttSample, 'jitterMs'> & { jitterMs?: number },
  windowMs: number = QUIC_JITTER_WINDOW_MS
): QuicRttSample[] {
  const prev = history.length > 0 ? history[history.length - 1] : null;
  const computedJitter =
    prev && prev.status !== 'offline' && incoming.status !== 'offline'
      ? Number(Math.abs(incoming.tunnelRttMs - prev.tunnelRttMs).toFixed(2))
      : 0;

  const nextSample: QuicRttSample = {
    ...incoming,
    jitterMs: computedJitter,
  };

  const cutoffMs = nextSample.timestampMs - windowMs;
  const merged = [...history, nextSample].filter((s) => s.timestampMs >= cutoffMs);

  // Cap at 120 samples as a hard memory safety bound even under rapid manual probing
  return merged.length > 120 ? merged.slice(merged.length - 120) : merged;
}

/**
 * Computes summary RTT & RFC 3550 latency jitter statistics over the current 60s window.
 */
export function computeQuicJitterStats(
  history: QuicRttSample[],
  fallbackStatus: LiveServerHealthSnapshot['status'] = 'checking',
  maxScaleMs: number = QUIC_GAUGE_MAX_MS
): QuicJitterStats {
  if (history.length === 0) {
    const { band, bandLabel } = classifyQuicRttBand(0, fallbackStatus);
    return {
      band,
      bandLabel,
      currentRttMs: 0,
      currentServerMs: 0,
      currentJitterMs: 0,
      rfc3550JitterMs: 0,
      minRttMs: 0,
      avgRttMs: 0,
      p95RttMs: 0,
      maxRttMs: 0,
      maxJitterMs: 0,
      gaugeRatio: 0,
      sampleCount: 0,
      windowSpanSec: 0,
    };
  }

  const latest = history[history.length - 1];
  const onlineSamples = history.filter((s) => s.status !== 'offline');
  const rtts = onlineSamples.map((s) => s.tunnelRttMs);
  const jitters = onlineSamples.map((s) => s.jitterMs);

  // Standard RFC 3550 §6.4.1 interarrival jitter estimator: J(i) = J(i-1) + (|D(i)| - J(i-1)) / 16
  let rfcJitter = 0;
  for (let i = 1; i < onlineSamples.length; i += 1) {
    const delta = Math.abs(onlineSamples[i].tunnelRttMs - onlineSamples[i - 1].tunnelRttMs);
    rfcJitter = rfcJitter + (delta - rfcJitter) / 16;
  }

  const sortedRtts = [...rtts].sort((a, b) => a - b);
  const minRttMs = sortedRtts.length > 0 ? sortedRtts[0] : 0;
  const maxRttMs = sortedRtts.length > 0 ? sortedRtts[sortedRtts.length - 1] : 0;
  const avgRttMs =
    rtts.length > 0
      ? Number((rtts.reduce((sum, v) => sum + v, 0) / rtts.length).toFixed(2))
      : 0;
  const p95Index =
    sortedRtts.length > 0 ? Math.min(sortedRtts.length - 1, Math.floor(sortedRtts.length * 0.95)) : 0;
  const p95RttMs = sortedRtts.length > 0 ? sortedRtts[p95Index] : 0;
  const maxJitterMs = jitters.length > 0 ? Math.max(...jitters) : 0;

  const { band, bandLabel } = classifyQuicRttBand(latest.tunnelRttMs, latest.status);
  const gaugeRatio =
    latest.status === 'offline'
      ? 0
      : Math.max(0, Math.min(1, Number((latest.tunnelRttMs / maxScaleMs).toFixed(4))));

  const firstTs = history[0].timestampMs;
  const lastTs = latest.timestampMs;
  const windowSpanSec = Math.max(0, Math.min(60, Math.round((lastTs - firstTs) / 1000)));

  return {
    band,
    bandLabel,
    currentRttMs: latest.tunnelRttMs,
    currentServerMs: latest.measuredServerMs,
    currentJitterMs: latest.jitterMs,
    rfc3550JitterMs: Number(rfcJitter.toFixed(2)),
    minRttMs,
    avgRttMs,
    p95RttMs,
    maxRttMs,
    maxJitterMs: Number(maxJitterMs.toFixed(2)),
    gaugeRatio,
    sampleCount: history.length,
    windowSpanSec,
  };
}

/**
 * Computes SVG polyline & area paths for the 60-second real-time jitter sparkline.
 * X-axis maps [referenceNowMs - windowMs, referenceNowMs] -> [padX, width - padX].
 */
export function buildJitterSparklineGeometry(
  history: QuicRttSample[],
  width: number,
  height: number,
  referenceNowMs?: number,
  windowMs: number = QUIC_JITTER_WINDOW_MS
): SparklineGeometry {
  const padX = 8;
  const padTop = 10;
  const padBottom = 10;
  const innerW = Math.max(1, width - padX * 2);
  const innerH = Math.max(1, height - padTop - padBottom);

  if (history.length === 0) {
    return {
      jitterLinePath: '',
      jitterAreaPath: '',
      rttLinePath: '',
      yMaxJitterMs: 5,
      yMaxRttMs: QUIC_GAUGE_MAX_MS,
      points: [],
    };
  }

  const nowMs = referenceNowMs ?? history[history.length - 1].timestampMs;
  const startMs = nowMs - windowMs;

  const maxObservedJitter = Math.max(...history.map((s) => s.jitterMs), 0);
  const yMaxJitterMs = Math.max(4, Number((maxObservedJitter * 1.25).toFixed(1)));

  const maxObservedRtt = Math.max(...history.map((s) => s.tunnelRttMs), 0);
  const yMaxRttMs = Math.max(QUIC_GREEN_THRESHOLD_MS, Number((maxObservedRtt * 1.25).toFixed(1)));

  const points: SparklinePoint[] = history.map((sample) => {
    const tNorm = Math.max(0, Math.min(1, (sample.timestampMs - startMs) / windowMs));
    const x = Number((padX + tNorm * innerW).toFixed(1));
    const jNorm = Math.max(0, Math.min(1, sample.jitterMs / yMaxJitterMs));
    const y = Number((padTop + (1 - jNorm) * innerH).toFixed(1));
    return { x, y, sample };
  });

  const jitterLinePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');

  const baselineY = Number((padTop + innerH).toFixed(1));
  const jitterAreaPath =
    points.length >= 2
      ? `${jitterLinePath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`
      : '';

  const rttLinePath = history
    .map((sample, idx) => {
      const tNorm = Math.max(0, Math.min(1, (sample.timestampMs - startMs) / windowMs));
      const x = Number((padX + tNorm * innerW).toFixed(1));
      const rNorm = Math.max(0, Math.min(1, sample.tunnelRttMs / yMaxRttMs));
      const y = Number((padTop + (1 - rNorm) * innerH).toFixed(1));
      return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');

  return {
    jitterLinePath,
    jitterAreaPath,
    rttLinePath,
    yMaxJitterMs,
    yMaxRttMs,
    points,
  };
}
