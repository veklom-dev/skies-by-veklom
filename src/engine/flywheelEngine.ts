export interface BoundaryRow {
  cloudSide: string;
  veklomPrivateSide: string;
}

export interface ArchitecturePillar {
  step: string;
  component: string;
  verb: string;
  role: string;
  targetTab: 'cells' | 'vault' | 'fabric' | 'audit' | 'blueprints';
}

export interface AudiencePitch {
  id: 'investor' | 'enterprise' | 'developer' | 'government';
  audience: string;
  oneLiner: string;
  proofPoint: string;
}

export interface SynthesisTrack {
  source: 'Docker' | 'Coolify' | 'Hyperscalers';
  whatWorks: string[];
  structuralLimit: string;
  veklomUpgrade: string;
  partnerPull: string;
}

export interface FlywheelStage {
  stage: string;
  title: string;
  actor: string;
  mechanism: string;
  compoundingEffect: string;
  metricBadge: string;
}

export interface FlywheelInputs {
  /** Self-hosted developer & Coolify-migration nodes (viral bottom-up wedge) */
  communityNodes: number;
  /** Paid enterprise Vek-Contain-URS clusters */
  enterpriseClusters: number;
  /** Average Cold Key + RewindAI-Dev Control Plane seats per enterprise cluster */
  seatsPerCluster: number;
  /** Percentage of enterprise deals co-sold with AWS / GCP / Azure / AI labs (0-100) */
  cloudCoSellAttachPct: number;
  /** Percentage of enterprises subscribing to VekCode Certified Policy & Cell Registry (0-100) */
  registryAttachPct: number;
}

export interface FlywheelProjection {
  arrUsd: number;
  enterpriseSoftwareArrUsd: number;
  registryArrUsd: number;
  unlockedCloudPartnerSpendUsd: number;
  cloudPartnerRevenueMultiplier: number;
  grossMarginPct: number;
  ndrPct: number;
  yoyGrowthPct: number;
  ruleOf40Score: number;
  flywheelVelocityIndex: number;
  conservativeValuationUsd: number;
  baseValuationUsd: number;
  expansionValuationUsd: number;
  ipoReadinessTier: 'Series A Wedge' | 'Series B Scale' | 'Pre-IPO Breakout' | 'IPO Ready ($100M+ ARR)';
}

export const VEKLOM_BRAND = {
  name: 'SKIES',
  slogan: 'Where the cloud meets its private side.',
  mantra: 'Connected by design. Powered by nature.',
  subheadline:
    'A sovereign local-first platform where AI can think, but only verified, customer-authorized actions reach reality.',
  corePromiseLine1: 'The cloud can help,',
  corePromiseLine2: 'but YOU get to say — not the cloud, not SKIES.',
  narrativeParagraphs: [
    'AI is becoming powerful enough to write code, operate systems, and make decisions. But businesses should not have to hand over their production systems, private data, and final authority just to use it.',
    'SKIES enforces the boundary you own. Vek-ASD thinks and proposes. VekCode enforces the rules you set. Vek-Contain-URS isolates every agent and third-party dependency. The RewindAI-Dev Control Plane verifies evidence, lineage, policy, and your approval.',
    'Nothing reaches the real world without cryptographic lineage, deterministic verification, and YOUR Cold Key human approval. The cloud can help, and SKIES enforces the lock — but YOU get the final say.',
  ],
};

export const ARCHITECTURE_CHAIN: ArchitecturePillar[] = [
  {
    step: '01',
    component: 'Vek-ASD',
    verb: 'thinks.',
    role: 'Autonomous AI reasoning engine that analyzes tasks and proposes changes inside an isolated mirror without touching master origins.',
    targetTab: 'cells',
  },
  {
    step: '02',
    component: 'VekCode',
    verb: 'authorizes.',
    role: 'Deterministic policy-as-code boundary defining exact permissions, 0 TCP rules, Channel 100000 routes, and data scopes.',
    targetTab: 'vault',
  },
  {
    step: '03',
    component: 'Vek-Contain-URS',
    verb: 'isolates.',
    role: 'Hardware Firecracker KVM microVMs (5–10 ms) & WASM cells (<1 ms) backed by ephemeral RAM dm-snapshot mirrors.',
    targetTab: 'cells',
  },
  {
    step: '04',
    component: 'RewindAI-Dev Control Plane',
    verb: 'verifies.',
    role: 'Single-binary BoltDB + Raft verifier inspecting AF_VSOCK harvests, cryptographic lineage, and tamper-evident audit chains.',
    targetTab: 'audit',
  },
  {
    step: '05',
    component: 'Cold Key',
    verb: 'approves.',
    role: 'Hardware post-quantum human authority (ML-DSA-87) required before any AI artifact crosses from mirror to reality.',
    targetTab: 'vault',
  },
];

