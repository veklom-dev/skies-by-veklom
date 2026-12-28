import {
  SpatialCloudId,
  SpatialFabricState,
  SpatialWorkerCommand,
} from './spatialFabricEngine';

export type CapabilityProvenance = 'AVAILABLE' | 'PREVIEW' | 'PLANNED' | 'SIMULATED';

export type SpatialZoneId = 'west-vault' | 'center-switchboard' | 'east-cloud';

export type SpatialLandmarkId =
  | 'ca-vault-racks'
  | 'private-data-keys'
  | 'vchip-substrate'
  | 'write-fence'
  | 'tokenization-bridge'
  | 'bucket-b-staging'
  | 'key-shred-plinth'
  | 'hardware-key-dock';

export type SelectedSpatialEntity =
  | { kind: 'cell'; slotIndex: number }
  | { kind: 'cloud'; cloudId: SpatialCloudId }
  | { kind: 'landmark'; landmarkId: SpatialLandmarkId };

export interface SpatialLandmarkSpec {
  id: SpatialLandmarkId;
  zone: SpatialZoneId;
  zoneLabel: string;
  title: string;
  shortLabel: string;
  provenance: CapabilityProvenance;
  residencyDisclosure: string;
  primaryMetric: string;
  secondaryMetric: string;
  summary: string;
  technicalDetails: string[];
  worldPos: [number, number, number];
}

export interface CloudEndpointDisclosure {
  id: SpatialCloudId;
  canadianLabel: string;
  regionTag: string;
  provenance: CapabilityProvenance;
  residencyDisclosure: string;
  jurisdictionNote: string;
  blindedPayloadRule: string;
  peeringEconomics: string;
  residencyTraps: string[];
}

export interface RedisLockTelemetryEvent {
  id: string;
  timestampUtc: string;
  lockKey: string;
  operation: 'EVALSHA' | 'DEL';
  action: 'ACQUIRED' | 'RELEASED' | 'CONTENTION_FAIL_FAST';
  latencyMs: number;
  ratioVsBaseline: number;
  owner: string;
  spatialSignal: string;
  note: string;
  isOutlier: boolean;
}

export interface RedisLockAnalysis {
  totalEvents: number;
  normalMeanMs: number;
  fiveEventMeanMs: number;
  outlierKey: string;
  outlierLatencyMs: number;
  outlierMultiplier: number;
  failFastKey: string;
  failFastLatencyMs: number;
  rootCauseHint: string;
}

export interface EconomicsCrossoverResult {
  utilizationPct: number;
  recommendedMode:
    | 'Mode A: Blinded Cloud API Burst + Local Vault'
    | 'Crossover Band (25%–50%): Hybrid Evaluation'
    | 'Mode B: Attested Confidential Enclave / Sovereign GPUs';
  modeAEstMonthlyCad: number;
  modeBEstMonthlyCad: number;
  modeACachedPer1MUsd: number;
  modeAUncachedPer1MUsd: number;
  modeBH100Per1MUsd: number;
  modeBB200Per1MUsd: number;
  savingsNote: string;
}

export interface EgressEconomicsResult {
  tbPerMonth: number;
  awsInternetUsd: number;
  azureInternetUsd: number;
  gcpInternetUsd: number;
  awsDirectConnectUsd: number;
  azureExpressRouteLocalUsd: number;
  ovhTorIxUnmeteredUsd: number;
  expressRouteBreakevenTb: number;
  recommendation: string;
}

export interface SecurityAdvisoryNotice {
  id: string;
  cveIds: string[];
  cvss: number;
  disclosedDate: string;
  component: string;
  affectedVersions: string;
  remediation: string;
  skiesPosture: string;
}

export interface PlatformFusionRow {
  dimension: string;
  cloudflare: string;
  docker: string;
  coolify: string;
  skiesFabric: string;
}

export interface VeklomSubsystemBlueprint {
  id: 'byos-core' | 'vlink' | 'virtualbd' | 'vgpu-veklom';
  name: string;
  subtitle: string;
  provenance: CapabilityProvenance;
  publicFootprintNov2026: string;
  hardBarrier: string;
  requiredProductionEngineering: string;
  keyMetrics: string[];
}

export interface VgpuHardwarePath {
  id: 'mxgpu' | 'iommu' | 'nvidia-mig' | 'nvidia-byol';
  name: string;
  vendor: string;
  licensingModel: string;
  isolationLevel: string;
  bestFor: string;
  caveat: string;
}

export interface SkiesCliContractRow {
  command: string;
  apiRoute: string;
  telemetryEvent: string;
  spatialResponse: string;
  intentQuery: string;
}

export interface CanadianRegulatoryControl {
  id: string;
  statute: string;
  mandateContext: string;
  spatialControl: string;
  auditArtifact: string;
}

export interface GscEdgeSnapshot {
  property: string;
  urlInspectionVerdict: 'PASS' | 'NEEDS_REVIEW';
  coverageState: string;
  robotsTxtState: 'ALLOWED' | 'DISALLOWED';
  canonicalMatch: boolean;
  dailyQuotaUsed: number;
  dailyQuotaLimit: number;
  perMinQuotaLimit: number;
  lcpSeconds: number;
  inpMs: number;
  clsScore: number;
  indexingApiConstraint: string;
}

export interface SpatialIntentPlan {
  query: string;
  matchedScenario: string;
  stages: {
    stage: 'Understand' | 'Plan' | 'Stage' | 'Approve' | 'Execute & Record';
    status: 'completed' | 'active' | 'awaiting-approval';
    detail: string;
  }[];
  highlightedEntities: SelectedSpatialEntity[];
  focusEntity: SelectedSpatialEntity;
  suggestedCommands: SpatialWorkerCommand[];
  recommendedDockTab?: 'controls' | 'switchboard' | 'locks' | 'optical';
  residencyNote: string;
}

