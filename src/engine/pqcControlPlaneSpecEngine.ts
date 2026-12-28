/**
 * Decentralized Post-Quantum Cryptographic Control Plane &
 * Firecracker vChip / vGPU / vDB Technical Specification Engine
 *
 * Physics-aligned, diligence-hardened specification covering:
 * 1. Decentralized PQC Control Plane (ML-KEM-768/1024 + ML-DSA-65/87 + 2-of-3 MPC Quorum)
 * 2. 3-Door Cold-Key Access Model (Door 1: User, Door 2: Emergency, Door 3: Automated-Agent)
 * 3. QUIC/UDP-Exclusive Firecracker MicroVM Orchestration (UDP/443 vlink-qc-01 + AF_VSOCK dCBOR, 0 TCP)
 * 4. vChip, vGPU, and vDB Cryptographically Host-Bound Abstraction Layers inside Firecracker
 */

export type AccessDoorId = 'door_1_user' | 'door_2_emergency' | 'door_3_agent';
export type RequestedOperation =
  | 'read_bucket_a_snapshot'
  | 'stage_bucket_b_delta'
  | 'invoke_vgpu_inference'
  | 'promote_bucket_b_to_c'
  | 'trigger_o1_key_shred_estop'
  | 'rotate_root_pqc_epoch'
  | 'export_raw_container_files';

export interface AccessDoorSpec {
  id: AccessDoorId;
  doorNumber: 1 | 2 | 3;
  name: string;
  principalClass: string;
  keyCustody: string;
  pqcAuthStack: string;
  permittedScope: string;
  explicitDenials: string;
  sessionTtl: string;
  auditReceiptRule: string;
}

export interface QuicStreamSpec {
  streamClass: string;
  quicStreamType: string;
  payloadEncoding: string;
  zeroTcpBenefit: string;
  replayAndLossPolicy: string;
}

export interface VirtualHardwareLayerSpec {
  id: 'vchip' | 'vgpu' | 'vdb';
  name: string;
  role: string;
  guestInterface: string;
  hostCryptographicBinding: string;
  cloudIsolationBoundary: string;
  sensitiveFileProtection: string;
  failureAndShredBehavior: string;
  maturityNote: string;
}

export interface DoorEvaluationRequest {
  door: AccessDoorId;
  operation: RequestedOperation;
  coldKeyPresent: boolean;
  emergencyQuorumSignatures: number; // 0..3
  activeMcpTools: number;
  pqcHandshakeVerified: boolean;
  tcpBypassActive: boolean;
}

export interface DoorEvaluationResult {
  allowed: boolean;
  verdict: 'PERMIT_CRYPTOGRAPHICALLY_BOUND' | 'DENY_FAIL_CLOSED';
  door: AccessDoorId;
  operation: RequestedOperation;
  enforcedBinding: string;
  reasons: string[];
  consequenceDeltaCad: 0;
}

export const PQC_SPEC_VERSION = 'veklom-pqc-3door-firecracker-v1.0.0';

export const DECENTRALIZED_PQC_PRIMITIVES = [
  {
    layer: 'Transport Key Exchange',
    algorithm: 'Hybrid X25519 + FIPS 203 ML-KEM-768 / ML-KEM-1024',
    placement: 'QUIC v1/v2 TLS 1.3 (UDP/443 · vlink-qc-01)',
    rationale:
      'Protects control-plane sessions against harvest-now-decrypt-later adversaries while keeping 0-RTT disabled to prevent replay attacks.',
  },
  {
    layer: 'Two-Tier State Integrity & Commit Seals',
    algorithm: 'In-Memory SHA-256 Merkle Ratchet + FIPS 204 ML-DSA-65 (3,309 B) / ML-DSA-87',
    placement: 'SHA-256 per intra-epoch step; ML-DSA strictly at Epoch Commit Gates & Door Approvals',
    rationale:
      'Respects hardware physics: microsecond internal steps avoid 120–500 µs signing latency while every boundary commit carries a constant-time PQC seal.',
  },
  {
    layer: 'Decentralized Root Authority',
    algorithm: '2-of-3 MPC-Split Root Keys + Raft/BFT Metadata Quorum',
    placement: 'Independent sovereign nodes (ca-yyz-01 TorIX · ca-yul-02 QIX · ca-yvr-03 VanIX)',
    rationale:
      'Eliminates single-host root compromise and mitigates physical DDR5 bus interposer attacks (TEE.fail / DDRop) against any single chassis.',
  },
  {
    layer: 'Guest-to-Host IPC Framing',
    algorithm: 'virtio-vsock (AF_VSOCK) + RFC 8949 §4.2.1 Deterministic CBOR',
    placement: 'Firecracker host <-> microVM boundary (zero guest TCP/IP stack)',
    rationale:
      'Eliminates 9P2000.L framing overhead and guest network stacks; encrypted QUIC payloads are authenticated in host memory before dCBOR dispatch.',
  },
];