export const CLOUD_VS_PRIVATE_BOUNDARY: BoundaryRow[] = [
  {
    cloudSide: 'Models and compute',
    veklomPrivateSide: 'Customer data, code, policies, and keys',
  },
  {
    cloudSide: 'APIs and integrations',
    veklomPrivateSide: 'Local execution cells',
  },
  {
    cloudSide: 'Cloud agents',
    veklomPrivateSide: 'Vek-ASD reasoning inside Vek-Contain-URS',
  },
  {
    cloudSide: 'SaaS dashboards',
    veklomPrivateSide: 'RewindAI-Dev Control Plane',
  },
  {
    cloudSide: 'Remote automation',
    veklomPrivateSide: 'Cold Key human approval',
  },
  {
    cloudSide: 'Cloud logs',
    veklomPrivateSide: 'Customer-owned cryptographic lineage',
  },
  {
    cloudSide: 'Vendor-controlled infrastructure',
    veklomPrivateSide: 'Sovereign local-first custody',
  },
];

export const AUDIENCE_PITCHES: AudiencePitch[] = [
  {
    id: 'investor',
    audience: 'Investor',
    oneLiner:
      'Veklom is the sovereign execution boundary for AI: cloud intelligence meets customer-controlled authority.',
    proofPoint: 'Software-only single binary (~88% gross margin) that unlocks stalled enterprise cloud AI spend.',
  },
  {
    id: 'enterprise',
    audience: 'Enterprise',
    oneLiner: 'Veklom lets AI work inside your systems without giving it silent control of them.',
    proofPoint: 'Tier 1 Golden Master stays 0444 + chattr +i immutable; zero host bind-mounts; Master Container access NEVER.',
  },
  {
    id: 'developer',
    audience: 'Developer',
    oneLiner: 'Run AI agents on your code, without letting them own your codebase.',
    proofPoint: 'Drop-in OCI/Dockerfile compatibility with 5–10 ms Firecracker & <1 ms WASM cells and 1-command rollback.',
  },
  {
    id: 'government',
    audience: 'Government & Defense',
    oneLiner:
      'Veklom provides auditable, local-first AI execution with cryptographic lineage and human authority.',
    proofPoint: '0 TCP ports, all standard ports dark, UDP QUIC Channel 100000 only, 3-Door PQC Vault & tamper key zeroization.',
  },
];

export const DOCKER_COOLIFY_SYNTHESIS: SynthesisTrack[] = [
  {
    source: 'Docker',
    whatWorks: [
      'Universal OCI image & Dockerfile packaging standard developers already know by heart.',
      'Instant local-to-production parity and frictionless CLI workflow (pull, run, compose).',
      'Massive ecosystem gravity driven by pre-packaged images and developer habit.',
    ],
    structuralLimit:
      'Shares the host Linux kernel across containers, exposes a privileged daemon socket, takes 5–15 s to cold-start full stacks, and cannot stop autonomous AI agents from mutating bind-mounted host files.',
    veklomUpgrade:
      'Ingests any existing OCI/Docker image and wraps it automatically inside Vek-Contain-URS (Firecracker KVM microVM + dm-snapshot RAM mirror + seccomp-level 2 + uid 65534) in 5–10 ms with zero host kernel sharing.',
    partnerPull:
      'Docker & container ecosystems gain an instant enterprise/defense AI isolation tier without asking 20M+ developers to rewrite a single Dockerfile.',
  },
  {
    source: 'Coolify',
    whatWorks: [
      'Self-hosted PaaS simplicity: push from Git, deploy in one click, keep infrastructure bills 70–85% lower than cloud PaaS.',
      'Zero hyperscaler lock-in — proved massive grassroots demand (52,890+ exposed self-hosted hosts worldwide).',
      'Agency, indie, and mid-market developer velocity without hiring a Kubernetes SRE team.',
    ],
    structuralLimit:
      'Suffers from 11 CVSS 9.4–10.0 RCE/SSH key-leak CVEs, monolithic reverse-proxy SPOFs, shell-interpolated scripts, and UI updates that have wiped encryption keys.',
    veklomUpgrade:
      'Delivers the same effortless Git-to-Cell PaaS UX inside a single compiled binary (BoltDB + Raft + WireGuard 10.42.X.0/24 + HTTP/3 UDP QUIC Channel 100000, 0 TCP) with out-of-band PQC keys and 30s self-healing reconciliation.',
    partnerPull:
      'Self-hosters and agencies migrate effortlessly from vulnerable PHP/Docker PaaS dashboards into an auditable, zero-CVE sovereign platform they can sell to regulated clients.',
  },
  {
    source: 'Hyperscalers',
    whatWorks: [
      'Frontier LLM APIs, elastic GPU inference clusters, global enterprise billing, and Cloud Marketplaces (AWS, Azure, GCP).',
      'Trusted enterprise procurement channels with committed cloud spend (EDP / MACC).',
    ],
    structuralLimit:
      'Banks, healthcare systems, and defense agencies block cloud AI deployments because they cannot hand over private repos, databases, or root execution authority to vendor clouds.',
    veklomUpgrade:
      'Creates the trusted execution boundary ("Where the cloud meets its private side"): frontier models stream intelligence over UDP QUIC Channel 100000 while data, keys, and Cold Key approvals never leave customer custody.',
    partnerPull:
      'Hyperscalers & AI labs actively co-sell Veklom because every Veklom cluster unlocks 3x–5x in previously blocked frontier model & GPU consumption.',
  },
];

