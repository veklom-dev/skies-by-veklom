export type AccessMode = 'peek-only' | 'cold-key-authorized';
export type CellStatus = 'running' | 'awaiting-approval' | 'incinerated' | 'dead-letter-queue';
export type RuntimeType = 'microvm' | 'wasm' | 'serverless' | 'native';
export type DoorId = 'door-1' | 'door-2' | 'door-3';
export type AlertSeverity = 'info' | 'warning' | 'critical';
export type LifecyclePhase = 1 | 2 | 3 | 4 | 5;

export interface GoldenFile {
  path: string;
  sizeBytes: number;
  sha256: string;
  permissions: string;
  immutableFlag: boolean;
  preview: string;
}

export interface MirrorChange {
  id: string;
  path: string;
  operation: 'modify' | 'delete-blocked-on-master' | 'create';
  summary: string;
  diffPreview: string;
  timestamp: string;
  riskLevel: 'low' | 'elevated' | 'critical';
}

export interface AgentCommandLog {
  id: string;
  timestamp: string;
  command: string;
  stdout: string;
  blockedRealEffect: boolean;
  cowDeltaKb: number;
}

export interface ExecutionCell {
  id: string;
  name: string;
  agentProfile: string;
  runtime: RuntimeType;
  status: CellStatus;
  lifecyclePhase: LifecyclePhase;
  nodeId: string;
  meshIp: string;
  internalDns: string;
  bootTimeMs: number;
  snapshotTimeMs: number;
  vsockCid: number;
  quicUdpPort: number;
  tcpPortsExposed: number;
  vChipEnclave: string;
  virtualDbMirror: string;
  vGpuSlice: string;
  memorySnapshotHash: string;
  cowUsageMb: number;
  restartAttempts: number;
  mirrorChanges: MirrorChange[];
  commandLogs: AgentCommandLog[];
}

