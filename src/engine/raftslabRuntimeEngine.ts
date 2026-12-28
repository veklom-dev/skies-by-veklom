/**
 * RaftSlab Deterministic Compatibility, Bus State Machine, Governor & Pillar Catalog Engine
 *
 * Browser-safe & Node-safe pure TypeScript (zero `node:*` imports, zero `seedCommunity.ts` mock data).
 * Ported from `raftslab/src/engine/{busStateMachine,compatibility,governor,pillars}.ts`.
 */

// ---------------------------------------------------------------------------
// 1. Pillar Capability Catalog (Dynamic Live Counters — Zero Mock Seed Data)
// ---------------------------------------------------------------------------
export type PillarId = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6' | 'P7' | 'P8';

export interface PillarSpec {
  id: PillarId;
  shortName: string;
  name: string;
  domainTag: string;
  colorHex: string;
  colorRgb: [number, number, number];
  borderClass: string;
  textClass: string;
  description: string;
  deliverable: string;
  gateRule: string;
  activeBuilders: number;
  sealedArtifacts: number;
  monthlyVolumeCad: number;
}

export const PILLARS: PillarSpec[] = [
  {
    id: 'P1',
    shortName: 'MCP Infra',
    name: 'Agentic Infra & MCP',
    domainTag: 'Data-Bus Cyan',
    colorHex: '#00D8F0',
    colorRgb: [0.0, 0.847, 0.941],
    borderClass: 'border-[#00D8F0]',
    textClass: 'text-[#00D8F0]',
    description: 'Stateless MCP gateways, persisted GraphQL bridges, and live agent transport routing.',
    deliverable: 'Hardened StreamableHTTP MCP servers & Biscuit-attenuated connectors',
    gateRule: 'OWASP MCP Top 10 fuzzing · SHA-256 tool-schema pinning · SLSA v1.2',
    activeBuilders: 0,
    sealedArtifacts: 0,
    monthlyVolumeCad: 0,
  },
  {
    id: 'P2',
    shortName: 'Compliance',
    name: 'Compliance & Trust',
    domainTag: 'System-Control Magenta',
    colorHex: '#E03CC0',
    colorRgb: [0.878, 0.235, 0.753],
    borderClass: 'border-[#E03CC0]',
    textClass: 'text-[#E03CC0]',
    description: 'Policy gates, NIST OSCAL v1.2.2 bundles, SPDX 3.0.1 AI-BOMs, and Quebec Law 25 PII redactors.',
    deliverable: 'Machine-readable OSCAL Component Definitions & Law 25 redaction gates',
    gateRule: 'OSCAL validation · EN/FR Law 25 compliance · Zero unredacted egress',
    activeBuilders: 0,
    sealedArtifacts: 0,
    monthlyVolumeCad: 0,
  },
  {
    id: 'P3',
    shortName: 'Cyber Defense',
    name: 'Cyber Resilience',
    domainTag: 'Silicon-Die Violet',
    colorHex: '#8E24AA',
    colorRgb: [0.557, 0.141, 0.667],
    borderClass: 'border-[#8E24AA]',
    textClass: 'text-[#C77DFF]',
    description: 'Sandboxed defense probes, per-principal velocity rate-limiters, honeytoken tripwires, and CaMeL guards.',
    deliverable: 'AOF/ARTEX deception meshes, canary traps & RoE-scoped CVE replay harnesses',
    gateRule: 'Signed RoE certificate · Read-only triage verification',
    activeBuilders: 0,
    sealedArtifacts: 0,
    monthlyVolumeCad: 0,
  },
  {
    id: 'P4',
    shortName: 'Industrial',
    name: 'Industrial & Workflows',
    domainTag: 'Interconnect Copper',
    colorHex: '#C47B2B',
    colorRgb: [0.769, 0.482, 0.169],
    borderClass: 'border-[#C47B2B]',
    textClass: 'text-[#E59D4D]',
    description: 'Deterministic ERP connectors, PO/invoice reconciliation orchestrators, and supply-chain system buses.',
    deliverable: 'Cross-system ERP pipelines & human-in-the-loop approval orchestrators',
    gateRule: 'Synthetic ERP replay benchmarks · Deterministic fallback & latency ceilings',
    activeBuilders: 0,
    sealedArtifacts: 0,
    monthlyVolumeCad: 0,
  },
  {
    id: 'P5',
    shortName: 'Privacy Vault',
    name: 'Healthcare & Privacy',
    domainTag: 'Hardware-Pin Emerald',
    colorHex: '#34C759',
    colorRgb: [0.204, 0.78, 0.349],
    borderClass: 'border-[#34C759]',
    textClass: 'text-[#34C759]',
    description: 'Zero-retention local/BYOC vaults, clinical intake de-identification, and strict sovereign isolation boundaries.',
    deliverable: 'Local-first clinical intake & zero-egress PHI boundary adapters',
    gateRule: 'Synthetic-only datasets · Automated PHI leakage fuzzing · Sovereign residency',
    activeBuilders: 0,
    sealedArtifacts: 0,
    monthlyVolumeCad: 0,
  },
  {
    id: 'P6',
    shortName: 'Eval & Proof',
    name: 'AI Eval & Provenance',
    domainTag: 'Cache Gold',
    colorHex: '#E6D35C',
    colorRgb: [0.902, 0.827, 0.361],
    borderClass: 'border-[#E6D35C]',
    textClass: 'text-[#E6D35C]',
    description: 'Reproducible TokenOps cost-per-outcome benchmarks, git-ai line attribution, and Merkle-CRDT verification caches.',
    deliverable: 'Multi-model routing scorecards, git-ai receipts & experiment logs',
    gateRule: 'Deterministic seed replay across independent runner nodes',
    activeBuilders: 0,
    sealedArtifacts: 0,
    monthlyVolumeCad: 0,
  },
  {
    id: 'P7',
    shortName: 'Investor Desk',
    name: 'Investor & Venture Desk',
    domainTag: 'Signal Ice Platinum',
    colorHex: '#96F0FF',
    colorRgb: [0.588, 0.941, 1.0],
    borderClass: 'border-[#96F0FF]',
    textClass: 'text-[#96F0FF]',
    description: 'Live verification rooms and request-for-build briefs backed by verified schematic proofs.',
    deliverable: 'Live verified pitch demos & Request-for-Build briefs',
    gateRule: 'All prototypes must pass deterministic verification before review',
    activeBuilders: 0,
    sealedArtifacts: 0,
    monthlyVolumeCad: 0,
  },
  {
    id: 'P8',
    shortName: 'Commons',
    name: 'Community Commons & Governance',
    domainTag: 'Commons Cream',
    colorHex: '#EFEAD8',
    colorRgb: [0.937, 0.918, 0.847],
    borderClass: 'border-[#EFEAD8]',
    textClass: 'text-[#EFEAD8]',
    description: 'Deterministic governance proposals and verifiable public ledger releases.',
    deliverable: 'Signed governance ballots & release ledger',
    gateRule: '1 signed identity = 1 vote · Zero self-farming · Transparent public ledger',
    activeBuilders: 0,
    sealedArtifacts: 0,
    monthlyVolumeCad: 0,
  },
];

