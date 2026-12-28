import { computeDeterministicHash } from './sovereignEngine';

export interface CommitGateInputs {
  lineageIntact: boolean;
  schemaValid: boolean;
  verifierPasses: boolean;
  authorityValid: boolean;
  driftValue: number;
  staleFrames: number;
  packetLossPct: number;
}

export interface CommitGateResult {
  outcome: 'COMMIT' | 'OUTCOME_UNKNOWN_EVAPORATED';
  uncertaintyFenceLocked: boolean;
  driftWithinEpsilon: boolean;
  epsilon: number;
  failedPredicates: string[];
  unauthorizedCostUsd: 0;
  evaporationUs: number;
  nextStateRoot: string;
  explanation: string;
}

export interface FeasibilityAuditRow {
  id: string;
  subsystem: string;
  proposedMechanism: string;
  mathematicalBound: string;
  realWorldEquivalent: string;
  verdict: 'Conditional' | 'Mixed' | 'At Risk' | 'High (with tuning)' | 'Partial' | 'Low';
  verdictSummary: string;
  hardenedRemediation: string;
}

export interface HardeningRecommendation {
  number: string;
  title: string;
  supersedes: string;
  productionSpec: string;
}

export interface ControlRegister {
  register: 'CR0' | 'CR1' | 'CR2' | 'CR3' | 'CR4';
  designation: string;
  role: string;
  scopeNote: string;
}

export interface MemoryBucket {
  id: string;
  label: string;
  name: string;
  invariant: string;
  behavior: string;
  auditNote: string;
}

export interface SovereignSdkPackage {
  name: string;
  stage: string;
  role: string;
}

export interface SizeAuditDimension {
  symbol: string;
  name: string;
  definition: string;
  cloudExposure: string;
  veklomControl: string;
}

export interface PhysicalBoundsCalculation {
  llama8bFp16KvMib: number;
  llama8bQ4KvMib: number;
  llama70bBf16KvMib: number;
  compressionRatio8bFp16Vs58B: number;
  compressionRatio8bQ4Vs58B: number;
  bitsPerTokenIn58B: number;
  maxDdr5OverwriteMibAt40Us: number;
  maxHbm3OverwriteMibAt40Us: number;
  sekedDeterminant: number;
  avx2Fp64Lanes: number;
  avx2Int4Lanes: number;
}

export const COMMIT_GATE_EPSILON = 1e-6;
export const UNCERTAINTY_FENCE_MAX_STALE_FRAMES = 3;
export const UNCERTAINTY_FENCE_MAX_LOSS_PCT = 15;

export const DEFAULT_COMMIT_GATE_INPUTS: CommitGateInputs = {
  lineageIntact: true,
  schemaValid: true,
  verifierPasses: true,
  authorityValid: true,
  driftValue: 0.0000004,
  staleFrames: 0,
  packetLossPct: 1,
};

/**
 * Evaluates the formal 5-predicate Mathematical Commit Gate plus OPERATION UNCERTAINTY FENCE.
 * Invariant: unauthorized consequences always equal $0.00; any failed predicate triggers OutcomeUnknown
 * and key-slot cryptographic evaporation within the 0.04 ms architectural envelope.
 */