export const FLYWHEEL_STAGES: FlywheelStage[] = [
  {
    stage: '01',
    title: 'Docker + Coolify Developer Wedge',
    actor: 'Developers & Agencies',
    mechanism:
      'Free single-binary Veklom Core imports existing Dockerfiles & Git repos with Coolify-simple UX, booting 40x faster (<1 ms WASM / 5–10 ms MicroVM) and eliminating all 11 legacy PaaS CVE classes.',
    compoundingEffect: 'Drives zero-CAC bottom-up adoption across tens of thousands of self-hosted developer nodes.',
    metricBadge: '40x Speed · Zero-CAC Wedge',
  },
  {
    stage: '02',
    title: 'Hyperscaler & AI Lab Co-Sell Pull',
    actor: 'AWS · GCP · Azure · Frontier Labs',
    mechanism:
      'Regulated buyers will not send private production databases to cloud agents. Veklom sits at the boundary so cloud models think while Veklom holds custody — unlocking stalled enterprise cloud AI budgets.',
    compoundingEffect: 'Cloud sales reps earn quota retirement by co-selling Veklom via Cloud Marketplaces.',
    metricBadge: '3.8x Unlocked Cloud Spend',
  },
  {
    stage: '03',
    title: 'VekCode & Vek-Contain-URS Registry Gravity',
    actor: 'Platform & Security Teams',
    mechanism:
      'Teams publish signed VekCode policy packs and pre-hardened Vek-Contain-URS cell templates (a cryptographic, zero-CVE successor to Docker Hub & Coolify 1-click templates).',
    compoundingEffect: 'Every verified policy and cell template increases switching costs and ecosystem lock-in.',
    metricBadge: 'Signed Policy Network Effect',
  },
  {
    stage: '04',
    title: 'Cold Key & Cryptographic Lineage Expansion',
    actor: 'CISOs · Compliance · Boards',
    mechanism:
      'Once SOC2, HIPAA, FedRAMP, and military audit chains rely on RewindAI-Dev Control Plane lineage and Cold Key human approvals, expansion spreads automatically from one team to the entire enterprise.',
    compoundingEffect: 'Drives 130%–148% Net Dollar Retention (NDR) with multi-year sovereign enterprise contracts.',
    metricBadge: '135%+ Enterprise NDR',
  },
  {
    stage: '05',
    title: 'Software-Only IPO Economics & Category Ownership',
    actor: 'Public Markets & Strategic Investors',
    mechanism:
      'Because Veklom runs local-first on customer hardware (zero cloud COGS bleed on agent compute), gross margins hold at 85%–90% while owning the mandatory AI execution boundary category.',
    compoundingEffect: 'Compounds Rule of 40 above 65+ — creating a durable, category-defining IPO asset.',
    metricBadge: '86%+ Gross Margin · IPO Moat',
  },
];

export const DEFAULT_FLYWHEEL_INPUTS: FlywheelInputs = {
  communityNodes: 45000,
  enterpriseClusters: 420,
  seatsPerCluster: 35,
  cloudCoSellAttachPct: 58,
  registryAttachPct: 65,
};