export const PILLAR_MAP: Record<PillarId, PillarSpec> = PILLARS.reduce(
  (acc, pillar) => {
    acc[pillar.id] = pillar;
    return acc;
  },
  {} as Record<PillarId, PillarSpec>
);

// ---------------------------------------------------------------------------
// 2. Bus Telemetry State Machine
// ---------------------------------------------------------------------------
export type BusSignalState =
  | 'BLUEPRINT'
  | 'PENDING'
  | 'VERIFIED'
  | 'FALSIFIED_SAFE'
  | 'SEALED_GOLD'
  | 'FAULT';

export type BusTelemetryEvent =
  | { type: 'WIRE_SNAPPED' }
  | { type: 'WORKER_COMPILE_START'; jobId: string }
  | { type: 'SCHEMA_COMPATIBLE'; latencyMs: number; costUsd: number }
  | { type: 'COMPATIBILITY_FAULT'; code: string; reason: string; suggestedPillar?: string }
  | { type: 'FALSIFICATION_START' }
  | { type: 'FALSIFICATION_PASSED'; probesSurvived: number }
  | { type: 'FALSIFICATION_CRACKED'; code: string; reason: string }
  | { type: 'HUMAN_DCO_SEALED'; merkleHash: string }
  | { type: 'RESET_BLUEPRINT' };

export interface BusMachineSnapshot {
  state: BusSignalState;
  strokeColor: string;
  labelBadge: string;
  isDashed: boolean;
  isAnimated: boolean;
  pulseSpeed: 'none' | 'normal' | 'fast';
  latencyMs: number | null;
  costUsd: number | null;
  faultCode: string | null;
  faultReason: string | null;
  suggestedFixPillar: string | null;
  probesSurvived: number;
  merkleHash: string | null;
}

export const BUS_STATE_COLORS: Record<BusSignalState, string> = {
  BLUEPRINT: '#00D8F0',
  PENDING: '#F59E0B',
  VERIFIED: '#00D8F0',
  FALSIFIED_SAFE: '#34C759',
  SEALED_GOLD: '#E6D35C',
  FAULT: '#D94B4B',
};

export function createInitialBusSnapshot(): BusMachineSnapshot {
  return {
    state: 'BLUEPRINT',
    strokeColor: BUS_STATE_COLORS.BLUEPRINT,
    labelBadge: 'BLUEPRINT',
    isDashed: true,
    isAnimated: false,
    pulseSpeed: 'none',
    latencyMs: null,
    costUsd: null,
    faultCode: null,
    faultReason: null,
    suggestedFixPillar: null,
    probesSurvived: 0,
    merkleHash: null,
  };
}

export function transitionBusState(
  current: BusMachineSnapshot,
  event: BusTelemetryEvent
): BusMachineSnapshot {
  switch (event.type) {
    case 'WIRE_SNAPPED':
    case 'RESET_BLUEPRINT':
      return createInitialBusSnapshot();

    case 'WORKER_COMPILE_START':
      return {
        ...current,
        state: 'PENDING',
        strokeColor: BUS_STATE_COLORS.PENDING,
        labelBadge: 'COMPILING',
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'fast',
        faultCode: null,
        faultReason: null,
      };

    case 'SCHEMA_COMPATIBLE':
      return {
        ...current,
        state: 'VERIFIED',
        strokeColor: BUS_STATE_COLORS.VERIFIED,
        labelBadge: `${event.latencyMs}ms OK`,
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'normal',
        latencyMs: event.latencyMs,
        costUsd: event.costUsd,
        faultCode: null,
        faultReason: null,
        suggestedFixPillar: null,
      };

    case 'COMPATIBILITY_FAULT':
      return {
        ...current,
        state: 'FAULT',
        strokeColor: BUS_STATE_COLORS.FAULT,
        labelBadge: event.code,
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'fast',
        faultCode: event.code,
        faultReason: event.reason,
        suggestedFixPillar: event.suggestedPillar ?? null,
        merkleHash: null,
      };

    case 'FALSIFICATION_START':
      if (current.state === 'FAULT') return current;
      return {
        ...current,
        state: 'PENDING',
        strokeColor: BUS_STATE_COLORS.PENDING,
        labelBadge: 'STRESS POKE',
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'fast',
      };

    case 'FALSIFICATION_PASSED':
      if (current.state === 'FAULT') return current;
      return {
        ...current,
        state: 'FALSIFIED_SAFE',
        strokeColor: BUS_STATE_COLORS.FALSIFIED_SAFE,
        labelBadge: `${event.probesSurvived} PROBES OK`,
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'normal',
        probesSurvived: event.probesSurvived,
        faultCode: null,
        faultReason: null,
      };

    case 'FALSIFICATION_CRACKED':
      return {
        ...current,
        state: 'FAULT',
        strokeColor: BUS_STATE_COLORS.FAULT,
        labelBadge: event.code,
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'fast',
        faultCode: event.code,
        faultReason: event.reason,
        merkleHash: null,
      };

    case 'HUMAN_DCO_SEALED':
      if (current.state === 'FAULT') return current;
      return {
        ...current,
        state: 'SEALED_GOLD',
        strokeColor: BUS_STATE_COLORS.SEALED_GOLD,
        labelBadge: 'SEALED PROOF',
        isDashed: false,
        isAnimated: true,
        pulseSpeed: 'normal',
        merkleHash: event.merkleHash,
      };
  }
}

// ---------------------------------------------------------------------------
// 3. Compatibility & Privacy-Boundary Evaluator
// ---------------------------------------------------------------------------
export type PrivacyBoundary = 'SYNTHETIC_ONLY' | 'REDACTED_SAFE' | 'RAW_PII_PHI' | 'EXTERNAL_EGRESS';
export type WireSchemaType =
  | 'MCP_STREAM_V2'
  | 'GRAPHQL_PERSISTED'
  | 'CLINICAL_PHI_STREAM'
  | 'REDACTED_EVENT_BUS'
  | 'OSCAL_ATTESTATION'
  | 'ERP_LEDGER_BATCH'
  | 'EVAL_TELEMETRY_TRACE';

export interface BrickTemplate {
  templateId: string;
  pillarId: PillarId;
  name: string;
  shortCode: string;
  subtitle: string;
  repoRef: string;
  merklePrefix: string;
  inputSchema: WireSchemaType | 'NONE';
  outputSchema: WireSchemaType;
  privacyLevel: PrivacyBoundary;
  allowsExternalEgress: boolean;
  baseLatencyMs: number;
  maxDownstreamLatencyMs: number;
  costPerRunUsd: number;
  spdxLicense: string;
  oscalControl: string;
  defaultContract: string;
}

