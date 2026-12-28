export type ProvenanceStatus = 'AVAILABLE' | 'PREVIEW' | 'PLANNED' | 'SIMULATED';

export type DropReason = 'deadband' | 'buffer_full' | 'packet_loss' | 'confidence_decay';

export type TimeRangeKey = '15m' | '1h' | '6h' | '24h' | '7d';

export type SwitchboardMode = '0x01' | '0x03' | '0x02';

export type RedisLockStrategyId = 'evalsha_legacy' | 'atomic_set_nx_px' | 'sharded_atomic_set';

export interface InfrastructureNode {
  id: string;
  label: string;
  shortLabel: string;
  zone: 'west_vault' | 'switchboard' | 'east_cloud';
  region: string;
  rttMs: number;
  provenance: ProvenanceStatus;
  role: string;
  complianceNote: string;
  latitude: number;
  longitude: number;
}

export interface RedisLockEvent {
  id: string;
  key: string;
  operation: 'EVALSHA' | 'DEL' | 'SET NX PX';
  type: 'success' | 'failed' | 'released';
  latencyMs: number;
  message: string;
  nodeId: string;
  timestampIso: string;
}

export interface RedisLockStrategySpec {
  id: RedisLockStrategyId;
  name: string;
  command: string;
  avgLatencyMs: number;
  p99LatencyMs: number;
  maxThroughputOpsSec: number;
  reductionPercent: number;
  summary: string;
}

export interface DropperConfig {
  deadbandThresholdMm: number;
  confidenceDecayGateMs: number;
  resetDriftThresholdMm: number;
  ringBufferCapacity: number;
  simulatedPacketLossPct: number;
}

export interface PacketInput {
  id: string;
  nodeId: string;
  timestampMs: number;
  lastPosMm: number;
  currentPosMm: number;
  predictedPosMm: number;
  timeSinceLastSyncMs: number;
  isImpulse: boolean;
  lossRoll: number; // deterministic 0..100
}

export interface RingBufferSlot {
  packetId: string;
  energyMm: number;
  isImpulse: boolean;
  nodeId: string;
}

export interface DroppedPacketEvent {
  id: string;
  packetId: string;
  timestampMs: number;
  nodeId: string;
  reason: DropReason;
  deviationMm: number;
  driftMm: number;
  bufferOccupancy: number;
  bufferCapacity: number;
  isImpulse: boolean;
  detail: string;
}

export interface PacketEvaluationOutcome {
  accepted: boolean;
  driftResetTriggered: boolean;
  droppedEvent: DroppedPacketEvent | null;
  evictedEvent: DroppedPacketEvent | null;
  nextBuffer: RingBufferSlot[];
}

export interface LatencyMetricSample {
  timestampMs: number;
  redisLockMs: number;
  telemetryUpdateMs: number;
  nodeId: string;
}

export interface LatencyAlertRule {
  id: string;
  metricKey: 'redis_lock_acquisition' | 'telemetry_update_processing';
  metricLabel: string;
  baselineMs: number;
  thresholdPercentAboveBaseline: number;
  sustainedDurationMinutes: number;
  recipients: string[];
  enabled: boolean;
}

export interface AlertEvaluationResult {
  triggered: boolean;
  ruleId: string;
  metricName: string;
  severity: 'warning' | 'critical';
  observedMs: number;
  baselineMs: number;
  thresholdMs: number;
  deviationPercent: number;
  sustainedMinutes: number;
  affectedComponents: string[];
  subject: string;
  body: string;
}

export interface SovereignSwitchboardState {
  cr0Mode: SwitchboardMode;
  cr1FenceLocked: boolean;
  cr4Epoch: number;
  cloudOffloadCeilingPct: number;
  gpuAllocationVgpu: number;
  privateCpuCores: number;
  dailyBudgetUsd: number;
  spend24hUsd: number;
  bucketBStagedKb: number;
  isolationCellsActive: number;
  isolationCellsMax: number;
  unauthorizedDeltaC: number;
  lastKeyShredCount: number;
}