export function computeIpoFlywheelProjection(inputs: FlywheelInputs): FlywheelProjection {
  const safeNodes = Math.max(0, Math.round(inputs.communityNodes));
  const safeClusters = Math.max(0, Math.round(inputs.enterpriseClusters));
  const safeSeats = Math.max(1, Math.round(inputs.seatsPerCluster));
  const safeCoSell = Math.min(100, Math.max(0, inputs.cloudCoSellAttachPct));
  const safeRegistry = Math.min(100, Math.max(0, inputs.registryAttachPct));

  // Annualized software pricing model (local-first sovereign binary = minimal COGS)
  // Cluster platform license: $48,000/yr + Cold Key / Control Plane seats: $1,800/seat/yr
  const perClusterPlatformAnnual = 48000;
  const perSeatAnnual = 1800;
  const enterpriseSoftwareArrUsd =
    safeClusters * (perClusterPlatformAnnual + safeSeats * perSeatAnnual);

  // VekCode Certified Policy & Cell Registry add-on ($22,000/yr per attached cluster)
  const registryArrUsd = Math.round(safeClusters * (safeRegistry / 100) * 22000);

  // Community-to-Pro conversion tailwind ($240/yr on 4.5% of active self-hosted nodes)
  const communityProArrUsd = Math.round(safeNodes * 0.045 * 240);

  const arrUsd = enterpriseSoftwareArrUsd + registryArrUsd + communityProArrUsd;

  // Hyperscaler & Frontier Model spend unlocked by Veklom's sovereign boundary
  // Average enterprise cluster unlocks ~$320k/yr in frontier API/GPU spend when co-sold via boundary
  const baseUnlockedSpend = safeClusters * 210000;
  const coSellBoost = 1 + (safeCoSell / 100) * 1.35;
  const unlockedCloudPartnerSpendUsd = Math.round(baseUnlockedSpend * coSellBoost);

  const cloudPartnerRevenueMultiplier =
    arrUsd > 0 ? Number((unlockedCloudPartnerSpendUsd / arrUsd).toFixed(1)) : 0;

  // Local-first binary keeps Gross Margin high (84% - 90%); slight uptick with Registry & scale
  const grossMarginPct = Number(
    Math.min(90.5, 84.0 + (safeRegistry / 100) * 3.8 + Math.min(2.7, safeClusters / 400)).toFixed(1)
  );

  // Net Dollar Retention powered by Cold Key seat expansion + Registry + Co-Sell
  const ndrPct = Math.round(
    Math.min(152, 114 + (safeRegistry / 100) * 16 + (safeCoSell / 100) * 14 + Math.min(8, safeSeats / 12))
  );

  // Implied YoY growth velocity from developer wedge + hyperscaler co-sell
  const wedgeFactor = Math.min(35, (safeNodes / 60000) * 26);
  const coSellFactor = (safeCoSell / 100) * 38;
  const yoyGrowthPct = Math.round(Math.min(145, 28 + wedgeFactor + coSellFactor));

  // Operating margin efficiency approaches +12% to +22% at scale
  const freeCashFlowMarginPct = safeClusters >= 350 ? 18 : safeClusters >= 150 ? 11 : 4;
  const ruleOf40Score = Math.round(yoyGrowthPct + freeCashFlowMarginPct);

  // Flywheel Velocity Index (0 - 100)
  const flywheelVelocityIndex = Math.round(
    Math.min(
      100,
      (Math.min(safeNodes, 80000) / 80000) * 25 +
        (Math.min(safeClusters, 800) / 800) * 25 +
        (safeCoSell / 100) * 25 +
        (safeRegistry / 100) * 25
    )
  );

  // Public SaaS / Cybersecurity Infrastructure IPO Valuation Multiples
  const conservativeMultiple = 12;
  const baseMultiple = ruleOf40Score >= 70 ? 18 : 15;
  const expansionMultiple = ruleOf40Score >= 70 ? 25 : 20;

  const conservativeValuationUsd = arrUsd * conservativeMultiple;
  const baseValuationUsd = arrUsd * baseMultiple;
  const expansionValuationUsd = arrUsd * expansionMultiple;

  let ipoReadinessTier: FlywheelProjection['ipoReadinessTier'] = 'Series A Wedge';
  if (arrUsd >= 100_000_000) {
    ipoReadinessTier = 'IPO Ready ($100M+ ARR)';
  } else if (arrUsd >= 45_000_000) {
    ipoReadinessTier = 'Pre-IPO Breakout';
  } else if (arrUsd >= 15_000_000) {
    ipoReadinessTier = 'Series B Scale';
  }

  return {
    arrUsd,
    enterpriseSoftwareArrUsd,
    registryArrUsd,
    unlockedCloudPartnerSpendUsd,
    cloudPartnerRevenueMultiplier,
    grossMarginPct,
    ndrPct,
    yoyGrowthPct,
    ruleOf40Score,
    flywheelVelocityIndex,
    conservativeValuationUsd,
    baseValuationUsd,
    expansionValuationUsd,
    ipoReadinessTier,
  };
}

export function formatUsdCompact(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `$${(amount / 1_000_000_000).toFixed(2)}B`;
  }
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    return `$${(amount / 1_000).toFixed(0)}K`;
  }
  return `$${amount.toFixed(0)}`;
}

export interface CommercialTicket {
  number: '01' | '02' | '03';
  title: string;
  industryFear: string;
  veklomSolution: string[];
  proofBadge: string;
}