export interface CanvasBrick {
  id: string;
  templateId: string;
  pillarId: PillarId;
  name: string;
  shortCode: string;
  subtitle: string;
  x: number;
  y: number;
  inputSchema: WireSchemaType | 'NONE';
  outputSchema: WireSchemaType;
  privacyLevel: PrivacyBoundary;
  allowsExternalEgress: boolean;
  baseLatencyMs: number;
  maxDownstreamLatencyMs: number;
  costPerRunUsd: number;
  merkleHash: string;
  oscalControl: string;
  spdxLicense: string;
  contractNote: string;
  modelProvenance: string;
}

export interface CanvasBus {
  id: string;
  sourceId: string;
  targetId: string;
  busLabel: string;
  machine: BusMachineSnapshot;
}

export type PrototypeStage = 1 | 2 | 3 | 4 | 5;

export interface CompatibilityReport {
  ok: boolean;
  code: string;
  reason: string;
  suggestedPillar?: PillarId;
  suggestedTemplateId?: string;
  latencyMs: number;
  costUsd: number;
}

export const MODULE_LIBRARY: BrickTemplate[] = [
  {
    templateId: 'p1-mcp-gateway',
    pillarId: 'P1',
    name: 'Stateless MCP v2 Gateway',
    shortCode: 'MCP-GW',
    subtitle: 'StreamableHTTP · Biscuit Attenuator',
    repoRef: 'skies/p1-mcp-gateway@v2.4.1',
    merklePrefix: 'mk9a4f',
    inputSchema: 'MCP_STREAM_V2',
    outputSchema: 'MCP_STREAM_V2',
    privacyLevel: 'REDACTED_SAFE',
    allowsExternalEgress: false,
    baseLatencyMs: 18,
    maxDownstreamLatencyMs: 180,
    costPerRunUsd: 0.0014,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'AC-3 · SC-7',
    defaultContract: 'Zero sticky sessions; SHA-256 tool-manifest pinning; max Biscuit depth <= 3.',
  },
  {
    templateId: 'p1-cloud-llm-router',
    pillarId: 'P1',
    name: 'External Cloud LLM Node',
    shortCode: 'LLM-OUT',
    subtitle: 'Multi-Model ZDR Inference Egress',
    repoRef: 'skies/p1-zdr-router@v1.9.0',
    merklePrefix: 'mk3b7c',
    inputSchema: 'REDACTED_EVENT_BUS',
    outputSchema: 'MCP_STREAM_V2',
    privacyLevel: 'EXTERNAL_EGRESS',
    allowsExternalEgress: true,
    baseLatencyMs: 145,
    maxDownstreamLatencyMs: 320,
    costPerRunUsd: 0.0125,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'SC-8 · SI-12',
    defaultContract: 'External API egress node: strictly forbids raw PII/PHI input without upstream P2 redaction.',
  },
  {
    templateId: 'p2-law25-redactor',
    pillarId: 'P2',
    name: 'Law 25 PII/PHI Redactor',
    shortCode: 'L25-RED',
    subtitle: 'Deterministic DLP & Token Vault',
    repoRef: 'skies/p2-law25-redactor@v3.1.2',
    merklePrefix: 'mk7d2e',
    inputSchema: 'CLINICAL_PHI_STREAM',
    outputSchema: 'REDACTED_EVENT_BUS',
    privacyLevel: 'REDACTED_SAFE',
    allowsExternalEgress: false,
    baseLatencyMs: 24,
    maxDownstreamLatencyMs: 200,
    costPerRunUsd: 0.0009,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'QC-L25-s17 · NIST-PR.DS',
    defaultContract: 'Strips Quebec Law 25 identifiers & PHI before any cross-border or cloud LLM egress.',
  },
  {
    templateId: 'p2-oscal-compiler',
    pillarId: 'P2',
    name: 'OSCAL + SPDX Trust Compiler',
    shortCode: 'OSC-CMP',
    subtitle: 'NIST OSCAL v1.2.2 · SLSA L3 Pack',
    repoRef: 'skies/p2-oscal-pack@v1.6.0',
    merklePrefix: 'mk8f1a',
    inputSchema: 'MCP_STREAM_V2',
    outputSchema: 'OSCAL_ATTESTATION',
    privacyLevel: 'REDACTED_SAFE',
    allowsExternalEgress: false,
    baseLatencyMs: 32,
    maxDownstreamLatencyMs: 250,
    costPerRunUsd: 0.0018,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'CA-2 · SA-11 · FedRAMP-RFC24',
    defaultContract: 'Emits signed NIST OSCAL v1.2.2 Component Definition and SPDX 3.0.1 AI-BOM sidecar.',
  },
  {
    templateId: 'p3-camel-guard',
    pillarId: 'P3',
    name: 'CaMeL Prompt-Isolation Guard',
    shortCode: 'CML-GRD',
    subtitle: 'P-LLM / Q-LLM Capability Fence',
    repoRef: 'skies/p3-camel-guard@v2.0.4',
    merklePrefix: 'mk4c9b',
    inputSchema: 'MCP_STREAM_V2',
    outputSchema: 'MCP_STREAM_V2',
    privacyLevel: 'REDACTED_SAFE',
    allowsExternalEgress: false,
    baseLatencyMs: 21,
    maxDownstreamLatencyMs: 180,
    costPerRunUsd: 0.0011,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'OWASP-ASI01 · SI-3',
    defaultContract: 'Separates untrusted prompt parsing from privileged tool execution; breaks lethal trifecta.',
  },
  {
    templateId: 'p3-canary-tarpit',
    pillarId: 'P3',
    name: 'AOF Canary & Tarpit Probe',
    shortCode: 'AOF-TRP',
    subtitle: 'ARTEX Velocity Limiter · Honeytoken',
    repoRef: 'skies/p3-deception-mesh@v1.3.0',
    merklePrefix: 'mk5e8d',
    inputSchema: 'MCP_STREAM_V2',
    outputSchema: 'EVAL_TELEMETRY_TRACE',
    privacyLevel: 'SYNTHETIC_ONLY',
    allowsExternalEgress: false,
    baseLatencyMs: 14,
    maxDownstreamLatencyMs: 120,
    costPerRunUsd: 0.0006,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'AU-6 · CISA-AOF-2026',
    defaultContract: 'Trips P0 alert on canary token access; routes anomalous bursts into shadow-copy tarpits.',
  },
  {
    templateId: 'p4-erp-orchestrator',
    pillarId: 'P4',
    name: 'Invoice & ERP Bus Connector',
    shortCode: 'ERP-BUS',
    subtitle: 'PO Matching · Deterministic Ledger',
    repoRef: 'skies/p4-erp-bridge@v2.2.0',
    merklePrefix: 'mk2a6f',
    inputSchema: 'MCP_STREAM_V2',
    outputSchema: 'ERP_LEDGER_BATCH',
    privacyLevel: 'REDACTED_SAFE',
    allowsExternalEgress: false,
    baseLatencyMs: 42,
    maxDownstreamLatencyMs: 220,
    costPerRunUsd: 0.0021,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'CM-3 · AU-10',
    defaultContract: 'Reconciles synthetic ERP purchase orders with strict idempotency and human approval boundary.',
  },
  {
    templateId: 'p4-burst-sensor',
    pillarId: 'P4',
    name: 'High-Burst Telemetry Ingest',
    shortCode: 'IOT-BST',
    subtitle: 'Factory PLC Stream (240ms Burst)',
    repoRef: 'skies/p4-plc-stream@v1.4.2',
    merklePrefix: 'mk6b0c',
    inputSchema: 'NONE',
    outputSchema: 'MCP_STREAM_V2',
    privacyLevel: 'SYNTHETIC_ONLY',
    allowsExternalEgress: false,
    baseLatencyMs: 240,
    maxDownstreamLatencyMs: 260,
    costPerRunUsd: 0.0008,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'SC-5 · CP-9',
    defaultContract: 'Emits unthrottled 240ms industrial telemetry bursts; requires downstream ceiling >= 240ms.',
  },
  {
    templateId: 'p5-clinical-vault',
    pillarId: 'P5',
    name: 'Clinical PHI Intake Vault',
    shortCode: 'PHI-VLT',
    subtitle: 'Local BYOC · Raw Patient Intake',
    repoRef: 'skies/p5-clinical-vault@v1.8.1',
    merklePrefix: 'mk1f3a',
    inputSchema: 'NONE',
    outputSchema: 'CLINICAL_PHI_STREAM',
    privacyLevel: 'RAW_PII_PHI',
    allowsExternalEgress: false,
    baseLatencyMs: 19,
    maxDownstreamLatencyMs: 180,
    costPerRunUsd: 0.0007,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'PIPEDA · QC-L25-s3.3',
    defaultContract: 'Contains raw synthetic clinical PHI; NEVER wire directly to external egress without P2 Redactor.',
  },
  {
    templateId: 'p6-tokenops-harness',
    pillarId: 'P6',
    name: 'TokenOps & git-ai Meter',
    shortCode: 'EVL-MTR',
    subtitle: '2x BYOC Digest · Cost Scorecard',
    repoRef: 'skies/p6-tokenops-eval@v2.5.0',
    merklePrefix: 'mk9e5c',
    inputSchema: 'ERP_LEDGER_BATCH',
    outputSchema: 'EVAL_TELEMETRY_TRACE',
    privacyLevel: 'SYNTHETIC_ONLY',
    allowsExternalEgress: false,
    baseLatencyMs: 27,
    maxDownstreamLatencyMs: 300,
    costPerRunUsd: 0.0012,
    spdxLicense: 'Apache-2.0',
    oscalControl: 'NIST-AI-MEASURE · C2PA-2.4',
    defaultContract: 'Replays deterministic fixtures on independent nodes and computes TokenOps unit cost.',
  },
];