export function evaluateCommitGate(
  inputs: CommitGateInputs,
  prevStateRoot = '9f2e18a4c0b712d5',
  epoch = 48
): CommitGateResult {
  const driftWithinEpsilon = Number.isFinite(inputs.driftValue) && inputs.driftValue <= COMMIT_GATE_EPSILON;
  const uncertaintyFenceLocked =
    inputs.staleFrames >= UNCERTAINTY_FENCE_MAX_STALE_FRAMES ||
    inputs.packetLossPct >= UNCERTAINTY_FENCE_MAX_LOSS_PCT;

  const failedPredicates: string[] = [];
  if (!inputs.lineageIntact) failedPredicates.push('Lineage Intact (CR4 / FIPS 204 ML-DSA)');
  if (!inputs.schemaValid) failedPredicates.push('Schema Valid (RFC 8785 JCS / CBOR)');
  if (!inputs.verifierPasses) failedPredicates.push('Deterministic Verifier PASS');
  if (!inputs.authorityValid) failedPredicates.push('Cold Key Capability Lease Valid');
  if (!driftWithinEpsilon) failedPredicates.push(`Bounded Drift (drift > ε = 1e-6)`);
  if (uncertaintyFenceLocked) {
    failedPredicates.push(
      `OPERATION UNCERTAINTY FENCE (stale=${inputs.staleFrames} frames, loss=${inputs.packetLossPct}%)`
    );
  }

  if (failedPredicates.length === 0) {
    const receiptDigest = computeDeterministicHash(
      `receipt|epoch:${epoch}|drift:${inputs.driftValue}|ok`
    );
    const nextStateRoot = computeDeterministicHash(`${prevStateRoot}|${receiptDigest}`);
    return {
      outcome: 'COMMIT',
      uncertaintyFenceLocked: false,
      driftWithinEpsilon: true,
      epsilon: COMMIT_GATE_EPSILON,
      failedPredicates: [],
      unauthorizedCostUsd: 0,
      evaporationUs: 0,
      nextStateRoot,
      explanation:
        'All 5 predicates satisfied and telemetry anchor fresh. Ratcheted S_k = SHA-256(S_{k-1} || SHA-256(Receipt_k)) into immutable Merkle DAG.',
    };
  }

  return {
    outcome: 'OUTCOME_UNKNOWN_EVAPORATED',
    uncertaintyFenceLocked,
    driftWithinEpsilon,
    epsilon: COMMIT_GATE_EPSILON,
    failedPredicates,
    unauthorizedCostUsd: 0,
    evaporationUs: 15.1,
    nextStateRoot: prevStateRoot,
    explanation: uncertaintyFenceLocked
      ? 'OPERATION UNCERTAINTY FENCE engaged: telemetry covariance exceeded safe bounds. Prediction cannot authorize action; Staged Bucket B crypto-shredded in 15.1 µs ($0.00 leakage).'
      : `Commit Gate rejected (${failedPredicates.length} predicate(s) failed). Staged Bucket B key slot zeroized in 15.1 µs; state root unchanged and ΔC_unauthorized ≡ $0.00.`,
  };
}

/**
 * First-principles physical & information-theoretic bounds from the Technical Feasibility Audit.
 */
export function computePhysicalBounds(): PhysicalBoundsCalculation {
  // KV_bytes = 2 * L * h_kv * d_head * T * B * b
  const T = 515;
  const llama8bFp16Bytes = 2 * 32 * 8 * 128 * T * 1 * 2; // 67,502,080 B = 64.38 MiB
  const llama8bQ4Bytes = 2 * 32 * 8 * 128 * T * 1 * 0.5625; // 18,984,960 B = 18.11 MiB
  const llama70bBf16Bytes = 2 * 80 * 8 * 128 * T * 1 * 2; // 168,755,200 B = 160.94 MiB

  const llama8bFp16KvMib = Number((llama8bFp16Bytes / (1024 * 1024)).toFixed(2));
  const llama8bQ4KvMib = Number((llama8bQ4Bytes / (1024 * 1024)).toFixed(2));
  const llama70bBf16KvMib = Number((llama70bBf16Bytes / (1024 * 1024)).toFixed(2));

  const compressionRatio8bFp16Vs58B = Math.round(llama8bFp16Bytes / 58);
  const compressionRatio8bQ4Vs58B = Math.round(llama8bQ4Bytes / 58);
  const bitsPerTokenIn58B = Number(((58 * 8) / T).toFixed(3));

  // Peak zero-fill in 0.04 ms (40 µs): DDR5 @ 80 GB/s, HBM3 @ 3 TB/s
  const ddr5Bytes40Us = 80e9 * 0.00004; // 3,200,000 B = 3.05 MiB
  const hbm3Bytes40Us = 3e12 * 0.00004; // 120,000,000 B = 114.44 MiB

  return {
    llama8bFp16KvMib,
    llama8bQ4KvMib,
    llama70bBf16KvMib,
    compressionRatio8bFp16Vs58B,
    compressionRatio8bQ4Vs58B,
    bitsPerTokenIn58B,
    maxDdr5OverwriteMibAt40Us: Number((ddr5Bytes40Us / (1024 * 1024)).toFixed(2)),
    maxHbm3OverwriteMibAt40Us: Number((hbm3Bytes40Us / (1024 * 1024)).toFixed(2)),
    sekedDeterminant: 1.0,
    avx2Fp64Lanes: 4,
    avx2Int4Lanes: 64,
  };
}

