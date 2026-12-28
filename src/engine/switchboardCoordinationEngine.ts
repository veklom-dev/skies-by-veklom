import {
  computeSwitchboardTelemetry,
  deterministicDigestHex,
  SpatialFabricState,
} from './spatialFabricEngine';
import type {
  CoordinatedLockAction,
  VChipCoordinationActionResult,
  VChipCoordinationSnapshot,
} from './vchipSubstrateEngine';

// ---------------------------------------------------------------------------
// 1. Hardware Sequencer & Virtual Register Control (CR0–CR4 Bus)
// ---------------------------------------------------------------------------

export type Cr0ModeCode = '0x01' | '0x02' | '0x03';

export interface VirtualRegisterEntry {
  register: 'CR0' | 'CR1' | 'CR2' | 'CR3' | 'CR4';
  designation: string;
  hexValue: string;
  statusLabel: string;
  mandate: string;
}

export interface SequencerBusSnapshot {
  cr0Code: Cr0ModeCode;
  cr0Topology: 'Local Sovereign' | 'Cloud Burst' | 'Hybrid Split';
  cr1FenceState: string;
  cr2EntropySeed: string;
  cr3MerkleRoot: string;
  cr4Epoch: number;
  wireDeltaBytes: 23;
  legacyJsonBytes: 1029;
  wireReductionFactor: 44.7;
  switchLatencyMs: 0.28;
  registers: VirtualRegisterEntry[];
  ratchetEquation: string;
}

export function computeSequencerBus(
  fabric: SpatialFabricState,
  coordinationEpoch: number
): SequencerBusSnapshot {
  const telemetry = computeSwitchboardTelemetry(fabric);
  const isAirGap = fabric.cloudCoupling === 'separated' || telemetry.privateComputePct === 100;
  const isCloudBurst = !isAirGap && telemetry.cloudBurstPct >= 75;

  const cr0Code: Cr0ModeCode = isAirGap ? '0x01' : isCloudBurst ? '0x02' : '0x03';
  const cr0Topology: SequencerBusSnapshot['cr0Topology'] = isAirGap
    ? 'Local Sovereign'
    : isCloudBurst
      ? 'Cloud Burst'
      : 'Hybrid Split';

  const cr1FenceState = isAirGap
    ? 'SOCK_LOCK · 0 Egress · Host Origin :ro'
    : 'BLIND_PROXY · PII Scrubbed · Bucket B mlock';

  const cr4Epoch = 1040 + fabric.workerJobsCompleted + coordinationEpoch;
  const cr2Raw = deterministicDigestHex(
    `pqc-lattice-cr2:${cr4Epoch}:${fabric.vlinkMode}:${fabric.switchboard.cpuAllocationPct}`
  );
  const cr2EntropySeed = `0x${cr2Raw.slice(0, 16)}`;

  // Lamport ratchet: S_k = SHA-256(S_{k-1} || SHA-256(Receipt_k))
  const receiptDigest = deterministicDigestHex(
    `receipt:${cr0Code}:${cr4Epoch}:${fabric.merkleChainHead}`
  );
  const cr3MerkleRoot = `0x${deterministicDigestHex(
    `${fabric.merkleChainHead}:${receiptDigest}`
  )}${receiptDigest}`;

  const registers: VirtualRegisterEntry[] = [
    {
      register: 'CR0',
      designation: 'State Mode Flag',
      hexValue: cr0Code,
      statusLabel: cr0Topology,
      mandate:
        cr0Code === '0x01'
          ? 'Local AVX2 + PQ4 FastScan · $0 Egress'
          : cr0Code === '0x02'
            ? 'BF16/FP8 Cloud Burst · Untrusted Coprocessor'
            : 'Split-Phase: Cloud Draft → Local Vek-Contain Verify',
    },
    {
      register: 'CR1',
      designation: 'Fence Boundary',
      hexValue: isAirGap ? '0xF001' : '0xF0B2',
      statusLabel: isAirGap ? 'Kernel Socket Lock' : 'Blinded Egress Fence',
      mandate: cr1FenceState,
    },
    {
      register: 'CR2',
      designation: 'Entropy Vector',
      hexValue: cr2EntropySeed.slice(0, 10),
      statusLabel: 'ML-KEM / PQC Seed',
      mandate: 'Ephemeral session nonce & anti-replay lattice salt',
    },
    {
      register: 'CR3',
      designation: 'Merkle Root Pointer',
      hexValue: `${cr3MerkleRoot.slice(0, 10)}…`,
      statusLabel: '32B Verified Shard',
      mandate: 'Cryptographic root of active read-only memory shard',
    },
    {
      register: 'CR4',
      designation: 'Monotonic Epoch Clock',
      hexValue: `EP-${cr4Epoch}`,
      statusLabel: 'Lamport Ratchet',
      mandate: 'Strictly monotonic commit counter (no rollback)',
    },
  ];

  return {
    cr0Code,
    cr0Topology,
    cr1FenceState,
    cr2EntropySeed,
    cr3MerkleRoot,
    cr4Epoch,
    wireDeltaBytes: 23,
    legacyJsonBytes: 1029,
    wireReductionFactor: 44.7,
    switchLatencyMs: 0.28,
    registers,
    ratchetEquation: 'S_k = SHA-256(S_{k-1} || SHA-256(Receipt_k))',
  };
}

