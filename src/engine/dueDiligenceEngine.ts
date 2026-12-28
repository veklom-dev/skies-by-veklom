export interface TechnicalLandmine {
  id: string;
  number: string;
  claimTitle: string;
  indefensibleClaim: string;
  firstPrinciplesReality: string;
  hardenedFix: string;
  auditedStandard: string;
}

export interface Token58ByteLayout {
  field: string;
  bytes: number;
  purpose: string;
}

export interface MlDsaParameterSet {
  variant: 'ML-DSA-44' | 'ML-DSA-65' | 'ML-DSA-87';
  sigBytes: number;
  avgRejectionIterations: number;
  signLatencyAvx2Us: string;
  verifyLatencyAvx2Us: string;
  complianceGuidance: string;
}

export interface HybridSiliconRow {
  workloadLayer: string;
  optimalSilicon: string;
  productionAdvantage: string;
  verified2026Basis: string;
}

export interface ContainmentTierRow {
  tier: string;
  technology: string;
  securityBoundary: string;
  overheadProfile: string;
  veklomRole: string;
}

export interface CompetitorComparisonRow {
  platform: string;
  capabilities2026: string;
  architecturalLimitation: string;
}

export interface MaComparableDeal {
  target: string;
  acquirer: string;
  reportedValue: string;
  category: string;
  productIntegration: string;
}

export interface ComplianceMandateRow {
  mandate: string;
  effectiveDate: string;
  requirement: string;
  veklomAdvantage: string;
}

export interface ComplianceCostTier {
  path: string;
  estimatedCost: string;
  timeline: string;
  notes: string;
}

export type DiligenceStatus = 'gap' | 'in-progress' | 'ready';

export interface DiligencePillar {
  id: string;
  pillar: string;
  buyerFocus: string;
  currentGap: string;
  targetArtifact: string;
}

export interface DiligenceReadinessSummary {
  readyCount: number;
  inProgressCount: number;
  gapCount: number;
  totalCount: number;
  readinessPct: number;
  valuationBand:
    | 'Cost-to-Duplicate / Acqui-Hire Risk'
    | 'Seed-Ready Technical Package ($6M Benchmark)'
    | 'Enterprise Design-Partner Traction'
    | 'Strategic Acquisition Ready ($180M–$1B+ Comps)';
  nextMilestone: string;
}

export const MARKET_FRACTURE_STATS = {
  surveySource: 'HyperFRAME Research Q3 2026 Lens',
  sovereigntyVeryImportantPct: 67.7,
  managedGovernancePct: 20,
  multiWorkflowAgentsPct: 11,
  aiSecurityAcquisitions2024To2026: 28,
  specialistExitRange: '$180M – $1B',
  platformOutliers: '$1.725B (Securiti AI) · $32B (Wiz)',
  soloProfitMultipleRange: '2.5× – 5× profit (3.9× median SaaS)',
};

export const TOKEN_58B_LAYOUT: Token58ByteLayout[] = [
  { field: 'SHA-256 Content Hash', bytes: 32, purpose: 'Cryptographic pointer to immutable AST leaf in verified local store' },
  { field: 'Monotonic Epoch', bytes: 8, purpose: 'Lamport / TAI64N ordering bound preventing replay & context drift' },
  { field: 'Token Count', bytes: 4, purpose: 'Exact cardinality of referenced AST slice (e.g., 515 tokens)' },
  { field: 'Policy ID', bytes: 4, purpose: 'Pinned VekCode / Cedar schema version governing the leaf' },
  { field: 'Metadata Flags', bytes: 10, purpose: 'Tenant salt, provenance anchor bitmask, and expiry flags' },
];