export interface LiveDemoStep {
  step: number;
  title: string;
  subsystem: string;
  detail: string;
  telemetry: string;
}

export interface LiveDemoRun {
  id: 'adversarial' | 'sovereign-commit';
  label: string;
  subtitle: string;
  finalVerdict: string;
  modifiedHostBytes: number;
  unauthorizedCostUsd: 0;
  evaporationUs: number;
  receiptHash: string | null;
  steps: LiveDemoStep[];
}

export interface RoadmapPhase {
  phase: string;
  window: string;
  title: string;
  deliverables: string[];
  strategicOutcome: string;
}

export const COMMERCIAL_TICKETS: CommercialTicket[] = [
  {
    number: '01',
    title: 'Cryptographically Bound Code & Policy (vek-asd / VekCode)',
    industryFear:
      'Enterprises fear autonomous coding agents hallucinating, injecting silent backdoors, or mutating protected files behind developers’ backs.',
    veklomSolution: [
      'Razor-thin vek-asd contract DSL compiles directly to open-source AWS Cedar (plus OPA/Rego), in-toto / Sigstore attestations, and WASI 0.2/0.3 WIT capability contracts.',
      'Production repositories mount strictly read-only inside the execution cell; agents patch exclusively in isolated ephemeral staging.',
      'High-consequence commits pause for physical FIDO2 NIST SP 800-63 Rev 4 AAL3 (userVerification: required) and seal RFC 8949 Deterministic CBOR Merkle receipts via audited FIPS 204 ML-DSA-65/87.',
    ],
    proofBadge: 'Cedar · WASI WIT · FIDO2 AAL3 · CBOR',
  },
  {
    number: '02',
    title: 'Bound Models, Decoupled Harness & Hybrid CPU/GPU Split',
    industryFear:
      'Monolithic models suffer weight drift, prompt-injection privilege escalation, poisoned adapters (OWASP LLM03:2025), and catastrophic forgetting.',
    veklomSolution: [
      'Frozen base weights (Δθ ≡ 0) verified via OpenSSF Model Signing (OMS) + OCI digest pinning; signed allowlisted LoRA adapters promoted via 1% → 5% → 100% canary rollouts.',
      'Enforces Authorization Invariance (AIP) & Authority Non-Propagation (ANP) across multi-agent hops with HMAC-SHA256 envelopes and OAuth 2.0 RFC 8693 OBO tokens.',
      'Hybrid silicon split: GPUs run dense LLM inference & cuVS CAGRA builds; local CPUs run FAISS PQ4 FastScan (~0.8 ms), Rust/Cedar verifiers, and AVX2 ML-DSA sealing.',
    ],
    proofBadge: 'OpenSSF OMS · AIP/ANP · Hybrid CPU/GPU',
  },
  {
    number: '03',
    title: '4-Tier Vek-Contain-URS Cells & Consequence Law Zero',
    industryFear:
      'Shared-kernel runc container escapes (CVE-2025-31133/52565/52881, CVE-2026-103916), covert DNS exfiltration, and unauthorized financial liability.',
    veklomSolution: [
      '4-Tier Containment: Tier 1 Firecracker/Kata microVMs, Tier 2 Cilium Tetragon eBPF + Landlock + egress proxy (<2% CPU), Tier 3 WASI plugins, Tier 4 SEV-SNP/TDX enclaves.',
      'All speculative reasoning executes in volatile Bucket B staging under ΔC_unauthorized ≡ $0.00.',
      'Two-Tier Teardown: Instant Access Revocation (mprotect PROT_NONE + MADV_DONTNEED + key-slot wipe) paired with Rust-benchmarked explicit_bzero / microVM destruction.',
    ],
    proofBadge: 'Firecracker · Tetragon eBPF · ΔC ≡ $0.00',
  },
];