export const SPATIAL_LANDMARKS: Record<SpatialLandmarkId, SpatialLandmarkSpec> = {
  'ca-vault-racks': {
    id: 'ca-vault-racks',
    zone: 'west-vault',
    zoneLabel: 'Zone 1 · Canadian Private Vault',
    title: 'TorIX · QIX · VanIX Racks & 4-Layer Containment Tower',
    shortLabel: 'CA Vault (TorIX/QIX/VanIX)',
    provenance: 'PLANNED',
    residencyDisclosure:
      'Quinte West / Canadian-owned bare metal · veklom-byos-backend core AVAILABLE · Law 25 & Bill C-8 aligned',
    primaryMetric: '5.8–6.5 ms Hwy 401 RTT · 2.3 Tbps TorIX · 0 Exposed Ports',
    secondaryMetric: 'Firecracker v1.17+ · Kata v4.3.1+ · Tetragon LSM (≤38 trampolines) · WASI 0.3',
    summary:
      'Brushed-slate sovereign racks across Toronto (TorIX), Montreal (QIX), and Vancouver (VanIX) pairing offloaded BuildKit foundry blades and outbound-only tunnels with a 4-layer containment stack and VGPU VEKLOM silicon.',
    technicalDetails: [
      '4-Layer Containment: Firecracker v1.17.0+ (<125 ms boot, <5 MiB) & Kata v4.3.1+ (rejecting <=4.2.0 CVEs), Cilium Tetragon BPF_PROG_TYPE_LSM (<=38 fmod_ret trampolines), WASI 0.3 / Wasmtime 46 (<=25–50 scoped tools), and AMD SEV-SNP / Intel TDX + VGPU VEKLOM.',
      'Eliminates Coolify defects: offloads 2.2–3.5 GB Node/Rust BuildKit spikes from DB nodes, auto-prunes overlay2 caches before WAL lockouts, and replaces Docker iptables UFW bypasses with strict nftables/eBPF rules.',
      'NGINX HTTP/2 CVE Shield (CVE-2026-123633 / CVE-2026-123007, CVSS 9.2): Outbound-only VLink tunnels expose 0 public NGINX HTTP/2 listeners; legacy proxies must patch to 1.30.7 / 1.31.9+.',
    ],
    worldPos: [-5.15, 2.35, -0.15],
  },
  'private-data-keys': {
    id: 'private-data-keys',
    zone: 'west-vault',
    zoneLabel: 'Zone 1 · Canadian Private Vault',
    title: 'Private Data & Keys (VIRTUALBD CSI · CloudNativePG · Crypto4A HSM)',
    shortLabel: 'Private Data & Keys',
    provenance: 'PLANNED',
    residencyDisclosure:
      'Planned cutover off prototype us-west1 Cloud SQL & Firebase Auth onto Canadian-owned bare metal (Micrologic / eStruxture / QScale)',
    primaryMetric: 'VIRTUALBD <100 µs Local NVMe + Async vlink Snapshots',
    secondaryMetric: 'CloudNativePG HA · memfd_secret · Crypto4A HSM · 0 B Diff',
    summary:
      'Anchored teal-titanium storage cylinder housing persistent Canadian databases and HSM keys. Enforces a CSI-decoupled two-tier architecture so live disk commits never stretch across wide-area cloud links.',
    technicalDetails: [
      'Tier 1 Local Site: Synchronous Ceph RBD / local NVMe DRBD targeting <100 µs local block latency with 0 B host origin diff during untrusted runs.',
      'Tier 2 Hybrid Mobility: Compressed, deduplicated asynchronous CoW snapshots over vlink — avoiding synchronous WAN IOPS stalls and hyperscaler egress taxes.',
      'Sovereign Migration Gate: Cutover off prototype Google Cloud SQL (us-west1) and Firebase Auth to CloudNativePG + Keycloak/Zitadel on Canadian metal is required prior to Law 25 production.',
    ],
    worldPos: [-3.95, 0.95, 2.25],
  },
  'vchip-substrate': {
    id: 'vchip-substrate',
    zone: 'center-switchboard',
    zoneLabel: 'Zone 2 · Sovereign Switchboard',
    title: 'vChip Silicon Substrate & CR0–CR4 Hardware Sequencer',
    shortLabel: 'vChip Switchboard',
    provenance: 'SIMULATED',
    residencyDisclosure: 'Local host memory fabric (/dev/shm + virtio-vsock) · 23 B INT16 wire-deltas',
    primaryMetric: '23 B INT16 Delta (44.7× Smaller) · 0.28 ms CR0–CR4 Shift',
    secondaryMetric: 'VLink QUIC (UDP/443 · Ch. 100000) · X25519MLKEM768 TLS',
    summary:
      'Die-level compute arbiter decoding packed 23-byte INT16 wire-deltas into CR0–CR4 registers (0x01 Local Sovereign, 0x03 Hybrid Adaptive, 0x02 Cloud Burst) without userspace polling overhead.',
    technicalDetails: [
      'Live CPU serialization benchmark: compresses 1,029 B control payloads to 23 B (44.7×) and drops latency from 2.55 ms to 0.28 ms (8.8× faster).',
      'CR1 controls the Write Fence socket barrier; CR2/CR3/CR4 drive Bucket [0] entropy and monotonic SHA-256 Merkle ratchet receipts.',
      'Telemetry displayed in this browser workspace is deterministic simulation data modeled on the SKIES switchboard contract.',
    ],
    worldPos: [0.0, 0.35, 0.05],
  },
  'write-fence': {
    id: 'write-fence',
    zone: 'center-switchboard',
    zoneLabel: 'Zone 2 · Sovereign Switchboard',
    title: 'Translucent Write Fence (CR1 · Consequence Law Zero)',
    shortLabel: 'Write Fence (CR1)',
    provenance: 'PLANNED',
    residencyDisclosure: 'Kernel socket/memory barrier + Quebec Law 25 s. 17 TIA gate',
    primaryMetric: 'ΔC_unauthorized ≡ $0.00 · EROFS on Protected Roots',
    secondaryMetric: 'CR1 Kernel Barrier · SEC-PCAP.1 Zero-Leak Audit',
    summary:
      'Vertical frosted-glass architectural barrier bisecting the Canadian Private Vault from external cloud burst pools. Locks kernel socket allocation in Local Sovereign mode and halts un-TIA’d cross-border payloads.',
    technicalDetails: [
      'Consequence Law Zero: Unauthorized write attempts against Bucket [-1] return EROFS; zero unapproved egress packets cross the boundary.',
      'Province-Metadata Routing: Routes on verified province-of-residence metadata (not IP geolocation alone) to enforce Law 25 s. 17 before personal data exits Quebec.',
      'Lower-left writeback channel opens back into Private Data & Keys only after WASI/Cedar validation AND Hardware Key Approval.',
    ],
    worldPos: [2.75, 2.55, -0.15],
  },
  'tokenization-bridge': {
    id: 'tokenization-bridge',
    zone: 'center-switchboard',
    zoneLabel: 'Zone 2 · Sovereign Switchboard',
    title: 'Policy & Tokenization Bridge (Cedar + Vault Mode A)',
    shortLabel: 'Cedar + Vault Bridge',
    provenance: 'PREVIEW',
    residencyDisclosure:
      'veklom-byos-backend + TypeScript proxy · Bilingual FR/EN RAMQ/SIN NER tokenization (5–15 ms on A10/T4)',
    primaryMetric: 'Blinded Payloads Only ([RAMQ_1] · [SIN_1] · [PERSON_1])',
    secondaryMetric: 'Two-Pass Per-Hop MCP Redaction · ≤25–50 Scoped Tools',
    summary:
      'Elevated switchboard manifold bridging the top of the Write Fence. Strips Quebec RAMQ, Canadian SIN, and bilingual FR/EN entities locally before projecting dashed amber Blinded Payloads Only eastward.',
    technicalDetails: [
      'Mode A Bilingual Redaction: Deterministic regex + fine-tuned French/English NER proxy (5–15 ms vendor-reported on A10/T4) keeps plaintext PII/PHI inside Canada.',
      'MCP Context Guardrail: Enforces two-pass per-hop inline tokenization and <=25–50 scoped tools per session (avoiding >50-tool accuracy collapse below 50%).',
      'All cloud responses return westward via the Unverified Proposals trunk directly into Bucket B Ephemeral Staging.',
    ],
    worldPos: [2.55, 3.65, -0.1],
  },
  'bucket-b-staging': {
    id: 'bucket-b-staging',
    zone: 'center-switchboard',
    zoneLabel: 'Zone 2 · Sovereign Switchboard',
    title: 'Ephemeral Staging (Bucket B) & Redis Lock Telemetry Ring',
    shortLabel: 'Bucket B · 12.80ms Lock',
    provenance: 'SIMULATED',
    residencyDisclosure:
      'Three-Bucket Ring: Bucket [-1] EROFS · Bucket [0] mlock/madvise · Bucket [+1] overlayfs + plain dm-crypt + /dev/zram',
    primaryMetric: 'Outlier: lock:inventory_sku_993 = 12.80 ms (17.66×)',
    secondaryMetric: '4-Event Normal Mean: 0.725 ms (5-Event: 3.14 ms) · Fail-Fast: 0.35 ms',
    summary:
      'Central suspended glass chamber nesting volatile candidate diffs from Zone 3 Unverified Proposals and the Nov 23 Redis distributed lock ring—visually elevating the 12.80 ms outlier beacon.',
    technicalDetails: [
      'Nov 23 Redis Lock Trace (5 Events): 4 normal ops (0.95 + 1.15 + 0.35 + 0.45 = 2.90 ms) average 0.725 ms; lock:inventory_sku_993 spiked to 12.80 ms (17.66× baseline, 11.13× next slowest).',
      'Contention Tick: lock:user_auth:9021 failed fast in 0.35 ms (0.48×) with a brief hollow amber ring flash without triggering an alarm storm.',
      'Zero disk persistence: Unverified proposals remain trapped in Bucket [+1] RAM until WASI/Cedar verification and FIDO2 Hardware Key Approval.',
    ],
    worldPos: [0.0, 1.35, 2.55],
  },
  'key-shred-plinth': {
    id: 'key-shred-plinth',
    zone: 'center-switchboard',
    zoneLabel: 'Zone 2 · Sovereign Switchboard',
    title: 'Policy Fail: Instant O(1) Key-Shred Wipe',
    shortLabel: 'O(1) Key-Shred Wipe',
    provenance: 'PLANNED',
    residencyDisclosure: 'O(1) 64-byte cache-line AES-256-XTS key shred (cryptsetup close) + Tetragon Sigkill',
    primaryMetric: 'O(1) 64-Byte Key Shred · 0 B Disk Written · ΔC ≡ $0.00',
    secondaryMetric: 'DDR5-4800 Physics: 2.93 MiB Peak/0.04 ms vs 2.039 ms Bulk Wipe',
    summary:
      'Matte crimson emergency termination plinth. Rather than attempting physically impossible microsecond bulk-DRAM overwrites, SKIES fractures the single 64-byte AES-256-XTS cache-line key and evaporates Bucket [+1].',
    technicalDetails: [
      'First-Principles DDR5 Physics: Dual-channel DDR5-4800 (76.8 GB/s peak) transfers at most 2.93 MiB peak (2.20 MiB sustained) in 0.04 ms, requiring >=2.039 ms to overwrite 112 MiB (1.748 ms DDR5-5600; 0.340 ms 12-ch EPYC).',
      'Cryptographic O(1) Evaporation: cryptsetup close destroys the 64-byte volatile key + Cilium Tetragon Sigkill revokes WASI leases immediately.',
      'Click "Trigger O(1) Key-Shred Wipe" below to run a live fail-closed containment drill.',
    ],
    worldPos: [-2.45, 0.95, 2.55],
  },
  'hardware-key-dock': {
    id: 'hardware-key-dock',
    zone: 'center-switchboard',
    zoneLabel: 'Zone 2 · Sovereign Switchboard',
    title: 'Hardware Key Approval Dock & Immutable Audit Ledger',
    shortLabel: 'Hardware Key + Ledger',
    provenance: 'PREVIEW',
    residencyDisclosure:
      'W3C WebAuthn L3 (BE=0, Yubico AN #100957) · RFC 8949 §4.2.1 dCBOR · FIPS 204 ML-DSA-65 (3,309 B sig)',
    primaryMetric: 'BE=0 Hardware-Only Touch · Monotonic SHA-256 Ratchet',
    secondaryMetric: 'Formal NIST SP 800-63B-4 AAL3 Assessment Pending',
    summary:
      'Physical USB-C key dock gating the emerald commit vector into interlocking Immutable Audit Ledger prisms. Rejects synced passkeys (authData[32] bit 3 = 0) and logs genuine human review timing for Law 25 s. 12.1.',
    technicalDetails: [
      'WebAuthn Level 3 (Aug 2026): Enforces attestation: "direct"/"enterprise", userVerification: "required", BE=0 device-bound hardware key (zero software Web Crypto fallback); formal AAL3 conformance assessment pending.',
      'Post-Quantum Audit Seal: Uses X25519MLKEM768 for control-plane TLS (1.2%–1.3% median TTFB overhead) and reserves FIPS 204 ML-DSA-65 (3,309 B sig) for Epoch Commits.',
      'May 1, 2027 Readiness: Feeds the >=5-year Law 25 ss. 3.5–3.8 Confidentiality Incident Register, OSFI E-23/B-13, and AMF AI inventory.',
    ],
    worldPos: [2.45, 0.95, 2.55],
  },
};