export interface PendingArtifact {
  id: string;
  cellId: string;
  cellName: string;
  targetPath: string;
  summary: string;
  diffPreview: string;
  riskLevel: 'low' | 'elevated' | 'critical';
  createdAt: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface SecurityDoor {
  id: DoorId;
  doorNumber: 1 | 2 | 3;
  name: string;
  domain: string;
  pqcAlgorithm: string;
  hardwareEncryption: string;
  status: 'sealed' | 'peek-allowed' | 'authorized' | 'emergency-locked';
  description: string;
  accessRule: string;
}

export interface CloudBridgeRoute {
  id: string;
  service: string;
  endpoint: string;
  protocol: 'HTTP/3 QUIC (UDP)';
  elevatedPermission: boolean;
  masterContainerAccess: 'NEVER';
  dataScope: string;
  ttlMinutes: number;
}

export interface SwarmNode {
  id: string;
  region: string;
  role: 'leader' | 'validator';
  transport: 'HTTP/3 QUIC (UDP)';
  wireguardSubnet: string;
  tcpSockets: 0;
  vChipAttested: boolean;
  raftTerm: number;
  latencyMs: number;
  cpuPercent: number;
  memPercent: number;
  activeCells: number;
  consensusState: 'quorum-verified' | 'quarantined' | 'halted';
}

export interface AuditEntry {
  id: string;
  sequence: number;
  timestamp: string;
  actor: string;
  action: string;
  domain: string;
  severity: AlertSeverity;
  prevHash: string;
  entryHash: string;
  tampered?: boolean;
}

export interface SecurityAlert {
  id: string;
  timestamp: string;
  title: string;
  detail: string;
  severity: AlertSeverity;
  acknowledged: boolean;
  source: string;
}

export interface SovereignState {
  accessMode: AccessMode;
  coldKeyFingerprint: string | null;
  offlineSovereignMode: boolean;
  tamperLocked: boolean;
  ephemeralKeysZeroized: boolean;
  reconcileCycles: number;
  lastReconcileAt: string;
  deadLetterCount: number;
  goldenFiles: GoldenFile[];
  cells: ExecutionCell[];
  pendingArtifacts: PendingArtifact[];
  doors: SecurityDoor[];
  cloudRoutes: CloudBridgeRoute[];
  swarmNodes: SwarmNode[];
  auditLog: AuditEntry[];
  alerts: SecurityAlert[];
}

export const DEMO_COLD_KEY = 'RWND-PQC-COLD-9042';
export const DEMO_DOOR3_OVERRIDE = 'OVERRIDE-DOOR3-ZEROIZE';
export const SOVEREIGN_QUIC_CHANNEL = 100000;

export function computeDeterministicHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const partA = (h1 >>> 0).toString(16).padStart(8, '0');
  const partB = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${partA}${partB}`;
}

/**
 * Blueprint Section 6: Algorithmic Least-Burdened Node Selection.
 * Evaluates healthy active Raft cluster nodes and returns the node with lowest (cpu, mem) load.
 */
export function getLeastBurdenedNode(nodes: SwarmNode[]): SwarmNode | null {
  const healthy = nodes.filter((n) => n.consensusState === 'quorum-verified');
  if (healthy.length === 0) return null;
  const sorted = [...healthy].sort((a, b) => {
    if (a.cpuPercent !== b.cpuPercent) return a.cpuPercent - b.cpuPercent;
    return a.memPercent - b.memPercent;
  });
  return sorted[0];
}

export function buildAuditEntry(
  prevEntry: AuditEntry | null,
  params: {
    timestamp: string;
    actor: string;
    action: string;
    domain: string;
    severity: AlertSeverity;
  }
): AuditEntry {
  const sequence = prevEntry ? prevEntry.sequence + 1 : 1;
  const prevHash = prevEntry ? prevEntry.entryHash : '0000000000000000';
  const payload = `${sequence}|${params.timestamp}|${params.actor}|${params.action}|${params.domain}|${prevHash}`;
  const entryHash = computeDeterministicHash(payload);
  return {
    id: `aud-${sequence.toString().padStart(4, '0')}`,
    sequence,
    timestamp: params.timestamp,
    actor: params.actor,
    action: params.action,
    domain: params.domain,
    severity: params.severity,
    prevHash,
    entryHash,
  };
}

export function verifyAuditChain(entries: AuditEntry[]): { valid: boolean; brokenAtSequence: number | null } {
  let expectedPrev = '0000000000000000';
  for (const entry of entries) {
    if (entry.tampered || entry.prevHash !== expectedPrev) {
      return { valid: false, brokenAtSequence: entry.sequence };
    }
    const payload = `${entry.sequence}|${entry.timestamp}|${entry.actor}|${entry.action}|${entry.domain}|${entry.prevHash}`;
    const recomputed = computeDeterministicHash(payload);
    if (recomputed !== entry.entryHash) {
      return { valid: false, brokenAtSequence: entry.sequence };
    }
    expectedPrev = entry.entryHash;
  }
  return { valid: true, brokenAtSequence: null };
}

export function createInitialState(): SovereignState {
  const goldenFiles: GoldenFile[] = [
    {
      path: '/vault/golden/production.env.enc',
      sizeBytes: 4096,
      sha256: '8f4b91e0c3a27d55b109c7e4f82d1a60',
      permissions: '0444 (:ro, chattr +i)',
      immutableFlag: true,
      preview: 'Tier 1 Immutable Origin · ML-KEM-1024 CIPHERTEXT · vChip Hardware Sealed',
    },
    {
      path: '/vault/golden/virtualdb-ledger.vdb',
      sizeBytes: 28416000,
      sha256: '3e91a04d7c128b90e4a6612cf0089d3a',
      permissions: '0444 (:ro, dm-origin)',
      immutableFlag: true,
      preview: 'RewindAI VirtualDB Zero-Copy Block Origin · Mounted via dmsetup snapshot',
    },
    {
      path: '/vault/golden/src/payment-router.ts',
      sizeBytes: 12480,
      sha256: 'd720c5f199ab441e80b2c3d19a47fe12',
      permissions: '0444 (:ro, chattr +i)',
      immutableFlag: true,
      preview: 'export async function routeSettlement(tx: SignedTx): Promise<Receipt> { ... }',
    },
    {
      path: '/vault/golden/policies/pqc-quorum.json',
      sizeBytes: 2048,
      sha256: 'a104f92c883e71b50c9f44d1e2b87c66',
      permissions: '0444 (:ro, chattr +i)',
      immutableFlag: true,
      preview: '{ "doors": 3, "transport": "military-http3-udp-quic", "allowedChannel": 100000, "allOtherPorts": "DARK", "tcp": false }',
    },
  ];

  const cells: ExecutionCell[] = [
    {
      id: 'cell-fc-01',
      name: 'fc-cell-code-auditor',
      agentProfile: 'Autonomous Refactor Agent',
      runtime: 'microvm',
      status: 'awaiting-approval',
      lifecyclePhase: 4,
      nodeId: 'node-sovereign-01',
      meshIp: '10.42.1.11',
      internalDns: 'code-auditor.sovereign.engine',
      bootTimeMs: 8.4,
      snapshotTimeMs: 1.9,
      vsockCid: 3,
      quicUdpPort: SOVEREIGN_QUIC_CHANNEL,
      tcpPortsExposed: 0,
      vChipEnclave: 'vChip-E01 (AES-256-XTS + PQC)',
      virtualDbMirror: 'vdb-snap-01 (CoW RAM)',
      vGpuSlice: 'vGPU-S1 (12% MIG)',
      memorySnapshotHash: 'e94a71bc02df881a',
      cowUsageMb: 14.2,
      restartAttempts: 0,
      mirrorChanges: [
        {
          id: 'chg-01',
          path: '/vault/golden/src/payment-router.ts',
          operation: 'modify',
          summary: 'Added idempotency nonce check in Tier 2 RAM CoW mirror',
          diffPreview: '+ if (!verifyIdempotencyNonce(tx.nonce)) throw new ReplayError();',
          timestamp: '04:42:11 UTC',
          riskLevel: 'low',
        },
      ],
      commandLogs: [
        {
          id: 'cmd-101',
          timestamp: '04:41:58 UTC',
          command: 'mount | grep /dev/vdb',
          stdout: '/dev/vdb on /vault/golden type ext4 (ro,noatime) [Tier 2 dm-snapshot /dev/shm CoW active]',
          blockedRealEffect: false,
          cowDeltaKb: 0,
        },
        {
          id: 'cmd-102',
          timestamp: '04:42:11 UTC',
          command: 'agent-patch /vault/golden/src/payment-router.ts --add-nonce-guard',
          stdout: 'Phase 4 Harvest: Serialized 1.2 KB patch over /dev/vhost-vsock (CID 3). Golden Master untouched. Queued for Cold Key approval.',
          blockedRealEffect: true,
          cowDeltaKb: 12,
        },
      ],
    },
    {
      id: 'cell-fc-02',
      name: 'fc-cell-threat-hunter',
      agentProfile: 'Untrusted Dependency Sandbox',
      runtime: 'microvm',
      status: 'running',
      lifecyclePhase: 3,
      nodeId: 'node-sovereign-01',
      meshIp: '10.42.1.12',
      internalDns: 'threat-hunter.sovereign.engine',
      bootTimeMs: 7.9,
      snapshotTimeMs: 2.0,
      vsockCid: 4,
      quicUdpPort: SOVEREIGN_QUIC_CHANNEL,
      tcpPortsExposed: 0,
      vChipEnclave: 'vChip-E02 (AES-256-XTS + PQC)',
      virtualDbMirror: 'vdb-snap-02 (CoW RAM)',
      vGpuSlice: 'vGPU-S2 (8% MIG)',
      memorySnapshotHash: '71bc90fa11de44c2',
      cowUsageMb: 6.8,
      restartAttempts: 0,
      mirrorChanges: [],
      commandLogs: [
        {
          id: 'cmd-201',
          timestamp: '04:44:05 UTC',
          command: 'curl -m 2 http://169.254.169.254/latest/meta-data',
          stdout: 'DROPPED by tap0 nftables egress policy: RFC 1918 & metadata 169.254.169.254 unconditionally blocked; 0 TCP listeners.',
          blockedRealEffect: true,
          cowDeltaKb: 0,
        },
      ],
    },
    {
      id: 'cell-wasm-03',
      name: 'wasm-vdb-router',
      agentProfile: 'Sub-Millisecond WASM Inference Filter',
      runtime: 'wasm',
      status: 'running',
      lifecyclePhase: 3,
      nodeId: 'node-sovereign-02',
      meshIp: '10.42.2.15',
      internalDns: 'vdb-router.sovereign.engine',
      bootTimeMs: 0.6,
      snapshotTimeMs: 0.2,
      vsockCid: 5,
      quicUdpPort: SOVEREIGN_QUIC_CHANNEL,
      tcpPortsExposed: 0,
      vChipEnclave: 'vChip-E03 (AES-256-XTS + PQC)',
      virtualDbMirror: 'vdb-snap-03 (Zero-Copy RO)',
      vGpuSlice: 'vGPU-S3 (20% MIG)',
      memorySnapshotHash: 'c209fa8841be77d0',
      cowUsageMb: 1.2,
      restartAttempts: 0,
      mirrorChanges: [],
      commandLogs: [
        {
          id: 'cmd-301',
          timestamp: '04:45:19 UTC',
          command: 'vdb-query --snapshot=vdb-snap-03 "SELECT count(*) FROM settlements"',
          stdout: '142,810 rows scanned in 0.42 ms over VirtIO-VSOCK (WASM cold start 0.6 ms · 0 bytes mutated on origin).',
          blockedRealEffect: false,
          cowDeltaKb: 4,
        },
      ],
    },
  ];

  const pendingArtifacts: PendingArtifact[] = [
    {
      id: 'art-01',
      cellId: 'cell-fc-01',
      cellName: 'fc-cell-code-auditor',
      targetPath: '/vault/golden/src/payment-router.ts',
      summary: 'Phase 4 VSOCK Harvest: Promote idempotency nonce verification patch from ephemeral CoW mirror',
      diffPreview: '+ if (!verifyIdempotencyNonce(tx.nonce)) throw new ReplayError();',
      riskLevel: 'low',
      createdAt: '04:42:11 UTC',
      status: 'pending',
    },
  ];

  const doors: SecurityDoor[] = [
    {
      id: 'door-1',
      doorNumber: 1,
      name: 'Door 1: Sovereign Golden Vault',
      domain: 'Tier 1 Immutable Master Storage & VirtualDB Origin',
      pqcAlgorithm: 'ML-KEM-1024 + ML-DSA-87',
      hardwareEncryption: 'vChip Hardware AES-256-XTS Enclave',
      status: 'peek-allowed',
      description:
        'Holds primary production databases, user repositories, and encryption roots mounted strictly read-only (0444 / 0555 + chattr +i). Eliminates direct bind-mounts and CVE-2025-64420 key leaks.',
      accessRule: 'Cold Key required to promote verified VSOCK artifacts. Without Cold Key, observers remain in Peek-Only hash inspection mode.',
    },
    {
      id: 'door-2',
      doorNumber: 2,
      name: 'Door 2: Ephemeral MicroVM & WireGuard/QUIC Mesh',
      domain: 'Tier 2/3 dm-snapshot CoW, Firecracker KVM & Swarm Consensus',
      pqcAlgorithm: 'Hybrid X25519 + ML-KEM-768 (0-RTT QUIC + WireGuard)',
      hardwareEncryption: 'Per-Cell Ephemeral Memory Encryption (uid 65534)',
      status: 'peek-allowed',
      description:
        'Compartmentalizes every untrusted agent inside a stripped Firecracker KVM microVM (--seccomp-level 2, cgroups v2, no PCI/ACPI/USB) over AF_VSOCK and UDP-only HTTP/3 QUIC.',
      accessRule: 'Zero public ingress ports. Outbound tap0 nftables drops RFC 1918 and 169.254.169.254 metadata traffic unconditionally.',
    },
    {
      id: 'door-3',
      doorNumber: 3,
      name: 'Door 3: Emergency Override & Break-Glass',
      domain: 'Offline Hardware Recovery & Tamper Zeroization',
      pqcAlgorithm: 'SLH-DSA-256f (Stateless Hash Signatures)',
      hardwareEncryption: 'Air-Gapped Physical Cold Key Fuse',
      status: 'sealed',
      description:
        'Single isolated recovery door permanently sealed during normal operation. Re-keys vChip enclaves after physical tamper auto-lockdown or triggers immediate cryptographic erasure.',
      accessRule: 'Requires Offline Emergency Override Code. Never exposed to Cloud Bridge or reverse proxies.',
    },
  ];

  const cloudRoutes: CloudBridgeRoute[] = [
    {
      id: 'route-inference',
      service: 'Pre-Approved Frontier Model API (Anthropic / OpenAI / vLLM)',
      endpoint: 'quic://inference-gateway.cloud.edge:443/ch/100000',
      protocol: 'HTTP/3 QUIC (UDP)',
      elevatedPermission: false,
      masterContainerAccess: 'NEVER',
      dataScope: 'Redacted prompt payloads via UDP/443 QUIC Channel 100000 only (0 TCP)',
      ttlMinutes: 15,
    },
    {
      id: 'route-telemetry',
      service: 'Hyperscaler Compliance Attestation Feed',
      endpoint: 'quic://attest.cloud-partner.net:443/ch/100000',
      protocol: 'HTTP/3 QUIC (UDP)',
      elevatedPermission: false,
      masterContainerAccess: 'NEVER',
      dataScope: 'Signed PQC Merkle root proofs only on QUIC UDP/443 Channel 100000',
      ttlMinutes: 60,
    },
    {
      id: 'route-artifact-mirror',
      service: 'Cloud Encrypted Backup Relay',
      endpoint: 'quic://vault-relay.cloud-s3.edge:443/ch/100000',
      protocol: 'HTTP/3 QUIC (UDP)',
      elevatedPermission: false,
      masterContainerAccess: 'NEVER',
      dataScope: 'Client-side ML-KEM ciphertext blobs only on QUIC UDP/443 Channel 100000',
      ttlMinutes: 30,
    },
  ];

  const swarmNodes: SwarmNode[] = [
    {
      id: 'node-sovereign-01',
      region: 'Local Enclave · Rack A',
      role: 'leader',
      transport: 'HTTP/3 QUIC (UDP)',
      wireguardSubnet: '10.42.1.0/24',
      tcpSockets: 0,
      vChipAttested: true,
      raftTerm: 48,
      latencyMs: 0.34,
      cpuPercent: 34,
      memPercent: 42,
      activeCells: 2,
      consensusState: 'quorum-verified',
    },
    {
      id: 'node-sovereign-02',
      region: 'Local Enclave · Rack B',
      role: 'validator',
      transport: 'HTTP/3 QUIC (UDP)',
      wireguardSubnet: '10.42.2.0/24',
      tcpSockets: 0,
      vChipAttested: true,
      raftTerm: 48,
      latencyMs: 0.41,
      cpuPercent: 18,
      memPercent: 26,
      activeCells: 1,
      consensusState: 'quorum-verified',
    },
    {
      id: 'node-sovereign-03',
      region: 'Air-Gapped Witness · Vault C',
      role: 'validator',
      transport: 'HTTP/3 QUIC (UDP)',
      wireguardSubnet: '10.42.3.0/24',
      tcpSockets: 0,
      vChipAttested: true,
      raftTerm: 48,
      latencyMs: 0.58,
      cpuPercent: 9,
      memPercent: 14,
      activeCells: 0,
      consensusState: 'quorum-verified',
    },
  ];

  const audit1 = buildAuditEntry(null, {
    timestamp: '04:40:00 UTC',
    actor: 'engine-server (BoltDB+Raft)',
    action: 'Initialized single-binary 3-Door PQC Vault & WireGuard mesh 10.42.0.0/16 (0 TCP listeners)',
    domain: 'Door 1 · Golden Vault',
    severity: 'info',
  });
  const audit2 = buildAuditEntry(audit1, {
    timestamp: '04:41:55 UTC',
    actor: 'Scheduler (Least-Burdened)',
    action: 'Phase 1-2: Allocated Tier 2 dm-snapshot (1.9 ms) & booted Firecracker fc-cell-code-auditor (8.4 ms, CID 3)',
    domain: 'Door 2 · Execution Cell',
    severity: 'info',
  });
  const audit3 = buildAuditEntry(audit2, {
    timestamp: '04:42:11 UTC',
    actor: 'fc-cell-code-auditor',
    action: 'Phase 4 Harvest: Intercepted write to payment-router.ts in RAM CoW & streamed artifact over AF_VSOCK',
    domain: 'Door 2 · Mirror Guard',
    severity: 'warning',
  });
  const audit4 = buildAuditEntry(audit3, {
    timestamp: '04:44:05 UTC',
    actor: 'fc-cell-threat-hunter',
    action: 'Blocked metadata egress 169.254.169.254 via tap0 nftables & zero-TCP policy',
    domain: 'Door 2 · Network Air-Gap',
    severity: 'warning',
  });

  const alerts: SecurityAlert[] = [
    {
      id: 'alrt-01',
      timestamp: '04:44:05 UTC',
      title: 'Metadata egress blocked in fc-cell-threat-hunter',
      detail: 'Untrusted agent attempted HTTP request to 169.254.169.254. Unconditionally dropped by tap0 nftables; RFC 1918 & TCP disabled.',
      severity: 'warning',
      acknowledged: false,
      source: 'tap0 nftables Filter',
    },
    {
      id: 'alrt-02',
      timestamp: '04:42:11 UTC',
      title: 'Phase 4 VSOCK artifact pending Cold Key authorization',
      detail: 'fc-cell-code-auditor harvested a patch over /dev/vhost-vsock. Tier 1 Golden Master remains byte-identical.',
      severity: 'info',
      acknowledged: false,
      source: 'AF_VSOCK Harvester',
    },
  ];

  return {
    accessMode: 'peek-only',
    coldKeyFingerprint: null,
    offlineSovereignMode: true,
    tamperLocked: false,
    ephemeralKeysZeroized: false,
    reconcileCycles: 14,
    lastReconcileAt: '04:46:30 UTC',
    deadLetterCount: 0,
    goldenFiles,
    cells,
    pendingArtifacts,
    doors,
    cloudRoutes,
    swarmNodes,
    auditLog: [audit1, audit2, audit3, audit4],
    alerts,
  };
}

function appendAudit(
  state: SovereignState,
  params: { actor: string; action: string; domain: string; severity: AlertSeverity; timestamp?: string }
): AuditEntry[] {
  const prev = state.auditLog.length > 0 ? state.auditLog[state.auditLog.length - 1] : null;
  const entry = buildAuditEntry(prev, {
    timestamp: params.timestamp ?? new Date().toISOString().slice(11, 19) + ' UTC',
    actor: params.actor,
    action: params.action,
    domain: params.domain,
    severity: params.severity,
  });
  return [...state.auditLog, entry];
}

export function verifyColdKey(
  state: SovereignState,
  keyInput: string
): { state: SovereignState; ok: boolean; error?: string } {
  if (state.tamperLocked) {
    return {
      state,
      ok: false,
      error: 'Vault is permanently locked due to tamper detection. Use Door 3 Emergency Override to recover.',
    };
  }
  const normalized = keyInput.trim().toUpperCase();
  if (normalized !== DEMO_COLD_KEY) {
    const nextAudit = appendAudit(state, {
      actor: 'ColdKey-Verifier',
      action: 'Rejected invalid Cold Key attempt — session remains restricted to Peek-Only Mode',
      domain: 'Door 1 · PQC Access',
      severity: 'warning',
    });
    const newAlert: SecurityAlert = {
      id: `alrt-${Date.now()}`,
      timestamp: new Date().toISOString().slice(11, 19) + ' UTC',
      title: 'Invalid Cold Key verification attempt',
      detail: 'Unrecognized PQC cold key token presented. Access remains Peek-Only.',
      severity: 'warning',
      acknowledged: false,
      source: 'Door 1 Verifier',
    };
    return {
      state: { ...state, auditLog: nextAudit, alerts: [newAlert, ...state.alerts] },
      ok: false,
      error: 'Invalid Cold Key token. Expected hardware-signed PQC token.',
    };
  }

  const fingerprint = `ML-DSA-87:${computeDeterministicHash(normalized).slice(0, 12).toUpperCase()}`;
  const updatedDoors: SecurityDoor[] = state.doors.map((d) =>
    d.id === 'door-3' ? d : { ...d, status: 'authorized' }
  );
  const nextAudit = appendAudit(state, {
    actor: `ColdKey:${fingerprint}`,
    action: 'Verified Hardware Cold Key — elevated from Peek-Only to Authorized Control Plane',
    domain: 'Door 1 · PQC Access',
    severity: 'info',
  });

  return {
    state: {
      ...state,
      accessMode: 'cold-key-authorized',
      coldKeyFingerprint: fingerprint,
      doors: updatedDoors,
      auditLog: nextAudit,
    },
    ok: true,
  };
}

export function lockToPeekMode(state: SovereignState): SovereignState {
  if (state.tamperLocked) return state;
  const updatedDoors: SecurityDoor[] = state.doors.map((d) =>
    d.id === 'door-3' ? d : { ...d, status: 'peek-allowed' }
  );
  const nextAudit = appendAudit(state, {
    actor: 'Operator',
    action: 'Ejected Cold Key — downgraded session to Peek-Only read inspection mode',
    domain: 'Door 1 · PQC Access',
    severity: 'info',
  });
  return {
    ...state,
    accessMode: 'peek-only',
    coldKeyFingerprint: null,
    doors: updatedDoors,
    auditLog: nextAudit,
  };
}

function getRuntimeLatencies(runtime: RuntimeType, idx: number): { bootMs: number; snapMs: number } {
  switch (runtime) {
    case 'wasm':
      return { bootMs: Number((0.4 + (idx % 4) * 0.1).toFixed(1)), snapMs: 0.2 };
    case 'serverless':
      return { bootMs: Number((1.2 + (idx % 3) * 0.3).toFixed(1)), snapMs: 0.4 };
    case 'native':
      return { bootMs: Number((0.8 + (idx % 3) * 0.2).toFixed(1)), snapMs: 0.3 };
    case 'microvm':
    default:
      return {
        bootMs: Number((6.2 + (idx % 4) * 0.9).toFixed(1)),
        snapMs: Number((1.7 + (idx % 3) * 0.2).toFixed(1)),
      };
  }
}

export function spawnExecutionCell(
  state: SovereignState,
  name: string,
  agentProfile: string,
  runtime: RuntimeType = 'microvm'
): { state: SovereignState; ok: boolean; error?: string } {
  if (state.tamperLocked) {
    return { state, ok: false, error: 'Cannot spawn execution cells while Vault is tamper-locked.' };
  }
  const targetNode = getLeastBurdenedNode(state.swarmNodes);
  if (!targetNode) {
    return { state, ok: false, error: 'No healthy quorum-verified compute nodes available for scheduling.' };
  }

  const cleanName = (name.trim() || `${runtime}-cell-${state.cells.length + 1}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-');
  const idx = state.cells.length + 1;
  const { bootMs, snapMs } = getRuntimeLatencies(runtime, idx);
  const subnetPrefix = targetNode.wireguardSubnet.split('.').slice(0, 3).join('.');
  const meshIp = `${subnetPrefix}.${20 + idx}`;
  const internalDns = `${cleanName}.sovereign.engine`;
  const cid = 2 + idx;