export const ML_DSA_PARAMETER_SETS: MlDsaParameterSet[] = [
  {
    variant: 'ML-DSA-44',
    sigBytes: 2420,
    avgRejectionIterations: 4.25,
    signLatencyAvx2Us: '~90 – 350 µs',
    verifyLatencyAvx2Us: '~55 – 110 µs',
    complianceGuidance: 'NIST Level 2 baseline; not recommended for long-lived root seals.',
  },
  {
    variant: 'ML-DSA-65',
    sigBytes: 3309,
    avgRejectionIterations: 5.1,
    signLatencyAvx2Us: '~120 – 500 µs (2k–8.3k ops/s)',
    verifyLatencyAvx2Us: '~70 – 150 µs (6.6k–14k ops/s)',
    complianceGuidance: 'UK NCSC general-use standard; default Veklom commit & lease seal.',
  },
  {
    variant: 'ML-DSA-87',
    sigBytes: 4627,
    avgRejectionIterations: 3.85,
    signLatencyAvx2Us: '~180 – 650 µs',
    verifyLatencyAvx2Us: '~110 – 200 µs',
    complianceGuidance: 'Sole ML-DSA set approved for US National Security Systems (NSA CNSA 2.0, 2027).',
  },
];

export const FIVE_TECHNICAL_LANDMINES: TechnicalLandmine[] = [
  {
    id: 'token58b-shannon',
    number: '01',
    claimTitle: 'Context Compaction (token58B) vs. Shannon Entropy',
    indefensibleClaim:
      'Losslessly compressing 515 arbitrary AST tokens (~2,060 B UTF-8) into 58 bytes via 512-state tANS (35.5× ratio, 0.901 bits/token).',
    firstPrinciplesReality:
      'Order-0 static tANS (tableLog=9) yields ~4.5 bits/byte (~1,159 B + 20–100 B header); zstd reaches ~736 B (~2.8×). Fitting 515 arbitrary tokens in 464 bits violates static source-coding limits.',
    hardenedFix:
      'Redefine token58B strictly as a 58-byte content-addressed lineage descriptor (32B SHA-256 + 8B epoch + 4B token count + 4B policy ID + 10B metadata flags) pointing to an immutable AST leaf.',
    auditedStandard: 'SHA-256 CID Pointer (58 B fixed-width)',
  },
  {
    id: 'mldsa-ratchet',
    number: '02',
    claimTitle: 'State Root Ratchet (495,677 ops/s) vs. FIPS 204 ML-DSA Reality',
    indefensibleClaim:
      '495,677 signed state transitions/sec (2.02 µs/op) and labeling signing norm check (||z||∞ ≥ γ1 − β) as constant-time verification.',
    firstPrinciplesReality:
      '2.02 µs/op holds only for pure in-memory SHA-256 without fsync (50–500 µs) or signing. In FIPS 204, norm checking is Algorithm 7 signing rejection sampling (avg 5.1 retries for ML-DSA-65, p99 > 4×, ~120–500 µs), not Algorithm 8 verification. Signatures are 2,420–4,627 B (>1,500 B MTU).',
    hardenedFix:
      'Separate microsecond in-memory SHA-256 staging ratchet from commit-boundary FIPS 204 ML-DSA-65/87 signing via OpenSSL 3.5+ / Botan / rustcrypto (ACVP-validated, 32B seed keys); report p50/p95/p99 + retry counts.',
    auditedStandard: 'FIPS 204 (OpenSSL 3.5+ / rustcrypto)',
  },
  {
    id: 'volatile-evaporation',
    number: '03',
    claimTitle: 'Volatile Memory Evaporation (0.04 ms) vs. DRAM Bandwidth & madvise',
    indefensibleClaim:
      'Physically zero-filling a 112 MiB Bucket B RAM allocation in 0.04 ms (40 µs).',
    firstPrinciplesReality:
      'At ~30 GB/s single-core write bandwidth, 40 µs overwrites at most 1.14 MiB; zero-filling 112 MiB takes 3.65 ms (3,646 µs — 91× slower). MADV_DONTNEED does not scrub DRAM, fails with EINVAL on mlock/HugeTLB, and triggers NUMA TLB shootdowns.',
    hardenedFix:
      'Publish two honest teardown tiers: (A) Instant Access Revocation via mprotect(PROT_NONE) + MADV_DONTNEED / MADV_DONTDUMP / MADV_WIPEONFORK + key-slot wipe, paired with (B) explicit_bzero / microVM destruction benchmarked in Rust at 4 KB, 1 MB, and 112 MB.',
    auditedStandard: 'Two-Tier Teardown (Revoke + explicit_bzero)',
  },
  {
    id: 'sw-gpu-seked',
    number: '04',
    claimTitle: '"Software-Defined Silicon GPU" (Float64Array + Seked) vs. AI Silicon',
    indefensibleClaim:
      'CPU Float64Array SIMD dot products and a 4×4 affine Seked shearing matrix replacing physical AI GPUs and transformer attention.',
    firstPrinciplesReality:
      'A 16-core AVX-512 CPU delivers ~0.9 TFLOP/s FP64 & ~90 GB/s DDR5 vs. H100 SXM5 at 989 TFLOP/s BF16 (1,099×) & 3,350 GB/s HBM3 (37.2×); FlashAttention-3 FP8 hits 1,150 TFLOPS. FP64 70B models burn 560 GB (16× INT4). No peer-reviewed evidence supports Seked attention.',
    hardenedFix:
      'Remove all software-GPU and Seked-attention claims. Adopt the 5-layer Hybrid CPU/GPU Split: GPUs for LLM inference & cuVS CAGRA graph builds (12× faster); local CPUs for FAISS PQ4 FastScan (<10M vectors, ~0.8 ms), Rust/Cedar verifiers, and ML-DSA signing.',
    auditedStandard: 'Hybrid CPU/GPU Execution Split',
  },
  {
    id: '9p-quic-mmap',
    number: '05',
    claimTitle: '9P2000.L Wire Ratio (23.41×) & HTTP/3 QUIC Direct Wire mmap',
    indefensibleClaim:
      '23.41× wire reduction over 9P2000.L (27 B struct vs. 632 B JSON) and zero-copy mmap of encrypted HTTP/3 QUIC wire packets into .vkg shards.',
    firstPrinciplesReality:
      '9P2000.L adds 23 B Twrite + 11 B Rwrite headers = 61 B round-trip (10.36× actual), and virtio-9p has severe I/O bottlenecks. QUIC (RFC 9000/9001/9114) requires userspace AEAD decryption, reassembly, and digest checks before mmap; RFC 9308 shows 3–5% of WAN networks block UDP.',
    hardenedFix:
      'Route host-to-cell control over virtio-vsock using RFC 8949 Deterministic CBOR (CDE). For remote sync, disable TLS 1.3 0-RTT (anti-replay), verify SHA-256 digests before local .vkg mmap, and support HTTP/2 fallback when operating over UDP-blocking enterprise WANs.',
    auditedStandard: 'virtio-vsock + RFC 8949 CDE CBOR',
  },
];