export const CLOUD_ENDPOINT_DISCLOSURES: Record<SpatialCloudId, CloudEndpointDisclosure> = {
  aws: {
    id: 'aws',
    canadianLabel: 'AWS Montreal (ca-central-1)',
    regionTag: 'ca-central-1 · Bedrock AgentCore / Nitro Sandboxes',
    provenance: 'PLANNED',
    residencyDisclosure: 'Hosted in Montreal, QC · US-parented hyperscaler (US CLOUD Act 18 U.S.C. § 2713)',
    jurisdictionNote:
      'Routes Mode A strictly to gatewayId.gateway.bedrock-agentcore.ca-central-1 and Mode B into AWS Nitro Sandboxes (Nov 9, 2026) with NSM PCR attestation.',
    blindedPayloadRule:
      'Receives Mode A tokenized prompts only ([RAMQ_1], [SIN_1]); bypasses ca-west-1 gaps, us-east-1 KB connectors, and $345/mo OpenSearch minimums.',
    peeringEconomics:
      '1 Gbps Hosted Direct Connect (~$241/mo + $0.02/GB) cuts 100 TB egress from $12,324/mo (NAT $0.135/GB) to $2,241/mo · AWS Marketplace Private Offers (3%→1.5% + EDP drawdown).',
    residencyTraps: [
      'US CLOUD Act extraterritorial reach requires local Mode A PII blinding or Mode B attested TEEs.',
      'Avoid ca-west-1 Calgary incomplete AgentCore coverage and us-east-1 web-search/KB connectors.',
      'Internet egress ($0.09/GB; $7,800 per 100 TB) requires Hosted Direct Connect + data-gravity pinning.',
    ],
  },
  azure: {
    id: 'azure',
    canadianLabel: 'Azure Toronto (Canada Central) & QC (Canada East)',
    regionTag: 'canadacentral · AI Foundry / NCC40ads_H100_v5 CoCo',
    provenance: 'PLANNED',
    residencyDisclosure: 'Hosted in Toronto, ON / Quebec City, QC · US-parented hyperscaler',
    jurisdictionNote:
      'Mode B Confidential GPUs (NCC40ads_H100_v5 CoCo at $6.98–$8.90/hr) + Microsoft Marketplace MACC 100% drawdown ($100K ACR IP Co-Sell).',
    blindedPayloadRule:
      'Unverified outputs return westward into Bucket B; Zone 3 Residency Guardrails monitor all 6 documented Canadian Azure traps.',
    peeringEconomics:
      'ExpressRoute Local Unlimited (1 Gbps at $1,200/mo) breaks even vs. Zone 1 metered transit ($436/mo + $0.025/GB) at 30.6 TB/mo.',
    residencyTraps: [
      'Non-Canadian Entra ID, Intune, and Defender XDR control-plane telemetry.',
      'Canada East lacks Availability Zones — zone-redundant primaries spill to Canada Central (triggers Law 25 s. 17 TIA).',
      'Azure OpenAI defaults to Global Standard unless locked to Regional Standard (Canada East) or Data Zone (+10%).',
      'POC Log Analytics (East US 2) and AVD (East US) control-plane drift risks.',
      'No EU Data Boundary-equivalent processing guarantee in Canada.',
      'Foreign support engineer access unless Customer Lockbox is explicitly enabled.',
    ],
  },
  gcp: {
    id: 'gcp',
    canadianLabel: 'Google Montreal (northamerica-northeast1)',
    regionTag: 'northamerica-northeast1 · Metered GPU/TPU Burst',
    provenance: 'PLANNED',
    residencyDisclosure: 'Hosted in Montreal, QC · US-parented hyperscaler',
    jurisdictionNote:
      'Stateless burst compute target only; Skies prototype control plane must migrate off us-west1 Cloud SQL & Firebase Auth onto Canadian bare metal.',
    blindedPayloadRule:
      'Receives blinded payloads via Cedar + Vault bridge; outputs return westward via Unverified Proposals into Bucket B.',
    peeringEconomics:
      'Standard internet egress starts at $0.12/GB ($6,254 per 100 TB over free tier) — keep stateful datasets pinned to Zone 1 unmetered Canadian metal.',
    residencyTraps: [
      'Prototype us-west1 Google Cloud SQL and Firebase Auth must be decommissioned onto Canadian CloudNativePG + Keycloak/Zitadel.',
      'High internet egress ($0.12/GB) makes cross-cloud database replication financially prohibitive.',
    ],
  },
  cloudflare: {
    id: 'cloudflare',
    canadianLabel: 'Cloudflare Canadian Edge (YYZ/YUL/YVR)',
    regionTag: 'Anycast Edge · Outbound Tunnel Pattern',
    provenance: 'PREVIEW',
    residencyDisclosure: 'Canadian PoP routing · US-parented edge network (128 MB Workers / 4 vCPU Container caps)',
    jurisdictionNote:
      'Provides the architectural model for outbound-only encrypted tunnels (cloudflared) and Firecracker microVMs without locking workloads into 128 MB / 12 GiB ceilings.',
    blindedPayloadRule:
      'Stateless ingress only — eliminates exposed inbound SSH/DB ports and shields against NGINX HTTP/2 CVEs.',
    peeringEconomics:
      'Zero-egress edge ingress paired with Canadian IXP peering (TorIX 2.3 Tbps) avoids hyperscaler NAT gateways.',
    residencyTraps: [
      'Workers cap at 128 MB RAM, 64 MiB uncompressed script, 6 concurrent outbound connections.',
      'Cloudflare Containers cap at standard-4 (4 vCPU, 12 GiB RAM, 20 GB disk) with zero bare-metal/GPU firmware visibility.',
    ],
  },
};