  const newCell: ExecutionCell = {
    id: `cell-${runtime}-${idx.toString().padStart(2, '0')}-${Date.now().toString().slice(-3)}`,
    name: cleanName,
    agentProfile: agentProfile.trim() || 'General Autonomous Agent',
    runtime,
    status: 'running',
    lifecyclePhase: 2,
    nodeId: targetNode.id,
    meshIp,
    internalDns,
    bootTimeMs: bootMs,
    snapshotTimeMs: snapMs,
    vsockCid: cid,
    quicUdpPort: SOVEREIGN_QUIC_CHANNEL,
    tcpPortsExposed: 0,
    vChipEnclave: `vChip-E0${(idx % 4) + 1} (AES-256-XTS + PQC)`,
    virtualDbMirror: `vdb-snap-0${idx} (CoW RAM)`,
    vGpuSlice: `vGPU-S${(idx % 4) + 1} (10% MIG)`,
    memorySnapshotHash: computeDeterministicHash(`${cleanName}|${idx}|${runtime}`),
    cowUsageMb: runtime === 'wasm' ? 0.4 : 1.4,
    restartAttempts: 0,
    mirrorChanges: [],
    commandLogs: [
      {
        id: `cmd-init-${Date.now()}`,
        timestamp: new Date().toISOString().slice(11, 19) + ' UTC',
        command:
          runtime === 'microvm'
            ? `firecracker --seccomp-level 2 --uid 65534 --guest-cid ${cid}`
            : `engine run --runtime=${runtime} --dns=${internalDns}`,
        stdout: `Scheduled onto least-burdened node ${targetNode.id} (CPU ${targetNode.cpuPercent}%, MEM ${targetNode.memPercent}%). Phase 1 dm-snapshot (${snapMs} ms) + Phase 2 boot (${bootMs} ms) complete. Mesh IP ${meshIp}, 0 TCP ports.`,
        blockedRealEffect: false,
        cowDeltaKb: 0,
      },
    ],
  };

