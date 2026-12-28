/**
 * Pure Logic Engine for the Corridor Shield QUIC UDP/443 Tunnel RTT Visual Gauge
 * and 60-Second Rolling Real-Time Latency Jitter Sparkline.
 *
 * Uses live server health snapshot telemetry (`LiveServerHealthSnapshot`) plus real
 * measured client-to-server probe round-trip times, computing RFC 3550 / IPDV
 * inter-packet latency jitter over a strictly bounded 60-second sliding window.
 */

import type { LiveServerHealthSnapshot } from './operatorGuidanceEngine';

export const QUIC_RTT_WINDOW_MS = 60_000;
export const QUIC_RTT_GAUGE_MAX_MS = 40;
export const QUIC_RTT_GREEN_MAX_MS = 15;
export const QUIC_RTT_AMBER_MAX_MS = 25;

export type RttHealthBand = 'GREEN' | 'AMBER' | 'RED' | 'OFFLINE';

export interface QuicRttSample {
  id: string;
  timestampMs: number;
  timestampLabel: string;
  /** End-to-end measured round-trip time (ms) of the health probe / tunnel check. */
  tunnelRttMs: number;
  /** Server-reported processing time from X-Measured-Server-Ms (ms). */
  serverComputeMs: number;
  /** Absolute step delta |RTT[i] - RTT[i-1]| in ms (instantaneous jitter / IPDV). */
  jitterDeltaMs: number;
  serverStatus: LiveServerHealthSnapshot['status'];
}

export interface QuicRttSummary {
  currentRttMs: number;
  serverComputeMs: number;
  band: RttHealthBand;
  bandLabel: string;
  /** Mean instantaneous IPDV jitter across the last 60s window (ms). */
  meanJitterMs: number;
  /** RFC 3550 exponentially smoothed interarrival jitter (ms). */
  rfc3550JitterMs: number;
  /** Peak single-step jitter jump across the last 60s window (ms). */
  peakJitterMs: number;
  minRttMs: number;
  maxRttMs: number;
  p95RttMs: number;
  sampleCount: number;
  windowSpanSec: number;
  /** Normalized 0..1 position on the 0..40ms semicircular gauge arc. */
  gaugeNormalized: number;
  /** Needle angle in degrees from -90 (left, 0ms) to +90 (right, 40ms). */
  needleAngleDeg: number;
  /** Current physical uncertainty margin U(t) using calibrated 1200 mm/s^2 envelope (mm). */
  uncertaintyMarginMm: number;
}

export interface SparklineGeometry {
  width: number;
  height: number;
  maxJitterScaleMs: number;
  points: Array<{
    x: number;
    y: number;
    sample: QuicRttSample;
  }>;
  polylinePoints: string;
  areaPath: string;
}

export function classifyQuicRttBand(
  rttMs: number | null,
  serverStatus: LiveServerHealthSnapshot['status']
): { band: RttHealthBand; label: string } {
  if (serverStatus === 'offline' || rttMs === null || !Number.isFinite(rttMs)) {
    return { band: 'OFFLINE', label: 'Tunnel Unreachable' };
  }
  if (rttMs >= QUIC_RTT_AMBER_MAX_MS || serverStatus === 'degraded') {
    return { band: 'RED', label: 'RED Fence · Border Trombone / High RTT' };
  }
  if (rttMs >= QUIC_RTT_GREEN_MAX_MS) {
    return { band: 'AMBER', label: 'AMBER Watch · Elevated Tunnel Latency' };
  }
  return { band: 'GREEN', label: 'GREEN Nominal · Canadian IXP Corridor' };
}