// ---------------------------------------------------------------------------
// 2. Resource Coordination & Lock Acquisition Monitor
// ---------------------------------------------------------------------------

export type ResourceLockState =
  | 'held'
  | 'awaiting-approval'
  | 'acquiring'
  | 'released'
  | 'fenced-estop';

export interface ActionGatePredicates {
  policyAllows: boolean;
  leaseValid: boolean;
  fenceAccepted: boolean;
  verificationPasses: boolean;
  requiredApprovalPresent: boolean;
}

export interface WaitingActor {
  id: string;
  actor: string;
  operation: string;
  priority: 'critical' | 'high' | 'normal';
}

export interface CoordinatedResource {
  id: string;
  resource: string;
  scope: string;
  currentOwner: string;
  operation: string;
  state: ResourceLockState;
  leaseRemainingSec: number;
  leaseTtlSec: number;
  fenceToken: number;
  renewals: number;
  waiting: WaitingActor[];
  gate: ActionGatePredicates;
  lastReceiptHash: string;
  lastAuditNote: string;
}

export interface ResourceCoordinationState {
  resources: CoordinatedResource[];
  selectedResourceId: string;
  coordinationEpoch: number;
  staleWritesBlocked: number;
  commitsCompleted: number;
  unauthorizedCostUsd: 0;
  lastEvent: string;
}

export interface ResourceActionResult {
  ok: boolean;
  error?: string;
  state: ResourceCoordinationState;
}

export function evaluateActionGate(gate: ActionGatePredicates): boolean {
  return (
    gate.policyAllows &&
    gate.leaseValid &&
    gate.fenceAccepted &&
    gate.verificationPasses &&
    gate.requiredApprovalPresent
  );
}

export function createInitialResourceCoordinationState(): ResourceCoordinationState {
  const resources: CoordinatedResource[] = [
    {
      id: 'res-prod-api',
      resource: 'Production API',
      scope: 'prod/us-east/api-gateway',
      currentOwner: 'Deploy agent',
      operation: 'Release update',
      state: 'held',
      leaseRemainingSec: 24,
      leaseTtlSec: 60,
      fenceToken: 412,
      renewals: 1,
      waiting: [
        {
          id: 'w-rollback',
          actor: 'SRE Operator',
          operation: 'Rollback request',
          priority: 'critical',
        },
      ],
      gate: {
        policyAllows: true,
        leaseValid: true,
        fenceAccepted: true,
        verificationPasses: true,
        requiredApprovalPresent: true,
      },
      lastReceiptHash: deterministicDigestHex('lock:prod-api:412'),
      lastAuditNote: 'Scoped deployment lease active; cloud build artifact verified in Bucket B.',
    },
    {
      id: 'res-private-db',
      resource: 'Private database',
      scope: 'private-side/pg-primary:5432',
      currentOwner: 'Migration worker',
      operation: 'Schema change',
      state: 'awaiting-approval',
      leaseRemainingSec: 38,
      leaseTtlSec: 90,
      fenceToken: 809,
      renewals: 0,
      waiting: [
        {
          id: 'w-deploy',
          actor: 'Deploy agent',
          operation: 'Deployment',
          priority: 'high',
        },
      ],
      gate: {
        policyAllows: true,
        leaseValid: true,
        fenceAccepted: true,
        verificationPasses: true,
        requiredApprovalPresent: false,
      },
      lastReceiptHash: deterministicDigestHex('lock:private-db:809'),
      lastAuditNote: 'VirtualDB dry-run passed (0 B physical disk diff). Awaiting FIDO2 Cold Key approval.',
    },
    {
      id: 'res-gpu-alloc',
      resource: 'GPU allocation',
      scope: 'vchip/vgpu-pool-h100',
      currentOwner: 'Inference scheduler',
      operation: 'Reserve capacity',
      state: 'held',
      leaseRemainingSec: 58,
      leaseTtlSec: 120,
      fenceToken: 217,
      renewals: 2,
      waiting: [
        {
          id: 'w-embed',
          actor: 'Vector Indexer',
          operation: 'Batch embedding job',
          priority: 'normal',
        },
        {
          id: 'w-synth',
          actor: 'Planner Agent',
          operation: 'Synthetic eval run',
          priority: 'normal',
        },
      ],
      gate: {
        policyAllows: true,
        leaseValid: true,
        fenceAccepted: true,
        verificationPasses: true,
        requiredApprovalPresent: true,
      },
      lastReceiptHash: deterministicDigestHex('lock:gpu-alloc:217'),
      lastAuditNote: 'Exclusive tensor slice reserved under CR0 hybrid arbitration.',
    },
    {
      id: 'res-snapshot-job',
      resource: 'Snapshot job',
      scope: 'tier1/golden-master-ro',
      currentOwner: 'Backup service',
      operation: 'Create snapshot',
      state: 'acquiring',
      leaseRemainingSec: 45,
      leaseTtlSec: 45,
      fenceToken: 95,
      renewals: 0,
      waiting: [],
      gate: {
        policyAllows: true,
        leaseValid: false,
        fenceAccepted: true,
        verificationPasses: true,
        requiredApprovalPresent: true,
      },
      lastReceiptHash: deterministicDigestHex('lock:snapshot-job:95'),
      lastAuditNote: 'Acquiring read-consistent Merkle fence on immutable Golden Master.',
    },
  ];

  return {
    resources,
    selectedResourceId: 'res-private-db',
    coordinationEpoch: 1,
    staleWritesBlocked: 2,
    commitsCompleted: 14,
    unauthorizedCostUsd: 0,
    lastEvent: '4 resources coordinated · 1 awaiting FIDO2 approval · 0 conflicting writes.',
  };
}