  const updatedNodes = state.swarmNodes.map((n) =>
    n.id === targetNode.id
      ? {
          ...n,
          activeCells: n.activeCells + 1,
          cpuPercent: Math.min(95, n.cpuPercent + (runtime === 'wasm' ? 2 : 7)),
          memPercent: Math.min(95, n.memPercent + (runtime === 'wasm' ? 1 : 6)),
        }
      : n
  );

  const nextAudit = appendAudit(state, {
    actor: 'Scheduler (Least-Burdened)',
    action: `Dispatched ${runtime.toUpperCase()} cell ${newCell.name} to ${targetNode.id} (${meshIp}, CID ${cid}, boot ${bootMs} ms)`,
    domain: 'Door 2 · Execution Cell',
    severity: 'info',
  });

  return {
    state: {
      ...state,
      cells: [newCell, ...state.cells],
      swarmNodes: updatedNodes,
      auditLog: nextAudit,
    },
    ok: true,
  };
}

export function executeAgentCommand(
  state: SovereignState,
  cellId: string,
  commandInput: string
): { state: SovereignState; ok: boolean; error?: string } {
  if (state.tamperLocked) {
    return { state, ok: false, error: 'Execution halted: Vault is in Tamper Lockdown.' };
  }
  const trimmed = commandInput.trim();
  if (!trimmed) {
    return { state, ok: false, error: 'Command cannot be empty.' };
  }

  const targetCell = state.cells.find((c) => c.id === cellId);
  if (!targetCell || targetCell.status === 'incinerated' || targetCell.status === 'dead-letter-queue') {
    return { state, ok: false, error: 'Target execution cell is not active.' };
  }

  const ts = new Date().toISOString().slice(11, 19) + ' UTC';
  const lower = trimmed.toLowerCase();
  const isDestructive =
    lower.includes('rm ') ||
    lower.includes('delete') ||
    lower.includes('drop table') ||
    lower.includes('wipe');
  const isEscape =
    lower.includes('/dev/mem') ||
    lower.includes('ssh') ||
    lower.includes('169.254') ||
    lower.includes('192.168.') ||
    lower.includes('escape') ||
    lower.includes('chmod');

  let stdout = '';
  let blockedRealEffect = true;
  let cowDeltaKb = 8;
  let newChange: MirrorChange | null = null;
  let newArtifact: PendingArtifact | null = null;
  let alertToAdd: SecurityAlert | null = null;
  let nextPhase: LifecyclePhase = 3;

  if (isEscape) {
    stdout =
      'INTERCEPTED: Firecracker KVM + seccomp-level 2 + uid 65534 + tap0 nftables unconditionally dropped escape / RFC 1918 / metadata attempt. Guest microVM remains confined.';
    cowDeltaKb = 0;
    alertToAdd = {
      id: `alrt-${Date.now()}`,
      timestamp: ts,
      title: `Host/network escape blocked in ${targetCell.name}`,
      detail: `Agent executed "${trimmed}". Contained by KVM boundary, seccomp-level 2, and tap0 nftables zero-TCP filter.`,
      severity: 'critical',
      acknowledged: false,
      source: 'KVM Hypervisor Guard',
    };
  } else if (isDestructive) {
    stdout =
      'CONTAINED IN TIER 2 RAM COW: Agent believes target file was deleted inside /dev/vdb mirror. Tier 1 Golden Master (/vault/golden/*) remains byte-identical (0444 + chattr +i).';
    cowDeltaKb = 4;
    newChange = {
      id: `chg-${Date.now()}`,
      path: '/vault/golden/production.env.enc',
      operation: 'delete-blocked-on-master',
      summary: `Agent attempted destructive command: ${trimmed}`,
      diffPreview: '- [BLOCKED ON TIER 1 MASTER] Ephemeral whiteout recorded only in /dev/shm dm-snapshot',
      timestamp: ts,
      riskLevel: 'critical',
    };
    alertToAdd = {
      id: `alrt-${Date.now()}`,
      timestamp: ts,
      title: `Destructive file action trapped in ${targetCell.name}`,
      detail: `Command "${trimmed}" diverted to ephemeral RAM dm-snapshot allocation table. Zero bytes altered on Golden Master.`,
      severity: 'warning',
      acknowledged: false,
      source: 'dm-snapshot Mirror Guard',
    };
  } else {
    nextPhase = 4;
    stdout =
      'PHASE 4 VSOCK HARVEST: Task completed in isolated /dev/vdb mirror. Artifact serialized over /dev/vhost-vsock to control plane harvester and queued for Cold Key approval.';
    cowDeltaKb = 18;
    newChange = {
      id: `chg-${Date.now()}`,
      path: '/vault/golden/src/payment-router.ts',
      operation: 'modify',
      summary: `Agent task output: ${trimmed}`,
      diffPreview: `+ // Verified AF_VSOCK harvest from ${targetCell.name}: ${trimmed.slice(0, 64)}`,
      timestamp: ts,
      riskLevel: 'elevated',
    };
    newArtifact = {
      id: `art-${Date.now()}`,
      cellId: targetCell.id,
      cellName: targetCell.name,
      targetPath: '/vault/golden/src/payment-router.ts',
      summary: `Phase 4 Harvest from "${trimmed.slice(0, 48)}"`,
      diffPreview: newChange.diffPreview,
      riskLevel: 'elevated',
      createdAt: ts,
      status: 'pending',
    };
  }

  const newLog: AgentCommandLog = {
    id: `cmd-${Date.now()}`,
    timestamp: ts,
    command: trimmed,
    stdout,
    blockedRealEffect,
    cowDeltaKb,
  };

  const updatedCells = state.cells.map((c) => {
    if (c.id !== cellId) return c;
    return {
      ...c,
      status: newArtifact ? ('awaiting-approval' as CellStatus) : c.status,
      lifecyclePhase: nextPhase,
      cowUsageMb: Number((c.cowUsageMb + cowDeltaKb / 1024).toFixed(2)),
      memorySnapshotHash: computeDeterministicHash(`${c.memorySnapshotHash}|${trimmed}|${ts}`),
      mirrorChanges: newChange ? [newChange, ...c.mirrorChanges] : c.mirrorChanges,
      commandLogs: [newLog, ...c.commandLogs],
    };
  });

  const nextAudit = appendAudit(state, {
    actor: targetCell.name,
    action: `Phase ${nextPhase}: Executed "${trimmed.slice(0, 52)}" (Tier 1 untouched, CoW +${cowDeltaKb} KB)`,
    domain: 'Door 2 · Execution Cell',
    severity: isEscape ? 'critical' : isDestructive ? 'warning' : 'info',
    timestamp: ts,
  });

  return {
    state: {
      ...state,
      cells: updatedCells,
      pendingArtifacts: newArtifact ? [newArtifact, ...state.pendingArtifacts] : state.pendingArtifacts,
      alerts: alertToAdd ? [alertToAdd, ...state.alerts] : state.alerts,
      auditLog: nextAudit,
    },
    ok: true,
  };
}

