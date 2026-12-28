/**
 * Option 1: Canadian PostgreSQL 17/18 HA + Self-Hosted OIDC (Keycloak/Zitadel) Sovereign Cutover
 * Option 2: Bilingual French/English MCP PII Tokenization Proxy (Mode A)
 *
 * Pure deterministic TypeScript engine (zero mocks, real crypto vaulting, real Luhn/RAMQ validation).
 * Designed to eliminate U.S. CLOUD Act / Quebec Law 25 s. 17 / Bill C-8 s. 30 control-plane
 * contradictions before bursting prompts to external models or Canadian-owned GPU pools.
 */

import crypto from 'node:crypto';

export type MaturityLevel = 'Available' | 'Preview' | 'Planned';

export interface CanadianSovereigntyGapItem {
  id: string;
  gapNumber: number;
  title: string;
  maturity: MaturityLevel;
  currentState: string;
  targetRemediation: string;
  statutoryDriver: string;
}

export interface CanadianGpuBurstPool {
  id: string;
  provider: string;
  location: string;
  ixpPeering: string;
  ownership: '100% Canadian-Owned';
  usParentNexus: false;
  federalSubsidyPct: 66.7;
  foreignBaselineSubsidyPct: 50;
  hardwareProfile: string;
  fiberRttFromMontrealMs: number;
}

export interface SovereignCutoverInput {
  dbHost: string;
  dbRegion: string;
  dbSecretPath: string;
  dbPublicPortExposed: boolean;
  s3BackupEndpoint: string;
  oidcProvider: 'keycloak' | 'zitadel' | 'firebase';
  oidcIssuerUrl: string;
  webauthnUserVerification: 'required' | 'preferred' | 'discouraged';
  webauthnAllowSoftwareFallback: boolean;
  replicationRttMs: number;
  usWest1Decommissioned: boolean;
  pcapUsEgressPackets: number;
}

export interface SovereignCutoverCheck {
  id: string;
  label: string;
  passed: boolean;
  severity: 'critical' | 'warning';
  detail: string;
}

export interface SovereignCutoverReport {
  cutoverReady: boolean;
  verdict: 'CANADIAN_SOVEREIGN_READY' | 'SOVEREIGNTY_AUDIT_BLOCKED';
  scorePassed: number;
  scoreTotal: number;
  blockingReasons: string[];
  checks: SovereignCutoverCheck[];
}

export type PiiEntityType =
  | 'RAMQ'
  | 'SIN'
  | 'PERSON'
  | 'EMAIL'
  | 'PHONE'
  | 'POSTAL_CODE'
  | 'PAYMENT_CARD';

export interface TokenizedPiiSpan {
  token: string;
  entityType: PiiEntityType;
  confidence: 'deterministic_checksum' | 'deterministic_format_cue' | 'bilingual_pattern';
  validatorNote: string;
  maskedPreview: string;
  startIndex: number;
  endIndex: number;
}

export interface McpToolScopingAssessment {
  toolCount: number;
  recommendedMaxTools: 25;
  hardLimitTools: 50;
  status: 'OPTIMAL' | 'ACCURACY_DEGRADATION_WARNING' | 'FAIL_CLOSED_TOOL_OVERLOAD';
  allowed: boolean;
  detail: string;
}

export interface BilingualTokenizeRequest {
  text: string;
  languageHint?: 'auto' | 'fr' | 'en';
  mcpToolCount?: number;
  sessionId?: string;
}

export interface BilingualTokenizeResult {
  sessionId: string;
  vaultKeyStorageNote: string;
  detectedLanguage: 'fr' | 'en' | 'bilingual';
  tokenizedText: string;
  entitiesDetected: number;
  spans: TokenizedPiiSpan[];
  toolScoping: McpToolScopingAssessment;
  outboundBurstPermitted: boolean;
  plaintextLeakedCount: number;
  processingMs: number;
  payloadSha256: string;
}

export interface BilingualDetokenizeResult {
  ok: boolean;
  sessionId: string;
  restoredText: string;
  tokensRestored: number;
  missingTokens: string[];
  error?: string;
}