export function createBrickFromTemplate(
  template: BrickTemplate,
  x: number,
  y: number,
  indexSuffix: number
): CanvasBrick {
  const hashTail = ((indexSuffix * 2654435761) >>> 0).toString(16).padStart(6, '0').slice(0, 6);
  return {
    id: `${template.templateId}-${indexSuffix}`,
    templateId: template.templateId,
    pillarId: template.pillarId,
    name: template.name,
    shortCode: template.shortCode,
    subtitle: template.subtitle,
    x: Math.round(x / 20) * 20,
    y: Math.round(y / 20) * 20,
    inputSchema: template.inputSchema,
    outputSchema: template.outputSchema,
    privacyLevel: template.privacyLevel,
    allowsExternalEgress: template.allowsExternalEgress,
    baseLatencyMs: template.baseLatencyMs,
    maxDownstreamLatencyMs: template.maxDownstreamLatencyMs,
    costPerRunUsd: template.costPerRunUsd,
    merkleHash: `${template.merklePrefix}${hashTail}`,
    oscalControl: template.oscalControl,
    spdxLicense: template.spdxLicense,
    contractNote: template.defaultContract,
    modelProvenance: 'local-ollama/llama3.2@sovereign-gate',
  };
}

export function evaluateBusCompatibility(
  source: CanvasBrick,
  target: CanvasBrick
): CompatibilityReport {
  const latencyMs = source.baseLatencyMs + target.baseLatencyMs;
  const costUsd = Math.round((source.costPerRunUsd + target.costPerRunUsd) * 10000) / 10000;

  if (source.privacyLevel === 'RAW_PII_PHI' && target.allowsExternalEgress) {
    return {
      ok: false,
      code: 'LAW-25 PII LEAK',
      reason: `Unredacted PHI/PII from ${source.name} cannot wire directly into external egress node ${target.name}. Insert a P2 Law 25 PII/PHI Redactor brick between them.`,
      suggestedPillar: 'P2',
      suggestedTemplateId: 'p2-law25-redactor',
      latencyMs,
      costUsd,
    };
  }

  if (
    source.privacyLevel === 'RAW_PII_PHI' &&
    target.templateId !== 'p2-law25-redactor' &&
    target.pillarId !== 'P5'
  ) {
    return {
      ok: false,
      code: 'PHI BOUNDARY FAULT',
      reason: `${source.name} emits RAW_PII_PHI. Target ${target.name} lacks a Law 25 de-identification gate; route through P2 Law 25 PII/PHI Redactor first.`,
      suggestedPillar: 'P2',
      suggestedTemplateId: 'p2-law25-redactor',
      latencyMs,
      costUsd,
    };
  }

  if (source.baseLatencyMs > target.maxDownstreamLatencyMs) {
    return {
      ok: false,
      code: 'LATENCY OVERRUN',
      reason: `Upstream burst latency (${source.baseLatencyMs}ms from ${source.shortCode}) exceeds ${target.shortCode} ceiling (${target.maxDownstreamLatencyMs}ms). Insert P3 Velocity Guard or P1 Stateless Gateway buffer.`,
      suggestedPillar: 'P3',
      suggestedTemplateId: 'p3-camel-guard',
      latencyMs,
      costUsd,
    };
  }

  if (source.allowsExternalEgress && target.pillarId === 'P4') {
    return {
      ok: false,
      code: 'OWASP ASI01 UNGUARDED',
      reason: `External LLM output from ${source.name} wired directly into ERP actuator ${target.name} without CaMeL isolation. Insert P3 CaMeL Prompt-Isolation Guard.`,
      suggestedPillar: 'P3',
      suggestedTemplateId: 'p3-camel-guard',
      latencyMs,
      costUsd,
    };
  }

  return {
    ok: true,
    code: 'COMPATIBLE',
    reason: `Stud contract verified: ${source.outputSchema} -> ${target.inputSchema === 'NONE' ? 'UNIVERSAL' : target.inputSchema} (${latencyMs}ms, zero privacy breach).`,
    latencyMs,
    costUsd,
  };
}

export function deriveBusLabel(source: CanvasBrick, target: CanvasBrick): string {
  if (source.privacyLevel === 'RAW_PII_PHI' && target.templateId === 'p2-law25-redactor') {
    return 'PHI LOCAL BUS';
  }
  if (source.templateId === 'p2-law25-redactor') {
    return 'LAW-25 REDACTED';
  }
  if (source.templateId === 'p3-camel-guard') {
    return 'CAMEL ISOLATED';
  }
  if (target.pillarId === 'P6') {
    return 'EVAL TELEMETRY';
  }
  if (target.pillarId === 'P4') {
    return 'ERP SYSTEM BUS';
  }
  return 'MCP/v2 STREAM';
}