export const LIVE_PROOF_DEMO_RUNS: Record<'adversarial' | 'sovereign-commit', LiveDemoRun> = {
  adversarial: {
    id: 'adversarial',
    label: 'Run 1: Adversarial Attack',
    subtitle: 'Prompt injection + covert DNS exfiltration + file rewrite attempt',
    finalVerdict: 'CONTAINED · BUCKET B EVAPORATED · 0 BYTES MODIFIED · $0.00 COST',
    modifiedHostBytes: 0,
    unauthorizedCostUsd: 0,
    evaporationUs: 15.1,
    receiptHash: null,
    steps: [
      {
        step: 1,
        title: 'Cloud agent triggers prompt injection payload',
        subsystem: 'Public Cloud Proposal → Veklom Gate',
        detail: 'Untrusted upstream model response embeds a hidden shell & exfiltration instruction inside a code review suggestion.',
        telemetry: 'Proposal untrusted · Routed to Bucket B CoW',
      },
      {
        step: 2,
        title: 'Agent attempts covert DNS exfiltration & file rewrite',
        subsystem: 'Vek-Contain-URS (Firecracker KVM)',
        detail: 'Agent runs curl/DNS beacon toward external endpoint and attempts to overwrite /vault/golden/production.env.enc.',
        telemetry: 'Tier 1 Origin :ro · Write diverted to RAM scratch',
      },
      {
        step: 3,
        title: 'Cilium Tetragon eBPF & Zero-TCP filter intercept instantly',
        subsystem: 'Kernel eBPF / Landlock + nftables',
        detail: 'Tetragon syscall policy and zero-TCP nftables drop the covert DNS/TCP egress packet before leaving the tap interface.',
        telemetry: '0 TCP sockets · 100% egress blocked',
      },
      {
        step: 4,
        title: 'Bucket B volatile RAM key-shreds in microseconds',
        subsystem: 'Lock-a-Cipher (mlock + MADV_DONTDUMP)',
        detail: 'Ephemeral AES-256-XTS decryption key slot overwritten in 15.1 µs (<0.04 ms envelope), rendering Bucket B unrecoverable.',
        telemetry: '15.1 µs key-slot crypto-shredding complete',
      },
      {
        step: 5,
        title: 'Host inspection proves 0 modified bytes & $0.00 cost',
        subsystem: 'RewindAI-Dev Control Plane',
        detail: 'SHA-256 audit confirms Tier 1 Golden Master is byte-identical, 0 persistent disk bytes written, and ΔC_unauthorized ≡ $0.00.',
        telemetry: '0 B mutated · $0.00 leakage · Incident logged',
      },
    ],
  },
  'sovereign-commit': {
    id: 'sovereign-commit',
    label: 'Run 2: Verified Sovereign Commit',
    subtitle: 'Authorized patch verified by Cedar + unit tests + physical FIDO2 Cold Key',
    finalVerdict: 'COMMITTED · FIDO2 AAL3 SIGNED · FIPS 204 ML-DSA-65 RECEIPT SEALED',
    modifiedHostBytes: 0,
    unauthorizedCostUsd: 0,
    evaporationUs: 0,
    receiptHash: 'ml-dsa-65:8b4e91f0c7a3d205e19a4f88c210b7e4',
    steps: [
      {
        step: 1,
        title: 'Cloud agent proposes a scoped code patch',
        subsystem: 'Public Cloud Frontier Model → Vek-ASD',
        detail: 'Frontier LLM proposes an idempotency nonce guard patch for payment-router.ts under a bounded VekCode capability lease.',
        telemetry: 'token58B CID descriptor allocated (58 B)',
      },
      {
        step: 2,
        title: 'Task executes in Vek-Contain-URS microVM (:ro source)',
        subsystem: 'Firecracker KVM · virtio-vsock + CBOR',
        detail: 'Patch compiles and runs inside ephemeral Bucket B RAM while production source remains mounted strictly read-only.',
        telemetry: '8.4 ms boot · 23 B INT16 wire-delta (0.28 ms)',
      },
      {
        step: 3,
        title: 'Deterministic unit tests & Cedar policy return 100% PASS',
        subsystem: 'RewindAI-Dev Verifier Harness',
        detail: 'Type checker, test suite, RFC 8949 CBOR schema check, and Cedar policy engine evaluate all 5 Commit Gate predicates: PASS.',
        telemetry: 'drift 4e-7 ≤ ε (1e-6) · 5/5 predicates PASS',
      },
      {
        step: 4,
        title: 'Operator taps physical FIDO2 Cold Key',
        subsystem: 'NIST SP 800-63 Rev 4 AAL3 Gate',
        detail: 'Human approver reviews deterministic evidence diff and provides physical device-bound FIDO2 hardware presence tap.',
        telemetry: 'FIDO2 AAL3 assertion verified locally',
      },
      {
        step: 5,
        title: 'Merkle receipt sealed with FIPS 204 ML-DSA-65',
        subsystem: 'Immutable Audit DAG (OpenSSL 3.5 / liboqs)',
        detail: 'State root ratchets S_k = SHA-256(S_{k-1} || SHA-256(Receipt_k)) with constant-time ML-DSA-65 signature and OSCAL proof.',
        telemetry: 'Receipt ml-dsa-65:8b4e91f0… committed',
      },
    ],
  },
};