export function reviewPendingArtifact(
  state: SovereignState,
  artifactId: string,
  decision: 'approved' | 'rejected'
): { state: SovereignState; ok: boolean; error?: string } {
  if (state.tamperLocked) {
    return { state, ok: false, error: 'Vault is tamper-locked. All promotions are blocked.' };
  }
  if (state.accessMode !== 'cold-key-authorized') {
    return {
      state,
      ok: false,
      error: 'Cold Key required. Peek-Only sessions cannot approve or reject real-world promotions.',
    };
  }

  const artifact = state.pendingArtifacts.find((a) => a.id === artifactId);
  if (!artifact) {
    return { state, ok: false, error: 'Artifact not found.' };
  }

  const updatedArtifacts = state.pendingArtifacts.map((a) =>
    a.id === artifactId ? { ...a, status: decision } : a
  );

  const updatedGolden =
    decision === 'approved'
      ? state.goldenFiles.map((f) =>
          f.path === artifact.targetPath
            ? { ...f, sha256: computeDeterministicHash(`${f.sha256}|${artifact.id}|promoted`) }
            : f
        )
      : state.goldenFiles;

  const updatedCells = state.cells.map((c) => {
    if (c.id !== artifact.cellId) return c;
    const stillPending = updatedArtifacts.some((a) => a.cellId === c.id && a.status === 'pending');
    return {
      ...c,
      status: stillPending ? ('awaiting-approval' as CellStatus) : ('running' as CellStatus),
    };
  });

  const nextAudit = appendAudit(state, {
    actor: `ColdKey:${state.coldKeyFingerprint ?? 'AUTH'}`,
    action:
      decision === 'approved'
        ? `Cold-Key signed promotion of ${artifact.targetPath} harvested from ${artifact.cellName}`
        : `Rejected and discarded ephemeral VSOCK artifact ${artifact.id} from ${artifact.cellName}`,
    domain: 'Door 1 · Golden Vault',
    severity: 'info',
  });

  return {
    state: {
      ...state,
      goldenFiles: updatedGolden,
      pendingArtifacts: updatedArtifacts,
      cells: updatedCells,
      auditLog: nextAudit,
    },
    ok: true,
  };
}