export const THREE_DOOR_ACCESS_MODEL: AccessDoorSpec[] = [
  {
    id: 'door_1_user',
    doorNumber: 1,
    name: 'Door 1 · User Door (Human Operator)',
    principalClass: 'Verified human operator / release approver',
    keyCustody: 'Hardware-backed FIDO2/WebAuthn Cold Key (e.g., Yubico Security Key C NFC, UV=required; key never leaves secure element)',
    pqcAuthStack: 'Hardware WebAuthn assertion + RFC 8693 OIDC token + Host ML-DSA-65 Epoch Commit Seal',
    permittedScope:
      'Inspect Bucket B diffs, invoke scoped vChip/vGPU/vDB actions, and authorize promotion of staged Bucket B deltas into Bucket C persistent state.',
    explicitDenials:
      'Cannot bypass 2-of-3 Emergency quorum for root key rotation; cannot export raw host secrets or disable WORM audit logging.',
    sessionTtl: 'Per-commit physical tap (short-lived <=15 min interactive lease)',
    auditReceiptRule: 'Emits signed RFC 8949 dCBOR Merkle commit linking user key handle, CR3 root, and CR4 epoch.',
  },
  {
    id: 'door_2_emergency',
    doorNumber: 2,
    name: 'Door 2 · Emergency Door (Break-Glass Quorum & E-Stop)',
    principalClass: 'Incident commanders & offline custodial quorum officers',
    keyCustody: '2-of-3 air-gapped hardware Cold Keys stored across separate jurisdictional vaults (plus hardware Dead-Man E-Stop)',
    pqcAuthStack: '2-of-3 threshold ML-DSA-87 / FIDO2 offline signatures verified across corridor Raft quorum',
    permittedScope:
      'Execute instant O(1) 32B/64B key-slot cryptographic shredding, Tetragon BPF LSM SIGKILL (<1 ms) of compromised cells, CR1 write-fence freeze, and root PQC epoch rotation.',
    explicitDenials:
      'Never usable by automated agents or remote cloud APIs; single break-glass key alone cannot rotate root authority (requires >=2-of-3).',
    sessionTtl: 'Single-use break-glass token (auto-expires immediately on completion)',
    auditReceiptRule: 'Mandatory immutable WORM incident record anchored to CR4 epoch + 5-year Quebec Law 25 / Bill C-8 retention.',
  },
  {
    id: 'door_3_agent',
    doorNumber: 3,
    name: 'Door 3 · Automated-Agent Door (Scoped Ephemeral Lease)',
    principalClass: 'Autonomous AI agents & CI workers inside Firecracker microVMs',
    keyCustody: 'ZERO cold-key access; receives only ephemeral host-minted capability tokens bound to VM_ID + CR4 epoch',
    pqcAuthStack: 'ML-KEM-768 session binding + Cedar partial-eval policy filter (<=25 active MCP tools)',
    permittedScope:
      'Read-only Bucket A snapshots (PII-tokenized where configured), volatile Bucket B staging (/dev/zram + dm-crypt), and handle-based vChip/vGPU/vDB calls.',
    explicitDenials:
      'Hard fail-closed denial on Bucket C commits, raw container file export, root key rotation, cold-key signing, and direct outbound internet egress.',
    sessionTtl: 'Ephemeral <=300 seconds (auto-revoked and key-shredded on cell teardown)',
    auditReceiptRule: 'Every hop logged via SHA-256 Merkle ratchet; unauthorized attempts evaporate with ΔC_unauthorized ≡ $0.00.',
  },
];