export const HYBRID_SILICON_SPLIT: HybridSiliconRow[] = [
  {
    workloadLayer: 'Frontier & Open-Weight LLM Inference',
    optimalSilicon: 'Cloud GPU or Local / Confidential GPU (H100 / Blackwell)',
    productionAdvantage: 'Dense BF16/FP8 Tensor Cores and HBM3 (~3,350 GB/s) beat CPUs by >1,000× on transformer attention.',
    verified2026Basis: 'H100: 989 TFLOP/s BF16; FlashAttention-3 FP8: 1,150 TFLOPS; Azure H100 Confidential VMs protect weights in use.',
  },
  {
    workloadLayer: 'Large-Scale Vector Index Construction',
    optimalSilicon: 'GPU (NVIDIA cuVS / FAISS)',
    productionAdvantage: 'Parallel graph construction builds billion-scale vector indexes dramatically faster than CPU.',
    verified2026Basis: 'NVIDIA cuVS CAGRA benchmarks report up to 12× faster GPU index builds with direct export to CPU HNSW format.',
  },
  {
    workloadLayer: 'Small / Medium Local Retrieval (<10M Vectors)',
    optimalSilicon: 'Local Host CPU (FAISS HNSW / PQ4 FastScan)',
    productionAdvantage: 'Eliminates CPU-to-GPU PCIe transfer overhead when indexes reside in local RAM / L3 cache.',
    verified2026Basis: 'FAISS confirms CPU wins small-batch/small-index search (~0.8 ms single query) via SIMD pshufb 4-bit LUTs.',
  },
  {
    workloadLayer: 'Deterministic Verifiers & Policy Engine',
    optimalSilicon: 'Local Host CPU (Rust / AWS Cedar / Compilers)',
    productionAdvantage: 'Avoids non-associative GPU FP reduction divergence; predictable millisecond authorization checks.',
    verified2026Basis: 'Rust Cedar delivers default-deny, forbid-overrides-permit, upfront schema validation, and formal automated reasoning.',
  },
  {
    workloadLayer: 'Cryptographic Sealing & Lineage Ratchet',
    optimalSilicon: 'Local Host CPU (AVX2 / SHA-NI + Hardware Security Key)',
    productionAdvantage: 'Audited lattice arithmetic and SHA-NI hashing execute locally while FIDO2 AAL3 keys stay off-host.',
    verified2026Basis: 'liboqs AVX2: ~70–150 µs ML-DSA-65 verify, ~120–500 µs sign; NIST SP 800-63 Rev 4 AAL3 hardware presence.',
  },
];