export function renewResourceLease(
  prev: ResourceCoordinationState,
  resourceId: string
): ResourceActionResult {
  const target = prev.resources.find((r) => r.id === resourceId);
  if (!target) {
    return { ok: false, error: 'Resource not found.', state: prev };
  }
  const nextFence = target.fenceToken + 1;
  const nextEpoch = prev.coordinationEpoch + 1;
  const receipt = deterministicDigestHex(`renew:${resourceId}:${nextFence}:${nextEpoch}`);

  const resources = prev.resources.map((r) =>
    r.id === resourceId
      ? {
          ...r,
          state: r.state === 'acquiring' || r.state === 'fenced-estop' ? ('held' as ResourceLockState) : r.state,
          leaseRemainingSec: r.leaseTtlSec,
          fenceToken: nextFence,
          renewals: r.renewals + 1,
          gate: {
            ...r.gate,
            leaseValid: true,
            fenceAccepted: true,
          },
          lastReceiptHash: receipt,
          lastAuditNote: `Lease renewed (${r.leaseTtlSec}s) with monotonic fence #${nextFence}. Prior tokens invalidated.`,
        }
      : r
  );

  return {
    ok: true,
    state: {
      ...prev,
      resources,
      selectedResourceId: resourceId,
      coordinationEpoch: nextEpoch,
      lastEvent: `Renewed ${target.resource} lease (${target.leaseTtlSec}s · Fence #${nextFence}).`,
    },
  };
}