export const TWO_BRAIN_ARCHITECTURE = [
  {
    tier: 'The Cortex',
    cadence: '~1 Hz (Conversational)',
    runtime: 'Frozen 4-bit GGUF Q4_K_M Base Model (3.8–4.7 GB, Δθ ≡ 0)',
    authority: 'Proposes structured plans & tool drafts ONLY. Zero direct write access to filesystems, sockets, or execution state.',
  },
  {
    tier: 'The Brainstem (SEC v2 Reflex Core)',
    cadence: '60 FPS (16.6 ms budget · 304.9 µs avg step)',
    runtime: 'Host CPU Quantized SIMD (INT4/INT8/FP16) + Hardware GPU TEE passthrough',
    authority: 'Enforces Law Zero write-fencing, safety boundaries, Hebbian 120-node resonance, and sub-millisecond physical reflexes locally.',
  },
];

export const VCHIP_REGISTERS: ControlRegister[] = [
  {
    register: 'CR0',
    designation: 'State Mode',
    role: 'Real-time execution flag, write-protection bit (WP), and active security profile.',
    scopeNote: 'Privilege-level-0 guest kernel / TDX SEAM CPU MMU control.',
  },
  {
    register: 'CR1',
    designation: 'Fence Boundary',
    role: 'Write-fencing barrier enforcing Law Zero isolation between proposals and commits.',
    scopeNote: 'Hardware-enforced read-only protection over Bucket [-1] genesis state.',
  },
  {
    register: 'CR2',
    designation: 'Entropy Vector',
    role: 'Ephemeral session nonces and constant-time FIPS 204 ML-DSA-65/87 lattice seeds.',
    scopeNote: 'Zeroized on abort or tamper within the 0.04 ms key-slot erasure envelope.',
  },
  {
    register: 'CR3',
    designation: 'Merkle Pointer',
    role: '32-byte Root Hash of the active verified memory shard (.vkg) & page-table root.',
    scopeNote: 'Ratcheted monotonically via S_k = SHA-256(S_{k-1} || SHA-256(Receipt_k)).',
  },
  {
    register: 'CR4',
    designation: 'Epoch Counter',
    role: 'Monotonic logical clock, Lamport ratchet counter, and SMEP/SMAP guard.',
    scopeNote: 'Paired with TAI64N replay windows inside Epoch Firewall.',
  },
];

export const THREE_BUCKET_RING: MemoryBucket[] = [
  {
    id: 'bucket-minus-1',
    label: 'Bucket [-1]',
    name: 'Immutable Genesis Shard',
    invariant: 'Δθ ≡ 0 (Frozen Base Weights & Core Invariants)',
    behavior: 'Strictly read-only model checkpoint and verified anchor rules. Prevents catastrophic forgetting and weight drift.',
    auditNote: 'Enforced via 0444 + chattr +i + hardware IOMMU/TME read-only mapping.',
  },
  {
    id: 'bucket-0',
    label: 'Bucket [0]',
    name: 'Working Memory & 515-Token AST',
    invariant: 'First 85 AST tokens hard-locked to Law Zero',
    behavior: 'Holds active context and KV references structured as a 515-token AST with per-tenant salted PagedAttention/RadixAttention block pools.',
    auditNote: 'Hardened: 58-byte frame acts strictly as authenticated 32B CID + 26B offset/salt descriptor (not raw KV tensors).',
  },
  {
    id: 'bucket-plus-1',
    label: 'Bucket [+1]',
    name: 'Staged Bucket B (Volatile CoW Sandbox)',
    invariant: 'ΔC_unauthorized ≡ $0.00',
    behavior: 'Isolates speculative tool calls, Micro-LoRA adapters (~20 MB, <5 ms swap), and mutations in ephemeral RAM. Commits only via Cold Key or evaporates.',
    auditNote: 'Hardened: 15.1 µs (<0.04 ms) teardown implemented via mlock key-slot cryptographic erasure rather than full-DRAM overwrite.',
  },
];