export const NOV23_REDIS_LOCK_EVENTS: RedisLockTelemetryEvent[] = [
  {
    id: 'ev-01',
    timestampUtc: '2026-11-23T14:02:11.104Z',
    lockKey: 'lock:payment_charge:115',
    operation: 'EVALSHA',
    action: 'ACQUIRED',
    latencyMs: 0.95,
    ratioVsBaseline: 1.31,
    owner: 'payments-worker-mtl-01',
    spatialSignal: 'Steady cool-teal acquisition tick on payment lock segment',
    note: 'Normal baseline acquisition on local Redis sentinel.',
    isOutlier: false,
  },
  {
    id: 'ev-02',
    timestampUtc: '2026-11-23T14:02:11.482Z',
    lockKey: 'lock:user_auth:9021',
    operation: 'EVALSHA',
    action: 'ACQUIRED',
    latencyMs: 1.15,
    ratioVsBaseline: 1.59,
    owner: 'auth-worker-tor-01',
    spatialSignal: 'Steady cool-teal acquisition tick on auth lock segment',
    note: 'Normal authenticated session mutex acquisition.',
    isOutlier: false,
  },
  {
    id: 'ev-03',
    timestampUtc: '2026-11-23T14:02:11.842Z',
    lockKey: 'lock:user_auth:9021',
    operation: 'EVALSHA',
    action: 'CONTENTION_FAIL_FAST',
    latencyMs: 0.35,
    ratioVsBaseline: 0.48,
    owner: 'edge-gateway-tor-02',
    spatialSignal: 'Contention Tick: Brief hollow amber ring flash (fail-fast without alarm storm)',
    note: 'Duplicate writer rejected immediately (0.35 ms fail-fast) without queue starvation.',
    isOutlier: false,
  },
  {
    id: 'ev-04',
    timestampUtc: '2026-11-23T14:02:13.005Z',
    lockKey: 'lock:inventory_sku_993',
    operation: 'EVALSHA',
    action: 'ACQUIRED',
    latencyMs: 12.8,
    ratioVsBaseline: 17.66,
    owner: 'burst-reconciler-04',
    spatialSignal: 'Latency Outlier Beacon: Elevated amber halo + pinned floating latency pill (12.80 ms)',
    note: '17.66× latency outlier (12.80 ms vs 0.725 ms normal mean; 11.13× next slowest) — drags 5-event mean to 3.14 ms.',
    isOutlier: true,
  },
  {
    id: 'ev-05',
    timestampUtc: '2026-11-23T14:02:13.488Z',
    lockKey: 'lock:db_backup_worker',
    operation: 'DEL',
    action: 'RELEASED',
    latencyMs: 0.45,
    ratioVsBaseline: 0.62,
    owner: 'virtualbd-csi-01',
    spatialSignal: 'Clean release sweep across the VIRTUALBD backup link',
    note: 'Clean lock release after read-consistent VIRTUALBD CSI snapshot fence.',
    isOutlier: false,
  },
];

export function analyzeRedisLockOutlier(
  events: RedisLockTelemetryEvent[] = NOV23_REDIS_LOCK_EVENTS
): RedisLockAnalysis {
  const normalEvents = events.filter((e) => !e.isOutlier);
  const outlier = events.find((e) => e.isOutlier) ?? events[0];
  const failFast =
    events.find((e) => e.action === 'CONTENTION_FAIL_FAST') ?? normalEvents[0] ?? events[0];

  const normalSum = normalEvents.reduce((acc, e) => acc + e.latencyMs, 0);
  const totalSum = events.reduce((acc, e) => acc + e.latencyMs, 0);
  const normalMeanMs =
    normalEvents.length > 0 ? Number((normalSum / normalEvents.length).toFixed(3)) : 0;
  const fiveEventMeanMs =
    events.length > 0 ? Number((totalSum / events.length).toFixed(2)) : 0;
  const outlierMultiplier =
    normalMeanMs > 0 ? Number((outlier.latencyMs / normalMeanMs).toFixed(2)) : 0;

  return {
    totalEvents: events.length,
    normalMeanMs,
    fiveEventMeanMs,
    outlierKey: outlier.lockKey,
    outlierLatencyMs: outlier.latencyMs,
    outlierMultiplier,
    failFastKey: failFast.lockKey,
    failFastLatencyMs: failFast.latencyMs,
    rootCauseHint:
      'Single-key contention / pause on lock:inventory_sku_993 (17.66× non-outlier mean); elevated visually in Bucket B without halting sovereign flows.',
  };
}

export function computeEconomicsCrossover(utilizationPct: number): EconomicsCrossoverResult {
  const clamped = Math.max(5, Math.min(100, Math.round(utilizationPct)));
  // Late-2026 token economics (80% input / 20% output split, $0.02/1M local proxy overhead)
  const modeACachedPer1MUsd = 2.64;
  const modeAUncachedPer1MUsd = 3.98;
  // Mode B H100 CC ($1.72/1M at 50%, $1.08/1M at 80%, ~$8.62/1M at 10%) -> inverse utilization curve
  const modeBH100Per1MUsd = Number((86.2 / clamped).toFixed(2));
  // Mode B Blackwell B200 TEE ($1.16/1M at 50%, $0.73/1M at 80%)
  const modeBB200Per1MUsd = Number((58.0 / clamped).toFixed(2));

  // Illustrative monthly CAD budget model
  const modeAEstMonthlyCad = Math.round(1450 + clamped * 165);
  const modeBEstMonthlyCad = Math.round(5800 + clamped * 38);

  if (clamped < 25) {
    return {
      utilizationPct: clamped,
      recommendedMode: 'Mode A: Blinded Cloud API Burst + Local Vault',
      modeAEstMonthlyCad,
      modeBEstMonthlyCad,
      modeACachedPer1MUsd,
      modeAUncachedPer1MUsd,
      modeBH100Per1MUsd,
      modeBB200Per1MUsd,
      savingsNote: `At ${clamped}% duty cycle, Mode A blinded API ($${modeACachedPer1MUsd}/1M cached vs H100 CC $${modeBH100Per1MUsd}/1M) saves ~$${(modeBEstMonthlyCad - modeAEstMonthlyCad).toLocaleString()} CAD/mo while keeping PII in Canada.`,
    };
  }
  if (clamped <= 50) {
    return {
      utilizationPct: clamped,
      recommendedMode: 'Crossover Band (25%–50%): Hybrid Evaluation',
      modeAEstMonthlyCad,
      modeBEstMonthlyCad,
      modeACachedPer1MUsd,
      modeAUncachedPer1MUsd,
      modeBH100Per1MUsd,
      modeBB200Per1MUsd,
      savingsNote: `Inside the 25%–50% crossover band: Mode B H100 CC (~$${modeBH100Per1MUsd}/1M) & B200 TEE (~$${modeBB200Per1MUsd}/1M) cross below Mode A ($${modeACachedPer1MUsd}–$${modeAUncachedPer1MUsd}/1M).`,
    };
  }
  return {
    utilizationPct: clamped,
    recommendedMode: 'Mode B: Attested Confidential Enclave / Sovereign GPUs',
    modeAEstMonthlyCad,
    modeBEstMonthlyCad,
    modeACachedPer1MUsd,
    modeAUncachedPer1MUsd,
    modeBH100Per1MUsd,
    modeBB200Per1MUsd,
    savingsNote: `At ${clamped}% sustained concurrency, Mode B H100 CC ($${modeBH100Per1MUsd}/1M) and B200 TEE ($${modeBB200Per1MUsd}/1M) undercut Mode A by ~$${(modeAEstMonthlyCad - modeBEstMonthlyCad).toLocaleString()} CAD/mo inside hardware TEEs.`,
  };
}