export const INFRASTRUCTURE_NODES: InfrastructureNode[] = [
  {
    id: 'torix-ca-01',
    label: 'Toronto TorIX Vault',
    shortLabel: 'TorIX',
    zone: 'west_vault',
    region: 'Ontario, Canada',
    rttMs: 5.9,
    provenance: 'PLANNED',
    role: 'Primary Canadian bare-metal rack + vlink 2.3 Tbps IXP peering',
    complianceNote: 'Canadian bare-metal custody · Law 25 / Bill C-8 compliant',
    latitude: 43.6532,
    longitude: -79.3832,
  },
  {
    id: 'qix-ca-02',
    label: 'Montreal QIX Vault',
    shortLabel: 'QIX',
    zone: 'west_vault',
    region: 'Quebec, Canada',
    rttMs: 6.2,
    provenance: 'PLANNED',
    role: 'Quebec sovereign compute host + CloudNativePG HA replica',
    complianceNote: 'Quebec in-province residency · Law 25 s. 17 TIA-free zone',
    latitude: 45.5017,
    longitude: -73.5673,
  },
  {
    id: 'vanix-ca-03',
    label: 'Vancouver VanIX Vault',
    shortLabel: 'VanIX',
    zone: 'west_vault',
    region: 'British Columbia, Canada',
    rttMs: 14.4,
    provenance: 'PLANNED',
    role: 'West-coast bare-metal failover + async VIRTUALBD snapshot sink',
    complianceNote: 'Canadian Pacific corridor · Zero U.S. transit path',
    latitude: 49.2827,
    longitude: -123.1207,
  },
  {
    id: 'aws-mtl-burst',
    label: 'AWS Montreal (ca-central-1)',
    shortLabel: 'AWS MTL',
    zone: 'east_cloud',
    region: 'Montreal, Canada (External Cloud)',
    rttMs: 8.4,
    provenance: 'PLANNED',
    role: 'Mode A Bedrock AgentCore + Mode B Nitro Sandboxes burst pool',
    complianceNote: 'Blinded payloads only · Direct Connect $0.02/GB egress',
    latitude: 45.5088,
    longitude: -73.5878,
  },
  {
    id: 'azure-tor-burst',
    label: 'Azure Toronto (Canada Central)',
    shortLabel: 'Azure TOR',
    zone: 'east_cloud',
    region: 'Toronto, Canada (External Cloud)',
    rttMs: 7.8,
    provenance: 'PLANNED',
    role: 'AI Foundry + NCC40ads_H100_v5 Confidential Computing burst pool',
    complianceNote: 'Residency guardrail active · Customer Lockbox + Regional lock',
    latitude: 43.651,
    longitude: -79.347,
  },
  {
    id: 'gcp-mtl-burst',
    label: 'Google Montreal (northamerica-northeast1)',
    shortLabel: 'GCP MTL',
    zone: 'east_cloud',
    region: 'Montreal, Canada (External Cloud)',
    rttMs: 9.1,
    provenance: 'PLANNED',
    role: 'Metered multi-GPU inference burst target returning to Bucket B',
    complianceNote: 'Unverified proposals gated at Write Fence before commit',
    latitude: 45.4972,
    longitude: -73.5789,
  },
];

export const NOV23_REDIS_LOCK_TRACE: RedisLockEvent[] = [
  {
    id: 'rl-01',
    key: 'lock:payment_charge:115',
    operation: 'EVALSHA',
    type: 'success',
    latencyMs: 0.95,
    message: 'Sample Ingest lock payment success',
    nodeId: 'torix-ca-01',
    timestampIso: '2026-11-23T14:22:01.104Z',
  },
  {
    id: 'rl-02',
    key: 'lock:user_auth:9021',
    operation: 'EVALSHA',
    type: 'success',
    latencyMs: 1.15,
    message: 'Sample Ingest lock auth success',
    nodeId: 'qix-ca-02',
    timestampIso: '2026-11-23T14:22:01.412Z',
  },
  {
    id: 'rl-03',
    key: 'lock:user_auth:9021',
    operation: 'EVALSHA',
    type: 'failed',
    latencyMs: 0.35,
    message: 'Sample Ingest lock busy auth (fast-fail contention)',
    nodeId: 'qix-ca-02',
    timestampIso: '2026-11-23T14:22:01.418Z',
  },
  {
    id: 'rl-04',
    key: 'lock:inventory_sku_993',
    operation: 'EVALSHA',
    type: 'success',
    latencyMs: 12.8,
    message: 'Sample Ingest lock inventory spike success',
    nodeId: 'torix-ca-01',
    timestampIso: '2026-11-23T14:22:02.005Z',
  },
  {
    id: 'rl-05',
    key: 'lock:db_backup_worker',
    operation: 'DEL',
    type: 'released',
    latencyMs: 0.45,
    message: 'Sample Ingest lock backup released',
    nodeId: 'vanix-ca-03',
    timestampIso: '2026-11-23T14:22:02.619Z',
  },
];

export const REDIS_LOCK_STRATEGIES: RedisLockStrategySpec[] = [
  {
    id: 'evalsha_legacy',
    name: 'Monolithic EVALSHA (Legacy)',
    command: 'EVALSHA <sha1> 1 lock:inventory_sku_993 <token> 500',
    avgLatencyMs: 12.8,
    p99LatencyMs: 45.2,
    maxThroughputOpsSec: 78,
    reductionPercent: 0,
    summary: 'Single-threaded Lua evaluation blocks event loop during SKU bursts.',
  },
  {
    id: 'atomic_set_nx_px',
    name: 'Atomic SET NX PX (Fast-Fail)',
    command: 'SET lock:inventory_sku_993 <uuid> NX PX 500',
    avgLatencyMs: 0.45,
    p99LatencyMs: 1.1,
    maxThroughputOpsSec: 2220,
    reductionPercent: 96.5,
    summary: 'Single atomic acquisition with 0.35 ms non-blocking contention return.',
  },
  {
    id: 'sharded_atomic_set',
    name: 'Sharded Keys + Atomic SET',
    command: 'SET lock:inventory_sku_993:b{0..3} <uuid> NX PX 500',
    avgLatencyMs: 0.12,
    p99LatencyMs: 0.35,
    maxThroughputOpsSec: 8300,
    reductionPercent: 99.1,
    summary: '4-bucket key sharding distributes hot SKU concurrency across lanes.',
  },
];