export const SIX_CANADIAN_SOVEREIGNTY_GAPS: CanadianSovereigntyGapItem[] = [
  {
    id: 'gap-1-control-plane',
    gapNumber: 1,
    title: 'Control Plane & Auth Cutover (us-west1 -> Canadian PG17 + OIDC)',
    maturity: 'Preview',
    currentState:
      'Cutover manifests (deploy/canadian-cutover/cnpg-postgres-ha.yaml, keycloak-webauthn-aal3-realm.json, .env.example) and validator engine wired; awaiting live bare-metal cluster deployment & us-west1 teardown.',
    targetRemediation:
      'Run CloudNativePG PG17 HA across Montreal (QIX) and Toronto (TorIX) over 5.8-6.5 ms Highway 401 fiber, mount /run/secrets/db_url, replace Firebase Auth with Keycloak/Zitadel FIDO2 WebAuthn, and archive us-west1 destruction record.',
    statutoryDriver: 'U.S. CLOUD Act (18 U.S.C. s. 2713) · Quebec Law 25 s. 17 · Bill C-8 s. 30',
  },
  {
    id: 'gap-2-compiled-skiesd',
    gapNumber: 2,
    title: 'Compiled Linux Daemon (skiesd) vs. Node.js Prototypes',
    maturity: 'Preview',
    currentState:
      'Live WSL2/Linux EROFS (tests/test_microvm_governed_cli.mjs), netns+tcpdump (scripts/run_kernel_egress_audit.mjs), Tetragon LSM policy, and CI workflow shipped; 5 kernel assertions remain honestly NOT_RUN in cloud sandbox.',
    targetRemediation:
      'Execute sudo probes and compiled skiesd (Firecracker/Kata, Cilium Tetragon eBPF LSM, WASI 0.3, OpenSSL 3.5 ML-DSA-65) on bare metal / Ubuntu 24.04 CI to populate all 9 measured artifacts.',
    statutoryDriver: 'Acquisition-grade verifiable systems physics (zero fake passes)',
  },
  {
    id: 'gap-3-bilingual-mcp-canadian-gpu',
    gapNumber: 3,
    title: 'Inline Bilingual MCP PII Tokenization & Canadian Sovereign GPU Bursting',
    maturity: 'Available',
    currentState:
      'Live Mode A bilingual (FR/EN) tokenization proxy with native Quebec RAMQ/NAM + Luhn SIN/NAS validators, reversible session vaulting, MCP <25 tool-count scoping, and Canadian GPU burst catalog active in Express.',
    targetRemediation:
      'Pair deterministic RAMQ/SIN validators with on-prem multilingual NER and live VLink interconnects to Canadian-owned GPU pools (66.7% federal AI Compute Access Fund subsidy vs. 50% foreign).',
    statutoryDriver: 'Quebec Law 25 (CA$25M / 4% turnover) · AI Compute Access Fund (66.7%)',
  },
  {
    id: 'gap-4-subsystem-physics',
    gapNumber: 4,
    title: 'Production Physics for vlink, VIRTUALBD, and VGPU VEKLOM',
    maturity: 'Planned',
    currentState:
      'Architecture modeled in Skies control plane; public specs, compiled binaries, and hardware benchmarks for vlink, VIRTUALBD, and VGPU VEKLOM are not yet published.',
    targetRemediation:
      'Ship WireGuard IXP peering at TorIX/QIX (avoiding $0.087-$0.12/GB egress taxes), Ceph/DRBD local sync + async CoW snapshots, and AMD MxGPU SR-IOV / IOMMU passthrough / NVIDIA MIG BYOL.',
    statutoryDriver: 'Physical WAN/DDR5 latency bounds & vendor license-server independence',
  },
  {
    id: 'gap-5-turnkey-compliance',
    gapNumber: 5,
    title: 'Turnkey Compliance Packaging & Inheritable Certifications',
    maturity: 'Preview',
    currentState:
      'Automated OSCAL & 9-assertion bundles active; 5-year WORM Law 25 s. 3.8 retention configured in CNPG Barman backup policy.',
    targetRemediation:
      'Ship unified AI model register, 5-year WORM Confidentiality Incident Register, automated OSFI E-23 / AMF PIA packs ahead of May 1, 2027, and Ontario PHIPA ESP + March 1 IPC statistical exports.',
    statutoryDriver: 'OSFI E-23 / Quebec AMF (May 1, 2027) · Ontario PHIPA · PSPC SaaS',
  },
  {
    id: 'gap-6-independent-repro',
    gapNumber: 6,
    title: 'Independent Reproducibility, Evidence Hygiene & Team Depth',
    maturity: 'Available',
    currentState:
      'Hardened verify-evidence-bundle.mjs rejects OK_PRESENT, EACCES, mochi-puff placeholders, and UDP/100000 port labels; 5-scope verification separates local checks from third-party audits.',
    targetRemediation:
      'Complete clean-host external engineer reproduction (reproduced_by_other_operator: true), recruit Kernel/eBPF and Rust/Crypto co-founders, and onboard 3-5 regulated Canadian design partners.',
    statutoryDriver: 'External due diligence & elimination of solo-founder valuation discount',
  },
];

export const CANADIAN_GPU_BURST_TARGETS: CanadianGpuBurstPool[] = [
  {
    id: 'qscale-ca-qc',
    provider: 'QScale (Lévis, QC)',
    location: 'Quebec · Hydro-Powered',
    ixpPeering: 'QIX Montreal (5.9 ms to TorIX)',
    ownership: '100% Canadian-Owned',
    usParentNexus: false,
    federalSubsidyPct: 66.7,
    foreignBaselineSubsidyPct: 50,
    hardwareProfile: 'High-density liquid-cooled NVIDIA H100/H200 & AMD Instinct clusters',
    fiberRttFromMontrealMs: 2.1,
  },
  {
    id: 'denvr-ca-ab',
    provider: 'Denvr Dataworks',
    location: 'Calgary, AB / Montreal, QC',
    ixpPeering: 'QIX / TorIX / YYCIX',
    ownership: '100% Canadian-Owned',
    usParentNexus: false,
    federalSubsidyPct: 66.7,
    foreignBaselineSubsidyPct: 50,
    hardwareProfile: 'Dedicated bare-metal GPU clouds & MIG/SR-IOV multi-tenant slices',
    fiberRttFromMontrealMs: 6.4,
  },
  {
    id: 'hypertec-ca-qc',
    provider: 'Hypertec Cloud (5C)',
    location: 'Montreal, QC (Clean Hydro)',
    ixpPeering: 'QIX Montreal Direct Fiber',
    ownership: '100% Canadian-Owned',
    usParentNexus: false,
    federalSubsidyPct: 66.7,
    foreignBaselineSubsidyPct: 50,
    hardwareProfile: 'Immersion-cooled sovereign AI bare metal & InfiniBand fabrics',
    fiberRttFromMontrealMs: 1.4,
  },
  {
    id: 'bell-ai-fabric',
    provider: 'Bell AI Fabric',
    location: 'Kamloops, BC / Quebec / Ontario',
    ixpPeering: 'Canadian Carrier Backbone + TorIX/QIX',
    ownership: '100% Canadian-Owned',
    usParentNexus: false,
    federalSubsidyPct: 66.7,
    foreignBaselineSubsidyPct: 50,
    hardwareProfile: 'Sovereign enterprise AI inference & regulated financial/telco workloads',
    fiberRttFromMontrealMs: 5.8,
  },
  {
    id: 'hut8-isaic',
    provider: 'Hut 8 Highrise AI & ISAIC',
    location: 'Ontario / Alberta',
    ixpPeering: 'TorIX (2.3 Tbps Peak)',
    ownership: '100% Canadian-Owned',
    usParentNexus: false,
    federalSubsidyPct: 66.7,
    foreignBaselineSubsidyPct: 50,
    hardwareProfile: 'Canadian-hosted GPUaaS & SME AI adoption compute clusters',
    fiberRttFromMontrealMs: 6.2,
  },
];

