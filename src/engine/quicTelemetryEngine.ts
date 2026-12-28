import { SOVEREIGN_QUIC_CHANNEL, SovereignState } from './sovereignEngine';

export type PacketVerdict = 'PASS_CH_100000' | 'PASS_AF_VSOCK' | 'DROP_ZERO_TCP';

export interface QuicTelemetrySample {
  tick: number;
  timestamp: string;
  udpRttMs: number;
  udpPacketsPerSec: number;
  vsockRpcOpsPerSec: number;
  zeroRttRatioPct: number;
  tcpSocketsOpen: 0;
  standardPortsExposed: 0;
  channelId: typeof SOVEREIGN_QUIC_CHANNEL;
}

export interface QuicPacketEvent {
  id: string;
  timestamp: string;
  frameType: 'H3-0RTT-DATA' | 'WG-CH100000-RAFT' | 'AF_VSOCK-RPC' | 'TCP-SYN-PROBE';
  route: string;
  bytes: number;
  rttMs: number | null;
  verdict: PacketVerdict;
}

export interface QuicTelemetrySeries {
  samples: QuicTelemetrySample[];
  events: QuicPacketEvent[];
  totalTcpBlocked: number;
  totalUdpDelivered: number;
}

export interface TelemetrySummary {
  channelStatus: 'CHANNEL_100000_ACTIVE' | 'DEGRADED_QUORUM' | 'DARK_SEALED';
  avgRttMs: number;
  p99RttMs: number;
  latestRttMs: number;
  currentUdpPps: number;
  currentVsockOps: number;
  zeroRttRatioPct: number;
  tcpSocketsOpen: 0;
  standardPortsExposed: 0;
  totalTcpBlocked: number;
  totalUdpDelivered: number;
  healthyNodesCount: number;
  totalNodesCount: number;
}

function deterministicWave(seed: number): number {
  const raw = Math.sin(seed * 1.73 + 0.4) * 0.55 + Math.cos(seed * 0.91) * 0.45;
  return raw; // roughly in [-1, 1]
}

function formatTickClock(tick: number): string {
  const baseSeconds = 4 * 3600 + 46 * 60 + 30 + tick;
  const hh = Math.floor((baseSeconds / 3600) % 24)
    .toString()
    .padStart(2, '0');
  const mm = Math.floor((baseSeconds / 60) % 60)
    .toString()
    .padStart(2, '0');
  const ss = (baseSeconds % 60).toString().padStart(2, '0');
  return `${hh}:${mm}:${ss} UTC`;
}

function computeSampleForTick(tick: number, state: SovereignState): QuicTelemetrySample {
  const timestamp = formatTickClock(tick);
  if (state.tamperLocked) {
    return {
      tick,
      timestamp,
      udpRttMs: 0,
      udpPacketsPerSec: 0,
      vsockRpcOpsPerSec: 0,
      zeroRttRatioPct: 0,
      tcpSocketsOpen: 0,
      standardPortsExposed: 0,
      channelId: SOVEREIGN_QUIC_CHANNEL,
    };
  }

  const healthyNodes = state.swarmNodes.filter((n) => n.consensusState === 'quorum-verified');
  const activeCells = state.cells.filter(
    (c) => c.status === 'running' || c.status === 'awaiting-approval'
  );

  const avgNodeRtt =
    healthyNodes.length > 0
      ? healthyNodes.reduce((sum, n) => sum + n.latencyMs, 0) / healthyNodes.length
      : 0.72;

  const wave = deterministicWave(tick);
  const jitter = wave * 0.08;
  const degradedPenalty = healthyNodes.length < state.swarmNodes.length ? 0.14 : 0;
  const udpRttMs = Number(Math.max(0.18, avgNodeRtt + degradedPenalty + jitter).toFixed(2));

  const basePps = 1800 + activeCells.length * 940 + healthyNodes.length * 420;
  const hybridBoost = state.offlineSovereignMode ? 0 : 680;
  const udpPacketsPerSec = Math.max(
    120,
    Math.round(basePps + hybridBoost + deterministicWave(tick + 7) * 320)
  );

  const vsockRpcOpsPerSec = Math.max(
    0,
    Math.round(activeCells.length * 640 + deterministicWave(tick + 13) * 110)
  );

  const zeroRttRatioPct = Number(
    Math.min(99.9, Math.max(96.5, 99.1 + deterministicWave(tick + 3) * 0.6)).toFixed(1)
  );

  return {
    tick,
    timestamp,
    udpRttMs,
    udpPacketsPerSec,
    vsockRpcOpsPerSec,
    zeroRttRatioPct,
    tcpSocketsOpen: 0,
    standardPortsExposed: 0,
    channelId: SOVEREIGN_QUIC_CHANNEL,
  };
}