export function computeEgressEconomics(tbPerMonth: number): EgressEconomicsResult {
  const tb = Math.max(1, Math.min(500, Math.round(tbPerMonth)));
  const gb = tb * 1000;
  // Grounded in 2026 Rackdog Egress Fees Index & AWS/Azure private peering schedules
  const awsInternetUsd = Math.round((tb / 100) * 7800);
  const azureInternetUsd = Math.round((tb / 100) * 6400);
  const gcpInternetUsd = Math.round((tb / 100) * 6254);
  const awsDirectConnectUsd = Math.round(241 + gb * 0.02);
  const azureExpressRouteLocalUsd = 1200; // 1 Gbps Local Unlimited flat rate (breaks even vs $436 + $0.025/GB at 30.6 TB)
  const ovhTorIxUnmeteredUsd = 0;
  const expressRouteBreakevenTb = 30.6;

  const recommendation =
    tb >= expressRouteBreakevenTb
      ? `At ${tb} TB/mo, pin stateful data on TorIX/unmetered Canadian metal ($0 egress) and use Azure ExpressRoute Local Unlimited ($1,200 flat) or AWS Hosted Direct Connect ($${awsDirectConnectUsd.toLocaleString()}/mo vs $${awsInternetUsd.toLocaleString()} internet egress).`
      : `At ${tb} TB/mo (below 30.6 TB ExpressRoute Local breakeven), keep databases pinned on Zone 1 Canadian metal and route stateless Mode A burst over AWS Hosted Direct Connect ($${awsDirectConnectUsd.toLocaleString()}/mo).`;

  return {
    tbPerMonth: tb,
    awsInternetUsd,
    azureInternetUsd,
    gcpInternetUsd,
    awsDirectConnectUsd,
    azureExpressRouteLocalUsd,
    ovhTorIxUnmeteredUsd,
    expressRouteBreakevenTb,
    recommendation,
  };
}

export const PLATFORM_FUSION_MATRIX: PlatformFusionRow[] = [
  {
    dimension: 'Primary Layer',
    cloudflare: 'Global Anycast edge compute, microVMs, and zero-trust tunnels',
    docker: 'Single-host container packaging (OCI/BuildKit) and runtime standard',
    coolify: 'Open-source Git-to-deploy PaaS control plane over SSH',
    skiesFabric:
      'Sovereign Hybrid Cloud Operating Fabric: Git-to-deploy UX + encrypted Canadian IXP mesh + inspectable metal/storage/GPU firmware',
  },
  {
    dimension: 'Isolation Boundary',
    cloudflare: 'V8 isolates (Workers); Firecracker microVMs with separate kernels (Containers)',
    docker: 'Linux namespaces/cgroups sharing the host kernel',
    coolify: 'Docker containers sharing host kernel, routed by Traefik/Caddy',
    skiesFabric:
      '4-Layer Containment: Firecracker v1.17+ / Kata v4.3.1+ microVMs, Cilium Tetragon eBPF LSM, WASI 0.3 leases, SEV-SNP/TDX enclaves',
  },
  {
    dimension: 'Control-Plane Overhead',
    cloudflare: 'Managed by Cloudflare; zero host RAM tax',
    docker: 'Minimal daemon (containerd); no built-in multi-host UI',
    coolify: '950 MB–1.25 GB idle RAM across 5 Laravel/DB/Redis/proxy daemons',
    skiesFabric:
      'Decoupled control plane (veklom-byos-backend) + offloaded BuildKit foundry blades — zero co-located build OOMs against DBs',
  },
  {
    dimension: 'Compute & Memory Ceilings',
    cloudflare: 'Workers: 128 MB RAM / 64 MiB script; Containers: max 4 vCPU, 12 GiB RAM, 20 GB disk (Nov 2026)',
    docker: 'Bounded only by host hardware',
    coolify: 'Bounded by VPS; 2–4 GB nodes hit 2.2–3.5 GB Node/Rust build OOM kills',
    skiesFabric:
      'Unbounded Canadian bare-metal + license-aware VGPU VEKLOM + metered Mode A/B burst to AWS/Azure/GCP when needed',
  },
  {
    dimension: 'Key Failure Modes Eliminated',
    cloudflare: 'Proprietary bindings, 100 MiB outbound body ceiling, zero hardware/GPU visibility',
    docker: 'Shared-kernel escape radius; iptables DNAT silently bypasses UFW host firewalls',
    coolify: 'Build OOMs killing Postgres, overlay2 disk-full WAL lockouts, 800 MB+ Nixpacks bloat, 502 restarts',
    skiesFabric:
      'Strict nftables/eBPF host firewall, auto-pruned overlay2, HEALTHCHECK-gated cutovers, outbound-only tunnels, Law 25 province routing',
  },
];

export const VEKLOM_SUBSYSTEM_BLUEPRINTS: VeklomSubsystemBlueprint[] = [
  {
    id: 'byos-core',
    name: 'Veklom BYOS Core',
    subtitle: 'veklom-byos-backend · veklom-vnp',
    provenance: 'AVAILABLE',
    publicFootprintNov2026:
      'Publicly indexed under Canadian GitHub org reprewindai-dev (94 repos): veklom-byos-backend (policy, routing, cost controls, audit/evidence, tenant isolation) & veklom-vnp (/api/v1/* → api.veklom.com, /v1/* → CAPPO).',
    hardBarrier:
      'Must avoid Coolify’s 950 MB–1.25 GB single-host RAM tax, disk-full WAL lockouts, and prototype dependency on us-west1 Cloud SQL & Firebase Auth.',
    requiredProductionEngineering:
      'Decoupled control plane on Canadian bare metal (CloudNativePG + Keycloak/Zitadel), isolated BuildKit build blades, and Law 25 province-key routing.',
    keyMetrics: ['reprewindai-dev verified', 'Policy + Cost + Audit core', 'Cutover off us-west1 required'],
  },
  {
    id: 'vlink',
    name: 'vlink',
    subtitle: 'Multi-Cloud & Canadian IXP Mesh',
    provenance: 'PLANNED',
    publicFootprintNov2026:
      'Not verifiable in accessible public repository records as of November 2026; architectural extension of veklom-byos-backend.',
    hardBarrier:
      'Hyperscaler egress ($0.087–$0.12/GB internet; $7,800 AWS / $6,400 Azure / $6,254 GCP per 100 TB) taxes cross-cloud chatter; US transit exposes traffic to extraterritorial latency & surveillance.',
    requiredProductionEngineering:
      'Outbound WireGuard/QUIC mesh peering at Canadian IXPs (TorIX 2.3 Tbps, QIX, VanIX), verified province-of-residence Law 25 s. 17 TIA enforcement, and stateless burst while pinning data on unmetered hosts.',
    keyMetrics: ['TorIX 2.3 Tbps peering', '5.8–6.5 ms Hwy 401 RTT', 'Law 25 s. 17 province routing'],
  },
  {
    id: 'virtualbd',
    name: 'VIRTUALBD',
    subtitle: 'Two-Tier CSI Hybrid Block Storage',
    provenance: 'PLANNED',
    publicFootprintNov2026:
      'No public Veklom technical specification verifiable (web searches surface unrelated entities).',
    hardBarrier:
      'Local SDS targets <100 µs latency; stretching synchronous RAID/block writes across wide-area cloud links stalls transactional IOPS and triggers continuous egress fees.',
    requiredProductionEngineering:
      'CSI-decoupled two-tier storage: triple-replicated local Ceph RBD / NVMe DRBD within Canadian sites paired with compressed, deduplicated asynchronous CoW snapshots over vlink.',
    keyMetrics: ['<100 µs local NVMe target', 'Async CoW WAN snapshots', '0 B Golden Master diff'],
  },
  {
    id: 'vgpu-veklom',
    name: 'VGPU VEKLOM',
    subtitle: 'Hardware & Firmware GPU Access',
    provenance: 'PLANNED',
    publicFootprintNov2026:
      'No public Veklom technical specification or benchmarks verifiable in accessible public records.',
    hardBarrier:
      'NVIDIA vGPU requires portal-gated drivers, active license servers, and $50–$250/CCU/yr fees — unlicensed GPUs throttle to 15 fps after 20 min and drop to 3 fps while halting CUDA after 24h.',
    requiredProductionEngineering:
      '4-path silicon routing: license-free AMD Instinct MxGPU (PCIe SR-IOV), whole-GPU IOMMU/VT-d passthrough, bare-metal NVIDIA Ampere/Hopper MIG (up to 7 slices), and enterprise BYOL vGPU with VRAM scrub & firmware attestation.',
    keyMetrics: ['AMD MxGPU SR-IOV ($0 fee)', 'IOMMU passthrough', 'NVIDIA MIG (7 slices) + BYOL'],
  },
];