export const DEFAULT_DROPPER_CONFIG: DropperConfig = {
  deadbandThresholdMm: 0.8,
  confidenceDecayGateMs: 400,
  resetDriftThresholdMm: 15.0,
  ringBufferCapacity: 24,
  simulatedPacketLossPct: 12,
};

export const DEFAULT_ALERT_RULES: LatencyAlertRule[] = [
  {
    id: 'rule-redis-lock',
    metricKey: 'redis_lock_acquisition',
    metricLabel: 'Redis Lock Acquisition',
    baselineMs: 0.73,
    thresholdPercentAboveBaseline: 10,
    sustainedDurationMinutes: 5,
    recipients: ['eng-oncall@veklom.com', 'sre-alerts@veklom.com'],
    enabled: true,
  },
  {
    id: 'rule-telemetry-update',
    metricKey: 'telemetry_update_processing',
    metricLabel: 'Telemetry Update Processing',
    baselineMs: 2.4,
    thresholdPercentAboveBaseline: 10,
    sustainedDurationMinutes: 5,
    recipients: ['eng-oncall@veklom.com', 'platform-telemetry@veklom.com'],
    enabled: true,
  },
];

export const TIME_RANGE_MS: Record<TimeRangeKey, number> = {
  '15m': 15 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
};

export const DROP_REASON_LABELS: Record<DropReason, string> = {
  deadband: 'Deadband (<0.8mm)',
  buffer_full: 'Buffer Full (24-slot)',
  packet_loss: 'Network Packet Loss',
  confidence_decay: 'Confidence Decay (>400ms)',
};

export function computeRedisBaselineStats(events: RedisLockEvent[]) {
  if (events.length === 0) {
    return {
      totalEvents: 0,
      overallMeanMs: 0,
      nonOutlierMeanMs: 0,
      outlierEvent: null as RedisLockEvent | null,
      outlierMultiplier: 1,
      statusCounts: { success: 0, failed: 0, released: 0 },
    };
  }

  const sorted = [...events].sort((a, b) => b.latencyMs - a.latencyMs);
  const peak = sorted[0];
  const rest = sorted.slice(1);
  const restMean =
    rest.length > 0 ? rest.reduce((acc, item) => acc + item.latencyMs, 0) / rest.length : peak.latencyMs;
  const overallMean = events.reduce((acc, item) => acc + item.latencyMs, 0) / events.length;
  const multiplier = restMean > 0 ? peak.latencyMs / restMean : 1;

  const statusCounts = {
    success: events.filter((e) => e.type === 'success').length,
    failed: events.filter((e) => e.type === 'failed').length,
    released: events.filter((e) => e.type === 'released').length,
  };

  return {
    totalEvents: events.length,
    overallMeanMs: Number(overallMean.toFixed(3)),
    nonOutlierMeanMs: Number(restMean.toFixed(3)),
    outlierEvent: multiplier >= 5 ? peak : null,
    outlierMultiplier: Number(multiplier.toFixed(2)),
    statusCounts,
  };
}

/**
 * Pure Priority-Weighted Dropper evaluation matching the Triad Telemetry spec:
 * - Hard reset bypass when drift > resetDriftThresholdMm (15.0mm)
 * - Confidence decay drop when blackout > confidenceDecayGateMs (400ms)
 * - Simulated packet loss gate
 * - Deadband filter (< 0.8mm non-impulse ambient vibration dropped)
 * - 24-slot ring buffer priority eviction (evicts lowest-energy non-impulse)
 */