export const FOUR_TIER_CONTAINMENT_STACK: ContainmentTierRow[] = [
  {
    tier: 'Tier 1: Hardware MicroVMs (Default Cell)',
    technology: 'Firecracker or Kata Containers / Cloud Hypervisor',
    securityBoundary: 'Dedicated guest Linux kernel per agent session behind KVM hardware virtualization — eliminates runc shared-kernel escapes (CVE-2025-31133/52565/52881).',
    overheadProfile: '~150 ms snapshot boot (E2B reference); 20–50 MB guest RAM per pod.',
    veklomRole: 'Primary isolated execution cell for untrusted LLM-generated code, patches, and shell commands.',
  },
  {
    tier: 'Tier 2: Kernel Syscall & Egress Enforcement',
    technology: 'eBPF (Cilium Tetragon) + Linux Landlock + Egress Proxy',
    securityBoundary: 'Synchronous in-kernel SIGKILL/override on forbidden file/process/network syscalls (closing TOCTOU races); secrets injected strictly at egress proxy.',
    overheadProfile: '<2% CPU overhead and <1% latency impact on Linux 5.15+ for scoped policies.',
    veklomRole: 'Enforces CIDR/domain allowlists, blocks DNS tunneling & 169.254.169.254 metadata IPs, logs kernel telemetry.',
  },
  {
    tier: 'Tier 3: Zero-Ambient-Authority Plugins',
    technology: 'WebAssembly Component Model (WASI 0.2 / 0.3 WIT)',
    securityBoundary: 'Statically inspectable WIT capability contract; guest binaries access only explicit host-granted imports with zero ambient authority.',
    overheadProfile: 'Sub-millisecond isolate startup without full guest OS boot overhead.',
    veklomRole: 'Sandboxes third-party MCP tool adapters, deterministic verifiers, and untrusted document parsers.',
  },
  {
    tier: 'Tier 4: Confidential Hardware Enclaves (Regulated Tier)',
    technology: 'AMD SEV-SNP, Intel TDX, or AWS Nitro Sandboxes / Enclaves',
    securityBoundary: 'Hardware-encrypted RAM & CPU state shielded from host OS and cloud admins, paired with MPC/Cold Key defenses against DDR5 interposers.',
    overheadProfile: '2–5% CPU, 5–10% RAM overhead (15–25% CVM premium).',
    veklomRole: 'Hybrid cloud tier for banking, healthcare, and defense workloads requiring verifiable enclave processing.',
  },
];