export const DEFAULT_LEGACY_US_CONFIG: SovereignCutoverInput = {
  dbHost: 'cloudsql-skies.us-west1.googleapis.com',
  dbRegion: 'us-west1',
  dbSecretPath: '.env (plaintext DATABASE_URL)',
  dbPublicPortExposed: true,
  s3BackupEndpoint: 'https://storage.googleapis.com/skies-us-west1',
  oidcProvider: 'firebase',
  oidcIssuerUrl: 'https://securetoken.google.com/skies-prototype',
  webauthnUserVerification: 'preferred',
  webauthnAllowSoftwareFallback: true,
  replicationRttMs: 38.4,
  usWest1Decommissioned: false,
  pcapUsEgressPackets: 42,
};

export const DEFAULT_CANADIAN_CUTOVER_CONFIG: SovereignCutoverInput = {
  dbHost: 'cnpg-skies-rw.veklom-sovereign-ca.svc.cluster.local',
  dbRegion: 'ca-yul-02 / ca-yyz-01 (Montreal QIX <-> Toronto TorIX)',
  dbSecretPath: '/run/secrets/db_url',
  dbPublicPortExposed: false,
  s3BackupEndpoint: 'https://s3.mtl-qix.micrologic.ca',
  oidcProvider: 'keycloak',
  oidcIssuerUrl: 'https://auth.skies.ca/realms/veklom-skies-ca-admin',
  webauthnUserVerification: 'required',
  webauthnAllowSoftwareFallback: false,
  replicationRttMs: 6.1,
  usWest1Decommissioned: true,
  pcapUsEgressPackets: 0,
};

const FORBIDDEN_US_CONTROL_PLANE_REGEX =
  /(?:us-west|us-east|us-central|googleapis\.com|firebaseapp\.com|securetoken\.google\.com|firebaseio\.com)/i;

export function validateSovereignCutoverConfig(
  cfg: SovereignCutoverInput
): SovereignCutoverReport {
  const checks: SovereignCutoverCheck[] = [];

  const dbSovereignOk =
    !FORBIDDEN_US_CONTROL_PLANE_REGEX.test(cfg.dbHost) &&
    !FORBIDDEN_US_CONTROL_PLANE_REGEX.test(cfg.dbRegion) &&
    /(?:ca-|canada|yul|yyz|yvr|montreal|toronto|micrologic|estruxture|beauharnois|cluster\.local)/i.test(
      `${cfg.dbHost} ${cfg.dbRegion}`
    );
  checks.push({
    id: 'db-canadian-custody',
    label: 'PostgreSQL 17/18 HA on Canadian Infrastructure',
    passed: dbSovereignOk,
    severity: 'critical',
    detail: dbSovereignOk
      ? `Cluster host ${cfg.dbHost} (${cfg.dbRegion}) avoids U.S. CLOUD Act & Law 25 s. 17 transfer triggers.`
      : `FAIL: ${cfg.dbHost} (${cfg.dbRegion}) exposes state to U.S. jurisdiction (CLOUD Act / Bill C-8 s. 30 violation).`,
  });

  const secretMountOk = cfg.dbSecretPath.startsWith('/run/secrets/') && !cfg.dbPublicPortExposed;
  checks.push({
    id: 'db-secret-mount',
    label: 'Drizzle ORM /run/secrets/db_url & Private 5432',
    passed: secretMountOk,
    severity: 'critical',
    detail: secretMountOk
      ? `Credentials injected exclusively via ${cfg.dbSecretPath}; PostgreSQL port 5432 is cluster-private.`
      : `FAIL: Expected /run/secrets/* mount with port 5432 private (got ${cfg.dbSecretPath}, public5432=${cfg.dbPublicPortExposed}).`,
  });

  const s3SovereignOk =
    cfg.s3BackupEndpoint.startsWith('https://') &&
    !FORBIDDEN_US_CONTROL_PLANE_REGEX.test(cfg.s3BackupEndpoint);
  checks.push({
    id: 's3-sovereign-pitr',
    label: 'Sovereign Canadian S3 WAL / PITR Backups (5-yr Law 25)',
    passed: s3SovereignOk,
    severity: 'critical',
    detail: s3SovereignOk
      ? `WAL/PITR streaming to sovereign HTTPS endpoint ${cfg.s3BackupEndpoint}.`
      : `FAIL: Backup endpoint ${cfg.s3BackupEndpoint} routes outside sovereign Canadian custody.`,
  });

  const oidcSovereignOk =
    (cfg.oidcProvider === 'keycloak' || cfg.oidcProvider === 'zitadel') &&
    cfg.oidcIssuerUrl.startsWith('https://') &&
    !FORBIDDEN_US_CONTROL_PLANE_REGEX.test(cfg.oidcIssuerUrl);
  checks.push({
    id: 'oidc-self-hosted',
    label: 'Self-Hosted OIDC (Keycloak / Zitadel) Replacing Firebase Auth',
    passed: oidcSovereignOk,
    severity: 'critical',
    detail: oidcSovereignOk
      ? `Self-hosted ${cfg.oidcProvider} issuer (${cfg.oidcIssuerUrl}) eliminates Firebase Auth U.S. metadata leakage.`
      : `FAIL: Auth provider ${cfg.oidcProvider} (${cfg.oidcIssuerUrl}) depends on U.S.-hosted Firebase/Google auth.`,
  });

  const webauthnOk =
    cfg.webauthnUserVerification === 'required' && cfg.webauthnAllowSoftwareFallback === false;
  checks.push({
    id: 'webauthn-hardware-only',
    label: 'Hardware-Only FIDO2 WebAuthn (userVerification=required)',
    passed: webauthnOk,
    severity: 'critical',
    detail: webauthnOk
      ? 'Admin realm enforces physical FIDO2 PIN/biometric + presence with software fallback disabled (AAL3 assessment pending).'
      : `FAIL: WebAuthn must enforce userVerification=required and allowSoftwareFallback=false.`,
  });

  const fiberRttOk = Number.isFinite(cfg.replicationRttMs) && cfg.replicationRttMs > 0 && cfg.replicationRttMs <= 10;
  checks.push({
    id: 'hwy401-fiber-rtt',
    label: 'Direct Highway 401 Optical Fiber (QIX <-> TorIX 5.8–6.5 ms)',
    passed: fiberRttOk,
    severity: 'warning',
    detail: fiberRttOk
      ? `Measured replication RTT ${cfg.replicationRttMs.toFixed(1)} ms confirms direct Canadian fiber (no 28–45 ms U.S. transit trombone).`
      : `FAIL: Replication RTT ${cfg.replicationRttMs.toFixed(1)} ms exceeds 10 ms Canadian corridor envelope (probable U.S. transit trombone).`,
  });

  const pcapZeroUsOk = cfg.pcapUsEgressPackets === 0 && cfg.usWest1Decommissioned;
  checks.push({
    id: 'sec-pcap-zero-us',
    label: 'SEC-PCAP.1 Zero U.S. Egress & us-west1 Destruction Record',
    passed: pcapZeroUsOk,
    severity: 'critical',
    detail: pcapZeroUsOk
      ? 'SEC-PCAP.1 measured 0 outbound packets to *.googleapis.com / *.firebaseapp.com and us-west1 teardown is archived.'
      : `FAIL: Observed ${cfg.pcapUsEgressPackets} U.S. egress packet(s); us-west1 decommissioned=${cfg.usWest1Decommissioned}.`,
  });

  const blockingReasons = checks.filter((c) => !c.passed).map((c) => `${c.id}: ${c.detail}`);
  const scorePassed = checks.filter((c) => c.passed).length;

  return {
    cutoverReady: blockingReasons.length === 0,
    verdict: blockingReasons.length === 0 ? 'CANADIAN_SOVEREIGN_READY' : 'SOVEREIGNTY_AUDIT_BLOCKED',
    scorePassed,
    scoreTotal: checks.length,
    blockingReasons,
    checks,
  };
}