export function evaluatePacketWithDropper(
  packet: PacketInput,
  currentBuffer: RingBufferSlot[],
  config: DropperConfig,
): PacketEvaluationOutcome {
  const deviationMm = Number(Math.abs(packet.currentPosMm - packet.lastPosMm).toFixed(3));
  const driftMm = Number(Math.abs(packet.currentPosMm - packet.predictedPosMm).toFixed(3));
  const nextBuffer = currentBuffer.map((slot) => ({ ...slot }));

  // 1. Simulated network packet loss
  if (packet.lossRoll < config.simulatedPacketLossPct) {
    return {
      accepted: false,
      driftResetTriggered: false,
      droppedEvent: {
        id: `drop-${packet.id}`,
        packetId: packet.id,
        timestampMs: packet.timestampMs,
        nodeId: packet.nodeId,
        reason: 'packet_loss',
        deviationMm,
        driftMm,
        bufferOccupancy: nextBuffer.length,
        bufferCapacity: config.ringBufferCapacity,
        isImpulse: packet.isImpulse,
        detail: `Transit frame lost under ${config.simulatedPacketLossPct}% simulated channel loss`,
      },
      evictedEvent: null,
      nextBuffer,
    };
  }

  // 2. Confidence-decay gate during extended connectivity blackout
  if (packet.timeSinceLastSyncMs > config.confidenceDecayGateMs && driftMm <= config.resetDriftThresholdMm) {
    return {
      accepted: false,
      driftResetTriggered: false,
      droppedEvent: {
        id: `drop-${packet.id}`,
        packetId: packet.id,
        timestampMs: packet.timestampMs,
        nodeId: packet.nodeId,
        reason: 'confidence_decay',
        deviationMm,
        driftMm,
        bufferOccupancy: nextBuffer.length,
        bufferCapacity: config.ringBufferCapacity,
        isImpulse: packet.isImpulse,
        detail: `Sync gap ${packet.timeSinceLastSyncMs}ms exceeded ${config.confidenceDecayGateMs}ms decay gate`,
      },
      evictedEvent: null,
      nextBuffer,
    };
  }

  // 3. Hard drift reset bypass (> 15.0 mm)
  if (driftMm > config.resetDriftThresholdMm) {
    const resetSlot: RingBufferSlot = {
      packetId: packet.id,
      energyMm: deviationMm,
      isImpulse: true,
      nodeId: packet.nodeId,
    };
    return {
      accepted: true,
      driftResetTriggered: true,
      droppedEvent: null,
      evictedEvent: null,
      nextBuffer: [resetSlot],
    };
  }

  // 4. Deadband filter (< 0.8 mm ambient micro-vibration)
  if (deviationMm < config.deadbandThresholdMm && !packet.isImpulse) {
    return {
      accepted: false,
      driftResetTriggered: false,
      droppedEvent: {
        id: `drop-${packet.id}`,
        packetId: packet.id,
        timestampMs: packet.timestampMs,
        nodeId: packet.nodeId,
        reason: 'deadband',
        deviationMm,
        driftMm,
        bufferOccupancy: nextBuffer.length,
        bufferCapacity: config.ringBufferCapacity,
        isImpulse: false,
        detail: `Deviation ${deviationMm.toFixed(2)}mm below ${config.deadbandThresholdMm.toFixed(1)}mm deadband`,
      },
      evictedEvent: null,
      nextBuffer,
    };
  }

  // 5. Ring-buffer priority allocation (24 slots)
  let evictedEvent: DroppedPacketEvent | null = null;
  if (nextBuffer.length >= config.ringBufferCapacity) {
    // Find lowest-energy non-impulse slot
    let evictIdx = -1;
    let lowestEnergy = Infinity;
    for (let i = 0; i < nextBuffer.length; i++) {
      if (!nextBuffer[i].isImpulse && nextBuffer[i].energyMm < lowestEnergy) {
        lowestEnergy = nextBuffer[i].energyMm;
        evictIdx = i;
      }
    }

    if (evictIdx === -1 || (!packet.isImpulse && deviationMm <= lowestEnergy)) {
      return {
        accepted: false,
        driftResetTriggered: false,
        droppedEvent: {
          id: `drop-${packet.id}`,
          packetId: packet.id,
          timestampMs: packet.timestampMs,
          nodeId: packet.nodeId,
          reason: 'buffer_full',
          deviationMm,
          driftMm,
          bufferOccupancy: nextBuffer.length,
          bufferCapacity: config.ringBufferCapacity,
          isImpulse: packet.isImpulse,
          detail: `Ring buffer saturated (${nextBuffer.length}/${config.ringBufferCapacity} slots); lower priority rejected`,
        },
        evictedEvent: null,
        nextBuffer,
      };
    }

    const evicted = nextBuffer.splice(evictIdx, 1)[0];
    evictedEvent = {
      id: `evict-${evicted.packetId}-${packet.timestampMs}`,
      packetId: evicted.packetId,
      timestampMs: packet.timestampMs,
      nodeId: evicted.nodeId,
      reason: 'buffer_full',
      deviationMm: evicted.energyMm,
      driftMm: 0,
      bufferOccupancy: config.ringBufferCapacity,
      bufferCapacity: config.ringBufferCapacity,
      isImpulse: false,
      detail: `Evicted ${evicted.energyMm.toFixed(2)}mm slot to admit higher-energy ${packet.isImpulse ? 'impulse' : 'frame'}`,
    };
  }

  nextBuffer.push({
    packetId: packet.id,
    energyMm: deviationMm,
    isImpulse: packet.isImpulse,
    nodeId: packet.nodeId,
  });

  return {
    accepted: true,
    driftResetTriggered: false,
    droppedEvent: null,
    evictedEvent,
    nextBuffer,
  };
}