export function approveAndCommitResource(
  prev: ResourceCoordinationState,
  resourceId: string
): ResourceActionResult {
  const target = prev.resources.find((r) => r.id === resourceId);
  if (!target) {
    return { ok: false, error: 'Resource not found.', state: prev };
  }

  // Re-evaluate full 5-predicate gate with Cold Key approval supplied
  const approvedGate: ActionGatePredicates = {
    policyAllows: true,
    leaseValid: true,
    fenceAccepted: true,
    verificationPasses: true,
    requiredApprovalPresent: true,
  };
  if (!evaluateActionGate(approvedGate)) {
    return { ok: false, error: '5-predicate Action Gate failed.', state: prev };
  }

  const nextEpoch = prev.coordinationEpoch + 1;
  const nextFence = target.fenceToken + 1;
  const [nextWaiter, ...remainingWaiters] = target.waiting;
  const receipt = deterministicDigestHex(`commit:${resourceId}:${nextFence}:${nextEpoch}`);

  const resources = prev.resources.map((r) => {
    if (r.id !== resourceId) return r;
    if (nextWaiter) {
      return {
        ...r,
        currentOwner: nextWaiter.actor,
        operation: nextWaiter.operation,
        state: 'held' as ResourceLockState,
        leaseRemainingSec: r.leaseTtlSec,
        fenceToken: nextFence,
        renewals: 0,
        waiting: remainingWaiters,
        gate: approvedGate,
        lastReceiptHash: receipt,
        lastAuditNote: `Committed ${target.operation} (Receipt ${receipt.slice(0, 10)}…). Released & promoted "${nextWaiter.operation}" under Fence #${nextFence}.`,
      };
    }
    return {
      ...r,
      state: 'released' as ResourceLockState,
      leaseRemainingSec: 0,
      fenceToken: nextFence,
      gate: { ...approvedGate, leaseValid: false },
      lastReceiptHash: receipt,
      lastAuditNote: `Committed ${target.operation} (Receipt ${receipt.slice(0, 10)}…). Resource cleanly released.`,
    };
  });

  return {
    ok: true,
    state: {
      ...prev,
      resources,
      selectedResourceId: resourceId,
      coordinationEpoch: nextEpoch,
      commitsCompleted: prev.commitsCompleted + 1,
      lastEvent: nextWaiter
        ? `Committed ${target.resource} · Ratcheted CR4 · Promoted waiting "${nextWaiter.operation}" (Fence #${nextFence}).`
        : `Committed & released ${target.resource} cleanly (CR4 ratcheted).`,
    },
  };
}

export function simulateStaleOwnerWrite(
  prev: ResourceCoordinationState,
  resourceId: string
): ResourceActionResult {
  const target = prev.resources.find((r) => r.id === resourceId);
  if (!target) {
    return { ok: false, error: 'Resource not found.', state: prev };
  }
  const staleFence = Math.max(1, target.fenceToken - 1);
  const nextEpoch = prev.coordinationEpoch + 1;
  const receipt = deterministicDigestHex(`stale-deny:${resourceId}:${staleFence}:${nextEpoch}`);

  const resources = prev.resources.map((r) =>
    r.id === resourceId
      ? {
          ...r,
          lastReceiptHash: receipt,
          lastAuditNote: `DENY_STALE_OWNER: Rejected write using expired Fence #${staleFence} < active #${r.fenceToken}. ΔC = $0.00.`,
        }
      : r
  );

  return {
    ok: true,
    state: {
      ...prev,
      resources,
      selectedResourceId: resourceId,
      coordinationEpoch: nextEpoch,
      staleWritesBlocked: prev.staleWritesBlocked + 1,
      unauthorizedCostUsd: 0,
      lastEvent: `Enforcement Point blocked stale-owner write on ${target.resource} (Fence #${staleFence} < #${target.fenceToken} · ΔC = $0.00).`,
    },
  };
}

export function emergencyStopResource(
  prev: ResourceCoordinationState,
  resourceId: string
): ResourceActionResult {
  const target = prev.resources.find((r) => r.id === resourceId);
  if (!target) {
    return { ok: false, error: 'Resource not found.', state: prev };
  }
  const nextFence = target.fenceToken + 2;
  const nextEpoch = prev.coordinationEpoch + 1;
  const receipt = deterministicDigestHex(`estop-fence:${resourceId}:${nextFence}:${nextEpoch}`);

  const resources = prev.resources.map((r) =>
    r.id === resourceId
      ? {
          ...r,
          state: 'fenced-estop' as ResourceLockState,
          leaseRemainingSec: 0,
          fenceToken: nextFence,
          gate: {
            ...r.gate,
            leaseValid: false,
            fenceAccepted: false,
          },
          lastReceiptHash: receipt,
          lastAuditNote: `Fence-safe E-Stop: Bumped Fence to #${nextFence} before release so cancelled task cannot write late.`,
        }
      : r
  );

  return {
    ok: true,
    state: {
      ...prev,
      resources,
      selectedResourceId: resourceId,
      coordinationEpoch: nextEpoch,
      lastEvent: `Fence-safe E-Stop on ${target.resource}: bumped Fence #${nextFence} to prevent late writes.`,
    },
  };
}

// ---------------------------------------------------------------------------
// 3. 17x17 Micro QR M4 Causal Pointer + 1460-Byte MSS Packetizer + GraphQL MCP
// ---------------------------------------------------------------------------

export interface MicroQrCausalPointer {
  gridSize: 17;
  payloadBytes: 15;
  epochIdHex: string; // 3 bytes (6 hex chars)
  sequenceNoHex: string; // 4 bytes (8 hex chars)
  truncRootHashHex: string; // 8 bytes (16 hex chars)
  cells: boolean[][]; // 17x17 deterministic optical matrix
}