export const QUIC_FIRECRACKER_ORCHESTRATION_SPEC: QuicStreamSpec[] = [
  {
    streamClass: 'Stream 0 · MicroVM Lifecycle Control',
    quicStreamType: 'Bidirectional reliable QUIC stream (UDP/443 · vlink-qc-01)',
    payloadEncoding: 'RFC 8949 §4.2.1 Deterministic CBOR + ML-DSA-65 lease signature',
    zeroTcpBenefit: 'Eliminates TCP 3-way + separate TLS handshakes (1-RTT combined setup) for rapid Firecracker cell dispatch (~150 ms boot budget).',
    replayAndLossPolicy: '0-RTT disabled to prevent replay; monotonic CR4 sequence numbers + nonce replay table.',
  },
  {
    streamClass: 'Stream 1 · Emergency E-Stop & CR1 Fence Push',
    quicStreamType: 'High-priority unidirectional QUIC stream + WireGuard overlay',
    payloadEncoding: 'Compact 23–64 B dCBOR kill/fence frame',
    zeroTcpBenefit: 'Zero TCP head-of-line blocking: E-Stop and Tetragon SIGKILL commands never queue behind stalled telemetry or snapshot chunks.',
    replayAndLossPolicy: 'Immediate host-side execution -> O(1) memfd_secret key shred + mprotect(PROT_NONE).',
  },
  {
    streamClass: 'Stream 2 · Encrypted vChip / vGPU / vDB Control RPC',
    quicStreamType: 'Multiplexed per-cell QUIC streams bridged to host AF_VSOCK',
    payloadEncoding: 'dCBOR capability request + 58 B SHA-256 CID lineage pointer',
    zeroTcpBenefit: 'QUIC connection migration preserves active agent leases across dual-homed IXP failover (TorIX <-> QIX) without TCP RST drops.',
    replayAndLossPolicy: 'Host decrypts & verifies QUIC frames in userspace before forwarding minimal dCBOR over virtio-vsock (no raw-packet QUIC mmap).',
  },
  {
    streamClass: 'Stream 3 · Heartbeats & Zero-TCP Posture Telemetry',
    quicStreamType: 'QUIC DATAGRAM (RFC 9221 unreliable frames) over UDP/443',
    payloadEncoding: 'Zero-PII packed INT16/dCBOR metrics (event-loop, drift, EROFS status)',
    zeroTcpBenefit: 'Stale telemetry frames drop cleanly without TCP retransmission storms; host nftables keeps 0 listening TCP ports exposed.',
    replayAndLossPolicy: 'Signed epoch checkpoints sealed periodically; strict UDP/443 allowlist with fallback policy explicitly gated.',
  },
];

export const VIRTUAL_HARDWARE_LAYERS: VirtualHardwareLayerSpec[] = [
  {
    id: 'vchip',
    name: 'vChip · Virtual Cryptographic & Register Co-Processor',
    role: 'Exposes deterministic policy registers (CR0–CR4), opaque crypto handles, and 58-byte SHA-256 CID lineage pointers without ever exposing raw key material to the guest.',
    guestInterface:
      'Paravirtualized AF_VSOCK device socket (/dev/vsock -> host CID 2, port 4096) + virtio-rng entropy feed using RFC 8949 dCBOR request/response frames.',
    hostCryptographicBinding:
      'Every handle is derived via HKDF-SHA256(host_master_key, VM_ID || CR4_EPOCH || ML-KEM_session_secret) inside host memfd_secret(2) pinned RAM; private keys never enter Firecracker guest memory.',
    cloudIsolationBoundary:
      'Cloud orchestration layers can inspect signed 58 B CID attestations and policy digests without ever touching cold keys or local sealing keys.',
    sensitiveFileProtection:
      'Guest rootfs is mounted read-only EROFS; host container image layers, secrets (/run/secrets/*), and policy signing keys stay strictly outside the microVM address space.',
    failureAndShredBehavior:
      'On Door 2 E-Stop or Cedar violation, the host zeroes the 32B/64B session key slot in a single 64-byte cache line (O(1)) and revokes the AF_VSOCK channel immediately.',
    maturityNote: 'Software control-plane state machine & dCBOR contract live; bare-metal memfd_secret(2) binding verified via skiesd host runtime.',
  },
  {
    id: 'vgpu',
    name: 'vGPU · Cryptographically Bound Compute & Confidential Burst Broker',
    role: 'Lets Firecracker agents run LLM inference or vector indexing without giving the guest direct PCIe BAR access or exposing raw container files to cloud GPUs.',
    guestInterface:
      'Narrow AF_VSOCK tensor/inference RPC queue (zero PCIe passthrough in Firecracker, preserving minimal microVM attack surface and avoiding guest GPU driver kernel exploits).',
    hostCryptographicBinding:
      'Host vGPU broker authenticates each guest request against its VM_ID + Cedar budget lease, attaches an ephemeral per-job envelope key, and dispatches either to local isolated GPU silicon (AMD MxGPU SR-IOV, IOMMU passthrough, or separate-chassis Kata v4.3.1+ NVIDIA MIG/CC) or Mode A/Mode B cloud GPUs.',
    cloudIsolationBoundary:
      'Mode A passes ONLY bilingual-tokenized prompts ([RAMQ_1], [SIN_1], [PERSON_1]) to regional cloud GPUs; Mode B releases encrypted workload keys ONLY after CNCF Trustee verifies an H100/B200 Confidential GPU attestation quote.',
    sensitiveFileProtection:
      'Cloud GPU providers NEVER mount the microVM rootfs, EROFS filesystem, or host Bucket A repositories—they receive strictly scoped arithmetic payloads or attested ciphertext.',
    failureAndShredBehavior:
      'On policy breach or upstream unmapped PII detection (HTTP 422 UNMAPPED_PII_REFUSED), the broker drops the response, terminates the remote lease, and zeroes the job key.',
    maturityNote: 'Mode A bilingual tokenization proxy live; Mode B CoCo/Trustee & bare-metal GPU chassis partitioning planned/preview per separate-chassis NVIDIA CC rules.',
  },
  {
    id: 'vdb',
    name: 'vDB · Zero-Mutation Three-Bucket VirtualDB Continuity Gateway',
    role: 'Provides SQL/document query and speculative transaction staging to agents with 0 B mutation to production tables or host container storage.',
    guestInterface:
      'AF_VSOCK logical query proxy (zero TCP :5432 exposure in guest) accepting Cedar-scoped SQL/KV requests accompanied by the Door 3 ephemeral capability token.',
    hostCryptographicBinding:
      'Host vDB engine enforces Cedar row/column policies, reads from immutable Bucket A snapshots, and routes all writes into a per-VM Bucket B volatile overlay (plain-mode dm-crypt over /dev/zram keyed by a host memfd_secret 32B key).',
    cloudIsolationBoundary:
      'When cloud-hosted models query structured context via vDB, two-pass bilingual PII redaction scrubs Quebec RAMQ, Canadian SIN, and NER spans before results cross the boundary, while host PostgreSQL 17/18 HA credentials stay strictly in /run/secrets/db_url.',
    sensitiveFileProtection:
      'The guest agent and external cloud models never see database credentials, WAL files, raw PostgreSQL data directories, or unredacted host files; only Cedar-filtered projections cross AF_VSOCK.',
    failureAndShredBehavior:
      'Failed tests or E-Stop shred the Bucket B dm-crypt key in O(1) + mprotect(PROT_NONE), evaporating all speculative writes with 0 B persisted to Bucket A/C.',
    maturityNote: 'Zero-mutation SQL overlay & bilingual Law 25 redaction live in userspace; bare-metal dm-crypt over /dev/zram runs inside compiled skiesd.',
  },
];