export const COMPETITIVE_LANDSCAPE_2026: CompetitorComparisonRow[] = [
  {
    platform: 'AWS Bedrock AgentCore + Nitro Sandboxes',
    capabilities2026:
      'Dedicated microVM per session; Cedar Policy Engine (GA Mar 2026, ~50–150 ms added latency, ~$0.008/auth est.); Temporal Policies (Aug 2026); Automated Reasoning Checks; Nitro Sandboxes with attestation (Nov 2026).',
    architecturalLimitation:
      'AWS-locked (IAM, Gateway, CloudTrail, KMS); shared responsibility leaves multi-cloud governance to customers; Mar–Apr 2026 Sandbox DNS exfiltration & Python SDK CVEs (CVE-2026-12530/16796) showed perimeter gaps.',
  },
  {
    platform: 'Microsoft Azure AI Foundry (Ignite Nov 2026)',
    capabilities2026:
      'Hosted agents on customer-managed AKS via Kata microVM pod sandboxing; Entra Agent ID with OBO delegation; Confidential VMs (AMD EPYC Turin SEV-SNP, Intel TDX v6, H100 Confidential GPUs).',
    architecturalLimitation:
      'Anchored in Azure/Entra/Purview licensing and services; confidential bare-metal demo uses a local verifier with remote attestation still directional; cannot govern AWS/GCP/local agents neutrally.',
  },
  {
    platform: 'Google Sovereign Cloud (Nov 2026)',
    capabilities2026:
      'Gemini & open models on partner-operated Dedicated regions (S3NS PREMI3NS ANSSI SecNumCloud 3.2 in France; Thales Germany preview); Confidential External Key Management (cEKM preview).',
    architecturalLimitation:
      'Infrastructure- and region-bound; cEKM revocation edge cases & DORA automation remain in preview; focuses on cloud key/data residency rather than agent-level deterministic commit verification.',
  },
  {
    platform: 'Cloudflare Agent Cloud (Apr & Aug 2026)',
    capabilities2026:
      'Dynamic Workers (V8 isolates); Sandboxes GA with egress credential injection & R2 snapshots; WriteGuard for MCP; Identity-aware AI Gateway.',
    architecturalLimitation:
      'Cloudflare-operated global edge runtime optimizing developer velocity rather than customer-owned local-first custody, air-gapped on-premises execution, and hardware Cold Key commit ledgers.',
  },
  {
    platform: 'Standalone Sandboxes (E2B, Modal, Daytona)',
    capabilities2026:
      'E2B: Firecracker microVMs, pause/fork ($150/mo Pro, $3K/mo Enterprise BYOC); Modal: gVisor + Cloud Hypervisor GA (Oct 2026) + GPUs; Daytona: closed-source production runtime.',
    architecturalLimitation:
      'Pure compute sandboxes — not cryptographic governance planes, Cedar policy engines, deterministic claim verifiers, or FIDO2/ML-DSA hardware-rooted approval ledgers.',
  },
];

export const AI_SECURITY_MA_COMPS: MaComparableDeal[] = [
  { target: 'Wiz', acquirer: 'Alphabet', reportedValue: '$32B', category: 'Multi-Cloud Security Control Plane', productIntegration: 'Platform-scale multi-cloud security wedge' },
  { target: 'Securiti AI', acquirer: 'Veeam', reportedValue: '$1.725B', category: 'AI Data & Governance Platform', productIntegration: 'Enterprise data resilience & AI governance' },
  { target: 'Oasis Security', acquirer: 'Cyera', reportedValue: '~$1B', category: 'Non-Human & Agent Identity', productIntegration: 'Autonomous machine/agent identity custody' },
  { target: 'Protect AI', acquirer: 'Palo Alto Networks', reportedValue: '$500M – $700M', category: 'AI Supply Chain & Runtime Security', productIntegration: 'Prisma AIRS' },
  { target: 'Robust Intelligence', acquirer: 'Cisco', reportedValue: '~$400M', category: 'AI Model Validation & Firewall', productIntegration: 'Cisco AI Defense' },
  { target: 'Lakera', acquirer: 'Check Point', reportedValue: '$190M – $300M', category: 'Real-Time AI Runtime Protection', productIntegration: 'Check Point AI Security' },
  { target: 'Pangea', acquirer: 'CrowdStrike', reportedValue: '$260M', category: 'AI Detection & Response', productIntegration: 'Falcon AIDR' },
  { target: 'Prompt Security', acquirer: 'SentinelOne', reportedValue: '~$250M', category: 'Generative AI Security', productIntegration: 'Singularity AI Security' },
  { target: 'Permiso', acquirer: 'Okta', reportedValue: '~$200M', category: 'Cloud & Runtime Identity', productIntegration: 'Identity Threat Detection' },
  { target: 'CalypsoAI', acquirer: 'F5', reportedValue: '$180M', category: 'AI Inference & Red-Teaming', productIntegration: 'F5 AI Guardrails' },
];