/** Deterministic PRNG (Mulberry32) for repeatable seed telemetry and unit tests */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSeedDroppedPackets(nowMs: number, count = 180): DroppedPacketEvent[] {
  const rng = createSeededRng(20261124);
  const reasons: DropReason[] = ['deadband', 'buffer_full', 'packet_loss', 'confidence_decay'];
  const reasonWeights = [0.46, 0.25, 0.19, 0.1];
  const nodeIds = INFRASTRUCTURE_NODES.map((n) => n.id);
  const events: DroppedPacketEvent[] = [];

  for (let i = 0; i < count; i++) {
    // Concentrate more events in recent windows while spanning 7 days
    let ageMs: number;
    if (i < 36) {
      ageMs = Math.floor(rng() * TIME_RANGE_MS['15m']);
    } else if (i < 78) {
      ageMs = Math.floor(rng() * TIME_RANGE_MS['1h']);
    } else if (i < 118) {
      ageMs = Math.floor(rng() * TIME_RANGE_MS['6h']);
    } else if (i < 152) {
      ageMs = Math.floor(rng() * TIME_RANGE_MS['24h']);
    } else {
      ageMs = Math.floor(rng() * TIME_RANGE_MS['7d']);
    }

    const r = rng();
    let acc = 0;
    let reason: DropReason = 'deadband';
    for (let j = 0; j < reasons.length; j++) {
      acc += reasonWeights[j];
      if (r <= acc) {
        reason = reasons[j];
        break;
      }
    }

    const nodeIdx = Math.floor(rng() * nodeIds.length);
    const nodeId = nodeIds[nodeIdx];
    const deviationMm =
      reason === 'deadband'
        ? Number((0.08 + rng() * 0.68).toFixed(2))
        : Number((0.95 + rng() * 11.4).toFixed(2));
    const driftMm =
      reason === 'confidence_decay'
        ? Number((3.4 + rng() * 9.5).toFixed(2))
        : Number((0.2 + rng() * 4.2).toFixed(2));
    const bufferOccupancy =
      reason === 'buffer_full' ? 24 : Math.min(24, Math.floor(8 + rng() * 16));

    const detailMap: Record<DropReason, string> = {
      deadband: `Ambient vibration ${deviationMm.toFixed(2)}mm filtered under 0.8mm deadband`,
      buffer_full: `24-slot ring buffer saturated; evicted low-energy frame (${deviationMm.toFixed(2)}mm)`,
      packet_loss: `Packet dropped in transit during ${nodeId} burst window`,
      confidence_decay: `Blackout sync gap >400ms triggered confidence-decay drop`,
    };

    events.push({
      id: `seed-drop-${1000 + i}`,
      packetId: `PKT-${(84000 + i).toString(16).toUpperCase()}`,
      timestampMs: nowMs - ageMs,
      nodeId,
      reason,
      deviationMm,
      driftMm,
      bufferOccupancy,
      bufferCapacity: 24,
      isImpulse: reason === 'packet_loss' && rng() > 0.72,
      detail: detailMap[reason],
    });
  }

  return events.sort((a, b) => b.timestampMs - a.timestampMs);
}

export interface PacketFilterOptions {
  timeRange: TimeRangeKey;
  nodeId: string; // 'all' or specific node id
  reason: DropReason | 'all';
}

export function filterDroppedPackets(
  packets: DroppedPacketEvent[],
  filters: PacketFilterOptions,
  nowMs: number,
): DroppedPacketEvent[] {
  const cutoff = nowMs - TIME_RANGE_MS[filters.timeRange];
  return packets.filter((pkt) => {
    if (pkt.timestampMs < cutoff) return false;
    if (filters.nodeId !== 'all' && pkt.nodeId !== filters.nodeId) return false;
    if (filters.reason !== 'all' && pkt.reason !== filters.reason) return false;
    return true;
  });
}

export interface DropBucket {
  bucketStartMs: number;
  label: string;
  total: number;
  deadband: number;
  buffer_full: number;
  packet_loss: number;
  confidence_decay: number;
}

export function aggregateDroppedPackets(
  filteredPackets: DroppedPacketEvent[],
  timeRange: TimeRangeKey,
  nowMs: number,
  bucketCount = 12,
) {
  const windowMs = TIME_RANGE_MS[timeRange];
  const startMs = nowMs - windowMs;
  const bucketSizeMs = windowMs / bucketCount;

  const buckets: DropBucket[] = Array.from({ length: bucketCount }, (_, idx) => {
    const bStart = startMs + idx * bucketSizeMs;
    const d = new Date(bStart);
    const label =
      timeRange === '7d'
        ? `${d.getMonth() + 1}/${d.getDate()}`
        : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return {
      bucketStartMs: bStart,
      label,
      total: 0,
      deadband: 0,
      buffer_full: 0,
      packet_loss: 0,
      confidence_decay: 0,
    };
  });

  const byReason: Record<DropReason, number> = {
    deadband: 0,
    buffer_full: 0,
    packet_loss: 0,
    confidence_decay: 0,
  };

  const byNode: Record<string, { total: number; topReason: DropReason; reasonCounts: Record<DropReason, number> }> =
    {};

  for (const node of INFRASTRUCTURE_NODES) {
    byNode[node.id] = {
      total: 0,
      topReason: 'deadband',
      reasonCounts: { deadband: 0, buffer_full: 0, packet_loss: 0, confidence_decay: 0 },
    };
  }

  for (const pkt of filteredPackets) {
    byReason[pkt.reason] += 1;

    if (!byNode[pkt.nodeId]) {
      byNode[pkt.nodeId] = {
        total: 0,
        topReason: pkt.reason,
        reasonCounts: { deadband: 0, buffer_full: 0, packet_loss: 0, confidence_decay: 0 },
      };
    }
    byNode[pkt.nodeId].total += 1;
    byNode[pkt.nodeId].reasonCounts[pkt.reason] += 1;

    const rawIdx = Math.floor((pkt.timestampMs - startMs) / bucketSizeMs);
    const idx = Math.max(0, Math.min(bucketCount - 1, rawIdx));
    buckets[idx].total += 1;
    buckets[idx][pkt.reason] += 1;
  }

  for (const nodeId of Object.keys(byNode)) {
    const counts = byNode[nodeId].reasonCounts;
    let best: DropReason = 'deadband';
    let bestVal = -1;
    for (const reason of Object.keys(counts) as DropReason[]) {
      if (counts[reason] > bestVal) {
        bestVal = counts[reason];
        best = reason;
      }
    }
    byNode[nodeId].topReason = best;
  }

  return {
    totalDropped: filteredPackets.length,
    buckets,
    byReason,
    byNode,
  };
}