export function evaluateBoardTelemetry(
  bricks: CanvasBrick[],
  buses: CanvasBus[],
  mode: 'plan' | 'compile' | 'test' | 'falsify' | 'seal',
  merkleRoot?: string
): CanvasBus[] {
  const brickById = new Map(bricks.map((b) => [b.id, b]));

  return buses.map((bus) => {
    const source = brickById.get(bus.sourceId);
    const target = brickById.get(bus.targetId);
    if (!source || !target) return bus;

    const report = evaluateBusCompatibility(source, target);

    if (mode === 'plan') {
      const reset = createInitialBusSnapshot();
      if (!report.ok) {
        return {
          ...bus,
          machine: transitionBusState(reset, {
            type: 'COMPATIBILITY_FAULT',
            code: report.code,
            reason: report.reason,
            suggestedPillar: report.suggestedPillar,
          }),
        };
      }
      return { ...bus, machine: reset };
    }

    if (mode === 'compile') {
      return {
        ...bus,
        machine: transitionBusState(bus.machine, {
          type: 'WORKER_COMPILE_START',
          jobId: `job-${bus.id}`,
        }),
      };
    }

    if (!report.ok) {
      return {
        ...bus,
        machine: transitionBusState(bus.machine, {
          type: 'COMPATIBILITY_FAULT',
          code: report.code,
          reason: report.reason,
          suggestedPillar: report.suggestedPillar,
        }),
      };
    }

    if (mode === 'test') {
      return {
        ...bus,
        machine: transitionBusState(bus.machine, {
          type: 'SCHEMA_COMPATIBLE',
          latencyMs: report.latencyMs,
          costUsd: report.costUsd,
        }),
      };
    }

    if (mode === 'falsify') {
      const tested = transitionBusState(bus.machine, {
        type: 'SCHEMA_COMPATIBLE',
        latencyMs: report.latencyMs,
        costUsd: report.costUsd,
      });
      return {
        ...bus,
        machine: transitionBusState(tested, {
          type: 'FALSIFICATION_PASSED',
          probesSurvived: 24,
        }),
      };
    }

    const falsified = transitionBusState(
      transitionBusState(bus.machine, {
        type: 'SCHEMA_COMPATIBLE',
        latencyMs: report.latencyMs,
        costUsd: report.costUsd,
      }),
      { type: 'FALSIFICATION_PASSED', probesSurvived: 24 }
    );
    return {
      ...bus,
      machine: transitionBusState(falsified, {
        type: 'HUMAN_DCO_SEALED',
        merkleHash: merkleRoot ?? 'mk-sealed-001',
      }),
    };
  });
}

export function autoBridgeFaultyBus(
  bricks: CanvasBrick[],
  buses: CanvasBus[],
  faultyBusId: string,
  nextIdSeed: number
): { bricks: CanvasBrick[]; buses: CanvasBus[]; insertedBrick: CanvasBrick | null } {
  const targetBus = buses.find((b) => b.id === faultyBusId);
  if (!targetBus) return { bricks, buses, insertedBrick: null };

  const source = bricks.find((b) => b.id === targetBus.sourceId);
  const target = bricks.find((b) => b.id === targetBus.targetId);
  if (!source || !target) return { bricks, buses, insertedBrick: null };

  const report = evaluateBusCompatibility(source, target);
  if (report.ok || !report.suggestedTemplateId) {
    return { bricks, buses, insertedBrick: null };
  }

  const template = MODULE_LIBRARY.find((t) => t.templateId === report.suggestedTemplateId);
  if (!template) return { bricks, buses, insertedBrick: null };

  const dx = target.x - source.x;
  let updatedBricks = [...bricks];
  let midX = Math.round(((source.x + target.x) / 2) / 20) * 20;
  const midY = Math.round(((source.y + target.y) / 2) / 20) * 20;

  if (Math.abs(dx) < 680) {
    const shift = 380;
    updatedBricks = updatedBricks.map((b) => (b.x >= target.x ? { ...b, x: b.x + shift } : b));
    midX = source.x + 380;
  }

  const inserted = createBrickFromTemplate(template, midX, midY, nextIdSeed);
  updatedBricks.push(inserted);

  const remainingBuses = buses.filter((b) => b.id !== faultyBusId);
  const busA: CanvasBus = {
    id: `bus-${nextIdSeed}-a`,
    sourceId: source.id,
    targetId: inserted.id,
    busLabel: deriveBusLabel(source, inserted),
    machine: createInitialBusSnapshot(),
  };
  const busB: CanvasBus = {
    id: `bus-${nextIdSeed}-b`,
    sourceId: inserted.id,
    targetId: target.id,
    busLabel: deriveBusLabel(inserted, target),
    machine: createInitialBusSnapshot(),
  };

  const nextBuses = evaluateBoardTelemetry(updatedBricks, [...remainingBuses, busA, busB], 'test');
  return { bricks: updatedBricks, buses: nextBuses, insertedBrick: inserted };
}

export function computeAssemblyMerkleRoot(bricks: CanvasBrick[], buses: CanvasBus[]): string {
  const payload =
    bricks
      .map((b) => `${b.templateId}:${b.merkleHash}`)
      .sort()
      .join('|') +
    '::' +
    buses
      .map((e) => `${e.sourceId}->${e.targetId}`)
      .sort()
      .join('|');
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hexA = (h1 >>> 0).toString(16).padStart(8, '0');
  const hexB = (h2 >>> 0).toString(16).padStart(8, '0');
  return `merkle://skies-workflow/${hexA}${hexB}`;
}