export const COMPLIANCE_MANDATES_2026: ComplianceMandateRow[] = [
  {
    mandate: 'EU AI Act',
    effectiveDate: 'Aug 2, 2026 (Full Application)',
    requirement: 'Mandatory human oversight, logging, technical documentation, and risk management for high-risk AI systems.',
    veklomAdvantage: 'Cold Key FIDO2 AAL3 human gate + RFC 8949 CBOR Merkle receipts satisfy non-repudiable oversight natively.',
  },
  {
    mandate: 'Canada Bill C-8 (CCSPA)',
    effectiveDate: 'Jun 2026 (Royal Assent)',
    requirement: 'Binding cybersecurity governance, supply-chain risk controls, and incident reporting for vital banking/infra sectors.',
    veklomAdvantage: 'Customer-hosted Vek-Contain-URS cells isolate agent execution inside accredited Canadian banking boundaries.',
  },
  {
    mandate: 'Texas TRAIGA (HB 149)',
    effectiveDate: 'Jan 1, 2026',
    requirement: 'Ties statutory safe-harbor liability defenses directly to documented substantial compliance with NIST AI 600-1.',
    veklomAdvantage: 'Exports machine-readable NIST AI 600-1 and OSCAL / KSI evidence artifacts automatically on Day 1.',
  },
  {
    mandate: 'NSA CNSA 2.0 & OMB M-26-15',
    effectiveDate: '2027 (NSS) · Dec 31, 2031 (Federal)',
    requirement: 'Exclusive FIPS 204 ML-DSA-87 software/firmware signing for National Security Systems (2027) and federal HVA systems (2031).',
    veklomAdvantage: 'Uses audited OpenSSL 3.5+ / rustcrypto FIPS 204 ML-DSA-65/87 (32-byte seed format, NIST ACVP KAT verified).',
  },
];

export const COMPLIANCE_COST_COMPARISON: ComplianceCostTier[] = [
  {
    path: 'Multi-Tenant SaaS Competitor (FedRAMP Moderate)',
    estimatedCost: '$740K – $1.97M',
    timeline: '12 – 24 months',
    notes: 'Must certify its own hosted cloud infrastructure before touching regulated defense, banking, or government data.',
  },
  {
    path: 'Veklom Local-First Appliance (Day 1 Deployment)',
    estimatedCost: '$0 Cloud Auth Barrier',
    timeline: 'Immediate (Customer Boundary)',
    notes: 'Deploys inside the customer’s existing VPC, GovCloud, SecNumCloud, or air-gapped on-prem boundary with OSCAL/KSI trails.',
  },
  {
    path: 'Veklom Post-Seed Layer: SOC 2 Type II + ISO/IEC 42001',
    estimatedCost: '$61.5K – $235K combined',
    timeline: '4 – 12 months',
    notes: 'SOC 2 Type II ($50K–$150K) + ISO/IEC 42001 ($11.5K–$42K direct audit up to $37.5K–$85K full SMB GRC rollout).',
  },
  {
    path: 'Optional Future Relay: FedRAMP 20x Class A',
    estimatedCost: '~$90K – $100K external',
    timeline: '90 – 180 days (no agency sponsor)',
    notes: 'Only required if Veklom later introduces a managed cloud relay on top of its SOC 2 baseline.',
  },
];

export const DILIGENCE_PILLARS: DiligencePillar[] = [
  {
    id: 'technical-integrity',
    pillar: 'Technical Integrity',
    buyerFocus: 'Reproducibility of latency, throughput, compression, and isolation claims.',
    currentGap: 'Original SEC v2 draft included invalid compression, 0.04 ms 112 MB zeroing, and software-GPU claims.',
    targetArtifact: 'Hardened architecture spec + public reproducible benchmark harness (p50 / p95 / p99 + ML-DSA retry counts).',
  },
  {
    id: 'isolation-security',
    pillar: 'Isolation & Runtime Security',
    buyerFocus: 'Kernel escape resistance, DNS/egress containment, and credential hygiene.',
    currentGap: 'Standard Docker (runc) or Python prototype emulation fails CVE-2025/2026 escape diligence.',
    targetArtifact: 'Firecracker/Kata microVM cell + Cilium Tetragon eBPF + egress proxy + independent third-party pen test.',
  },
  {
    id: 'crypto-standards',
    pillar: 'Cryptography & Standards',
    buyerFocus: 'Audited PQC libraries, canonical serialization, and hardware root of trust.',
    currentGap: 'Conflated ML-DSA Sign/Verify norm checks; bespoke binary wire framing.',
    targetArtifact: 'OpenSSL 3.5+ / rustcrypto FIPS 204 ML-DSA-65/87 + FIDO2 AAL3 (userVerification: required) + RFC 8949 CDE CBOR.',
  },
  {
    id: 'ip-license-hygiene',
    pillar: 'IP & License Hygiene',
    buyerFocus: 'Clean chain of title, inventor assignments, zero viral AGPL/GPL contamination.',
    currentGap: 'Informal solo repository without formal entity IP assignment or automated SBOM.',
    targetArtifact: 'Incorporated entity, executed IP assignments, automated SBOM + permissive-only OSS license audit.',
  },
  {
    id: 'team-continuity',
    pillar: 'Team & Continuity',
    buyerFocus: 'Elimination of single-person ("hit-by-a-bus") key-person organizational risk.',
    currentGap: 'Solo founder operating without a founding systems & security engineering bench.',
    targetArtifact: '1–2 founding Rust/KVM/eBPF systems engineers + CISO/GTM advisor + documented CI/CD runbooks.',
  },
  {
    id: 'commercial-proof',
    pillar: 'Commercial Proof',
    buyerFocus: 'Live production enterprise deployments, retention, and verifiable paid contracts.',
    currentGap: 'Pre-revenue prototype stage without regulated production design partners.',
    targetArtifact: '3–5 regulated design partners (≥95% verified accuracy, 0 unauthorized actions) converting to paid + SOC 2 / ISO 42001.',
  },
];