function createEventForTick(
  tick: number,
  sample: QuicTelemetrySample,
  state: SovereignState
): { event: QuicPacketEvent; blockedTcpIncrement: number } {
  const activeCells = state.cells.filter(
    (c) => c.status === 'running' || c.status === 'awaiting-approval'
  );
  const healthyNodes = state.swarmNodes.filter((n) => n.consensusState === 'quorum-verified');
  const srcCell = activeCells[tick % Math.max(1, activeCells.length)];
  const dstNode = healthyNodes[(tick + 1) % Math.max(1, healthyNodes.length)];

  if (state.tamperLocked) {
    return {
      event: {
        id: `pkt-${tick}-sealed`,
        timestamp: sample.timestamp,
        frameType: 'TCP-SYN-PROBE',
        route: 'ALL-INTERFACES → DROP (Tamper Zeroized)',
        bytes: 0,
        rttMs: null,
        verdict: 'DROP_ZERO_TCP',
      },
      blockedTcpIncrement: 0,
    };
  }

  // Every 5th tick records an external dark-port TCP scan blocked by nftables
  if (tick % 5 === 0) {
    const scannedPorts = [22, 80, 443, 6443, 2375];
    const targetPort = scannedPorts[Math.floor(tick / 5) % scannedPorts.length];
    return {
      event: {
        id: `pkt-${tick}-tcpdrop`,
        timestamp: sample.timestamp,
        frameType: 'TCP-SYN-PROBE',
        route: `ext-scan → :${targetPort}/TCP (Dark Port)`,
        bytes: 60,
        rttMs: null,
        verdict: 'DROP_ZERO_TCP',
      },
      blockedTcpIncrement: 1,
    };
  }

  if (tick % 3 === 0 && srcCell) {
    return {
      event: {
        id: `pkt-${tick}-vsock`,
        timestamp: sample.timestamp,
        frameType: 'AF_VSOCK-RPC',
        route: `CID ${srcCell.vsockCid} (${srcCell.name}) → /dev/vhost-vsock`,
        bytes: 1280 + (tick % 4) * 256,
        rttMs: Number(Math.max(0.08, sample.udpRttMs * 0.35).toFixed(2)),
        verdict: 'PASS_AF_VSOCK',
      },
      blockedTcpIncrement: 0,
    };
  }

  if (tick % 2 === 0 && dstNode) {
    const srcIp = srcCell ? srcCell.meshIp : '10.42.1.1';
    const dstPrefix = dstNode.wireguardSubnet.split('.').slice(0, 3).join('.');
    return {
      event: {
        id: `pkt-${tick}-raft`,
        timestamp: sample.timestamp,
        frameType: 'WG-CH100000-RAFT',
        route: `${srcIp}:443 → ${dstPrefix}.1:443 (QUIC Ch. 100000)`,
        bytes: 1420,
        rttMs: sample.udpRttMs,
        verdict: 'PASS_CH_100000',
      },
      blockedTcpIncrement: 0,
    };
  }

  const srcIp = srcCell ? srcCell.meshIp : '10.42.1.11';
  return {
    event: {
      id: `pkt-${tick}-h3`,
      timestamp: sample.timestamp,
      frameType: 'H3-0RTT-DATA',
      route: `${srcIp}:443 → quic.mesh.sovereign:443 (QUIC Ch. 100000)`,
      bytes: 1350 + (tick % 5) * 120,
      rttMs: sample.udpRttMs,
      verdict: 'PASS_CH_100000',
    },
    blockedTcpIncrement: 0,
  };
}

export function createInitialTelemetrySeries(
  state: SovereignState,
  windowSize = 20
): QuicTelemetrySeries {
  const count = Math.max(4, windowSize);
  const samples: QuicTelemetrySample[] = [];
  const events: QuicPacketEvent[] = [];
  let totalTcpBlocked = 142;
  let totalUdpDelivered = 84200;

  for (let i = 1; i <= count; i++) {
    const sample = computeSampleForTick(i, state);
    samples.push(sample);
    totalUdpDelivered += sample.udpPacketsPerSec;
    const { event, blockedTcpIncrement } = createEventForTick(i, sample, state);
    totalTcpBlocked += blockedTcpIncrement;
    events.unshift(event);
  }

  return {
    samples,
    events: events.slice(0, 7),
    totalTcpBlocked,
    totalUdpDelivered,
  };
}