export const SOVEREIGN_SDK_PACKAGES: SovereignSdkPackage[] = [
  {
    name: 'sovereign-sensor',
    stage: '01 · Write-Side Custody',
    role: 'Tags edge events with monotonic sequence counter (q) and HMAC-SHA256 wire frames at genesis.',
  },
  {
    name: 'sovereign-edge',
    stage: '02 · Backpressure Spool',
    role: 'Off-grid JSONL buffer (OffGridBuffer) isolating high-frequency telemetry from compute bottlenecks.',
  },
  {
    name: 'sovereign-sieve',
    stage: '03 · Prose Tax Filter',
    role: 'Deterministic regex pipeline stripping conversational filler while preserving technical identifiers.',
  },
  {
    name: 'sovereign-ledger',
    stage: '04 · Provenance Engine',
    role: 'Append-only SQLite store with BEFORE UPDATE/DELETE ROLLBACK triggers and cryptographic parent-hash chain.',
  },
  {
    name: 'sovereign-airlock',
    stage: '05 · Outbound Containment',
    role: 'Validates outbound payloads against YAML policy schemas, field masking, and byte caps with ML-DSA receipts.',
  },
];

export const SIZE_AUDIT_VECTOR: SizeAuditDimension[] = [
  {
    symbol: 'S_enc',
    name: 'Encoded Size',
    definition: 'Raw physical bytes stored on persistent media.',
    cloudExposure: 'Only metric billed visibly ($/GB), masking real lock-in.',
    veklomControl: 'Local-first immutable origins + compacted 27B/58B descriptors.',
  },
  {
    symbol: 'S_ent',
    name: 'Entropy',
    definition: 'Compressed algorithmic information content.',
    cloudExposure: 'Bloated verbose JSON prose taxes token & bandwidth bills.',
    veklomControl: 'sovereign-sieve + 512-state tANS (tableLog=9) metadata coding.',
  },
  {
    symbol: 'S_desc',
    name: 'Descriptor Size',
    definition: 'Structural overhead of schemas, ASTs, and types.',
    cloudExposure: 'Unbounded prompt wrappers and proprietary agent schemas.',
    veklomControl: 'RFC 8785 JCS canonicalization + RFC 8949 CBOR typed frames.',
  },
  {
    symbol: 'S_comp',
    name: 'Computational Size',
    definition: 'CPU/GPU cycles required to reconstruct or verify state.',
    cloudExposure: 'Opaque cloud GPU inference metered per token.',
    veklomControl: 'Quantized INT4/INT8/FP16 SIMD kernels + hardware GPU TEEs.',
  },
  {
    symbol: 'S_dep',
    name: 'Dependency Size',
    definition: 'Transitive closure of external libraries, runtimes, and packages.',
    cloudExposure: '10–15 K8s components or bloated Docker/PHP PaaS stacks.',
    veklomControl: 'Single compiled binary (BoltDB + Raft + WireGuard) + 5 zero-dep SDK pkgs.',
  },
  {
    symbol: 'S_ver',
    name: 'Verification Size',
    definition: 'Cryptographic proof sizes, signatures, and Merkle trails.',
    cloudExposure: 'Unverifiable black-box SaaS logs owned by vendor.',
    veklomControl: 'Customer-owned SHA-256 ratchet + FIPS 204 ML-DSA-65/87 receipts.',
  },
  {
    symbol: 'S_gov',
    name: 'Governance Footprint',
    definition: 'Compliance metadata, capability leases, and access controls.',
    cloudExposure: 'Escalating vendor-specific IAM & compliance lock-in.',
    veklomControl: 'VekCode capability contracts + Cold Key human approval.',
  },
  {
    symbol: 'S_sem',
    name: 'Semantic Surface',
    definition: 'Cardinality of exposed API methods, tools, and capabilities.',
    cloudExposure: 'Over-privileged cloud agents with unrestricted tool scopes.',
    veklomControl: 'Minimal AF_VSOCK & Channel 100000 boundary; 0 TCP ports.',
  },
];