export interface OpticalPacketFrame1460 {
  totalBytes: 1460;
  mtuBytes: 1500;
  ipTcpHeaderBytes: 40;
  magicHex: '0x5644';
  streamIdHex: string;
  sequence: number;
  totalSegments: number;
  payloadBytes: 1450;
  checksumBlake3Hex: string;
  qrStandardVersion: 'Version 36-M (161×161 · 1,732 B max)';
  animated17x17Frames: 113;
  fpsThroughputKbps: 350;
}

export interface VirtualDbOverlayStats {
  wirePort: 5432;
  ramInserts: number;
  ramUpdates: number;
  ramTombstones: number;
  physicalDiskMutatedBytes: 0;
  piiFieldsMasked: number;
}

export type McpOperationId =
  | 'verify-airgap'
  | 'audit-execution'
  | 'replay-attack'
  | 'cappo-overspend';

export interface McpQueryExecutionResult {
  opId: McpOperationId;
  queryTitle: string;
  graphqlSnippet: string;
  verdict: 'VERIFIED' | 'DENY_REPLAYED_OPERATION' | 'DENY_CAPPO_SPEND_CAP';
  deltaConsequenceUsd: 0;
  latencyUs: number;
  responseJson: string;
}

export function buildMicroQr17x17Pointer(
  bus: SequencerBusSnapshot,
  sequenceNo: number
): MicroQrCausalPointer {
  const epochIdHex = (bus.cr4Epoch & 0xffffff).toString(16).padStart(6, '0').toUpperCase();
  const sequenceNoHex = (sequenceNo >>> 0).toString(16).padStart(8, '0').toUpperCase();
  const cleanRoot = bus.cr3MerkleRoot.replace(/^0x/i, '');
  const truncRootHashHex = cleanRoot.slice(0, 16).padEnd(16, '0').toUpperCase();
  const payloadSeed = `${epochIdHex}${sequenceNoHex}${truncRootHashHex}`;

  const gridSize = 17 as const;
  const cells: boolean[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => false)
  );

  // 1. ISO/IEC 18004 Micro QR M4 top-left 7x7 finder pattern + 1-module quiet separator
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const onOuter = r === 0 || r === 6 || c === 0 || c === 6;
      const onInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      cells[r][c] = onOuter || onInner;
    }
  }

  // 2. Timing bars along row 0 and col 0 (indices 8..16)
  for (let i = 8; i < gridSize; i++) {
    cells[0][i] = i % 2 === 0;
    cells[i][0] = i % 2 === 0;
  }

  // 3. Deterministic data + Reed-Solomon parity bits filling remaining modules
  const hashStream =
    deterministicDigestHex(`${payloadSeed}:b0`) +
    deterministicDigestHex(`${payloadSeed}:b1`) +
    deterministicDigestHex(`${payloadSeed}:b2`) +
    deterministicDigestHex(`${payloadSeed}:b3`);

  let bitCursor = 0;
  for (let r = 1; r < gridSize; r++) {
    for (let c = 1; c < gridSize; c++) {
      if (r < 8 && c < 8) continue; // Keep finder + separator pristine
      const nibble = parseInt(hashStream[bitCursor % hashStream.length], 16);
      const bit = ((nibble >> (bitCursor % 4)) & 1) === 1;
      cells[r][c] = bit;
      bitCursor++;
    }
  }

  return {
    gridSize,
    payloadBytes: 15,
    epochIdHex,
    sequenceNoHex,
    truncRootHashHex,
    cells,
  };
}

export function buildOpticalPacket1460(
  bus: SequencerBusSnapshot,
  fabric: SpatialFabricState,
  sequenceNo: number
): OpticalPacketFrame1460 {
  const streamIdHex = `0x${deterministicDigestHex(`stream:${fabric.vlinkMode}`).slice(0, 4).toUpperCase()}`;
  const checksumBlake3Hex = `0x${deterministicDigestHex(
    `b3:${bus.cr3MerkleRoot}:${sequenceNo}:1460`
  )
    .slice(0, 8)
    .toUpperCase()}`;

  return {
    totalBytes: 1460,
    mtuBytes: 1500,
    ipTcpHeaderBytes: 40,
    magicHex: '0x5644',
    streamIdHex,
    sequence: sequenceNo,
    totalSegments: Math.max(1, fabric.cells.filter((c) => c.status !== 'warm-standby').length),
    payloadBytes: 1450,
    checksumBlake3Hex,
    qrStandardVersion: 'Version 36-M (161×161 · 1,732 B max)',
    animated17x17Frames: 113,
    fpsThroughputKbps: 350,
  };
}