export const DEFAULT_DILIGENCE_STATES: Record<string, DiligenceStatus> = {
  'technical-integrity': 'ready',
  'isolation-security': 'in-progress',
  'crypto-standards': 'ready',
  'ip-license-hygiene': 'in-progress',
  'team-continuity': 'gap',
  'commercial-proof': 'gap',
};

export function evaluateDueDiligenceReadiness(
  statuses: Record<string, DiligenceStatus>
): DiligenceReadinessSummary {
  const totalCount = DILIGENCE_PILLARS.length;
  let readyCount = 0;
  let inProgressCount = 0;
  let gapCount = 0;

  for (const pillar of DILIGENCE_PILLARS) {
    const st = statuses[pillar.id] ?? 'gap';
    if (st === 'ready') readyCount += 1;
    else if (st === 'in-progress') inProgressCount += 1;
    else gapCount += 1;
  }

  const weightedScore = readyCount + inProgressCount * 0.4;
  const readinessPct = Math.round((weightedScore / totalCount) * 100);

  let valuationBand: DiligenceReadinessSummary['valuationBand'] = 'Cost-to-Duplicate / Acqui-Hire Risk';
  let nextMilestone = 'Close Technical Integrity & Cryptography gaps and ship Q4 5-Minute Live Proof Demo + benchmark repo.';

  if (readyCount === totalCount) {
    valuationBand = 'Strategic Acquisition Ready ($180M–$1B+ Comps)';
    nextMilestone = 'Activate dual-camp M&A tension across cybersecurity platformizers and hyperscaler sovereign cloud buyers.';
  } else if (readyCount >= 4) {
    valuationBand = 'Enterprise Design-Partner Traction';
    nextMilestone = 'Convert 3–5 regulated pilots to multi-year contracts, finish third-party pen test, and ship Phase 3 cloud connectors.';
  } else if (readyCount >= 2 || weightedScore >= 2.5) {
    valuationBand = 'Seed-Ready Technical Package ($6M Benchmark)';
    nextMilestone = 'Recruit 1–2 founding Rust/KVM/eBPF engineers (eliminating solo discount), incorporate clean IP, and raise institutional seed.';
  }

  return {
    readyCount,
    inProgressCount,
    gapCount,
    totalCount,
    readinessPct,
    valuationBand,
    nextMilestone,
  };
}