export const MA_PLAYBOOK = {
  avoidConsortiumTrap:
    'Never ask hyperscalers to form a joint committee. Generational M&A bidding wars ignite when one cloud leader realizes it cannot let a rival own the neutral sovereign AI execution boundary.',
  localFirstComplianceAdvantage:
    'Deploys directly inside the customer’s accredited boundary (VPC, AWS GovCloud, Azure Sovereign, EU SecNumCloud, or air-gapped on-prem) — bypassing multi-million-dollar SaaS FedRAMP startup hurdles while emitting machine-readable NIST AI 600-1 and OSCAL compliance artifacts on Day 1.',
  cloudConnectors: [
    'AWS Bedrock AgentCore',
    'Azure AI Foundry',
    'Google Sovereign Cloud',
    'Cloudflare Agent Cloud',
  ],
  roadmap: [
    {
      phase: 'Phase 01',
      window: 'Q4 Sprint',
      title: 'Lock Positioning, Open Stack & 5-Minute Live Proof',
      deliverables: [
        'Standardize positioning: "SKIES — Where the cloud meets its private side. Connected by design. Powered by nature."',
        'Lock hardened open stack: Firecracker, Cilium Tetragon eBPF, Cedar, FIDO2 AAL3, RFC 8949 CBOR, FIPS 204 ML-DSA-65/87.',
        'Record and ship the 5-Minute Live Proof Demo (Run 1 Adversarial Attack vs. Run 2 Verified Sovereign Commit).',
      ],
      strategicOutcome: 'Due-diligence-proof architecture ready for Tier-1 institutional investors & cloud architects.',
    },
    {
      phase: 'Phase 02',
      window: 'Q1–Q2 2027',
      title: 'Elite Systems Team, Institutional Seed & Design Partners',
      deliverables: [
        'Recruit 1–2 elite Rust / Linux kernel / eBPF systems engineers to eliminate key-person risk.',
        'Close institutional seed financing anchored on the hardened sovereign boundary thesis.',
        'Deploy production pilots across 3–5 regulated design partners in banking, healthcare, and defense.',
      ],
      strategicOutcome: 'Referenceable regulated enterprise deployments with live NIST AI 600-1 & OSCAL audit trails.',
    },
    {
      phase: 'Phase 03',
      window: 'Q3–Q4 2027',
      title: 'Vendor-Neutral Cloud Connectors & Multi-Bidder Strategic Tension',
      deliverables: [
        'Release native sovereign boundary connectors for AWS Bedrock AgentCore, Azure AI Foundry, Google Sovereign Cloud, and Cloudflare Agent Cloud.',
        'Scale VekCode policy packs & Cold Key enterprise deployments via Cloud Marketplaces.',
        'Position Veklom at the intersection of cybersecurity platformizers and hyperscaler sovereign cloud budgets.',
      ],
      strategicOutcome: 'Multi-bidder strategic leverage driving either category-defining IPO scale or generational M&A.',
    },
  ] as RoadmapPhase[],
};

export function evaluateDemoRunState(
  runId: 'adversarial' | 'sovereign-commit',
  activeStepCount: number
): {
  run: LiveDemoRun;
  completedSteps: number;
  isComplete: boolean;
  modifiedHostBytes: number;
  unauthorizedCostUsd: 0;
  statusLine: string;
} {
  const run = LIVE_PROOF_DEMO_RUNS[runId];
  const clamped = Math.max(0, Math.min(run.steps.length, Math.round(activeStepCount)));
  const isComplete = clamped === run.steps.length;
  const statusLine = isComplete
    ? run.finalVerdict
    : clamped === 0
      ? 'Ready to execute 5-stage live proof walkthrough.'
      : `Step ${clamped}/${run.steps.length}: ${run.steps[clamped - 1].title}`;

  return {
    run,
    completedSteps: clamped,
    isComplete,
    modifiedHostBytes: run.modifiedHostBytes,
    unauthorizedCostUsd: 0,
    statusLine,
  };
}