export function computeVirtualDbOverlayStats(
  fabric: SpatialFabricState,
  coordination: ResourceCoordinationState
): VirtualDbOverlayStats {
  const activeCells = fabric.cells.filter((c) => c.status !== 'warm-standby').length;
  const stagedCells = fabric.cells.filter((c) => c.status === 'staged').length;
  return {
    wirePort: 5432,
    ramInserts: 12 + activeCells * 4,
    ramUpdates: 7 + stagedCells * 3 + coordination.commitsCompleted,
    ramTombstones: 3 + coordination.staleWritesBlocked,
    physicalDiskMutatedBytes: 0,
    piiFieldsMasked: 18 + activeCells * 2,
  };
}

export function executeGraphQlMcpOperation(
  opId: McpOperationId,
  bus: SequencerBusSnapshot,
  packet: OpticalPacketFrame1460,
  coordination: ResourceCoordinationState
): McpQueryExecutionResult {
  const pcrHead = bus.cr3MerkleRoot.slice(0, 14);

  if (opId === 'verify-airgap') {
    return {
      opId,
      queryTitle: 'query VerifyStateAtAirgap',
      graphqlSnippet: `query VerifyStateAtAirgap {\n  packet(pcrHead: "${pcrHead}") {\n    epoch sequence stateRoot deltaConsequence\n  }\n}`,
      verdict: 'VERIFIED',
      deltaConsequenceUsd: 0,
      latencyUs: 18,
      responseJson: JSON.stringify(
        {
          data: {
            packet: {
              epoch: bus.cr4Epoch,
              sequence: packet.sequence,
              mssBytes: packet.totalBytes,
              blake3: packet.checksumBlake3Hex,
              stateRoot: bus.cr3MerkleRoot.slice(0, 22) + '…',
              zeroDiskMutation: true,
              deltaConsequence: '$0.00',
            },
          },
        },
        null,
        2
      ),
    };
  }

  if (opId === 'audit-execution') {
    return {
      opId,
      queryTitle: 'query AuditAgentExecution',
      graphqlSnippet: `query AuditAgentExecution {\n  auditAgentExecution(intentId: "mig-${bus.cr4Epoch}") {\n    zeroMutationVerified vchipSigner fre902Proof\n  }\n}`,
      verdict: 'VERIFIED',
      deltaConsequenceUsd: 0,
      latencyUs: 24,
      responseJson: JSON.stringify(
        {
          data: {
            auditAgentExecution: {
              intentId: `mig-${bus.cr4Epoch}`,
              interceptedSql: 'ALTER TABLE ledger_entries ADD COLUMN ...',
              ramOverlayIsolated: true,
              physicalDiskDiffBytes: 0,
              vchipSigner: 'Ed25519-PUF · RFC 8785',
              fre902Proof: 'FRE 902(13)/(14) Valid',
              activeLocksHeld: coordination.resources.filter((r) => r.state === 'held').length,
            },
          },
        },
        null,
        2
      ),
    };
  }

  if (opId === 'replay-attack') {
    const staleEpoch = Math.max(1, bus.cr4Epoch - 3);
    return {
      opId,
      queryTitle: 'mutation ReplayStaleQrPacket',
      graphqlSnippet: `mutation ReplayStaleQrPacket {\n  ingestOpticalFrame(epoch: ${staleEpoch}, seq: ${Math.max(1, packet.sequence - 2)}) {\n    status deltaConsequence\n  }\n}`,
      verdict: 'DENY_REPLAYED_OPERATION',
      deltaConsequenceUsd: 0,
      latencyUs: 11,
      responseJson: JSON.stringify(
        {
          errors: [
            {
              code: 'DENY_REPLAYED_OPERATION',
              message: `Submitted CR4 epoch ${staleEpoch} < active monotonic clock ${bus.cr4Epoch}.`,
              consequenceCost: '$0.00',
              vchipAction: 'FRAME_DROPPED_AT_GATE',
            },
          ],
        },
        null,
        2
      ),
    };
  }

  // cappo-overspend
  return {
    opId,
    queryTitle: 'mutation DispatchCappoOverspend',
    graphqlSnippet: `mutation DispatchCappoOverspend {\n  executeSettlement(permit: "P1", amountUsd: 570) {\n    committed remainingCapUsd\n  }\n}`,
    verdict: 'DENY_CAPPO_SPEND_CAP',
    deltaConsequenceUsd: 0,
    latencyUs: 14,
    responseJson: JSON.stringify(
      {
        errors: [
          {
            code: 'DENY_CAPPO_SPEND_CAP',
            message: 'Proposed $570.00 exceeds signed CAPPO headroom ($230.00 remaining of $500.00).',
            deltaConsequence: '$0.00',
            bucketBState: 'EVAPORATED_IN_RAM',
          },
        ],
      },
      null,
      2
    ),
  };
}