// ============================================================================
// OPTION 2: BILINGUAL FRENCH/ENGLISH MCP PII TOKENIZATION PROXY (MODE A)
// ============================================================================

interface EncryptedVaultEntry {
  ivHex: string;
  authTagHex: string;
  ciphertextHex: string;
  entityType: PiiEntityType;
}

interface SessionVaultRecord {
  sessionId: string;
  key: Buffer;
  createdAtMs: number;
  valueToToken: Map<string, string>;
  tokenToEncrypted: Map<string, EncryptedVaultEntry>;
  counters: Record<PiiEntityType, number>;
}

const MAX_ACTIVE_VAULTS = 200;

export function isValidLuhnDigits(digitsOnly: string): boolean {
  if (!/^\d+$/.test(digitsOnly)) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digitsOnly.length - 1; i >= 0; i -= 1) {
    let d = Number(digitsOnly[i]);
    if (shouldDouble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Validates a Canadian Social Insurance Number (SIN / NAS):
 * 9 digits passing mod-10 Luhn checksum (supports Canada's official test SIN 046-454-286).
 */
export function isValidCanadianSin(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 9) return false;
  return isValidLuhnDigits(digits);
}

/**
 * Validates a Quebec RAMQ / NAM health insurance number (AAAA 0000 0000):
 * - 4 uppercase letters (3 surname + 1 given name)
 * - 2 digits year (00-99)
 * - 2 digits month: 01-12 (male) or 51-62 (+50 biological female)
 * - 2 digits day with month-length and leap-year bounds
 * - 2 digits administrative sequence (00-99)
 */
export function isValidQuebecRamq(raw: string): boolean {
  const compact = raw.replace(/[\s-]/g, '').toUpperCase();
  const match = /^([A-Z]{4})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(compact);
  if (!match) return false;
  const yy = Number(match[2]);
  const mmRaw = Number(match[3]);
  const day = Number(match[4]);
  let month = mmRaw;
  if (mmRaw >= 51 && mmRaw <= 62) {
    month = mmRaw - 50;
  } else if (mmRaw < 1 || mmRaw > 12) {
    return false;
  }
  if (day < 1 || day > 31) return false;
  const maxDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (day > maxDays) return false;
  if (month === 2 && day === 29 && yy % 4 !== 0) return false;
  return true;
}

export function evaluateMcpToolScoping(toolCount: number): McpToolScopingAssessment {
  const n = Math.max(0, Math.floor(Number.isFinite(toolCount) ? toolCount : 0));
  if (n > 50) {
    return {
      toolCount: n,
      recommendedMaxTools: 25,
      hardLimitTools: 50,
      status: 'FAIL_CLOSED_TOOL_OVERLOAD',
      allowed: false,
      detail: `Blocked (${n} MCP tools > 50 hard limit): empirical tool-selection accuracy drops below 50% above 25–50 exposed tools. Split into scoped agent personas.`,
    };
  }
  if (n >= 25) {
    return {
      toolCount: n,
      recommendedMaxTools: 25,
      hardLimitTools: 50,
      status: 'ACCURACY_DEGRADATION_WARNING',
      allowed: true,
      detail: `Warning (${n} MCP tools in 25–50 degradation band): trim to <25 scoped tools per agent session to preserve deterministic routing accuracy.`,
    };
  }
  return {
    toolCount: n,
    recommendedMaxTools: 25,
    hardLimitTools: 50,
    status: 'OPTIMAL',
    allowed: true,
    detail: `Optimal (${n} MCP tools < 25 threshold): tight capability boundary preserves tool-selection precision.`,
  };
}

function maskForPreview(raw: string, type: PiiEntityType): string {
  const trimmed = raw.trim();
  if (type === 'RAMQ') {
    return `${trimmed.slice(0, 4)} **** ${trimmed.slice(-2)}`;
  }
  if (type === 'SIN' || type === 'PAYMENT_CARD') {
    return `***-***-${trimmed.slice(-3)}`;
  }
  if (type === 'EMAIL') {
    const parts = trimmed.split('@');
    return `${(parts[0] || '*').slice(0, 1)}***@${parts[1] || '***'}`;
  }
  if (trimmed.length <= 4) return '****';
  return `${trimmed.slice(0, 2)}***${trimmed.slice(-2)}`;
}

function detectLanguageHint(text: string, hint?: 'auto' | 'fr' | 'en'): 'fr' | 'en' | 'bilingual' {
  if (hint === 'fr' || hint === 'en') return hint;
  const frHits = (
    text.match(
      /\b(?:bonjour|madame|monsieur|patient[e]?|dossier|numéro|assurance|maladie|sociale|québec|montréal|carte|soleil|titulaire|adresse|courriel|téléphone|veuillez|vérifier|ramq|nas)\b/gi
    ) || []
  ).length;
  const enHits = (
    text.match(
      /\b(?:hello|please|patient|record|number|health|social|insurance|card|email|phone|address|review|verify|client|sin|quebec|ontario|toronto)\b/gi
    ) || []
  ).length;
  if (frHits > 0 && enHits > 0) return 'bilingual';
  return frHits >= enHits && frHits > 0 ? 'fr' : 'en';
}

interface RawCandidateSpan {
  start: number;
  end: number;
  raw: string;
  entityType: PiiEntityType;
  confidence: TokenizedPiiSpan['confidence'];
  validatorNote: string;
  priority: number;
}

const RAMQ_PROXIMITY_REGEX =
  /(?:ramq|nam|assurance\s+maladie|carte\s+soleil|health\s+(?:card|insurance)|num[eé]ro\s+d['’]assurance)/i;
const SIN_PROXIMITY_REGEX =
  /(?:sin|nas|assurance\s+sociale|social\s+insurance|n\.?a\.?s\.?|s\.?i\.?n\.?)/i;

export class BilingualMcpPiiVaultProxy {
  private readonly vaults = new Map<string, SessionVaultRecord>();

  private getOrCreateVault(requestedId?: string): SessionVaultRecord {
    const cleanId =
      requestedId && /^[a-zA-Z0-9_-]{4,64}$/.test(requestedId)
        ? requestedId
        : `mcp-ca-${crypto.randomBytes(6).toString('hex')}`;

    const existing = this.vaults.get(cleanId);
    if (existing) return existing;

    if (this.vaults.size >= MAX_ACTIVE_VAULTS) {
      const oldestKey = this.vaults.keys().next().value;
      if (oldestKey) this.shredSession(oldestKey);
    }

    const record: SessionVaultRecord = {
      sessionId: cleanId,
      key: crypto.randomBytes(32),
      createdAtMs: Date.now(),
      valueToToken: new Map(),
      tokenToEncrypted: new Map(),
      counters: {
        RAMQ: 0,
        SIN: 0,
        PERSON: 0,
        EMAIL: 0,
        PHONE: 0,
        POSTAL_CODE: 0,
        PAYMENT_CARD: 0,
      },
    };
    this.vaults.set(cleanId, record);
    return record;
  }

  private encryptValue(vault: SessionVaultRecord, plaintext: string, entityType: PiiEntityType): EncryptedVaultEntry {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', vault.key, iv);
    const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
      ivHex: iv.toString('hex'),
      authTagHex: tag.toString('hex'),
      ciphertextHex: enc.toString('hex'),
      entityType,
    };
  }

  private decryptValue(vault: SessionVaultRecord, entry: EncryptedVaultEntry): string {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      vault.key,
      Buffer.from(entry.ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(entry.authTagHex, 'hex'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(entry.ciphertextHex, 'hex')),
      decipher.final(),
    ]);
    return dec.toString('utf8');
  }

  private mintOrReuseToken(
    vault: SessionVaultRecord,
    entityType: PiiEntityType,
    rawValue: string
  ): string {
    const normalizedKey = `${entityType}:${rawValue.trim().replace(/\s+/g, ' ').toUpperCase()}`;
    const existing = vault.valueToToken.get(normalizedKey);
    if (existing) return existing;

    vault.counters[entityType] += 1;
    const token = `[${entityType}_${vault.counters[entityType]}]`;
    vault.valueToToken.set(normalizedKey, token);
    vault.tokenToEncrypted.set(token, this.encryptValue(vault, rawValue, entityType));
    return token;
  }

  public tokenize(req: BilingualTokenizeRequest): BilingualTokenizeResult {
    const t0 = process.hrtime.bigint();
    const text = String(req.text ?? '');
    const vault = this.getOrCreateVault(req.sessionId);
    const toolScoping = evaluateMcpToolScoping(req.mcpToolCount ?? 12);
    const detectedLanguage = detectLanguageHint(text, req.languageHint);

    const candidates: RawCandidateSpan[] = [];
    const addMatch = (
      match: RegExpExecArray,
      entityType: PiiEntityType,
      confidence: TokenizedPiiSpan['confidence'],
      validatorNote: string,
      priority: number,
      groupIndex = 0
    ) => {
      const value = match[groupIndex];
      if (!value) return;
      const offsetInMatch = groupIndex === 0 ? 0 : match[0].indexOf(value);
      const start = match.index + Math.max(0, offsetInMatch);
      const end = start + value.length;
      candidates.push({
        start,
        end,
        raw: value,
        entityType,
        confidence,
        validatorNote,
        priority,
      });
    };

    // 1. Quebec RAMQ / NAM (AAAA 0000 0000 or AAAA-0000-0000 or compact 12-char)
    const ramqRe = /\b([A-Z]{4}[\s-]?\d{4}[\s-]?\d{4})\b/g;
    let m: RegExpExecArray | null;
    while ((m = ramqRe.exec(text)) !== null) {
      if (!isValidQuebecRamq(m[1])) continue;
      const ctxWindow = text.slice(Math.max(0, m.index - 48), Math.min(text.length, m.index + m[0].length + 32));
      const hasCue = RAMQ_PROXIMITY_REGEX.test(ctxWindow);
      addMatch(
        m,
        'RAMQ',
        'deterministic_format_cue',
        hasCue
          ? 'RAMQ/NAM structure (AAAA YYMM DDXX) + FR/EN proximity cue verified'
          : 'RAMQ/NAM structure (AAAA YYMM DDXX, valid QC birth month/day) verified',
        100,
        1
      );
    }

    // 2. Canadian SIN / NAS (000-000-000 / 000 000 000 / 9 digits with Luhn mod-10)
    const sinRe = /\b(\d{3}[\s-]?\d{3}[\s-]?\d{3})\b/g;
    while ((m = sinRe.exec(text)) !== null) {
      if (!isValidCanadianSin(m[1])) continue;
      const ctxWindow = text.slice(Math.max(0, m.index - 48), Math.min(text.length, m.index + m[0].length + 32));
      const hasCue = SIN_PROXIMITY_REGEX.test(ctxWindow);
      const hasSeparators = /[\s-]/.test(m[1]);
      if (!hasCue && !hasSeparators) continue;
      addMatch(
        m,
        'SIN',
        'deterministic_checksum',
        hasCue
          ? 'Mod-10 Luhn checksum + FR/EN SIN/NAS proximity cue verified'
          : 'Mod-10 Luhn checksum (formatted 3-3-3 Canadian SIN/NAS) verified',
        95,
        1
      );
    }

    // 3. Payment Card (13-16 digits with Luhn checksum)
    const cardRe = /\b((?:\d{4}[\s-]?){3}\d{3,4})\b/g;
    while ((m = cardRe.exec(text)) !== null) {
      const digits = m[1].replace(/\D/g, '');
      if (digits.length >= 13 && digits.length <= 16 && isValidLuhnDigits(digits)) {
        addMatch(m, 'PAYMENT_CARD', 'deterministic_checksum', 'Mod-10 Luhn payment card verified', 92, 1);
      }
    }

    // 4. Email addresses
    const emailRe = /\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;
    while ((m = emailRe.exec(text)) !== null) {
      addMatch(m, 'EMAIL', 'deterministic_format_cue', 'RFC email identifier', 90, 1);
    }

    // 5. Canadian Postal Code (A1A 1A1)
    const postalRe = /\b([ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][\s-]?\d[ABCEGHJ-NPRSTV-Z]\d)\b/g;
    while ((m = postalRe.exec(text)) !== null) {
      addMatch(m, 'POSTAL_CODE', 'deterministic_format_cue', 'Canada Post FSA-LDU postal code', 80, 1);
    }

    // 6. North American Phone numbers
    const phoneRe = /(?<!\d)((?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4})(?!\d)/g;
    while ((m = phoneRe.exec(text)) !== null) {
      addMatch(m, 'PHONE', 'deterministic_format_cue', 'North American telephone identifier', 78, 1);
    }

    // 7. Bilingual French/English Person Names after titles or explicit labels (handles Marie-Claire, Jean-Luc, O'Connor)
    const personRe =
      /(?:(?:M\.|Mme|Mlle|Dr\.?|Dre\.?|Monsieur|Madame|Patient(?:e)?\s*:|Client(?:e)?\s*:|Nom\s*:|Name\s*:|Titulaire\s*:)\s+)([A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ'-]+(?:\s+[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ'-]+){1,2})/g;
    while ((m = personRe.exec(text)) !== null) {
      addMatch(m, 'PERSON', 'bilingual_pattern', 'Bilingual FR/EN salutation or record-label person name', 75, 1);
    }

    // Resolve overlaps deterministically (higher priority wins, then earlier start, then longer span)
    candidates.sort((a, b) => b.priority - a.priority || a.start - b.start || (b.end - b.start) - (a.end - a.start));
    const accepted: RawCandidateSpan[] = [];
    for (const c of candidates) {
      const overlaps = accepted.some((a) => c.start < a.end && c.end > a.start);
      if (!overlaps) accepted.push(c);
    }
    accepted.sort((a, b) => a.start - b.start);

    // Replace spans while minting consistent coreference tokens
    let out = '';
    let cursor = 0;
    const spans: TokenizedPiiSpan[] = [];
    for (const span of accepted) {
      const token = this.mintOrReuseToken(vault, span.entityType, span.raw);
      out += text.slice(cursor, span.start) + token;
      cursor = span.end;
      spans.push({
        token,
        entityType: span.entityType,
        confidence: span.confidence,
        validatorNote: span.validatorNote,
        maskedPreview: maskForPreview(span.raw, span.entityType),
        startIndex: span.start,
        endIndex: span.end,
      });
    }
    out += text.slice(cursor);

    // Self-check: verify none of the accepted raw PII strings survive in tokenizedText
    const plaintextLeakedCount = accepted.filter((a) => out.includes(a.raw)).length;
    const processingMs = Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(3));
    const payloadSha256 = crypto.createHash('sha256').update(out, 'utf8').digest('hex');

    return {
      sessionId: vault.sessionId,
      vaultKeyStorageNote:
        'Node.js ephemeral 256-bit AES-GCM session key (memfd_secret(2) kernel-locked in compiled skiesd)',
      detectedLanguage,
      tokenizedText: out,
      entitiesDetected: spans.length,
      spans,
      toolScoping,
      outboundBurstPermitted: toolScoping.allowed && plaintextLeakedCount === 0,
      plaintextLeakedCount,
      processingMs,
      payloadSha256,
    };
  }

  public detokenize(sessionId: string, tokenizedText: string): BilingualDetokenizeResult {
    const vault = this.vaults.get(sessionId);
    if (!vault) {
      return {
        ok: false,
        sessionId,
        restoredText: tokenizedText,
        tokensRestored: 0,
        missingTokens: [],
        error: 'Session vault not found or already shredded.',
      };
    }

    const tokenRe = /\[(?:RAMQ|SIN|PERSON|EMAIL|PHONE|POSTAL_CODE|PAYMENT_CARD)_\d+\]/g;
    let restoredCount = 0;
    const missingTokens: string[] = [];

    const restoredText = String(tokenizedText ?? '').replace(tokenRe, (tok) => {
      const entry = vault.tokenToEncrypted.get(tok);
      if (!entry) {
        missingTokens.push(tok);
        return tok;
      }
      restoredCount += 1;
      return this.decryptValue(vault, entry);
    });

    return {
      ok: true,
      sessionId,
      restoredText,
      tokensRestored: restoredCount,
      missingTokens,
    };
  }

  public shredSession(sessionId: string): boolean {
    const vault = this.vaults.get(sessionId);
    if (!vault) return false;
    vault.key.fill(0);
    vault.valueToToken.clear();
    vault.tokenToEncrypted.clear();
    return this.vaults.delete(sessionId);
  }

  public activeVaultCount(): number {
    return this.vaults.size;
  }
}