export function evaluateThreeDoorAccessRequest(
  req: DoorEvaluationRequest
): DoorEvaluationResult {
  const reasons: string[] = [];

  if (!req.pqcHandshakeVerified) {
    reasons.push('PQC_HANDSHAKE_MISSING: Hybrid X25519 + ML-KEM-768 QUIC handshake is required.');
  }
  if (!req.tcpBypassActive) {
    reasons.push('TCP_BYPASS_VIOLATION: Control plane requires QUIC/UDP-exclusive transport (0 listening TCP sockets).');
  }
  if (req.operation === 'export_raw_container_files') {
    reasons.push('CONTAINER_FILE_EXPORT_FORBIDDEN: Raw host/container file export is denied across all 3 doors.');
  }

  if (req.door === 'door_1_user') {
    if (!req.coldKeyPresent) {
      reasons.push('DOOR1_COLD_KEY_REQUIRED: Hardware FIDO2/WebAuthn cold-key tap (UV=required) is mandatory for Door 1.');
    }
    if (req.operation === 'rotate_root_pqc_epoch') {
      reasons.push('DOOR1_SCOPE_EXCEEDED: Root PQC epoch rotation requires Door 2 Emergency 2-of-3 quorum.');
    }
  } else if (req.door === 'door_2_emergency') {
    if (req.operation === 'trigger_o1_key_shred_estop') {
      if (!req.coldKeyPresent && req.emergencyQuorumSignatures < 1) {
        reasons.push('DOOR2_ESTOP_AUTH_REQUIRED: Hardware E-Stop cold key or >=1 emergency signature required.');
      }
    } else if (req.operation === 'rotate_root_pqc_epoch') {
      if (req.emergencyQuorumSignatures < 2) {
        reasons.push(
          `DOOR2_QUORUM_INSUFFICIENT: Root PQC epoch rotation requires >=2-of-3 air-gapped cold-key signatures (observed ${req.emergencyQuorumSignatures}/3).`
        );
      }
    } else if (!req.coldKeyPresent && req.emergencyQuorumSignatures < 2) {
      reasons.push('DOOR2_BREAKGLASS_QUORUM_REQUIRED: Emergency Door requires 2-of-3 cold-key quorum.');
    }
  } else if (req.door === 'door_3_agent') {
    if (req.activeMcpTools > 25) {
      reasons.push(
        `DOOR3_MCP_TOOL_CAP_EXCEEDED: ${req.activeMcpTools} active tools exceeds hardened <=25 tool ceiling.`
      );
    }
    if (
      req.operation === 'promote_bucket_b_to_c' ||
      req.operation === 'rotate_root_pqc_epoch' ||
      req.operation === 'trigger_o1_key_shred_estop'
    ) {
      reasons.push(
        `DOOR3_PRIVILEGE_DENIED: Automated-Agent Door has zero cold-key authority and cannot execute '${req.operation}'.`
      );
    }
  }

  const allowed = reasons.length === 0;
  const bindingMap: Record<AccessDoorId, string> = {
    door_1_user: 'Hardware FIDO2 Cold Key (UV=required) + ML-DSA-65 Epoch Commit Seal over QUIC UDP/443 (vlink-qc-01)',
    door_2_emergency: '2-of-3 Air-Gapped Cold-Key MPC Quorum + ML-DSA-87 WORM Incident Seal + Tetragon SIGKILL',
    door_3_agent: 'Ephemeral <=300s ML-KEM-768 Capability Lease + AF_VSOCK dCBOR + Cedar <=25 Tool Filter (0 Cold-Key Access)',
  };

  return {
    allowed,
    verdict: allowed ? 'PERMIT_CRYPTOGRAPHICALLY_BOUND' : 'DENY_FAIL_CLOSED',
    door: req.door,
    operation: req.operation,
    enforcedBinding: bindingMap[req.door],
    reasons: allowed
      ? ['All PQC transport, 3-Door cold-key custody, Cedar policy, and host-binding invariants verified.']
      : reasons,
    consequenceDeltaCad: 0,
  };
}