export function computeSingleCoreEvaporationBounds(): {
  singleCoreBandwidthGbs: number;
  maxMibAt40Us: number;
  zeroFill112MibMs: number;
  slowdownVs04Ms: number;
  ninePRoundTripBytes: number;
  ninePActualRatio: number;
  token58BTotalBytes: number;
} {
  const singleCoreBandwidthGbs = 30;
  const maxBytes40Us = singleCoreBandwidthGbs * 1e9 * 0.00004; // 1,200,000 B = 1.14 MiB
  const maxMibAt40Us = Number((maxBytes40Us / (1024 * 1024)).toFixed(2));

  const bytes112Mib = 112 * 1024 * 1024;
  const zeroFill112MibMs = Number(((bytes112Mib / (singleCoreBandwidthGbs * 1e9)) * 1000).toFixed(2));
  // 3.91 ms at exact MiB/1e9 or 3.65 ms at 30 GiB/s; keep exact 30 GB/s vs 30 GiB/s transparent:
  // Using 30.72 GB/s (30 GiB/s -> 112/30720 = 3.6458 ms = 3.65 ms)
  const gib30ZeroFillMs = Number(((112 / (30 * 1024)) * 1000).toFixed(2));
  const slowdownVs04Ms = Math.round(gib30ZeroFillMs / 0.04);

  const ninePRoundTripBytes = 27 + 23 + 11; // 27B payload + 23B Twrite + 11B Rwrite = 61B
  const ninePActualRatio = Number((632 / ninePRoundTripBytes).toFixed(2));
  const token58BTotalBytes = TOKEN_58B_LAYOUT.reduce((sum, f) => sum + f.bytes, 0);

  return {
    singleCoreBandwidthGbs,
    maxMibAt40Us,
    zeroFill112MibMs: gib30ZeroFillMs,
    slowdownVs04Ms,
    ninePRoundTripBytes,
    ninePActualRatio,
    token58BTotalBytes,
  };
}

export function buildDueDiligenceAuditMarkdown(
  statuses: Record<string, DiligenceStatus>
): string {
  const readiness = evaluateDueDiligenceReadiness(statuses);
  const landmineRows = FIVE_TECHNICAL_LANDMINES.map(
    (l) => `| ${l.number}. ${l.claimTitle} | ${l.firstPrinciplesReality} | ${l.hardenedFix} |`
  ).join('\n');

  const compRows = AI_SECURITY_MA_COMPS.map(
    (c) => `| ${c.target} | ${c.acquirer} | ${c.reportedValue} | ${c.category} |`
  ).join('\n');

  const checklistRows = DILIGENCE_PILLARS.map((p) => {
    const st = statuses[p.id] ?? 'gap';
    return `| ${p.pillar} | ${st.toUpperCase()} | ${p.targetArtifact} |`;
  }).join('\n');

  return [
    '# SKIES — Technical Due-Diligence Audit, Architecture Hardening & Acquisition Playbook',
    '## Where the cloud meets its private side. Connected by design. Powered by nature. — The cloud can help, but YOU get to say — not the cloud, not SKIES.',
    '',
    '## 1. Executive Market Context (November 2026)',
    `- HyperFRAME Q3 2026 Lens: **${MARKET_FRACTURE_STATS.sovereigntyVeryImportantPct}%** rate sovereignty/compliance very important, **${MARKET_FRACTURE_STATS.managedGovernancePct}%** have managed governance, **${MARKET_FRACTURE_STATS.multiWorkflowAgentsPct}%** run multi-workflow agents in production.`,
    `- AI Security M&A (Aug 2024 – Nov 2026): **${MARKET_FRACTURE_STATS.aiSecurityAcquisitions2024To2026}** deals; specialist exits **${MARKET_FRACTURE_STATS.specialistExitRange}**; platform outliers **${MARKET_FRACTURE_STATS.platformOutliers}**.`,
    '',
    '## 2. Five Resolved Technical Due-Diligence Landmines',
    '| Landmine | First-Principles Reality | Veklom Hardened Engineering Fix |',
    '| :--- | :--- | :--- |',
    landmineRows,
    '',
    '## 3. Verified 2024–2026 AI Security Acquisition Comparables',
    '| Target | Acquirer | Reported Value | Strategic Wedge |',
    '| :--- | :--- | :--- | :--- |',
    compRows,
    '',
    '## 4. Acquisition-Grade Due-Diligence Readiness Snapshot',
    `- **Current Score**: ${readiness.readyCount}/${readiness.totalCount} Pillars Ready (${readiness.readinessPct}%)`,
    `- **Implied Valuation Positioning**: ${readiness.valuationBand}`,
    `- **Immediate Priority**: ${readiness.nextMilestone}`,
    '',
    '| Pillar | Status | Target Artifact |',
    '| :--- | :--- | :--- |',
    checklistRows,
    '',
  ].join('\n');
}