/**
 * Evaluates whether a latency metric has continuously exceeded
 * baselineMs * (1 + thresholdPercentAboveBaseline / 100) for at least
 * sustainedDurationMinutes ending at the latest sample.
 */
export function evaluateLatencyAlertRule(
  rule: LatencyAlertRule,
  samples: LatencyMetricSample[],
): AlertEvaluationResult {
  const thresholdMs = Number(
    (rule.baselineMs * (1 + rule.thresholdPercentAboveBaseline / 100)).toFixed(3),
  );

  if (!rule.enabled || samples.length === 0) {
    return {
      triggered: false,
      ruleId: rule.id,
      metricName: rule.metricLabel,
      severity: 'warning',
      observedMs: 0,
      baselineMs: rule.baselineMs,
      thresholdMs,
      deviationPercent: 0,
      sustainedMinutes: 0,
      affectedComponents: [],
      subject: '',
      body: '',
    };
  }

  const ordered = [...samples].sort((a, b) => a.timestampMs - b.timestampMs);
  const getVal = (s: LatencyMetricSample) =>
    rule.metricKey === 'redis_lock_acquisition' ? s.redisLockMs : s.telemetryUpdateMs;

  // Walk backward from the latest sample while every sample breaches thresholdMs
  let breachStartIdx = ordered.length;
  for (let i = ordered.length - 1; i >= 0; i--) {
    if (getVal(ordered[i]) > thresholdMs) {
      breachStartIdx = i;
    } else {
      break;
    }
  }

  const latest = ordered[ordered.length - 1];
  const latestVal = getVal(latest);

  if (breachStartIdx >= ordered.length) {
    const devPct = rule.baselineMs > 0 ? ((latestVal - rule.baselineMs) / rule.baselineMs) * 100 : 0;
    return {
      triggered: false,
      ruleId: rule.id,
      metricName: rule.metricLabel,
      severity: 'warning',
      observedMs: Number(latestVal.toFixed(2)),
      baselineMs: rule.baselineMs,
      thresholdMs,
      deviationPercent: Number(devPct.toFixed(1)),
      sustainedMinutes: 0,
      affectedComponents: [latest.nodeId],
      subject: '',
      body: '',
    };
  }

  const breachingSlice = ordered.slice(breachStartIdx);
  const sustainedMs = latest.timestampMs - breachingSlice[0].timestampMs;
  const sustainedMinutes = Number((sustainedMs / 60000).toFixed(2));
  const avgBreachMs =
    breachingSlice.reduce((sum, item) => sum + getVal(item), 0) / breachingSlice.length;
  const peakBreachMs = Math.max(...breachingSlice.map(getVal));
  const deviationPercent =
    rule.baselineMs > 0 ? Number((((avgBreachMs - rule.baselineMs) / rule.baselineMs) * 100).toFixed(1)) : 0;

  const affectedSet = new Set<string>(breachingSlice.map((s) => s.nodeId));
  const affectedComponents = Array.from(affectedSet);
  const triggered = sustainedMinutes >= rule.sustainedDurationMinutes;
  const severity: 'warning' | 'critical' = deviationPercent >= 50 || peakBreachMs >= rule.baselineMs * 3 ? 'critical' : 'warning';

  const subject = `[${severity.toUpperCase()}] ${rule.metricLabel} exceeded baseline by +${deviationPercent.toFixed(1)}% for ${sustainedMinutes.toFixed(1)} min`;
  const body = [
    `Skies by Veklom — Automated Engineering Latency Alert`,
    `Metric: ${rule.metricLabel}`,
    `Policy Threshold: >${rule.thresholdPercentAboveBaseline}% above ${rule.baselineMs.toFixed(2)} ms (${thresholdMs.toFixed(2)} ms) for ≥${rule.sustainedDurationMinutes} min`,
    `Observed Sustained Average: ${avgBreachMs.toFixed(2)} ms (Peak: ${peakBreachMs.toFixed(2)} ms)`,
    `Deviation Above Baseline: +${deviationPercent.toFixed(1)}%`,
    `Sustained Breach Duration: ${sustainedMinutes.toFixed(1)} minutes`,
    `Affected Components: ${affectedComponents.join(', ')}`,
    ``,
    `Action Required: Inspect Bucket B lock ring and Priority-Weighted Dropper ring buffer on affected sovereign nodes.`,
  ].join('\n');

  return {
    triggered,
    ruleId: rule.id,
    metricName: rule.metricLabel,
    severity,
    observedMs: Number(avgBreachMs.toFixed(2)),
    baselineMs: rule.baselineMs,
    thresholdMs,
    deviationPercent,
    sustainedMinutes,
    affectedComponents,
    subject,
    body,
  };
}