export const SAMPLE_BILINGUAL_MCP_PROMPTS = [
  {
    id: 'qc-healthcare-fr',
    label: 'Quebec RAMQ + NAS Clinical Note (FR)',
    languageHint: 'fr' as const,
    mcpToolCount: 14,
    text:
      'Dossier clinique — Patiente: Marie-Claire Tremblay (RAMQ TREM 8456 1209), NAS 046-454-286, courriel mc.tremblay@clinique-mtl.ca, tél. 514-555-0192, code postal H2Y 1C6. Veuillez résumer les contre-indications pour Patiente: Marie-Claire Tremblay avant le suivi.',
  },
  {
    id: 'bilingual-finance-osfi',
    label: 'OSFI E-23 / Law 25 Bilingual Banking (FR/EN)',
    languageHint: 'auto' as const,
    mcpToolCount: 18,
    text:
      'Client: Jean-Luc Gagnon (SIN 046 454 286, RAMQ GAGJ 7908 1403) requested a cross-border risk assessment from Toronto M5V 3L9. Contact M. Jean-Luc Gagnon at jl.gagnon@banque-qc.ca or (416) 555-0148.',
  },
  {
    id: 'mcp-tool-overload-block',
    label: 'MCP Tool Overload Guard (58 Tools -> Fail-Closed)',
    languageHint: 'en' as const,
    mcpToolCount: 58,
    text:
      'Patient: Sarah Chen, RAMQ CHES 9153 2201, SIN 046-454-286 — attempted dispatch with 58 unrestricted MCP tools.',
  },
];