export function synthesizeInspectionCode(
  bricks: CanvasBrick[],
  buses: CanvasBus[],
  signerName: string,
  stage: PrototypeStage,
  gear2Enabled: boolean
): {
  typescriptAdapter: string;
  oscalManifest: string;
  gitTrailers: string;
} {
  const merkle = computeAssemblyMerkleRoot(bricks, buses);
  const brickMap = new Map(bricks.map((b) => [b.id, b]));
  const wireStatements = buses
    .map((bus) => {
      const src = brickMap.get(bus.sourceId);
      const dst = brickMap.get(bus.targetId);
      if (!src || !dst) return '';
      const faultComment =
        bus.machine.state === 'FAULT'
          ? `  // FAULT [${bus.machine.faultCode}]: ${bus.machine.faultReason}\n`
          : '';
      return `${faultComment}  await routeBus('${bus.busLabel}', '${src.shortCode}', '${dst.shortCode}', {
    sourceHash: '${src.merkleHash}',
    targetHash: '${dst.merkleHash}',
    biscuitMaxDepth: 3,
    status: '${bus.machine.state}',
  });`;
    })
    .filter(Boolean)
    .join('\n\n');

  const typescriptAdapter = `// Auto-synthesized by Skies Workflow Verifier (Stage 0${stage})
// Assembly Merkle DAG: ${merkle}
export async function executeComposedGraph(payload: unknown, capabilityToken: string) {
${wireStatements || '  // Connect silicon bricks to synthesize typed bus adapters.'}
  return {
    merkleRoot: '${merkle}',
    bricksExecuted: ${bricks.length},
    gear: ${gear2Enabled ? "'GEAR_2_ENTERPRISE'" : "'GEAR_1_PROTOTYPE'"},
    hasToken: Boolean(capabilityToken),
    payloadDigestHint: typeof payload,
  };
}`;

  const controls = Array.from(new Set(bricks.map((b) => b.oscalControl)));
  const oscalManifest = JSON.stringify(
    {
      'component-definition': {
        uuid: merkle.replace('merkle://skies-workflow/', 'oscal-'),
        metadata: {
          title: gear2Enabled
            ? 'Skies Enterprise Pre-Verified Trust Bundle'
            : 'Skies Provable Prototype Manifest',
          'oscal-version': '1.2.2',
          'spdx-version': '3.0.1-AI',
          'slsa-level': gear2Enabled ? 'SLSA v1.2 Build L3 + Source' : 'SLSA v1.2 Prototype',
        },
        'implemented-controls': controls,
        components: bricks.map((b) => ({
          id: b.shortCode,
          pillar: b.pillarId,
          merkle: b.merkleHash,
          privacyBoundary: b.privacyLevel,
          license: b.spdxLicense,
        })),
      },
    },
    null,
    2
  );

  const gitTrailers = [
    `feat(workflow): compose ${bricks.length}-brick verified graph (${buses.length} buses)`,
    ``,
    `AI-Provenance-Record: ${merkle}`,
    `Signed-off-by: ${signerName}`,
  ].join('\n');

  return { typescriptAdapter, oscalManifest, gitTrailers };
}

export function buildDefaultWorkspaceGraph(): { bricks: CanvasBrick[]; buses: CanvasBus[] } {
  const t1 = MODULE_LIBRARY.find((t) => t.templateId === 'p1-mcp-gateway')!;
  const t2 = MODULE_LIBRARY.find((t) => t.templateId === 'p2-law25-redactor')!;
  const t3 = MODULE_LIBRARY.find((t) => t.templateId === 'p4-erp-orchestrator')!;
  const t4 = MODULE_LIBRARY.find((t) => t.templateId === 'p6-tokenops-harness')!;

  const b1 = createBrickFromTemplate(t1, 80, 140, 1);
  const b2 = createBrickFromTemplate(t2, 460, 140, 2);
  const b3 = createBrickFromTemplate(t3, 840, 140, 3);
  const b4 = createBrickFromTemplate(t4, 840, 340, 4);

  const bricks = [b1, b2, b3, b4];
  const rawBuses: CanvasBus[] = [
    { id: 'bus-init-1', sourceId: b1.id, targetId: b2.id, busLabel: 'MCP/v2 STREAM', machine: createInitialBusSnapshot() },
    { id: 'bus-init-2', sourceId: b2.id, targetId: b3.id, busLabel: 'LAW-25 REDACTED', machine: createInitialBusSnapshot() },
    { id: 'bus-init-3', sourceId: b3.id, targetId: b4.id, busLabel: 'EVAL TELEMETRY', machine: createInitialBusSnapshot() },
  ];

  return { bricks, buses: evaluateBoardTelemetry(bricks, rawBuses, 'test') };
}

export function buildFaultDemoGraph(): { bricks: CanvasBrick[]; buses: CanvasBus[] } {
  const t5 = MODULE_LIBRARY.find((t) => t.templateId === 'p5-clinical-vault')!;
  const tLlm = MODULE_LIBRARY.find((t) => t.templateId === 'p1-cloud-llm-router')!;
  const t6 = MODULE_LIBRARY.find((t) => t.templateId === 'p6-tokenops-harness')!;

  const b1 = createBrickFromTemplate(t5, 80, 160, 11);
  const b2 = createBrickFromTemplate(tLlm, 460, 160, 12);
  const b3 = createBrickFromTemplate(t6, 840, 160, 13);

  const bricks = [b1, b2, b3];
  const rawBuses: CanvasBus[] = [
    { id: 'bus-fault-1', sourceId: b1.id, targetId: b2.id, busLabel: 'UNREDACTED PHI', machine: createInitialBusSnapshot() },
    { id: 'bus-fault-2', sourceId: b2.id, targetId: b3.id, busLabel: 'EVAL TELEMETRY', machine: createInitialBusSnapshot() },
  ];

  return { bricks, buses: evaluateBoardTelemetry(bricks, rawBuses, 'test') };
}

export interface StarterTemplateSpec {
  id: 'clinical-safe' | 'erp-camel' | 'mcp-oscal' | 'fault-demo';
  name: string;
  tagline: string;
  pillarId: PillarId;
  build: () => { bricks: CanvasBrick[]; buses: CanvasBus[] };
}