export function generateSeedLatencySeries(
  nowMs: number,
  strategy: RedisLockStrategyId,
  injectBreach = false,
): LatencyMetricSample[] {
  const rng = createSeededRng(strategy === 'evalsha_legacy' ? 9931 : strategy === 'atomic_set_nx_px' ? 4501 : 1201);
  const samples: LatencyMetricSample[] = [];
  const stepMs = 60 * 1000; // 1 minute intervals over last 20 minutes
  const points = 20;

  const baseRedis =
    strategy === 'evalsha_legacy' ? 0.72 : strategy === 'atomic_set_nx_px' ? 0.44 : 0.12;
  const baseTelemetry = 2.35;

  for (let i = 0; i < points; i++) {
    const ts = nowMs - (points - 1 - i) * stepMs;
    const isBreachWindow = injectBreach && i >= points - 7; // 6+ minutes sustained breach
    let redisLockMs = baseRedis + (rng() - 0.5) * (baseRedis * 0.14);
    let telemetryUpdateMs = baseTelemetry + (rng() - 0.45) * 0.2;

    if (strategy === 'evalsha_legacy' && i === 12) {
      redisLockMs = 12.8; // Nov 23 single-point inventory SKU outlier (< 5m sustained)
    }
    if (isBreachWindow) {
      redisLockMs = Math.max(redisLockMs, 1.45 + rng() * 11.35);
      telemetryUpdateMs = Math.max(telemetryUpdateMs, 3.1 + rng() * 1.4);
    }

    const nodeId = i % 3 === 0 ? 'torix-ca-01' : i % 3 === 1 ? 'qix-ca-02' : 'vanix-ca-03';
    samples.push({
      timestampMs: ts,
      redisLockMs: Number(Math.max(0.08, redisLockMs).toFixed(2)),
      telemetryUpdateMs: Number(Math.max(0.5, telemetryUpdateMs).toFixed(2)),
      nodeId,
    });
  }

  return samples;
}

export function transitionSwitchboardState(
  state: SovereignSwitchboardState,
  action:
    | { type: 'SET_MODE'; mode: SwitchboardMode }
    | { type: 'STAGE_BUCKET_B'; kb: number }
    | { type: 'COLD_KEY_COMMIT' }
    | { type: 'KEY_SHRED_WIPE' },
): SovereignSwitchboardState {
  switch (action.type) {
    case 'SET_MODE': {
      const cloudOffloadCeilingPct =
        action.mode === '0x01' ? 0 : action.mode === '0x02' ? 95 : 45;
      return {
        ...state,
        cr0Mode: action.mode,
        cr1FenceLocked: true,
        cloudOffloadCeilingPct,
      };
    }
    case 'STAGE_BUCKET_B': {
      return {
        ...state,
        bucketBStagedKb: Math.min(112, Math.max(8, Math.round(action.kb))),
        isolationCellsActive: Math.min(state.isolationCellsMax, state.isolationCellsActive + 1),
        cr4Epoch: state.cr4Epoch + 1,
      };
    }
    case 'COLD_KEY_COMMIT': {
      return {
        ...state,
        bucketBStagedKb: 0,
        cr4Epoch: state.cr4Epoch + 1,
        unauthorizedDeltaC: 0,
      };
    }
    case 'KEY_SHRED_WIPE': {
      return {
        ...state,
        bucketBStagedKb: 0,
        isolationCellsActive: Math.max(1, state.isolationCellsActive - 1),
        unauthorizedDeltaC: 0,
        lastKeyShredCount: state.lastKeyShredCount + 1,
      };
    }
  }
}

export function computeModeCrossoverEconomics(utilizationPct: number) {
  const u = Math.max(5, Math.min(95, utilizationPct));
  const modeACachedPer1M = 2.64;
  const modeAUncachedPer1M = 3.98;
  // Mode B Azure H100 CC ($6.98-$8.90/hr) and Blackwell B200 TEE ($9.32/hr)
  // Calibrated to blueprint anchors: H100 CC ~ $1.72 at 50%, $1.08 at 80%; B200 ~ $1.16 at 50%, $0.73 at 80%
  const modeBH100Per1M = Number((86 / u).toFixed(2));
  const modeBB200Per1M = Number((58 / u).toFixed(2));
  const recommendedMode =
    modeBH100Per1M < modeACachedPer1M
      ? 'Mode B (Confidential TEE)'
      : 'Mode A (Blinded Frontier API)';
  return {
    utilizationPct: u,
    modeACachedPer1M,
    modeAUncachedPer1M,
    modeBH100Per1M,
    modeBB200Per1M,
    recommendedMode,
  };
}