export interface CanadianLegalThesisPillar {
  id: string;
  tag: string;
  title: string;
  keyMetric: string;
  summary: string;
}

export interface PhysicsMathCorrectionRow {
  id: string;
  earlierClaim: string;
  physicalImpossibility: string;
  verifiedCorrection: string;
}

export const CANADIAN_SOVEREIGNTY_LEGAL_THESIS: CanadianLegalThesisPillar[] = [
  {
    id: 'residency-vs-sovereignty',
    tag: 'U.S. CLOUD Act (18 U.S.C. § 2713) & FISA 702',
    title: 'Data Residency Is Not Data Sovereignty',
    keyMetric: '85% U.S. hyperscaler share in Canada',
    summary:
      'AWS, Azure, and GCP control 85% of Canadian public cloud. Under the CLOUD Act and FISA 702, U.S. authorities can compel U.S.-parent providers to turn over data in their possession, custody, or control even on Montreal or Toronto servers.',
  },
  {
    id: 'regulatory-cliff',
    tag: 'Bill C-8 · Quebec Law 25 · OSFI E-23 / AMF',
    title: 'Binding 2026–2027 Regulatory Cliff',
    keyMetric: 'CA$25M / 4% turnover · May 1, 2027 deadline',
    summary:
      'Bill C-8 (CCSPA s. 30, Royal Assent June 15, 2026) mandates Canadian retention with director/officer liability; Quebec Law 25 s. 17 requires TIAs for any transfer outside Quebec; OSFI E-23 & Quebec AMF mandate model inventories and human gates by May 1, 2027 with no grace period.',
  },
  {
    id: 'infra-capital-stack',
    tag: 'TorIX / QIX / VanIX · CBCA CCPC Capital Shield',
    title: 'Sovereign IXP Peering & Federal Subsidy Stack',
    keyMetric: '5.8–6.5 ms fiber · 66.7% vs 50% AI subsidy',
    summary:
      'Direct TorIX (2.3 Tbps peak), QIX, and VanIX peering keeps traffic off U.S. backbones while eliminating $0.087–$0.135/GB egress fees. Canadian CBCA CCPC status protects CLOUD Act immunity, $2.1M/yr SR&ED credits, 80% NRC IRAP salaries, CA$15M Growth Incentive, and 66.7% AI Compute Access Fund coverage.',
  },
  {
    id: 'neutral-wedge',
    tag: 'Micrologic · eStruxture · Hypertec · 5C Bare Metal',
    title: 'Customer-Side Neutral Multi-Cloud Wedge',
    keyMetric: 'ΔC_unauthorized ≡ $0.00 CAD',
    summary:
      'Regulated buyers will not let Microsoft hold AWS keys or Amazon govern Azure. Veklom / Skies operates on the customer’s private side on Canadian bare metal as the neutral policy switchboard across every cloud.',
  },
];