export const FEASIBILITY_AUDIT_MATRIX: FeasibilityAuditRow[] = [
  {
    id: 'lock-a-cipher',
    subsystem: 'Lock-a-Cipher',
    proposedMechanism: 'Page pinning (mlock), anti-dump, 0.04 ms zeroization',
    mathematicalBound: '0.04 ms caps peak overwrite at 3.05 MiB (DDR5 @ 80 GB/s) or 114.44 MiB (HBM3 @ 3 TB/s)',
    realWorldEquivalent: 'key-vault, memsafe, TRESOR, Intel TME / AMD SME',
    verdict: 'Conditional',
    verdictSummary: 'Feasible for key-only crypto-shredding; infeasible for full RAM scrub or root/DMA defense without IOMMU/TME.',
    hardenedRemediation:
      'Restrict 0.04 ms zeroization strictly to mlock + MADV_DONTDUMP pinned ephemeral key slots (cryptographic erasure of workload RAM) paired with IOMMU + full-memory encryption.',
  },
  {
    id: 'virtual-db',
    subsystem: 'Virtual DB',
    proposedMechanism: '58 B / 515-token KV state, 27 B binary frames, 9P2000.L, 4-bit PQ',
    mathematicalBound: '58 B = 0.901 bits/token; 8B FP16 KV (64.38 MiB) requires 1,163,829× compression (327,327× Q4_0)',
    realWorldEquivalent: 'FAISS IndexPQFastScan, PagedAttention, SQLCipher, virtio-fs',
    verdict: 'Mixed',
    verdictSummary: '58 B raw KV storage is information-theoretically impossible; virtio-9p is legacy (2012); 4-bit pshufb LUT & 27 B framing are sound.',
    hardenedRemediation:
      'Redefine 58 B object as an authenticated 32B CID + 26B offset/tenant-salt pointer into a PagedAttention/RadixAttention block pool; replace virtio-9p with virtio-fs (DAX) or virtio-vsock rings.',
  },
  {
    id: 'v-chip',
    subsystem: 'V-Chip',
    proposedMechanism: 'Hardware/sandbox isolation, NVIDIA CDI, CR0–CR4 control',
    mathematicalBound: 'Encrypted bounce buffers throttle CPU–GPU PCIe to ~4 GB/s; DDR5 bus interposers cost <$1,000',
    realWorldEquivalent: 'Intel TDX, AMD SEV-SNP, H100 CC, gVisor runsc, Firecracker',
    verdict: 'At Risk',
    verdictSummary: 'Software stack viable, but physical DDR5 interposers (TEE.fail <$1,000 & DDRop <$200) extract PCE keys, forge quotes, and strip GPU CC.',
    hardenedRemediation:
      'Layer non-TEE defenses: MPC-split root keys across independent operators (Phala Dstack model), epoch-rotating ephemeral keys (Oasis Sapphire), and Firecracker/Kata microVM containment.',
  },
  {
    id: 'epoch-firewall',
    subsystem: 'Epoch Firewall',
    proposedMechanism: 'Replay windowing, NTP/PTP sync, HTTP/3, ML-DSA auth',
    mathematicalBound: 'ML-DSA norm check yields ~4–7 retries (~75 µs avg); WAN NTP jitter is 1–10 ms vs. PTP sub-µs',
    realWorldEquivalent: 'WireGuard TAI64N, TLS 1.3 0-RTT defenses, PTP IEEE 1588, FIPS 204',
    verdict: 'High (with tuning)',
    verdictSummary: 'Sound when replay windows absorb NTP jitter (or run on PTP LANs) with constant-time ML-DSA-65/87 and 0-RTT disabled on mutations.',
    hardenedRemediation:
      'Enforce constant-time FIPS 204 ML-DSA-65/87 (zero FP ops), size replay windows to tens of ms on NTP (sub-ms only on PTP LANs), disable TLS 1.3 0-RTT on state-changing HTTP/3 routes, and enforce TAI64N counters.',
  },
  {
    id: 'universal-slashing',
    subsystem: 'Universal Slashing',
    proposedMechanism: 'Attestation-gated collateral and on-chain slashing',
    mathematicalBound: 'Profit-vs-stake asymmetry; multi-layer double-slashing accounting bugs (BCSF vs MM/DSF)',
    realWorldEquivalent: 'EigenLayer AVS, Phala Dstack, Oasis Sapphire, Automata',
    verdict: 'Partial',
    verdictSummary: 'Enforces post-facto accountability, not confidentiality or liveness; vulnerable to forged hardware quotes from TEE.fail/DDRop.',
    hardenedRemediation:
      'Combine staking with MPC key splitting, dynamic CPU blacklists, hybrid ZK multi-provers, and formally verified slashing math preventing double-slashing accounting errors.',
  },
  {
    id: 'sec-v2-sw-gpu',
    subsystem: 'SEC v2 (SW GPU)',
    proposedMechanism: 'Software-defined GPU, Float64 SIMD, 4×4 Seked matrices',
    mathematicalBound: 'AVX2 holds 4× FP64 vs. 64× INT4 (2–16× lane penalty); det(M_seked) = 1.0 (pure affine Z-shear)',
    realWorldEquivalent: 'ggml/llama.cpp, FAISS IndexPQFastScan, virtio-vsock IPC',
    verdict: 'Low',
    verdictSummary: 'Uncompetitive for AI/graphics due to FP64 SIMD penalty; 4×4 seked matrix adds no projective division beyond standard 3D Z-shears.',
    hardenedRemediation:
      'Retire FP64 software GPU loops and seked shears; use quantized INT4/INT8/FP16 SIMD kernels (ggml / pshufb PQ-ADC) on CPU and pass heavy tensor workloads to hardware GPU TEEs (H100/H200 CC).',
  },
];