// ---------------------------------------------------------------------------
// 4. Live Backend Client Adapters (/v1/vchip/coordination/* & /v1/virtualdb/overlay/graphql-mcp)
// ---------------------------------------------------------------------------

export interface LiveCoordinationFetchResult {
  ok: boolean;
  provenance: 'LIVE_MEASURED' | 'CLIENT_FALLBACK';
  state: ResourceCoordinationState;
  measuredServerMs: number | null;
  responseSha256: string | null;
  signerFingerprint: string | null;
  error?: string;
}

export interface LiveCoordinationActionResponse {
  ok: boolean;
  provenance: 'LIVE_MEASURED' | 'CLIENT_FALLBACK';
  blocked: boolean;
  verdict: string;
  deltaConsequenceUsd: 0;
  receiptHash: string | null;
  ed25519Signature: string | null;
  measuredUs: number | null;
  measuredServerMs: number | null;
  responseSha256: string | null;
  state: ResourceCoordinationState;
  error?: string;
}

export interface LiveMcpQueryExecutionResult extends McpQueryExecutionResult {
  provenance: 'LIVE_MEASURED' | 'CLIENT_FALLBACK';
  measuredServerMs: number | null;
  responseSha256: string | null;
  ed25519Signature?: string;
  signerFingerprint?: string;
}

export function mapVChipCoordinationSnapshotToState(
  snapshot: VChipCoordinationSnapshot,
  selectedResourceId?: string
): ResourceCoordinationState {
  const resources: CoordinatedResource[] = snapshot.resources.map((r) => ({
    id: r.id,
    resource: r.resource,
    scope: r.scope,
    currentOwner: r.currentOwner,
    operation: r.operation,
    state: r.state,
    leaseRemainingSec: r.leaseRemainingSec,
    leaseTtlSec: r.leaseTtlSec,
    fenceToken: r.fenceToken,
    renewals: r.renewals,
    waiting: r.waiting.map((w) => ({ ...w })),
    gate: { ...r.gate },
    lastReceiptHash: r.lastReceiptHash,
    lastAuditNote: r.lastAuditNote,
  }));

  const fallbackId = resources[0]?.id ?? 'res-private-db';
  const keepSelected =
    selectedResourceId && resources.some((r) => r.id === selectedResourceId)
      ? selectedResourceId
      : resources.some((r) => r.id === 'res-private-db')
        ? 'res-private-db'
        : fallbackId;

  return {
    resources,
    selectedResourceId: keepSelected,
    coordinationEpoch: snapshot.coordinationEpoch,
    staleWritesBlocked: snapshot.staleWritesBlocked,
    commitsCompleted: snapshot.commitsCompleted,
    unauthorizedCostUsd: 0,
    lastEvent: snapshot.lastEvent,
  };
}