export const VGPU_PATHS: VgpuHardwarePath[] = [
  {
    id: 'mxgpu',
    name: 'AMD Instinct MxGPU (PCIe SR-IOV)',
    vendor: 'AMD',
    licensingModel: 'License-Free Hardware SR-IOV ($0/CCU)',
    isolationLevel: 'Hardware Virtual Functions (VF) direct to microVM/VM',
    bestFor: 'Default fractional multi-tenant sovereign GPU sharing without per-user license tolls.',
    caveat: 'Requires SR-IOV enabled BIOS + IOMMU group isolation + VRAM scrub on teardown.',
  },
  {
    id: 'iommu',
    name: 'Whole-GPU IOMMU / VT-d Passthrough',
    vendor: 'AMD / NVIDIA',
    licensingModel: 'Zero vGPU License Fees',
    isolationLevel: 'Dedicated physical PCIe device per tenant microVM (Kata v4.3.1+)',
    bestFor: 'Peak single-tenant AI training, fine-tuning, and 3D rendering at near-native throughput.',
    caveat: 'Coarser 1-GPU minimum granularity; requires firmware attestation between tenant leases.',
  },
  {
    id: 'nvidia-mig',
    name: 'NVIDIA Bare-Metal MIG Partitions',
    vendor: 'NVIDIA (Ampere / Hopper / Blackwell)',
    licensingModel: 'Hardware-Partitioned Bare-Metal (No vPC/vWS CCU tax)',
    isolationLevel: 'Up to 7 isolated hardware memory/compute slices per GPU',
    bestFor: 'High-density multi-tenant sovereign inference on NVIDIA data-center silicon.',
    caveat: 'Requires Ampere-class or newer data-center GPUs; consumer GPUs lack official MIG/SR-IOV.',
  },
  {
    id: 'nvidia-byol',
    name: 'NVIDIA vGPU Enterprise BYOL',
    vendor: 'NVIDIA',
    licensingModel: 'BYOL ($10 vApps / $50 vPC / $250 RTX vWS per CCU/yr + AI Enterprise)',
    isolationLevel: 'Virtual GPU Manager + NVIDIA License System server',
    bestFor: 'Enterprise customers bringing existing NVIDIA vGPU/AI Enterprise licenses.',
    caveat: 'Unlicensed enforcement drops to 15 fps (20 min) → 3 fps & halts CUDA after 24 hours; live migration restricted on some stacks.',
  },
];

export const SKIES_CLI_SPATIAL_CONTRACT: SkiesCliContractRow[] = [
  {
    command: 'skies build / skies dev',
    apiRoute: 'POST /api/v1/builds (veklom-byos-backend → BuildKit blade)',
    telemetryEvent: 'build.layer.progress, cache.pruned',
    spatialResponse: 'West BuildKit sleeve lights up; OCI layers stack off-DB with auto-pruned overlay2.',
    intentQuery: 'Create staging cell without exposing production DB',
  },
  {
    command: 'skies deploy --target qix --healthcheck',
    apiRoute: 'POST /api/v1/deployments (veklom-vnp → skiesd / Kata v4.3.1+)',
    telemetryEvent: 'microvm.boot, proxy.healthcheck.ok',
    spatialResponse: 'Kata/Firecracker blade scales in; zero-downtime HEALTHCHECK edge cutover fires.',
    intentQuery: 'Create staging cell without exposing production DB',
  },
  {
    command: 'skies switch --mode hybrid --cap 50USD',
    apiRoute: 'PATCH /api/v1/switchboard/cr0 (veklom-byos-backend → vChip)',
    telemetryEvent: 'vchip.cr_delta (23 B INT16 packet)',
    spatialResponse: 'CR0 snaps to 0x03; Write Fence opens Mode A blinded channel; $50 cap ring locks.',
    intentQuery: 'Use cloud GPUs for this approved job, keep private database local',
  },
  {
    command: 'skies stage "<prompt>"',
    apiRoute: 'POST /v1/agents/stage (CAPPO + Vek-ASD + Mode A/B proxy)',
    telemetryEvent: 'bucket_b.staged, pii.tokens.redacted',
    spatialResponse: 'Prompt crosses Cedar + Vault bridge ([RAMQ_1]); Bucket B displays staged candidate diff.',
    intentQuery: 'Use cloud GPUs for this approved job, keep private database local',
  },
  {
    command: 'skies approve <epoch> --fido2',
    apiRoute: 'POST /api/v1/commits/seal (WebAuthn L3 + ML-DSA-65)',
    telemetryEvent: 'ledger.commit.sealed (cr4++)',
    spatialResponse: 'Hardware Key Approval dock pulses; emerald prism extrudes onto Immutable Audit Ledger.',
    intentQuery: 'Use cloud GPUs for this approved job, keep private database local',
  },
  {
    command: 'skies shred --all',
    apiRoute: 'POST /api/v1/switchboard/evaporate (skiesd → Tetragon + dm-crypt)',
    telemetryEvent: 'bucket_b.shred.o1, leases.revoked',
    spatialResponse: 'Crimson drop to Instant Key-Shred Wipe; 64-byte key fractures and Bucket B vaporizes.',
    intentQuery: 'Trigger O(1) key-shred wipe on active cell',
  },
  {
    command: 'skies tail --status error / skies gsc',
    apiRoute: 'GET /api/v1/telemetry/stream (SSE/WS + GSC URL Inspection)',
    telemetryEvent: 'edge.tail.log, gsc.cwv, redis.lock',
    spatialResponse: 'Edge log & GSC CWV strip attaches to TorIX/QIX gateway; 12.80 ms lock beacon elevates.',
    intentQuery: 'Show why inventory lock spiked 12.80 ms',
  },
];

export const CANADIAN_REGULATORY_CONTROLS: CanadianRegulatoryControl[] = [
  {
    id: 'law25-s3-3',
    statute: 'Quebec Law 25 s. 3.3',
    mandateContext:
      'Prior Privacy Impact Assessment (PIA/EFVP) before acquiring or deploying AI/RAG systems (Val-des-Cerfs / CAI 2026 guidance).',
    spatialControl: 'Cedar admission blocks any new Zone 1 pod or RAG store lacking a linked PIA SHA-256 badge.',
    auditArtifact: 'Content-addressed PIA SHA-256 digest bound to readable stores.',
  },
  {
    id: 'law25-incident-osfi-b13',
    statute: 'Quebec Law 25 ss. 3.5–3.8 & OSFI B-13',
    mandateContext:
      '>=5-year Confidentiality Incident Register (governing over PIPEDA’s 24-month log) + 24-hour OSFI B-13 cyber incident reporting.',
    spatialControl: 'Tetragon Sigkills & Bucket B O(1) key shreds pulse directly into the WORM Immutable Audit Ledger.',
    auditArtifact: 'RFC 8949 dCBOR + FIPS 204 ML-DSA-65 5-year Confidentiality Incident Register.',
  },
  {
    id: 'law25-s12-1',
    statute: 'Quebec Law 25 ss. 12.1 & 11',
    mandateContext:
      'Automated-decision notice, parameters & genuine human review (<10 s rubber-stamps disallowed; Badji c. Zenleads 2026 risk) + >=1-yr retention.',
    spatialControl: 'High-risk proposals halt physically at Hardware Key Approval; genuine human review duration logged in Canadian PostgreSQL.',
    auditArtifact: 'FIDO2 reviewer identity + review timing + RAG/Cedar trace retained >=1 year.',
  },
  {
    id: 'law25-s17-c8',
    statute: 'Quebec Law 25 s. 17 & Bill C-8 s. 30',
    mandateContext:
      'Mandatory Transfer Impact Assessment (TIA) before PI exits Quebec (including to Ontario) + CCSPA (enacted June 15, 2026) Canadian records mandate. (Bill C-27 died Jan 6, 2025; Bill C-36 at Second Reading; PIPEDA remains in force.)',
    spatialControl: 'vlink routes on verified province-of-residence metadata; Write Fence halts un-TIA’d cross-border payloads.',
    auditArtifact: 'SEC-PCAP.1 zero-U.S.-egress audit + zero-plaintext Mode A captures.',
  },
  {
    id: 'law25-s18-3',
    statute: 'Quebec Law 25 s. 18.3 & IT Act s. 45',
    mandateContext:
      'Service-provider audit & attempted-violation notice rights; 60-day prior CAI notice required for centralized biometric databases.',
    spatialControl: 'Tetragon attempted-violation alerts route to Privacy Officer HUD; local hardware FIDO2 avoids centralized biometric DBs.',
    auditArtifact: 'Turnkey s. 18.3 vendor addendum + local hardware-only FIDO2 BE=0 proof.',
  },
  {
    id: 'amf-osfi-2027',
    statute: 'May 1, 2027 · AMF AI Guideline & OSFI E-23',
    mandateContext:
      'Shared compliance deadline for Quebec AMF AI Governance (Apr 7, 2026) and federal OSFI E-23 Model Risk Management (Sep 11, 2025).',
    spatialControl: 'Unified AI Model Register tags risk tier & provenance badge on every Zone 1 and Zone 3 model node.',
    auditArtifact: 'Exportable OSCAL / PIA / OSFI E-23 compliance bundle (CAI enforcement note: no published AMP yet; cessation/destruction orders & class actions active).',
  },
];