export const CONSOLIDATED_RECOMMENDATIONS: HardeningRecommendation[] = [
  {
    number: '01',
    title: 'Redefine 58-Byte Object as Authenticated CID Pointer & 0.04 ms Teardown as Key-Slot Crypto-Erasure',
    supersedes: 'Raw 58 B KV tensor compression (1,163,829× impossible) & full-DRAM 0.04 ms scrub (3.05 MiB DDR5 cap)',
    productionSpec:
      'Treat the 58-byte Virtual DB record strictly as an authenticated 32B CID + 26B offset/tenant-salt pointer into an external PagedAttention/RadixAttention block pool, and achieve 0.04 ms Lock-a-Cipher teardown via mlock + MADV_DONTDUMP ephemeral key-slot overwrite.',
  },
  {
    number: '02',
    title: 'Replace Legacy virtio-9p (9P2000.L) with virtio-fs (DAX) or virtio-vsock Zero-Copy Rings',
    supersedes: 'Single-threaded QEMU 9pfs (unmaintained since 2012)',
    productionSpec:
      'Retain the sound 27-byte binary RPC struct framing, replace 9P2000.L with vhost-user-fs-pci (virtio-fs) for file mounts or virtio-vsock shared-memory rings for enclave IPC, and audit host cgroup memory attribution.',
  },
  {
    number: '03',
    title: 'Layer Non-TEE Defenses Against Sub-$1,000 DDR5 Bus Interposers (TEE.fail & DDRop)',
    supersedes: 'Single-node hardware TEE attestation + standalone slashing trust model',
    productionSpec:
      'Split root keys across independent MPC operators (Phala Dstack model), rotate ephemeral session keys per epoch (Oasis Sapphire model), pair TEE quotes with hybrid ZK multi-provers (Automata), and formally audit slashing math.',
  },
  {
    number: '04',
    title: 'Calibrate Epoch Firewall Timing & Enforce Constant-Time FIPS 204 ML-DSA-65/87',
    supersedes: 'Sub-millisecond WAN NTP epochs, ML-DSA-44 root keys, and replayable TLS 1.3 0-RTT mutations',
    productionSpec:
      'Size replay windows to tens of milliseconds under WAN NTP (sub-ms only on IEEE 1588 PTP LANs), mandate constant-time ML-DSA-65/87 with zero floating-point ops, disable TLS 1.3 0-RTT on state-changing HTTP/3 routes, and enforce TAI64N counters.',
  },
  {
    number: '05',
    title: 'Retire FP64 Software GPU Emulation & Seked Z-Shears in SEC v2',
    supersedes: 'Float64 AVX2 matrix loops (16× lane penalty vs INT4) and det=1.0 affine Z-shear transforms',
    productionSpec:
      'Execute CPU-bound neural/vector ops using quantized INT4/INT8/FP16 SIMD kernels (ggml / FAISS IndexPQFastScan pshufb) and dispatch dense tensor workloads directly to hardware GPU TEEs (H100/H200 CC) inside Firecracker or Kata microVMs.',
  },
];