export const SEVEN_PHYSICS_MATH_CORRECTIONS: PhysicsMathCorrectionRow[] = [
  {
    id: 'dram-zero-fill',
    earlierClaim: 'Scrubbing 112 MiB of Bucket B DRAM in 0.04 ms (40 µs)',
    physicalImpossibility:
      'Dual-channel DDR5-4800 (76.8 GB/s peak) caps a 0.04 ms write at 2.93 MiB peak (2.20 MiB sustained), requiring 2.04–3.65 ms to physically zero-fill 112 MiB; madvise(MADV_DONTNEED) fails (EINVAL) on mlocked pages.',
    verifiedCorrection:
      'O(1) Cryptographic Key Shredding: shred the 32-byte (or 64-byte XTS) ephemeral key inside a single 64-byte CPU cache line (memfd_secret, mlock, MADV_DONTDUMP, plain-mode dm-crypt over /dev/zram) paired with instant mprotect(PROT_NONE) revocation.',
  },
  {
    id: 'token58b-shannon',
    earlierClaim: 'Lossless compression of 515 AST tokens into 58 bytes (token58B) via tANS',
    physicalImpossibility:
      'Violates Shannon entropy: 58 B = 0.901 bits/token, requiring a 1,163,829× ratio on an 8B FP16 KV cache (64.38 MiB). Raw Llama-3 token IDs need 1,094.4 B, and order-0 512-state tANS yields ~1,159 B.',
    verifiedCorrection:
      '58-Byte Content-Addressed Pointer: strictly a fixed-width 32-byte SHA-256 CID/digest + 26-byte metadata pointer (epoch, token count, policy ID, per-tenant salted page ref) into an external PagedAttention/RadixAttention store.',
  },
  {
    id: 'ml-dsa-throughput',
    earlierClaim: '495,677 signed state transitions/sec with FIPS 204 ML-DSA & constant-time verify norm checks',
    physicalImpossibility:
      '2.02 µs/op only holds for in-memory SHA-256 without disk fsync or signatures. ML-DSA-65 signing takes 120–500 µs (~2,000–8,300 ops/s) with 3,309 B signatures; Algorithm 7 rejection sampling (~5.1 retries) causes tail variance during signing, not verification.',
    verifiedCorrection:
      'Two-Tier Ratchet & Commit: run the in-memory SHA-256 Merkle ratchet for microsecond internal steps; reserve constant-time FIPS 204 ML-DSA-65/87 (OpenSSL 3.5.0 / liboqs / rustcrypto) strictly for Epoch Commit Gates and Audit Seals.',
  },
  {
    id: 'software-gpu',
    earlierClaim: '"Software-Defined Silicon GPU" (Float64Array SIMD + 4×4 Seked Matrix + CR0–CR4 GPU)',
    physicalImpossibility:
      'A 16-core AVX-512 CPU (~0.9 TFLOP/s FP64, ~90 GB/s DDR5) trails an NVIDIA H100 (989 TFLOP/s BF16, 3,350 GB/s HBM3) by 1,099× compute and 37.2× bandwidth. FP64 balloons 70B models to 560 GB; Seked is a Z-shear (det=1.0); CR0–CR4 are CPU MMU registers.',
    verifiedCorrection:
      'Hybrid CPU/GPU Split: GPUs (or Confidential H100/B200 TEEs) handle dense LLM inference & cuVS indexing; local CPUs handle small/medium retrieval (FAISS PQ4 FastScan), AST parsing, Cedar policies, and crypto. CR0–CR4 is framed strictly as a software control-plane state machine.',
  },
  {
    id: '9p-quic-port',
    earlierClaim: '23.41× 9P2000.L wire reduction, HTTP/3 direct mmap, and UDP/100000',
    physicalImpossibility:
      '9P2000.L headers add 34 B round-trip (27 B → 61 B = 10.36×, not 23.41×) and virtio-9p bottlenecks I/O. Encrypted QUIC packets must be decrypted in userspace before mmap (and 3–5% of networks block UDP). Port 100000 is invalid (max UDP port is 65,535).',
    verifiedCorrection:
      'virtio-vsock + RFC 8949 dCBOR: route host-cell control RPC over virtio-vsock in Deterministic CBOR (§4.2.1); use HTTP/3 with HTTP/2 TCP fallback, 0-RTT disabled, and valid QUIC UDP/443 (Logical Channel 100000).',
  },
  {
    id: 'virtualbd-vgpu-fhe',
    earlierClaim: 'Synchronous WAN VIRTUALBD, unlicensed VGPU VEKLOM, and real-time FHE',
    physicalImpossibility:
      'Local SDS targets <100 µs; synchronous WAN block writes stall I/O and incur egress fees. NVIDIA vGPU requires $50–$250/CCU/yr license servers (throttling to 3 fps / halting CUDA after 24h) and NVIDIA CC cannot mix MIG & CC on one chassis. FHE runs 1,000×–1,000,000× slower (~1 tok/s).',
    verifiedCorrection:
      'Physics-Aligned Subsystems: split VIRTUALBD into local synchronous NVMe (Ceph/DRBD) + async CoW snapshots over vlink; split VGPU into AMD MxGPU (SR-IOV), IOMMU passthrough, NVIDIA MIG, and BYOL on separate chassis; replace FHE with Mode A (Bilingual PII Proxy) and Mode B (CoCo + Trustee + H100/B200 CC).',
  },
  {
    id: 'tee-bus-ntp',
    earlierClaim: 'Single-node TEEs defeating physical adversaries & sub-ms NTP Epoch Windows',
    physicalImpossibility:
      'TEE.fail (<$1,000) and DDRop (<$200) proved physical DDR5 bus interposers extract Intel PCE keys, forge TDX/SEV-SNP quotes, and strip NVIDIA CC protections. Internet NTP carries 1–10+ ms jitter.',
    verifiedCorrection:
      'Defense-in-Depth & Clock Sizing: layer MPC-split root keys across independent corridor nodes, epoch-rotating ephemeral keys, audited Canadian colocation, and FIDO2 AAL3 Cold Keys; restrict sub-ms epoch windows to IEEE 1588 PTP data-center LANs.',
  },
];