export function canonicalizeJsonRfc8785(value: unknown): string {
  const sort = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(sort);
    if (node !== null && typeof node === 'object') {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(node as Record<string, unknown>).sort()) {
        out[k] = sort((node as Record<string, unknown>)[k]);
      }
      return out;
    }
    return node;
  };
  return JSON.stringify(sort(value));
}

export interface LoadTestReport {
  schemaVersion: string;
  generatedAtUtc: string;
  strategy: RedisLockStrategyId;
  totalPacketsEvaluated: number;
  simulatedPacketLossRate: number;
  p99ThresholdMs: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  thresholdBreached: boolean;
  droppedPackets: DroppedPacketEvent[];
}

export function parseLoadTestJsonLog(rawJson: string): LoadTestReport {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  const metrics = (parsed.metrics ?? {}) as Record<string, unknown>;
  const rawDropped = Array.isArray(parsed.dropped_packets) ? parsed.dropped_packets : [];

  const droppedPackets: DroppedPacketEvent[] = rawDropped.map((item, idx) => {
    const rec = (item ?? {}) as Record<string, unknown>;
    const rawReason = String(rec.reason || 'packet_loss');
    const reason: DropReason =
      rawReason === 'deadband' ||
      rawReason === 'buffer_full' ||
      rawReason === 'packet_loss' ||
      rawReason === 'confidence_decay'
        ? rawReason
        : 'packet_loss';
    return {
      id: String(rec.id || `py-drop-${idx}`),
      packetId: String(rec.packetId || `PY-${idx}`),
      timestampMs: Number(rec.timestampMs) || Date.now(),
      nodeId: String(rec.nodeId || 'torix-ca-01'),
      reason,
      deviationMm: Number(rec.deviationMm) || 0,
      driftMm: Number(rec.driftMm) || 0,
      bufferOccupancy: Number(rec.bufferOccupancy) || 0,
      bufferCapacity: Number(rec.bufferCapacity) || 24,
      isImpulse: Boolean(rec.isImpulse),
      detail: String(rec.detail || 'Imported from Python load test log'),
    };
  });

  const p99LatencyMs = Number(metrics.p99_latency_ms ?? 0);
  const p99ThresholdMs = Number(parsed.p99_threshold_ms ?? 2.0);
  const strategyRaw = String(parsed.strategy || 'evalsha_legacy');
  const strategy: RedisLockStrategyId =
    strategyRaw === 'atomic_set_nx_px' || strategyRaw === 'sharded_atomic_set'
      ? strategyRaw
      : 'evalsha_legacy';

  return {
    schemaVersion: String(parsed.schema_version || '1.0'),
    generatedAtUtc: String(parsed.generated_at_utc || new Date().toISOString()),
    strategy,
    totalPacketsEvaluated: Number(parsed.total_packets_evaluated ?? droppedPackets.length),
    simulatedPacketLossRate: Number(parsed.simulated_packet_loss_rate ?? 0.3),
    p99ThresholdMs,
    p50LatencyMs: Number(metrics.p50_latency_ms ?? 0),
    p95LatencyMs: Number(metrics.p95_latency_ms ?? 0),
    p99LatencyMs,
    thresholdBreached: Boolean(metrics.threshold_breached ?? p99LatencyMs > p99ThresholdMs),
    droppedPackets,
  };
}

export interface EvidenceVerdictTier {
  verdict: string;
  establishes: string;
  currentStatus: 'PASSED' | 'PENDING' | 'NOT_RUN';
}

export const EVIDENCE_VERDICT_TIERS: EvidenceVerdictTier[] = [
  {
    verdict: 'Record schema valid',
    establishes: 'Required fields have acceptable structure (nine assertion results; canonicalization checked separately)',
    currentStatus: 'PASSED',
  },
  {
    verdict: 'Artifact hash matches',
    establishes: 'Artifact bytes match the recorded SHA-256 digest',
    currentStatus: 'PASSED',
  },
  {
    verdict: 'Test outcome matches',
    establishes: 'Observed syscall/errno behavior satisfies the stated expectation',
    currentStatus: 'PENDING',
  },
  {
    verdict: 'Reproduced by another operator',
    establishes: 'Clean-environment rerun by an engineer who did not author the harness',
    currentStatus: 'NOT_RUN',
  },
  {
    verdict: 'Independent assessment completed',
    establishes: 'External assessor evaluated the defined scope (AAL3 conformance pending)',
    currentStatus: 'NOT_RUN',
  },
];

export const SEC_SANDBOX_5_RECORD = {
  assertion_id: 'SEC-SANDBOX.5',
  expected_result: {
    operation: 'write_to_protected_path',
    outcome: 'denied',
    errno: 'EROFS',
  },
  observed_result: {
    operation: 'write_to_protected_path',
    outcome: 'NOT_YET_MEASURED',
    errno: null as string | null,
  },
  artifact_present: true,
  artifact_hash_matches: true,
  test_passed: false,
  verification_status: 'NOT_RUN' as const,
};