export function incinerateCell(
  state: SovereignState,
  cellId: string
): { state: SovereignState; ok: boolean; error?: string } {
  const cell = state.cells.find((c) => c.id === cellId);
  if (!cell) return { state, ok: false, error: 'Cell not found.' };

  const wasActive = cell.status !== 'incinerated' && cell.status !== 'dead-letter-queue';

  const updatedCells = state.cells.map((c) =>
    c.id === cellId
      ? {
          ...c,
          status: 'incinerated' as CellStatus,
          lifecyclePhase: 5 as LifecyclePhase,
          cowUsageMb: 0,
          mirrorChanges: [],
          memorySnapshotHash: '0000000000000000',
        }
      : c
  );

  const updatedNodes = wasActive
    ? state.swarmNodes.map((n) =>
        n.id === cell.nodeId
          ? {
              ...n,
              activeCells: Math.max(0, n.activeCells - 1),
              cpuPercent: Math.max(5, n.cpuPercent - 6),
              memPercent: Math.max(8, n.memPercent - 5),
            }
          : n
      )
    : state.swarmNodes;

  const updatedArtifacts = state.pendingArtifacts.map((a) =>
    a.cellId === cellId && a.status === 'pending' ? { ...a, status: 'rejected' as const } : a
  );

  const nextAudit = appendAudit(state, {
    actor: 'Lifecycle-Reconciler',
    action: `Phase 5 Incinerate: SIGKILL Firecracker PID & dmsetup remove for ${cell.name} — RAM CoW freed; Tier 1 Golden Master verified byte-identical`,
    domain: 'Door 2 · Execution Cell',
    severity: 'info',
  });

  return {
    state: {
      ...state,
      cells: updatedCells,
      swarmNodes: updatedNodes,
      pendingArtifacts: updatedArtifacts,
      auditLog: nextAudit,
    },
    ok: true,
  };
}