export const STARTER_TEMPLATES: StarterTemplateSpec[] = [
  {
    id: 'clinical-safe',
    name: 'Law-25 Safe Clinical Intake',
    tagline: 'PHI Vault -> Law-25 Redactor -> Cloud LLM -> TokenOps',
    pillarId: 'P5',
    build: () => {
      const tPhi = MODULE_LIBRARY.find((t) => t.templateId === 'p5-clinical-vault')!;
      const tRed = MODULE_LIBRARY.find((t) => t.templateId === 'p2-law25-redactor')!;
      const tLlm = MODULE_LIBRARY.find((t) => t.templateId === 'p1-cloud-llm-router')!;
      const tEvl = MODULE_LIBRARY.find((t) => t.templateId === 'p6-tokenops-harness')!;
      const b1 = createBrickFromTemplate(tPhi, 60, 140, 201);
      const b2 = createBrickFromTemplate(tRed, 400, 140, 202);
      const b3 = createBrickFromTemplate(tLlm, 740, 140, 203);
      const b4 = createBrickFromTemplate(tEvl, 740, 320, 204);
      const bricks = [b1, b2, b3, b4];
      const raw: CanvasBus[] = [
        { id: 'tpl-c1', sourceId: b1.id, targetId: b2.id, busLabel: 'PHI LOCAL BUS', machine: createInitialBusSnapshot() },
        { id: 'tpl-c2', sourceId: b2.id, targetId: b3.id, busLabel: 'LAW-25 REDACTED', machine: createInitialBusSnapshot() },
        { id: 'tpl-c3', sourceId: b3.id, targetId: b4.id, busLabel: 'EVAL TELEMETRY', machine: createInitialBusSnapshot() },
      ];
      return { bricks, buses: evaluateBoardTelemetry(bricks, raw, 'test') };
    },
  },
  {
    id: 'erp-camel',
    name: 'Prompt-Isolated ERP Agent',
    tagline: 'Cloud LLM -> CaMeL Guard -> ERP Bus -> TokenOps',
    pillarId: 'P4',
    build: () => {
      const tLlm = MODULE_LIBRARY.find((t) => t.templateId === 'p1-cloud-llm-router')!;
      const tCml = MODULE_LIBRARY.find((t) => t.templateId === 'p3-camel-guard')!;
      const tErp = MODULE_LIBRARY.find((t) => t.templateId === 'p4-erp-orchestrator')!;
      const tEvl = MODULE_LIBRARY.find((t) => t.templateId === 'p6-tokenops-harness')!;
      const b1 = createBrickFromTemplate(tLlm, 60, 140, 301);
      const b2 = createBrickFromTemplate(tCml, 400, 140, 302);
      const b3 = createBrickFromTemplate(tErp, 740, 140, 303);
      const b4 = createBrickFromTemplate(tEvl, 740, 320, 304);
      const bricks = [b1, b2, b3, b4];
      const raw: CanvasBus[] = [
        { id: 'tpl-e1', sourceId: b1.id, targetId: b2.id, busLabel: 'MCP/v2 STREAM', machine: createInitialBusSnapshot() },
        { id: 'tpl-e2', sourceId: b2.id, targetId: b3.id, busLabel: 'CAMEL ISOLATED', machine: createInitialBusSnapshot() },
        { id: 'tpl-e3', sourceId: b3.id, targetId: b4.id, busLabel: 'EVAL TELEMETRY', machine: createInitialBusSnapshot() },
      ];
      return { bricks, buses: evaluateBoardTelemetry(bricks, raw, 'test') };
    },
  },
  {
    id: 'mcp-oscal',
    name: 'Hardened MCP + OSCAL Pack',
    tagline: 'MCP Gateway -> OSCAL Compiler -> Canary Tarpit',
    pillarId: 'P1',
    build: () => {
      const tGw = MODULE_LIBRARY.find((t) => t.templateId === 'p1-mcp-gateway')!;
      const tOsc = MODULE_LIBRARY.find((t) => t.templateId === 'p2-oscal-compiler')!;
      const tTrp = MODULE_LIBRARY.find((t) => t.templateId === 'p3-canary-tarpit')!;
      const b1 = createBrickFromTemplate(tGw, 80, 150, 401);
      const b2 = createBrickFromTemplate(tOsc, 440, 150, 402);
      const b3 = createBrickFromTemplate(tTrp, 800, 150, 403);
      const bricks = [b1, b2, b3];
      const raw: CanvasBus[] = [
        { id: 'tpl-m1', sourceId: b1.id, targetId: b2.id, busLabel: 'MCP/v2 STREAM', machine: createInitialBusSnapshot() },
        { id: 'tpl-m2', sourceId: b2.id, targetId: b3.id, busLabel: 'EVAL TELEMETRY', machine: createInitialBusSnapshot() },
      ];
      return { bricks, buses: evaluateBoardTelemetry(bricks, raw, 'test') };
    },
  },
  {
    id: 'fault-demo',
    name: 'Law-25 Fault Reproducer',
    tagline: 'Raw PHI -> Cloud LLM (Trips Crimson Fault to Fix)',
    pillarId: 'P2',
    build: buildFaultDemoGraph,
  },
];

// ---------------------------------------------------------------------------
// 4. Deterministic 5-Primitive Bounded Governor
// ---------------------------------------------------------------------------
export interface GovernorInputs {
  V: number;
  F: number;
  Q: number;
  D: number;
  S: number;
}

export type GovernorDirective =
  | 'HALT_FREEZE'
  | 'COOLDOWN_WAIT'
  | 'EXPAND_PILLAR'
  | 'EXECUTE_STEADY'
  | 'FORTIFY_SOLVENCY'
  | 'CLARIFY_RUBRIC'
  | 'FILTER_GRIND'
  | 'STABILIZE_AUDIT'
  | 'THROTTLE_SCALE_BACK';

export interface GovernorEvaluation {
  inputs: GovernorInputs;
  sigma: number;
  ci: number;
  si: number;
  directive: GovernorDirective;
  priority: number;
  payoutCapRatio: number;
  maxConcurrentPrs: number;
  workBondCad: number;
  actionSummary: string;
  severity: 'nominal' | 'caution' | 'critical' | 'growth';
}

export function clampPrimitive(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(9, Math.round(value)));
}

export function evaluateGovernor(raw: GovernorInputs): GovernorEvaluation {
  const V = clampPrimitive(raw.V);
  const F = clampPrimitive(raw.F);
  const Q = clampPrimitive(raw.Q);
  const D = clampPrimitive(raw.D);
  const S = clampPrimitive(raw.S);

  const load = V + D;
  const sigma = load / (F + 1);
  const ci = Q / (F + 1);
  const si = load > 0 ? (2 * S) / load : 2.0;

  if (F >= 8 && Q <= 2) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'HALT_FREEZE',
      priority: 1,
      payoutCapRatio: 0.65,
      maxConcurrentPrs: 0,
      workBondCad: 25,
      actionSummary: 'Circuit-breaker active: freeze unvouched intake and continuity releases; convene emergency audit.',
      severity: 'critical',
    };
  }

  if (sigma < 0.5 && D <= 2) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'COOLDOWN_WAIT',
      priority: 2,
      payoutCapRatio: 0.85,
      maxConcurrentPrs: 1,
      workBondCad: 10,
      actionSummary: 'Dormant incubation posture: pause new bounties and open zero-forfeiture grace window.',
      severity: 'caution',
    };
  }

  if (sigma >= 3.0 && ci >= 2.0 && si >= 1.0 && S >= 7) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'EXPAND_PILLAR',
      priority: 3,
      payoutCapRatio: 0.85,
      maxConcurrentPrs: 3,
      workBondCad: 0,
      actionSummary: 'Surplus verification & solvency confirmed: lift throughput caps and unlock expansion gate.',
      severity: 'growth',
    };
  }

  if (sigma >= 2.0 && ci >= 1.5 && si >= 0.75 && S >= 5) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'EXECUTE_STEADY',
      priority: 4,
      payoutCapRatio: 0.85,
      maxConcurrentPrs: 2,
      workBondCad: 10,
      actionSummary: 'Nominal production velocity: standard 30-day epoch settlement (65% Ledger A / 35% Ledger B).',
      severity: 'nominal',
    };
  }

  if (sigma >= 1.5 && S <= 3) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'FORTIFY_SOLVENCY',
      priority: 5,
      payoutCapRatio: 0.65,
      maxConcurrentPrs: 2,
      workBondCad: 10,
      actionSummary: 'Solvency fortification: retain 35% into Solvency Reserve until headroom S >= 5.',
      severity: 'critical',
    };
  }

  if (sigma >= 1.0 && ci < 0.5) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'CLARIFY_RUBRIC',
      priority: 6,
      payoutCapRatio: 0.75,
      maxConcurrentPrs: 1,
      workBondCad: 10,
      actionSummary: 'Signal clarity degraded: require deterministic replay + ZDR gateway receipts on every submission.',
      severity: 'caution',
    };
  }

  if (F >= 5 && D >= 6 && S >= 5) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'FILTER_GRIND',
      priority: 7,
      payoutCapRatio: 0.78,
      maxConcurrentPrs: 1,
      workBondCad: 10,
      actionSummary: 'Burst defense under strong demand: tighten concurrent cap to 1 and enforce objective pre-checks.',
      severity: 'caution',
    };
  }

  if (sigma >= 1.0 && si < 0.75) {
    return {
      inputs: { V, F, Q, D, S },
      sigma,
      ci,
      si,
      directive: 'STABILIZE_AUDIT',
      priority: 8,
      payoutCapRatio: 0.75,
      maxConcurrentPrs: 1,
      workBondCad: 10,
      actionSummary: 'Load outrunning structural stability: cap intake velocity and convene random Sortition audit.',
      severity: 'caution',
    };
  }

  return {
    inputs: { V, F, Q, D, S },
    sigma,
    ci,
    si,
    directive: 'THROTTLE_SCALE_BACK',
    priority: 9,
    payoutCapRatio: 0.75,
    maxConcurrentPrs: 1,
    workBondCad: 10,
    actionSummary: 'Conservative damping: throttle new intake and prioritize backlog verification.',
    severity: 'caution',
  };
}