export const GSC_EDGE_OBSERVABILITY: GscEdgeSnapshot = {
  property: 'https://veklom.com/ (TorIX · QIX Edge Gateway)',
  urlInspectionVerdict: 'PASS',
  coverageState: 'Submitted and indexed (googleCanonical === userCanonical)',
  robotsTxtState: 'ALLOWED',
  canonicalMatch: true,
  dailyQuotaUsed: 142,
  dailyQuotaLimit: 2000,
  perMinQuotaLimit: 600,
  lcpSeconds: 1.4,
  inpMs: 68,
  clsScore: 0.02,
  indexingApiConstraint:
    'URL Inspection API reads indexed status only (does not trigger live recrawls); 200/day Indexing API is restricted strictly to JobPosting and livestream BroadcastEvent pages.',
};

export const ACTIVE_SECURITY_ADVISORIES: SecurityAdvisoryNotice[] = [
  {
    id: 'ADV-NGINX-2026-11',
    cveIds: ['CVE-2026-123633', 'CVE-2026-123007'],
    cvss: 9.2,
    disclosedDate: '2026-11-18',
    component: 'NGINX HTTP/2 Reverse Proxy / Load Balancer',
    affectedVersions: 'NGINX OSS >= 1.9.5 / >= 1.19.7; NGINX Plus R33/37.0.0',
    remediation:
      'Upgrade NGINX OSS to 1.30.7 (stable) / 1.31.9 (mainline)+, NGINX Plus to 37.0.8.1 / 37.3.0.1+, or disable HTTP/2 until patched.',
    skiesPosture:
      'SKIES cells expose 0 public NGINX HTTP/2 listeners; traffic enters via outbound-only VLink QUIC tunnels + isolated microVMs.',
  },
  {
    id: 'ADV-KATA-RUNC-2026',
    cveIds: ['Kata <=4.2.0', 'runc container-escape class'],
    cvss: 8.8,
    disclosedDate: '2026-Q3',
    component: 'Shared-Kernel Containers & Legacy MicroVM Shims',
    affectedVersions: 'Shared Docker/runc hosts; Kata Containers <= 4.2.0',
    remediation:
      'Enforce Firecracker v1.17.0+ or Kata v4.3.1+ with Cilium Tetragon eBPF LSM and read-only Golden Master mounts.',
    skiesPosture:
      'Enforced by default in Zone 1 Canadian Private Vault 4-layer containment tower.',
  },
];

export const SAMPLE_INTENT_PROMPTS: string[] = [
  'Use cloud GPUs for this approved job, keep private database local',
  'Show why inventory lock spiked 12.80 ms',
  'Trigger O(1) key-shred wipe on active cell',
  'Air-gap private vault and sever all cloud burst routes',
  'Create staging cell without exposing production DB',
  'Inspect Mode A RAMQ/SIN tokenization bridge & Law 25 TIA',
  'Check NGINX CVE-2026-123633 exposure',
];