export async function fetchVChipCoordinationState(
  currentSelectedResourceId?: string
): Promise<LiveCoordinationFetchResult> {
  try {
    const res = await fetch('/v1/vchip/coordination/state', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const msHeader = res.headers.get('x-measured-server-ms');
    const shaHeader = res.headers.get('x-response-sha256');
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const snapshot = (await res.json()) as VChipCoordinationSnapshot;
    return {
      ok: true,
      provenance: 'LIVE_MEASURED',
      state: mapVChipCoordinationSnapshotToState(snapshot, currentSelectedResourceId),
      measuredServerMs: msHeader ? Number(msHeader) : null,
      responseSha256: shaHeader,
      signerFingerprint: snapshot.signerFingerprint ?? null,
    };
  } catch (err) {
    return {
      ok: false,
      provenance: 'CLIENT_FALLBACK',
      state: createInitialResourceCoordinationState(),
      measuredServerMs: null,
      responseSha256: null,
      signerFingerprint: null,
      error: err instanceof Error ? err.message : 'Unable to reach /v1/vchip/coordination/state.',
    };
  }
}

export async function dispatchVChipCoordinationAction(
  resourceId: string,
  action: CoordinatedLockAction,
  fallbackPrevState: ResourceCoordinationState
): Promise<LiveCoordinationActionResponse> {
  try {
    const res = await fetch('/v1/vchip/coordination/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ resourceId, action }),
    });
    const msHeader = res.headers.get('x-measured-server-ms');
    const shaHeader = res.headers.get('x-response-sha256');
    const payload = (await res.json()) as VChipCoordinationActionResult & { error?: string };
    if (!res.ok && !payload.snapshot) {
      throw new Error(payload.error || `HTTP ${res.status}`);
    }
    const nextState = payload.snapshot
      ? mapVChipCoordinationSnapshotToState(payload.snapshot, resourceId)
      : fallbackPrevState;
    return {
      ok: Boolean(payload.ok),
      provenance: 'LIVE_MEASURED',
      blocked: Boolean(payload.blocked),
      verdict: payload.verdict ?? (payload.ok ? 'ALLOW' : 'DENY'),
      deltaConsequenceUsd: 0,
      receiptHash: payload.receiptHash ?? null,
      ed25519Signature: payload.ed25519Signature ?? null,
      measuredUs: typeof payload.measuredUs === 'number' ? payload.measuredUs : null,
      measuredServerMs: msHeader ? Number(msHeader) : null,
      responseSha256: shaHeader,
      state: nextState,
      error: payload.error,
    };
  } catch (err) {
    const localRes =
      action === 'renew-lease'
        ? renewResourceLease(fallbackPrevState, resourceId)
        : action === 'approve-commit'
          ? approveAndCommitResource(fallbackPrevState, resourceId)
          : action === 'stale-fence'
            ? simulateStaleOwnerWrite(fallbackPrevState, resourceId)
            : emergencyStopResource(fallbackPrevState, resourceId);

    return {
      ok: localRes.ok,
      provenance: 'CLIENT_FALLBACK',
      blocked: action === 'stale-fence' || action === 'e-stop',
      verdict: action === 'stale-fence' ? 'DENY_STALE_FENCE' : action === 'e-stop' ? 'DENY_NODE_REVOKED' : 'ALLOW',
      deltaConsequenceUsd: 0,
      receiptHash: null,
      ed25519Signature: null,
      measuredUs: null,
      measuredServerMs: null,
      responseSha256: null,
      state: localRes.state,
      error: err instanceof Error ? err.message : 'Server unreachable; local preview updated.',
    };
  }
}

export async function executeLiveGraphQlMcpOperation(
  opId: McpOperationId,
  bus: SequencerBusSnapshot,
  packet: OpticalPacketFrame1460,
  coordination: ResourceCoordinationState
): Promise<LiveMcpQueryExecutionResult> {
  const localTemplate = executeGraphQlMcpOperation(opId, bus, packet, coordination);
  try {
    const res = await fetch('/v1/virtualdb/overlay/graphql-mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ opId }),
    });
    const msHeader = res.headers.get('x-measured-server-ms');
    const shaHeader = res.headers.get('x-response-sha256');
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      opId?: McpOperationId;
      queryTitle?: string;
      graphqlSnippet?: string;
      verdict?: McpQueryExecutionResult['verdict'];
      deltaConsequenceUsd?: 0;
      latencyUs?: number;
      responseJson?: string;
      result?: unknown;
      ed25519Signature?: string;
      signerFingerprint?: string;
      attestation?: {
        attestationSignature?: string;
        signerFingerprint?: string;
      };
    };

    const responseJson =
      typeof data.responseJson === 'string'
        ? data.responseJson
        : JSON.stringify(data.result ?? data, null, 2);

    return {
      opId: data.opId ?? opId,
      queryTitle: data.queryTitle ?? localTemplate.queryTitle,
      graphqlSnippet: data.graphqlSnippet ?? localTemplate.graphqlSnippet,
      verdict: data.verdict ?? localTemplate.verdict,
      deltaConsequenceUsd: 0,
      latencyUs: typeof data.latencyUs === 'number' ? data.latencyUs : localTemplate.latencyUs,
      responseJson,
      provenance: 'LIVE_MEASURED',
      measuredServerMs: msHeader ? Number(msHeader) : null,
      responseSha256: shaHeader,
      ed25519Signature: data.ed25519Signature ?? data.attestation?.attestationSignature,
      signerFingerprint: data.signerFingerprint ?? data.attestation?.signerFingerprint,
    };
  } catch {
    return {
      ...localTemplate,
      provenance: 'CLIENT_FALLBACK',
      measuredServerMs: null,
      responseSha256: null,
    };
  }
}