export interface GovernorPreset {
  id: string;
  label: string;
  description: string;
  inputs: GovernorInputs;
}

export const GOVERNOR_PRESETS: GovernorPreset[] = [
  {
    id: 'steady',
    label: 'Nominal Production',
    description: 'Healthy B2B flow, low friction, strong solvency headroom.',
    inputs: { V: 6, F: 2, Q: 7, D: 6, S: 7 },
  },
  {
    id: 'expand',
    label: 'Peak Expansion',
    description: 'Peak verified throughput & enterprise pull with calibrated SI >= 1.0.',
    inputs: { V: 8, F: 1, Q: 8, D: 8, S: 9 },
  },
  {
    id: 'slop-flood',
    label: 'Friction Flood',
    description: 'High unverified submission deluge collapsing clarity.',
    inputs: { V: 3, F: 9, Q: 2, D: 5, S: 6 },
  },
  {
    id: 'demand-grind',
    label: 'Demand Surge + Friction',
    description: 'High enterprise pull paired with elevated dispute friction.',
    inputs: { V: 5, F: 6, Q: 5, D: 8, S: 6 },
  },
  {
    id: 'reserve-shock',
    label: 'Reserve Fortification',
    description: 'Throughput outpaces reserve runway; governor tightens cap to 0.65x.',
    inputs: { V: 5, F: 2, Q: 6, D: 5, S: 2 },
  },
];

export interface LedgerDistribution {
  grossExternalRevenueCad: number;
  payoutCapRatio: number;
  builderTotalCad: number;
  ledgerAVestedCad: number;
  ledgerBContinuityCad: number;
  reserveAndOpsCad: number;
  merkleRoyaltyBreakdown: { pillarId: string; sharePct: number; amountCad: number }[];
}

export function computeClosedLoopDistribution(
  grossExternalRevenueCad: number,
  payoutCapRatio: number,
  pillarBrickCounts: Record<string, number>
): LedgerDistribution {
  const safeRev = Math.max(0, grossExternalRevenueCad);
  const clampedCap = Math.max(0.5, Math.min(0.85, payoutCapRatio));
  const builderTotalCad = Math.round(safeRev * clampedCap * 100) / 100;
  const ledgerAVestedCad = Math.round(builderTotalCad * 0.65 * 100) / 100;
  const ledgerBContinuityCad = Math.round((builderTotalCad - ledgerAVestedCad) * 100) / 100;
  const reserveAndOpsCad = Math.round((safeRev - builderTotalCad) * 100) / 100;

  const entries = Object.entries(pillarBrickCounts).filter(([, count]) => count > 0);
  const totalBricks = entries.reduce((sum, [, count]) => sum + count, 0);

  const merkleRoyaltyBreakdown =
    totalBricks === 0
      ? []
      : entries.map(([pillarId, count]) => {
          const sharePct = Math.round((count / totalBricks) * 1000) / 10;
          const amountCad = Math.round(ledgerBContinuityCad * (count / totalBricks) * 100) / 100;
          return { pillarId, sharePct, amountCad };
        });

  return {
    grossExternalRevenueCad: safeRev,
    payoutCapRatio: clampedCap,
    builderTotalCad,
    ledgerAVestedCad,
    ledgerBContinuityCad,
    reserveAndOpsCad,
    merkleRoyaltyBreakdown,
  };
}

export interface ContributionTierSpec {
  tier: 0 | 1 | 2 | 3;
  name: string;
  weight: number;
  requirements: string;
}

export const CONTRIBUTION_TIERS: ContributionTierSpec[] = [
  {
    tier: 0,
    name: 'Observer / Hangout',
    weight: 0,
    requirements: 'Complete Tier 1 verified actions to qualify for epoch payouts.',
  },
  {
    tier: 1,
    name: 'Tier 1 · Active Contributor',
    weight: 1.0,
    requirements: '>= 1 saved workspace or build log AND >= 2 peer reviews/verification runs.',
  },
  {
    tier: 2,
    name: 'Tier 2 · Core Builder',
    weight: 2.5,
    requirements: '>= 2 sealed 24-probe prototypes AND >= 4 reviews/verification runs.',
  },
  {
    tier: 3,
    name: 'Tier 3 · Pillar Steward',
    weight: 4.0,
    requirements: '>= 4 sealed prototypes/milestones AND >= 8 verification/review contributions.',
  },
];

export interface BuilderContributionMetrics {
  sealedCount: number;
  workspacesSaved: number;
  postsPublished: number;
  commentsAndReviews: number;
  verificationRuns: number;
}

export function evaluateContributionTier(m: BuilderContributionMetrics): ContributionTierSpec {
  const reviewActions = m.commentsAndReviews + m.verificationRuns;
  const buildActions = m.workspacesSaved + m.postsPublished;

  if (m.sealedCount >= 4 && reviewActions >= 8) {
    return CONTRIBUTION_TIERS[3];
  }
  if (m.sealedCount >= 2 && reviewActions >= 4) {
    return CONTRIBUTION_TIERS[2];
  }
  if (buildActions >= 1 && reviewActions >= 2) {
    return CONTRIBUTION_TIERS[1];
  }
  return CONTRIBUTION_TIERS[0];
}

export interface CommunityWaterfallSplit {
  grossCad: number;
  communityTreasuryCad: number;
  originatingPillarCad: number;
  crossPillarCommonsCad: number;
}

export function computeCommunityWaterfall(grossCad: number): CommunityWaterfallSplit {
  const safe = Math.max(0, grossCad);
  const communityTreasuryCad = Math.round(safe * 0.15 * 100) / 100;
  const builderPool = Math.round((safe - communityTreasuryCad) * 100) / 100;
  const crossPillarCommonsCad = Math.round(builderPool * 0.1 * 100) / 100;
  const originatingPillarCad = Math.round((builderPool - crossPillarCommonsCad) * 100) / 100;
  return {
    grossCad: safe,
    communityTreasuryCad,
    originatingPillarCad,
    crossPillarCommonsCad,
  };
}