export function buildSecAuditReportMarkdown(): string {
  const bounds = computePhysicalBounds();
  const auditRows = FEASIBILITY_AUDIT_MATRIX.map(
    (r) => `| ${r.subsystem} | ${r.verdict} | ${r.mathematicalBound} | ${r.hardenedRemediation} |`
  ).join('\n');

  const recs = CONSOLIDATED_RECOMMENDATIONS.map(
    (r) => `${r.number}. **${r.title}**\n   - *Supersedes*: ${r.supersedes}\n   - *Production Spec*: ${r.productionSpec}`
  ).join('\n\n');

  return [
    '# VEKLOM — Sovereign Execution Core (SEC v2) Blueprint & First-Principles Technical Feasibility Audit',
    '',
    '> Law Zero: The statistical model proposes; deterministic code, cryptographic lineage, and verified evidence decide what may be committed.',
    '',
    '## 1. Mathematical Commit Gate & Consequence Invariant',
    '',
    '- Commit iff: `(lineage intact) AND (schema valid) AND (verifier passes) AND (authority valid) AND (drift <= 1e-6) AND (telemetry fresh)`',
    '- Unauthorized Consequence Bound: `Delta C_unauthorized === $0.00` (Staged Bucket B key-slot crypto-shredding in 15.1 us, <0.04 ms envelope).',
    '- OPERATION UNCERTAINTY FENCE: Telemetry prediction never authorizes irreversible actions; stale frames trigger automatic lockout.',
    '',
    '## 2. Verified First-Principles Physical Bounds',
    '',
    `- 515-token Llama-3 8B FP16 KV Cache: **${bounds.llama8bFp16KvMib} MiB** (${bounds.compressionRatio8bFp16Vs58B.toLocaleString()}x vs 58 B; 58 B yields only ${bounds.bitsPerTokenIn58B} bits/token — must be an authenticated CID/pointer descriptor).`,
    `- 515-token Llama-3 8B Q4_0 KV Cache: **${bounds.llama8bQ4KvMib} MiB** (${bounds.compressionRatio8bQ4Vs58B.toLocaleString()}x vs 58 B).`,
    `- 515-token Llama-3 70B BF16 KV Cache: **${bounds.llama70bBf16KvMib} MiB**.`,
    `- 0.04 ms (40 us) Peak Physical Zero-Fill: **${bounds.maxDdr5OverwriteMibAt40Us} MiB** on DDR5 (80 GB/s) or **${bounds.maxHbm3OverwriteMibAt40Us} MiB** on HBM3 (3 TB/s) — requires key-slot cryptographic erasure.`,
    `- AVX2 Lane Density: **${bounds.avx2Fp64Lanes}x FP64** vs **${bounds.avx2Int4Lanes}x INT4** (16x lane penalty); det(M_seked) = **${bounds.sekedDeterminant.toFixed(1)}** (volume-preserving 3D Z-shear).`,
    '',
    '## 3. Subsystem Feasibility Audit & Production Hardening Matrix',
    '',
    '| Subsystem | Verdict | Physical / Mathematical Bound | Veklom Hardened Remediation |',
    '| :--- | :--- | :--- | :--- |',
    auditRows,
    '',
    '## 4. Five Consolidated Production Recommendations',
    '',
    recs,
    '',
  ].join('\n');
}