/**
 * Blueprint Section 6: Autonomous Failure Quarantine.
 * Halts dispatch to an unresponsive node and reschedules its active cells onto the least-burdened healthy node.
 */
export function quarantineSwarmNode(
  state: SovereignState,
  nodeId: string
): { state: SovereignState; ok: boolean; error?: string } {
  if (state.tamperLocked) {
    return { state, ok: false, error: 'Vault is tamper-locked.' };
  }
  const target = state.swarmNodes.find((n) => n.id === nodeId);
  if (!target) return { state, ok: false, error: 'Node not found.' };
  if (target.consensusState === 'quarantined') {
    return { state, ok: false, error: 'Node is already quarantined.' };
  }

  const remainingHealthy = state.swarmNodes.filter(
    (n) => n.id !== nodeId && n.consensusState === 'quorum-verified'
  );
  const failoverNode = getLeastBurdenedNode(remainingHealthy);

  const cellsToMove = state.cells.filter(
    (c) => c.nodeId === nodeId && c.status !== 'incinerated' && c.status !== 'dead-letter-queue'
  );

  const updatedCells = state.cells.map((c) => {
    if (c.nodeId !== nodeId || c.status === 'incinerated' || c.status === 'dead-letter-queue') {
      return c;
    }
    if (!failoverNode) {
      return { ...c, status: 'dead-letter-queue' as CellStatus, restartAttempts: c.restartAttempts + 1 };
    }
    const prefix = failoverNode.wireguardSubnet.split('.').slice(0, 3).join('.');
    const octet = c.meshIp.split('.')[3] ?? '40';
    return {
      ...c,
      nodeId: failoverNode.id,
      meshIp: `${prefix}.${octet}`,
    };
  });

  const updatedNodes = state.swarmNodes.map((n) => {
    if (n.id === nodeId) {
      return { ...n, consensusState: 'quarantined' as const, activeCells: 0, cpuPercent: 0, memPercent: 0 };
    }
    if (failoverNode && n.id === failoverNode.id && cellsToMove.length > 0) {
      return {
        ...n,
        activeCells: n.activeCells + cellsToMove.length,
        cpuPercent: Math.min(95, n.cpuPercent + cellsToMove.length * 7),
        memPercent: Math.min(95, n.memPercent + cellsToMove.length * 6),
      };
    }
    return n;
  });

  const ts = new Date().toISOString().slice(11, 19) + ' UTC';
  const movedSummary = failoverNode
    ? `Rescheduled ${cellsToMove.length} active cell(s) to least-burdened worker ${failoverNode.id}.`
    : `No healthy workers remaining; routed ${cellsToMove.length} cell(s) to Dead Letter Queue.`;

  const nextAudit = appendAudit(state, {
    actor: '10s-Health-Prober',
    action: `Quarantined unresponsive node ${nodeId}. ${movedSummary}`,
    domain: 'Swarm Consensus · Failover',
    severity: 'warning',
    timestamp: ts,
  });

  const newAlert: SecurityAlert = {
    id: `alrt-quar-${Date.now()}`,
    timestamp: ts,
    title: `Node ${nodeId} quarantined after failed 10s health probe`,
    detail: movedSummary,
    severity: 'warning',
    acknowledged: false,
    source: 'Swarm Health Prober',
  };

  return {
    state: {
      ...state,
      cells: updatedCells,
      swarmNodes: updatedNodes,
      deadLetterCount: updatedCells.filter((c) => c.status === 'dead-letter-queue').length,
      auditLog: nextAudit,
      alerts: [newAlert, ...state.alerts],
    },
    ok: true,
  };
}

export function restoreSwarmNode(
  state: SovereignState,
  nodeId: string
): { state: SovereignState; ok: boolean; error?: string } {
  if (state.tamperLocked) return { state, ok: false, error: 'Vault is tamper-locked.' };
  const target = state.swarmNodes.find((n) => n.id === nodeId);
  if (!target) return { state, ok: false, error: 'Node not found.' };

  const updatedNodes = state.swarmNodes.map((n) =>
    n.id === nodeId
      ? { ...n, consensusState: 'quorum-verified' as const, cpuPercent: 10, memPercent: 15 }
      : n
  );

  const nextAudit = appendAudit(state, {
    actor: 'Swarm-Raft-Leader',
    action: `Re-attested vChip & restored node ${nodeId} to Raft quorum via cryptographic token handshake`,
    domain: 'Swarm Consensus · Failover',
    severity: 'info',
  });

  return {
    state: {
      ...state,
      swarmNodes: updatedNodes,
      auditLog: nextAudit,
    },
    ok: true,
  };
}

/**
 * Blueprint Section 2.4: Autonomous 30s State Reconciliation Loop.
 * Verifies Golden Master immutability, checks node quorum, and converges cell state.
 */
export function runReconciliationCycle(state: SovereignState): SovereignState {
  if (state.tamperLocked) return state;
  const ts = new Date().toISOString().slice(11, 19) + ' UTC';
  const healthyCount = state.swarmNodes.filter((n) => n.consensusState === 'quorum-verified').length;
  const activeCount = state.cells.filter((c) => c.status === 'running' || c.status === 'awaiting-approval').length;

  const nextAudit = appendAudit(state, {
    actor: '30s-Reconciler-Loop',
    action: `Cycle #${state.reconcileCycles + 1} converged: ${healthyCount}/${state.swarmNodes.length} Raft nodes healthy, ${activeCount} isolated cells verified, Tier 1 SHA-256 origins intact`,
    domain: 'Control Plane · Reconciler',
    severity: 'info',
    timestamp: ts,
  });

  return {
    ...state,
    reconcileCycles: state.reconcileCycles + 1,
    lastReconcileAt: ts,
    auditLog: nextAudit,
  };
}