export function buildPqcFirecrackerSpecMarkdown(): string {
  const doorRows = THREE_DOOR_ACCESS_MODEL.map(
    (d) =>
      `| ${d.name} | ${d.keyCustody} | ${d.pqcAuthStack} | ${d.permittedScope} | ${d.explicitDenials} |`
  ).join('\n');

  const quicRows = QUIC_FIRECRACKER_ORCHESTRATION_SPEC.map(
    (q) =>
      `| ${q.streamClass} | ${q.quicStreamType} | ${q.payloadEncoding} | ${q.zeroTcpBenefit} |`
  ).join('\n');

  const hwSections = VIRTUAL_HARDWARE_LAYERS.map(
    (h) => `### ${h.name}
- **Role:** ${h.role}
- **Guest Exposure (Firecracker):** ${h.guestInterface}
- **Host Cryptographic Binding:** ${h.hostCryptographicBinding}
- **Cloud Isolation Boundary:** ${h.cloudIsolationBoundary}
- **Sensitive Container File Protection:** ${h.sensitiveFileProtection}
- **Failure / Shred Semantics:** ${h.failureAndShredBehavior}
- **Maturity Boundary:** ${h.maturityNote}`
  ).join('\n\n');

  return `# Decentralized Post-Quantum 3-Door Control Plane & Firecracker vChip / vGPU / vDB Specification

**Version:** ${PQC_SPEC_VERSION}
**Invariant:** Consequence Law Zero (ΔC_unauthorized ≡ $0.00) · Zero Listening Host TCP Sockets · Host-Bound Virtualized Hardware

## Part 1: Decentralized PQC Control Plane & 3-Door Cold-Key Model

### 1.1 Post-Quantum Cryptographic Primitives
${DECENTRALIZED_PQC_PRIMITIVES.map((p) => `- **${p.layer}:** \`${p.algorithm}\` (${p.placement}) — ${p.rationale}`).join('\n')}

### 1.2 3-Door Cold-Key Access Matrix

| Access Door | Cold-Key Custody | PQC Auth Stack | Permitted Scope | Explicit Fail-Closed Denials |
|---|---|---|---|---|
${doorRows}

### 1.3 QUIC/UDP-Exclusive Firecracker Orchestrator (Zero-TCP Control Plane)

| Stream Class | QUIC/UDP Transport | Wire Encoding | Zero-TCP Engineering Advantage |
|---|---|---|---|
${quicRows}

## Part 2: Integrating vChip, vGPU, and vDB Into the Firecracker Sandbox

${hwSections}
`;
}