export function formatUtcClockLabel(timestampMs: number): string {
  const d = new Date(timestampMs);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/**
 * Derives a clean, non-negative QUIC UDP/443 tunnel RTT reading from a live server
 * health snapshot and optional measured client wire round-trip time.
 */
export function deriveTunnelRttFromHealth(
  health: LiveServerHealthSnapshot,
  measuredWireRttMs?: number | null
): { tunnelRttMs: number; serverComputeMs: number } {
  const serverComputeMs =
    typeof health.measuredServerMs === 'number' && Number.isFinite(health.measuredServerMs)
      ? Math.max(0, Number(health.measuredServerMs.toFixed(2)))
      : 0;

  if (
    typeof measuredWireRttMs === 'number' &&
    Number.isFinite(measuredWireRttMs) &&
    measuredWireRttMs >= 0
  ) {
    // Wire RTT includes server compute; clamp to reasonable floor above server compute
    const combined = Math.max(serverComputeMs, measuredWireRttMs);
    return {
      tunnelRttMs: Number(combined.toFixed(2)),
      serverComputeMs,
    };
  }

  // Fallback when only snapshot's X-Measured-Server-Ms is present (e.g., initial mount)
  return {
    tunnelRttMs: serverComputeMs,
    serverComputeMs,
  };
}

/**
 * Appends a live RTT sample and strictly prunes any samples older than 60 seconds
 * (`timestampMs < nowMs - 60_000`) while computing instantaneous IPDV jitter.
 */
export function appendQuicRttSample(
  existing: QuicRttSample[],
  input: {
    timestampMs: number;
    tunnelRttMs: number;
    serverComputeMs: number;
    serverStatus: LiveServerHealthSnapshot['status'];
  },
  windowMs: number = QUIC_RTT_WINDOW_MS
): QuicRttSample[] {
  const cutoff = input.timestampMs - windowMs;
  const pruned = existing.filter((s) => s.timestampMs >= cutoff);
  const prev = pruned.length > 0 ? pruned[pruned.length - 1] : null;
  const jitterDeltaMs = prev
    ? Number(Math.abs(input.tunnelRttMs - prev.tunnelRttMs).toFixed(2))
    : 0;

  const nextSample: QuicRttSample = {
    id: `rtt-${input.timestampMs}-${pruned.length}`,
    timestampMs: input.timestampMs,
    timestampLabel: formatUtcClockLabel(input.timestampMs),
    tunnelRttMs: Number(Math.max(0, input.tunnelRttMs).toFixed(2)),
    serverComputeMs: Number(Math.max(0, input.serverComputeMs).toFixed(2)),
    jitterDeltaMs,
    serverStatus: input.serverStatus,
  };

  return [...pruned, nextSample].slice(-60);
}

/**
 * Computes real-time summary metrics, RFC 3550 smoothed jitter, p95 RTT,
 * radial gauge angle, and calibrated Operation Uncertainty Fence margin.
 */
export function summarizeQuicRttWindow(
  samples: QuicRttSample[],
  health: LiveServerHealthSnapshot
): QuicRttSummary {
  const latest = samples.length > 0 ? samples[samples.length - 1] : null;
  const currentRttMs = latest
    ? latest.tunnelRttMs
    : deriveTunnelRttFromHealth(health).tunnelRttMs;
  const serverComputeMs = latest
    ? latest.serverComputeMs
    : deriveTunnelRttFromHealth(health).serverComputeMs;

  const { band, label: bandLabel } = classifyQuicRttBand(
    health.status === 'offline' ? null : currentRttMs,
    health.status
  );

  const rtts = samples.map((s) => s.tunnelRttMs);
  const sortedRtts = [...rtts].sort((a, b) => a - b);
  const minRttMs = sortedRtts.length > 0 ? sortedRtts[0] : currentRttMs;
  const maxRttMs = sortedRtts.length > 0 ? sortedRtts[sortedRtts.length - 1] : currentRttMs;
  const p95Idx =
    sortedRtts.length > 0
      ? Math.min(sortedRtts.length - 1, Math.floor((sortedRtts.length - 1) * 0.95))
      : 0;
  const p95RttMs = sortedRtts.length > 0 ? sortedRtts[p95Idx] : currentRttMs;

  // Instantaneous step deltas for samples after the first point
  const jitterSteps = samples.slice(1).map((s) => s.jitterDeltaMs);
  const meanJitterMs =
    jitterSteps.length > 0
      ? Number((jitterSteps.reduce((acc, v) => acc + v, 0) / jitterSteps.length).toFixed(2))
      : 0;
  const peakJitterMs =
    jitterSteps.length > 0 ? Number(Math.max(...jitterSteps).toFixed(2)) : 0;

  // RFC 3550 Section A.8 smoothed interarrival jitter: J(i) = J(i-1) + (|D(i)| - J(i-1))/16
  let rfc3550 = 0;
  for (const d of jitterSteps) {
    rfc3550 = rfc3550 + (d - rfc3550) / 16;
  }
  const rfc3550JitterMs = Number(rfc3550.toFixed(2));

  const windowSpanSec =
    samples.length > 1
      ? Math.min(
          60,
          Math.max(1, Math.round((samples[samples.length - 1].timestampMs - samples[0].timestampMs) / 1000))
        )
      : 0;

  const gaugeNormalized = Math.max(0, Math.min(1, currentRttMs / QUIC_RTT_GAUGE_MAX_MS));
  const needleAngleDeg = Number((-90 + gaugeNormalized * 180).toFixed(2));

  // Calibrated Operation Uncertainty Fence margin: U(t) = 0.8mm + 0.5 * 1200 mm/s^2 * t^2
  const tSec = Math.max(0, currentRttMs) / 1000;
  const uncertaintyMarginMm = Number((0.8 + 0.5 * 1200 * tSec * tSec).toFixed(3));

  return {
    currentRttMs,
    serverComputeMs,
    band,
    bandLabel,
    meanJitterMs,
    rfc3550JitterMs,
    peakJitterMs,
    minRttMs,
    maxRttMs,
    p95RttMs,
    sampleCount: samples.length,
    windowSpanSec,
    gaugeNormalized,
    needleAngleDeg,
    uncertaintyMarginMm,
  };
}

/**
 * Helper to generate an SVG arc path on a semicircle gauge (`0deg` = left 9 o'clock, `180deg` = right 3 o'clock).
 */
export function describeGaugeArc(
  cx: number,
  cy: number,
  radius: number,
  startFraction: number,
  endFraction: number
): string {
  const f1 = Math.max(0, Math.min(1, startFraction));
  const f2 = Math.max(0, Math.min(1, endFraction));
  // Angle in radians: PI (left) -> 0 (right) along the top semicircle
  const a1 = Math.PI * (1 - f1);
  const a2 = Math.PI * (1 - f2);
  const x1 = cx + radius * Math.cos(a1);
  const y1 = cy - radius * Math.sin(a1);
  const x2 = cx + radius * Math.cos(a2);
  const y2 = cy - radius * Math.sin(a2);
  const largeArcFlag = f2 - f1 > 0.5 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/**
 * Computes responsive SVG coordinates for the 60-second real-time latency jitter sparkline,
 * mapping sample timestamps across the exact 60-second trailing time axis `[now - 60s, now]`.
 */
export function buildJitterSparklineGeometry(
  samples: QuicRttSample[],
  nowMs: number,
  width = 460,
  height = 116
): SparklineGeometry {
  const padL = 34;
  const padR = 12;
  const padT = 14;
  const padB = 22;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxObserved = samples.reduce((m, s) => Math.max(m, s.jitterDeltaMs), 0);
  const maxJitterScaleMs = Math.max(2, Math.ceil(maxObserved * 1.25));

  const windowStartMs = nowMs - QUIC_RTT_WINDOW_MS;

  const points = samples.map((sample) => {
    const tNorm = Math.max(0, Math.min(1, (sample.timestampMs - windowStartMs) / QUIC_RTT_WINDOW_MS));
    const x = padL + tNorm * innerW;
    const yNorm = Math.max(0, Math.min(1, sample.jitterDeltaMs / maxJitterScaleMs));
    const y = padT + innerH - yNorm * innerH;
    return {
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      sample,
    };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const baselineY = (padT + innerH).toFixed(2);
  const areaPath =
    points.length > 1
      ? `M ${points[0].x},${baselineY} ` +
        points.map((p) => `L ${p.x},${p.y}`).join(' ') +
        ` L ${points[points.length - 1].x},${baselineY} Z`
      : '';

  return {
    width,
    height,
    maxJitterScaleMs,
    points,
    polylinePoints,
    areaPath,
  };
}