export function evaluateSpatialIntent(
  rawQuery: string,
  fabric: SpatialFabricState
): SpatialIntentPlan {
  const query = rawQuery.trim();
  const q = query.toLowerCase();

  if (q.includes('12.80') || q.includes('lock') || q.includes('redis') || q.includes('inventory')) {
    return {
      query,
      matchedScenario: 'Redis Lock Outlier Forensics (lock:inventory_sku_993)',
      stages: [
        {
          stage: 'Understand',
          status: 'completed',
          detail: 'Parsed request to inspect Nov 23 Redis lock latency spike on lock:inventory_sku_993.',
        },
        {
          stage: 'Plan',
          status: 'completed',
          detail: 'Compare 12.80 ms outlier against 4-event normal mean (0.725 ms → 17.66×; 5-event mean 3.14 ms).',
        },
        {
          stage: 'Stage',
          status: 'completed',
          detail: 'Isolated telemetry inside Bucket B lock ring with 0 B impact on private PostgreSQL storage.',
        },
        {
          stage: 'Approve',
          status: 'active',
          detail: 'Read-only inspection requires no destructive approval; fence E-Stop available if contention persists.',
        },
        {
          stage: 'Execute & Record',
          status: 'completed',
          detail: 'Highlighted Bucket B Staging Ring & opened Resource Locks telemetry.',
        },
      ],
      highlightedEntities: [
        { kind: 'landmark', landmarkId: 'bucket-b-staging' },
        { kind: 'landmark', landmarkId: 'private-data-keys' },
      ],
      focusEntity: { kind: 'landmark', landmarkId: 'bucket-b-staging' },
      suggestedCommands: [],
      recommendedDockTab: 'locks',
      residencyNote: '100% local telemetry analysis · 0 B sent to external clouds.',
    };
  }

  if (q.includes('ramq') || q.includes('sin') || q.includes('token') || q.includes('law 25') || q.includes('tia')) {
    return {
      query,
      matchedScenario: 'Mode A Bilingual FR/EN Tokenization Bridge & Law 25 s. 17 TIA Gate',
      stages: [
        {
          stage: 'Understand',
          status: 'completed',
          detail: 'Inspect Cedar + Vault Mode A redaction pipeline for Quebec RAMQ/SIN entities.',
        },
        {
          stage: 'Plan',
          status: 'completed',
          detail: 'Verify province-of-residence metadata + TIA SHA-256 digest before crossing Write Fence.',
        },
        {
          stage: 'Stage',
          status: 'completed',
          detail: 'Two-pass per-hop MCP redaction transforms plaintext into [RAMQ_1] / [SIN_1] (5–15 ms on A10/T4).',
        },
        {
          stage: 'Approve',
          status: 'awaiting-approval',
          detail: 'Any high-risk automated decision halts at Hardware Key Approval for genuine >10 s human review.',
        },
        {
          stage: 'Execute & Record',
          status: 'active',
          detail: 'Highlighted Policy & Tokenization Bridge above the Write Fence.',
        },
      ],
      highlightedEntities: [
        { kind: 'landmark', landmarkId: 'tokenization-bridge' },
        { kind: 'landmark', landmarkId: 'write-fence' },
      ],
      focusEntity: { kind: 'landmark', landmarkId: 'tokenization-bridge' },
      suggestedCommands: [],
      residencyNote: 'Plaintext PII/PHI stays in Zone 1 Canada; only blinded tokens cross eastward.',
    };
  }

  if (q.includes('shred') || q.includes('wipe') || q.includes('attack') || q.includes('inject') || q.includes('kill')) {
    return {
      query,
      matchedScenario: 'Policy Fail · Instant O(1) 64-Byte Key-Shred Containment Drill',
      stages: [
        {
          stage: 'Understand',
          status: 'completed',
          detail: 'Operator requested fail-closed O(1) key-shred containment drill on selected microVM cell.',
        },
        {
          stage: 'Plan',
          status: 'completed',
          detail: 'Intercept forbidden write at CR1 Write Fence, fracture 64-byte AES-256-XTS key (cryptsetup close).',
        },
        {
          stage: 'Stage',
          status: 'completed',
          detail: 'Quarantined active cell slot while keeping Golden Master (:ro) byte-identical (0 B diff).',
        },
        {
          stage: 'Approve',
          status: 'completed',
          detail: 'Fail-closed defensive containment executes automatically under Consequence Law Zero (ΔC ≡ $0.00).',
        },
        {
          stage: 'Execute & Record',
          status: 'completed',
          detail: 'Logged denial event into 5-yr Incident Register and highlighted matte crimson Key-Shred Plinth.',
        },
      ],
      highlightedEntities: [
        { kind: 'landmark', landmarkId: 'key-shred-plinth' },
        { kind: 'landmark', landmarkId: 'write-fence' },
      ],
      focusEntity: { kind: 'landmark', landmarkId: 'key-shred-plinth' },
      suggestedCommands: [{ type: 'SIMULATE_ATTACK', slotIndex: fabric.selectedSlotIndex }],
      recommendedDockTab: 'controls',
      residencyNote: 'Fail-closed local containment · 0 unauthorized egress packets observed.',
    };
  }

  if (q.includes('air-gap') || q.includes('airgap') || q.includes('sever') || q.includes('offline') || q.includes('disconnect')) {
    return {
      query,
      matchedScenario: 'Air-Gap Isolation (CR0=0x01 · Private Vault Only)',
      stages: [
        {
          stage: 'Understand',
          status: 'completed',
          detail: 'Operator requested full cloud severance and 100% local Canadian Private Vault execution.',
        },
        {
          stage: 'Plan',
          status: 'completed',
          detail: 'Set CR0=0x01, lock CR1 outbound sockets (0xF001), apply All-Private switchboard rails.',
        },
        {
          stage: 'Stage',
          status: 'completed',
          detail: 'Verified all active cells can run locally on Zone 1 TorIX/QIX/VanIX bare metal.',
        },
        {
          stage: 'Approve',
          status: 'completed',
          detail: 'Tightening isolation boundary is immediately authorized by local operator.',
        },
        {
          stage: 'Execute & Record',
          status: 'completed',
          detail: 'Cloud burst beacons decoupled; Write Fence sealed to local-only mode.',
        },
      ],
      highlightedEntities: [
        { kind: 'landmark', landmarkId: 'ca-vault-racks' },
        { kind: 'landmark', landmarkId: 'write-fence' },
      ],
      focusEntity: { kind: 'landmark', landmarkId: 'ca-vault-racks' },
      suggestedCommands: [{ type: 'SET_CLOUD_COUPLING', mode: 'separated' }],
      recommendedDockTab: 'switchboard',
      residencyNote: '100% Canadian Private Vault · 0 external cloud endpoints coupled.',
    };
  }

  if (q.includes('nginx') || q.includes('cve') || q.includes('123633') || q.includes('123007') || q.includes('http/2')) {
    return {
      query,
      matchedScenario: 'NGINX HTTP/2 Critical CVE Posture Check (CVE-2026-123633 / CVE-2026-123007)',
      stages: [
        {
          stage: 'Understand',
          status: 'completed',
          detail: 'Checking exposure to Nov 18, 2026 NGINX HTTP/2 RCE vulnerabilities (CVSS 9.2).',
        },
        {
          stage: 'Plan',
          status: 'completed',
          detail: 'Audit Zone 1 ingress listeners and edge gateways for exposed HTTP/2 NGINX builds.',
        },
        {
          stage: 'Stage',
          status: 'completed',
          detail: 'Confirmed 0 public NGINX HTTP/2 ports on SKIES cells (outbound VLink QUIC tunnels only).',
        },
        {
          stage: 'Approve',
          status: 'active',
          detail: 'Flagged any legacy NGINX OSS proxies < 1.30.7 / 1.31.9 for immediate patch or http2 off.',
        },
        {
          stage: 'Execute & Record',
          status: 'completed',
          detail: 'Highlighted Zone 1 Sovereign Vault containment stack & Write Fence.',
        },
      ],
      highlightedEntities: [
        { kind: 'landmark', landmarkId: 'ca-vault-racks' },
        { kind: 'landmark', landmarkId: 'write-fence' },
      ],
      focusEntity: { kind: 'landmark', landmarkId: 'ca-vault-racks' },
      suggestedCommands: [],
      residencyNote: 'Zero exposed public NGINX ports on SKIES cells; patch legacy edge proxies to 1.30.7 / 1.31.9+.',
    };
  }

  if (q.includes('staging') || q.includes('spin') || q.includes('deploy') || q.includes('create')) {
    return {
      query,
      matchedScenario: 'Isolated Staging Cell Spin-Up (Offloaded BuildKit · Private DB Untouched)',
      stages: [
        {
          stage: 'Understand',
          status: 'completed',
          detail: 'Create an isolated Firecracker staging cell without risking Coolify-style DB build OOMs.',
        },
        {
          stage: 'Plan',
          status: 'completed',
          detail: 'Claim pre-warmed slot, mount :ro Golden Master, route SQL writes to VirtualDB RAM overlay.',
        },
        {
          stage: 'Stage',
          status: 'completed',
          detail: 'Provisioned staging-ca-01 inside Zone 1 containment with Bucket B CoW isolation.',
        },
        {
          stage: 'Approve',
          status: 'awaiting-approval',
          detail: 'Staging sandbox active; production promotion remains gated behind Hardware Key BE=0 approval.',
        },
        {
          stage: 'Execute & Record',
          status: 'completed',
          detail: 'Materialized staging microVM in 3D workspace with 0 B host origin diff.',
        },
      ],
      highlightedEntities: [
        { kind: 'landmark', landmarkId: 'bucket-b-staging' },
        { kind: 'landmark', landmarkId: 'private-data-keys' },
      ],
      focusEntity: { kind: 'landmark', landmarkId: 'bucket-b-staging' },
      suggestedCommands: [
        {
          type: 'SPIN_UP_CELL',
          name: 'staging-ca-01',
          runtime: 'Firecracker KVM',
          cloudId: 'aws',
        },
      ],
      recommendedDockTab: 'controls',
      residencyNote: 'Database stays private in Zone 1 (0 B disk diff); staging runs in volatile Bucket B RAM.',
    };
  }

  // Default: Hybrid Cloud GPU burst while keeping private database local
  return {
    query: query || 'Use cloud GPUs for this approved job, keep private database local',
    matchedScenario: 'Mode A Blinded Cloud GPU Burst · Private Database Local',
    stages: [
      {
        stage: 'Understand',
        status: 'completed',
        detail: 'Route approved GPU burst to AWS Montreal (AgentCore ca-central-1) while pinning Private DB & HSM keys in Zone 1.',
      },
      {
        stage: 'Plan',
        status: 'completed',
        detail: 'Enable INTERTWINED (CR0=0x03), Hybrid Smart rails, VirtualDB Private RAM, and Mode A [RAMQ_1]/[SIN_1] blinding.',
      },
      {
        stage: 'Stage',
        status: 'completed',
        detail: 'Blinded payloads cross Policy & Tokenization Bridge eastward; cloud outputs return into Bucket B as Unverified Proposals.',
      },
      {
        stage: 'Approve',
        status: 'awaiting-approval',
        detail: 'Hardware Key BE=0 touch required at Approval Dock before unlocking lower-left writeback to Private Data & Keys.',
      },
      {
        stage: 'Execute & Record',
        status: 'active',
        detail: 'Activated Hybrid Smart switchboard & highlighted Cedar + Vault Bridge → AWS Montreal path.',
      },
    ],
    highlightedEntities: [
      { kind: 'landmark', landmarkId: 'tokenization-bridge' },
      { kind: 'landmark', landmarkId: 'bucket-b-staging' },
      { kind: 'cloud', cloudId: 'aws' },
    ],
    focusEntity: { kind: 'landmark', landmarkId: 'tokenization-bridge' },
    suggestedCommands: [
      { type: 'SET_CLOUD_COUPLING', mode: 'intertwined' },
      { type: 'APPLY_SWITCHBOARD_PRESET', preset: 'hybrid-smart' },
    ],
    recommendedDockTab: 'switchboard',
    residencyNote:
      'Private DB & keys remain in Zone 1 Canadian Vault; AWS Montreal receives Mode A blinded payloads only (US-parented provider disclosure active).',
  };
}