export function advanceTelemetryTick(
  series: QuicTelemetrySeries,
  state: SovereignState,
  maxSamples = 20
): QuicTelemetrySeries {
  const lastTick = series.samples.length > 0 ? series.samples[series.samples.length - 1].tick : 0;
  const nextTick = lastTick + 1;
  const nextSample = computeSampleForTick(nextTick, state);
  const { event, blockedTcpIncrement } = createEventForTick(nextTick, nextSample, state);

  return {
    samples: [...series.samples, nextSample].slice(-maxSamples),
    events: [event, ...series.events].slice(0, 7),
    totalTcpBlocked: series.totalTcpBlocked + blockedTcpIncrement,
    totalUdpDelivered: series.totalUdpDelivered + nextSample.udpPacketsPerSec,
  };
}

export function simulateTcpProbeBlocked(
  series: QuicTelemetrySeries,
  targetPort: number
): QuicTelemetrySeries {
  const lastSample = series.samples[series.samples.length - 1];
  const tick = (lastSample?.tick ?? 0) + 1;
  const ts = lastSample?.timestamp ?? formatTickClock(tick);
  const dropEvent: QuicPacketEvent = {
    id: `pkt-probe-${tick}-${targetPort}-${Date.now()}`,
    timestamp: ts,
    frameType: 'TCP-SYN-PROBE',
    route: `simulated-probe → :${targetPort}/TCP (nftables DROP)`,
    bytes: 60,
    rttMs: null,
    verdict: 'DROP_ZERO_TCP',
  };

  return {
    ...series,
    events: [dropEvent, ...series.events].slice(0, 7),
    totalTcpBlocked: series.totalTcpBlocked + 1,
  };
}

export function summarizeTelemetry(
  series: QuicTelemetrySeries,
  state: SovereignState
): TelemetrySummary {
  const healthyNodesCount = state.swarmNodes.filter(
    (n) => n.consensusState === 'quorum-verified'
  ).length;
  const totalNodesCount = state.swarmNodes.length;

  let channelStatus: TelemetrySummary['channelStatus'] = 'CHANNEL_100000_ACTIVE';
  if (state.tamperLocked || healthyNodesCount === 0) {
    channelStatus = 'DARK_SEALED';
  } else if (healthyNodesCount < totalNodesCount) {
    channelStatus = 'DEGRADED_QUORUM';
  }

  const samples = series.samples;
  if (samples.length === 0) {
    return {
      channelStatus,
      avgRttMs: 0,
      p99RttMs: 0,
      latestRttMs: 0,
      currentUdpPps: 0,
      currentVsockOps: 0,
      zeroRttRatioPct: 0,
      tcpSocketsOpen: 0,
      standardPortsExposed: 0,
      totalTcpBlocked: series.totalTcpBlocked,
      totalUdpDelivered: series.totalUdpDelivered,
      healthyNodesCount,
      totalNodesCount,
    };
  }

  const latest = samples[samples.length - 1];
  const rtts = samples.map((s) => s.udpRttMs);
  const avgRttMs = Number((rtts.reduce((acc, v) => acc + v, 0) / rtts.length).toFixed(2));
  const sortedRtts = [...rtts].sort((a, b) => a - b);
  const p99Idx = Math.min(sortedRtts.length - 1, Math.floor(sortedRtts.length * 0.95));
  const p99RttMs = Number(sortedRtts[p99Idx].toFixed(2));

  return {
    channelStatus,
    avgRttMs,
    p99RttMs,
    latestRttMs: latest.udpRttMs,
    currentUdpPps: latest.udpPacketsPerSec,
    currentVsockOps: latest.vsockRpcOpsPerSec,
    zeroRttRatioPct: latest.zeroRttRatioPct,
    tcpSocketsOpen: 0,
    standardPortsExposed: 0,
    totalTcpBlocked: series.totalTcpBlocked,
    totalUdpDelivered: series.totalUdpDelivered,
    healthyNodesCount,
    totalNodesCount,
  };
}