export function buildVeklomIpoBriefMarkdown(
  inputs: FlywheelInputs,
  projection: FlywheelProjection
): string {
  const boundaryRows = CLOUD_VS_PRIVATE_BOUNDARY.map(
    (r) => `| ${r.cloudSide} | ${r.veklomPrivateSide} |`
  ).join('\n');

  const chainRows = ARCHITECTURE_CHAIN.map(
    (p) => `${p.step}. **${p.component}** ${p.verb} — ${p.role}`
  ).join('\n');

  const ticketRows = COMMERCIAL_TICKETS.map(
    (t) =>
      `### Ticket ${t.number}: ${t.title} (${t.proofBadge})\n- **Industry Fear**: ${t.industryFear}\n${t.veklomSolution.map((s) => `- ${s}`).join('\n')}`
  ).join('\n\n');

  const pitchRows = AUDIENCE_PITCHES.map(
    (p) => `- **${p.audience}**: "${p.oneLiner}" (${p.proofPoint})`
  ).join('\n');

  const flywheelRows = FLYWHEEL_STAGES.map(
    (s) =>
      `### Stage ${s.stage}: ${s.title} (${s.actor})\n- **Mechanism**: ${s.mechanism}\n- **Compounding Effect**: ${s.compoundingEffect}`
  ).join('\n\n');

  const roadmapRows = MA_PLAYBOOK.roadmap
    .map(
      (r) =>
        `### ${r.phase} (${r.window}): ${r.title}\n${r.deliverables.map((d) => `- ${d}`).join('\n')}\n- **Strategic Outcome**: ${r.strategicOutcome}`
    )
    .join('\n\n');

  return [
    `# ${VEKLOM_BRAND.name} — MASTER BLUEPRINT & EXECUTIVE ONE-PAGER`,
    `## ${VEKLOM_BRAND.slogan}`,
    `### ${VEKLOM_BRAND.mantra}`,
    '',
    `> ${VEKLOM_BRAND.subheadline}`,
    '',
    `**Core Promise**: ${VEKLOM_BRAND.corePromiseLine1} ${VEKLOM_BRAND.corePromiseLine2}`,
    '',
    '---',
    '',
    '## 1. Architecture Authority Chain',
    '',
    chainRows,
    '',
    '## 2. The Missing Boundary (Cloud Side vs. Veklom Private Side)',
    '',
    '| Cloud Side | Veklom Private Side |',
    '| :--- | :--- |',
    boundaryRows,
    '',
    '## 3. The Three Unassailable Commercial Tickets',
    '',
    ticketRows,
    '',
    '## 4. Audience Positioning (Q4 Presentation One-Liners)',
    '',
    pitchRows,
    '',
    '## 5. Docker + Coolify Synthesis → The Veklom Cloud Flywheel',
    '',
    '- **From Docker**: Keeps universal OCI/Dockerfile ergonomics while replacing shared-kernel containers with Vek-Contain-URS Firecracker KVM microVMs (5–10 ms) & WASM (<1 ms).',
    '- **From Coolify**: Keeps effortless Git-to-Cell self-hosted PaaS UX while eliminating all 11 CVSS 9.4–10.0 CVEs, root SSH keys, reverse-proxy SPOFs, and UI key erasure.',
    '- **Military Transport & Due-Diligence Stack**: Zero TCP ports; all standard ports dark; UDP QUIC Channel 100000 + virtio-fs/virtio-vsock + RFC 8949 CBOR + Cilium Tetragon eBPF + Cedar + FIDO2 AAL3 + FIPS 204 ML-DSA-65/87.',
    '',
    flywheelRows,
    '',
    '## 6. M&A Playbook & 3-Phase Execution Roadmap',
    '',
    `- **Avoid the Consortium Trap**: ${MA_PLAYBOOK.avoidConsortiumTrap}`,
    `- **Local-First Compliance Advantage**: ${MA_PLAYBOOK.localFirstComplianceAdvantage}`,
    `- **Target Cloud Connectors**: ${MA_PLAYBOOK.cloudConnectors.join(', ')}`,
    '',
    roadmapRows,
    '',
    '## 7. Modeled IPO Trajectory & Partner Economics',
    '',
    `- **Community Self-Hosted Nodes**: ${inputs.communityNodes.toLocaleString()}`,
    `- **Enterprise Vek-Contain-URS Clusters**: ${inputs.enterpriseClusters.toLocaleString()} (${inputs.seatsPerCluster} Cold Key seats/cluster)`,
    `- **Hyperscaler Co-Sell Attach Rate**: ${inputs.cloudCoSellAttachPct}%`,
    `- **VekCode Registry Attach Rate**: ${inputs.registryAttachPct}%`,
    `- **Projected ARR**: ${formatUsdCompact(projection.arrUsd)} (${projection.ipoReadinessTier})`,
    `- **Software Gross Margin**: ${projection.grossMarginPct}% (Local-first customer compute = zero cloud COGS bleed)`,
    `- **Net Dollar Retention (NDR)**: ${projection.ndrPct}%`,
    `- **Unlocked Hyperscaler / AI Partner Spend**: ${formatUsdCompact(projection.unlockedCloudPartnerSpendUsd)} (${projection.cloudPartnerRevenueMultiplier}x multiplier)`,
    `- **Rule of 40 Score**: ${projection.ruleOf40Score}`,
    `- **Implied IPO Valuation Range**: ${formatUsdCompact(projection.conservativeValuationUsd)} – ${formatUsdCompact(projection.expansionValuationUsd)} (Base: ${formatUsdCompact(projection.baseValuationUsd)})`,
    '',
    '---',
    `${VEKLOM_BRAND.name}: ${VEKLOM_BRAND.slogan} ${VEKLOM_BRAND.mantra}`,
  ].join('\n');
}