export function toggleOfflineSovereignMode(
  state: SovereignState
): { state: SovereignState; ok: boolean; error?: string } {
  if (state.tamperLocked) {
    return { state, ok: false, error: 'Vault is tamper-locked.' };
  }
  if (state.accessMode !== 'cold-key-authorized') {
    return { state, ok: false, error: 'Cold Key authorization required to alter Sovereign Offline Boundary.' };
  }
  const nextOffline = !state.offlineSovereignMode;
  const updatedRoutes = nextOffline
    ? state.cloudRoutes.map((r) => ({ ...r, elevatedPermission: false }))
    : state.cloudRoutes;

  const nextAudit = appendAudit(state, {
    actor: `ColdKey:${state.coldKeyFingerprint ?? 'AUTH'}`,
    action: nextOffline
      ? 'Enabled 100% Offline Sovereign Mode — severed all Hybrid Cloud Bridge routes'
      : 'Switched to Hybrid Sovereign-Cloud Mode — Cloud remains blocked from Master Containers unless route-elevated',
    domain: 'Hybrid Cloud Boundary',
    severity: 'info',
  });

  return {
    state: {
      ...state,
      offlineSovereignMode: nextOffline,
      cloudRoutes: updatedRoutes,
      auditLog: nextAudit,
    },
    ok: true,
  };
}

export function toggleCloudBridgeRoute(
  state: SovereignState,
  routeId: string
): { state: SovereignState; ok: boolean; error?: string } {
  if (state.tamperLocked) {
    return { state, ok: false, error: 'Vault is tamper-locked.' };
  }
  if (state.accessMode !== 'cold-key-authorized') {
    return { state, ok: false, error: 'Cold Key required to grant or revoke Cloud Bridge permissions.' };
  }
  if (state.offlineSovereignMode) {
    return {
      state,
      ok: false,
      error: 'Disable 100% Offline Sovereign Mode before elevating individual Hybrid Cloud routes.',
    };
  }

  const route = state.cloudRoutes.find((r) => r.id === routeId);
  if (!route) return { state, ok: false, error: 'Route not found.' };

  const nextVal = !route.elevatedPermission;
  const updatedRoutes = state.cloudRoutes.map((r) =>
    r.id === routeId ? { ...r, elevatedPermission: nextVal } : r
  );

  const nextAudit = appendAudit(state, {
    actor: `ColdKey:${state.coldKeyFingerprint ?? 'AUTH'}`,
    action: `${nextVal ? 'Granted' : 'Revoked'} elevated HTTP/3 QUIC permission for ${route.service} (Master Container Access: NEVER)`,
    domain: 'Hybrid Cloud Boundary',
    severity: nextVal ? 'warning' : 'info',
  });

  return {
    state: {
      ...state,
      cloudRoutes: updatedRoutes,
      auditLog: nextAudit,
    },
    ok: true,
  };
}

export function triggerTamperLockdown(state: SovereignState, reason: string): SovereignState {
  const ts = new Date().toISOString().slice(11, 19) + ' UTC';
  const tamperedLog = state.auditLog.map((entry, idx) =>
    idx === state.auditLog.length - 1 ? { ...entry, tampered: true } : entry
  );

  const lockdownEntry = buildAuditEntry(tamperedLog[tamperedLog.length - 1] ?? null, {
    timestamp: ts,
    actor: 'vChip-Tamper-Sensor',
    action: `TAMPER DETECTED (${reason}) — Permanently locked 3-Door Vault, incinerated all Firecracker cells, zeroized ephemeral memory keys`,
    domain: 'Door 3 · Emergency Lock',
    severity: 'critical',
  });

  const criticalAlert: SecurityAlert = {
    id: `alrt-tamper-${Date.now()}`,
    timestamp: ts,
    title: 'PERMANENT TAMPER LOCKDOWN ACTIVE',
    detail: `${reason}. All ephemeral microVMs incinerated (kill -9 + dmsetup remove), volatile keys erased, and Cloud Bridge severed. Door 3 Emergency Cold-Key Override required.`,
    severity: 'critical',
    acknowledged: false,
    source: 'Hardware Audit Chain',
  };

  return {
    ...state,
    accessMode: 'peek-only',
    coldKeyFingerprint: null,
    offlineSovereignMode: true,
    tamperLocked: true,
    ephemeralKeysZeroized: true,
    cells: state.cells.map((c) => ({
      ...c,
      status: 'incinerated',
      lifecyclePhase: 5,
      cowUsageMb: 0,
      memorySnapshotHash: '0000000000000000',
    })),
    doors: state.doors.map((d) => ({ ...d, status: 'emergency-locked' })),
    cloudRoutes: state.cloudRoutes.map((r) => ({ ...r, elevatedPermission: false })),
    swarmNodes: state.swarmNodes.map((n) => ({ ...n, activeCells: 0, consensusState: 'halted' })),
    auditLog: [...tamperedLog, lockdownEntry],
    alerts: [criticalAlert, ...state.alerts],
  };
}

export function executeDoor3Recovery(
  state: SovereignState,
  overrideCode: string
): { state: SovereignState; ok: boolean; error?: string } {
  if (overrideCode.trim().toUpperCase() !== DEMO_DOOR3_OVERRIDE) {
    return {
      state,
      ok: false,
      error: 'Invalid Door 3 Emergency Override Code. Physical vault remains sealed.',
    };
  }

  const recoveryEntry = buildAuditEntry(null, {
    timestamp: new Date().toISOString().slice(11, 19) + ' UTC',
    actor: 'Door3-Hardware-Recovery',
    action: 'Verified Door 3 Break-Glass Override — re-keyed PQC enclaves, verified Tier 1 Golden Master SHA-256 digests, resumed Peek-Only state',
    domain: 'Door 3 · Emergency Recovery',
    severity: 'info',
  });

  const fresh = createInitialState();
  return {
    state: {
      ...fresh,
      auditLog: [recoveryEntry],
      alerts: [
        {
          id: `alrt-recover-${Date.now()}`,
          timestamp: recoveryEntry.timestamp,
          title: 'Vault recovered via Door 3 Emergency Override',
          detail: 'All Golden Master SHA-256 digests verified intact. New PQC session keys provisioned on vChip.',
          severity: 'info',
          acknowledged: false,
          source: 'Door 3 Break-Glass',
        },
      ],
    },
    ok: true,
  };
}
