export interface OscalSovereignRegisters {
  cr0Mode: '0x01' | '0x02' | '0x03';
  cr1FenceLocked: boolean;
  cr3MerkleRoot: string;
  cr4EpochClock: number;
  lawZeroConsequenceDeltaCad: number;
}

export interface OscalLiveHostAttestation {
  hostname: string;
  platform: string;
  arch: string;
  nodeVersion: string;
  cpuModel: string;
  cpuCount: number;
  loadAvg1m: number;
  totalMemMb: number;
  freeMemMb: number;
  usedMemPct: number;
  processRssMb: number;
  processHeapUsedMb: number;
  uptimeSeconds: number;
  measuredAtIso: string;
}

export interface OscalMerkleDagEvent {
  id: string;
  epoch: number;
  eventType: 'COMMIT' | 'SWITCH_TOGGLE' | 'EVAPORATION';
  summary: string;
  prevRoot: string;
  nextRoot: string;
  consequenceDeltaCad: number;
  coldKeySigned: boolean;
  createdAt: string;
}

export interface OscalAssessmentPackage {
  'assessment-results': {
    uuid: string;
    metadata: {
      title: string;
      'last-modified': string;
      version: string;
      'oscal-version': string;
    };
    'sovereign-registers': OscalSovereignRegisters;
    'live-host-attestation': OscalLiveHostAttestation;
    'merkle-dag-lineage': OscalMerkleDagEvent[];
  };
}

export interface OscalFrameworkMapping {
  id: string;
  framework: string;
  jurisdiction: string;
  controlRef: string;
  evidenceAnchor: string;
  status: 'SNAPSHOT_MAPPED_ONLY';
}

export interface LockerPhycerServiceBoundary {
  service: string;
  canonicalPort: string;
  ownership: string;
  state: 'SOURCE_OBSERVED_NOT_VERIFIED' | 'CONFIG_ONLY_NOT_VERIFIED' | 'DECOMMISSIONED';
}

export interface LockerPhycerVerificationInput {
  deployedCommitSha: string;
  listenerPort: number;
  protocolIdentityVerified: boolean;
  traefikRouteMatches8092: boolean;
  interlinkHandshakesVerified: boolean;
  ciAndOutboxTestsPassing: boolean;
}

export interface LockerPhycerTruthGateResult {
  verifiedRuntimeState: 'VERIFIED' | 'NOT_VERIFIED' | 'FORBIDDEN_PORT_REJECTED';
  forbiddenPortDetected: boolean;
  passedGates: number;
  totalGates: number;
  gates: {
    id: string;
    label: string;
    passed: boolean;
    detail: string;
  }[];
}

export interface OscalVerificationResult {
  valid: boolean;
  verdictLabel: string;
  eventsVerified: number;
  totalEvents: number;
  tipRootMatchesCr3: boolean;
  tipEpochMatchesCr4: boolean;
  lawZeroZeroLoss: boolean;
  fenceLocked: boolean;
  hostMemoryConsistent: boolean;
  brokenAtEpoch: number | null;
  expectedRoot: string | null;
  observedRoot: string | null;
  eventChecks: {
    id: string;
    epoch: number;
    linkedToPrev: boolean;
    zeroDeltaCad: boolean;
    tampered: boolean;
    effectivePrevRoot: string;
    nextRoot: string;
  }[];
}

export const SKIES_OSCAL_ASSESSMENT: OscalAssessmentPackage = {
  'assessment-results': {
    uuid: '64daa339-9424-4616-bc0b-ff4d636ac108',
    metadata: {
      title:
        'Skies / Veklom Sovereign Boundary — NIST AI 600-1, EU AI Act, PIPEDA & Texas TRAIGA OSCAL Package',
      'last-modified': '2026-11-22T21:21:00.883Z',
      version: '5.5-rc1',
      'oscal-version': '1.1.2',
    },
    'sovereign-registers': {
      cr0Mode: '0x03',
      cr1FenceLocked: true,
      cr3MerkleRoot:
        '7c4e91f8b2a043d6e19a8f5c3027d4e8a6b9c1f2048e5d7a3c9f1b4e2d8a60c3',
      cr4EpochClock: 142,
      lawZeroConsequenceDeltaCad: 0,
    },
    'live-host-attestation': {
      hostname: 'localhost',
      platform: 'linux',
      arch: 'x64',
      nodeVersion: 'v22.23.2',
      cpuModel: 'unknown',
      cpuCount: 4,
      loadAvg1m: 0,
      totalMemMb: 12288,
      freeMemMb: 11118,
      usedMemPct: 10,
      processRssMb: 326,
      processHeapUsedMb: 81,
      uptimeSeconds: 276,
      measuredAtIso: '2026-11-22T21:20:54.727Z',
    },
    'merkle-dag-lineage': [
      {
        id: 'evt-142',
        epoch: 142,
        eventType: 'COMMIT',
        summary:
          'Verified VirtualDB shard commit + Cedar policy gate PASS via Cold Key AAL3.',
        prevRoot:
          '4a1d08e29f3b7c6510a4e8d2f9b3c17e65a2048f1c9b3d7e5a8c2f4b109d3e21',
        nextRoot:
          '7c4e91f8b2a043d6e19a8f5c3027d4e8a6b9c1f2048e5d7a3c9f1b4e2d8a60c3',
        consequenceDeltaCad: 0,
        coldKeySigned: true,
        createdAt: '2026-11-22T19:10:00Z',
      },
      {
        id: 'evt-141',
        epoch: 141,
        eventType: 'SWITCH_TOGGLE',
        summary:
          'vChip CR0 set to 0x03 Hybrid Split (45% Cloud Burst throttle, VirtualDB local-locked).',
        prevRoot:
          '91b4c7d2e5f08a31c6b94e2d7f1a05c8b3e69d2a4f7c10e8b5d2a9c4f6e10b72',
        nextRoot:
          '4a1d08e29f3b7c6510a4e8d2f9b3c17e65a2048f1c9b3d7e5a8c2f4b109d3e21',
        consequenceDeltaCad: 0,
        coldKeySigned: true,
        createdAt: '2026-11-22T19:02:15Z',
      },
      {
        id: 'evt-140',
        epoch: 140,
        eventType: 'EVAPORATION',
        summary:
          'eBPF Tetragon intercepted covert DNS exfiltration in Bucket B; 32B CoW ephemeral key-slot crypto-shredded in O(1) (<0.04 ms) + mprotect(PROT_NONE).',
        prevRoot:
          '2d8e5f1a9c4b7036e8a1d5f2c9b407e3a6d1f8c5b209e4a7d1c6b3f805e2a94d',
        nextRoot:
          '91b4c7d2e5f08a31c6b94e2d7f1a05c8b3e69d2a4f7c10e8b5d2a9c4f6e10b72',
        consequenceDeltaCad: 0,
        coldKeySigned: false,
        createdAt: '2026-11-22T18:47:30Z',
      },
    ],
  },
};

export const OSCAL_FRAMEWORK_MAPPINGS: OscalFrameworkMapping[] = [
  {
    id: 'nist-ai-600-1',
    framework: 'NIST AI 600-1',
    jurisdiction: 'US Federal · GenAI Risk Profile',
    controlRef: 'GOVERN 1.4 / MEASURE 2.7',
    evidenceAnchor: 'CR1 Fence Locked + evt-140 eBPF Tetragon O(1) key-slot crypto-shredding (<0.04 ms)',
    status: 'SNAPSHOT_MAPPED_ONLY',
  },
  {
    id: 'eu-ai-act',
    framework: 'EU AI Act',
    jurisdiction: 'European Union · Art. 12 & 14',
    controlRef: 'Automatic Logging + Human Oversight',
    evidenceAnchor: 'evt-141 & evt-142 Cold Key AAL3 human-signed Merkle DAG (CR4 Epoch 142)',
    status: 'SNAPSHOT_MAPPED_ONLY',
  },
  {
    id: 'pipeda-law25',
    framework: 'PIPEDA & Quebec Law 25',
    jurisdiction: 'Canada · Federal & Provincial',
    controlRef: 'Cross-Border Residency & Safeguards',
    evidenceAnchor: 'CR0 0x03 Hybrid Split · VirtualDB local-locked + $0 CAD Law Zero ΔC',
    status: 'SNAPSHOT_MAPPED_ONLY',
  },
  {
    id: 'texas-traiga',
    framework: 'Texas TRAIGA',
    jurisdiction: 'Texas · HB 149 Sovereign AI Governance',
    controlRef: 'Deterministic Boundary & Incident Proof',
    evidenceAnchor: 'OSCAL 1.1.2 assessment-results UUID 64daa339 · CR3 Merkle Tip verified',
    status: 'SNAPSHOT_MAPPED_ONLY',
  },
];

export const LOCKERPHYCER_REPO_CONTRACT = {
  repo: 'reprewindai-dev/lockerphycer',
  observedCommitSha: 'ab12f73',
  observedCommitMsg: 'fix(health): drop decommissioned BYOS dependency',
  canonicalPort: 8092,
  capiPort: 3003,
  forbiddenPorts: [3000, 8000] as const,
  localInvocation: 'uvicorn apps.api.main:app --reload --port 8092',
  observedModules: [
    'apps/api (FastAPI routes & health)',
    'core/{config,security,database,utils}',
    'db + alembic (PostgreSQL migrations & signup agreements)',
    'cell_host + cell_executor + microvm_guest (P0 governed cell)',
    'Durable email outbox worker + HTTP/Postgres acceptance tests',
    '00_VEKLOM_BIBLE.md + AGENTS.md + PyJWT 2.15.1 / Pillow 12.3.0',
  ],
  serviceBoundaries: [
    {
      service: 'Locker Phycer',
      canonicalPort: '8092',
      ownership: 'Governed Veklom security, key, identity & durable outbox service (FastAPI)',
      state: 'SOURCE_OBSERVED_NOT_VERIFIED',
    },
    {
      service: 'cAPI',
      canonicalPort: '3003',
      ownership: 'Canonical Interlink / cross-service connection layer',
      state: 'CONFIG_ONLY_NOT_VERIFIED',
    },
    {
      service: 'CAPPO',
      canonicalPort: 'env-configured',
      ownership: 'Governance and execution authorization',
      state: 'CONFIG_ONLY_NOT_VERIFIED',
    },
    {
      service: 'Gnomledger',
      canonicalPort: 'env-configured',
      ownership: 'Durable evidence and provenance ledger',
      state: 'CONFIG_ONLY_NOT_VERIFIED',
    },
    {
      service: 'BYOS (Legacy)',
      canonicalPort: 'none',
      ownership: 'Decommissioned; accounts migrated via scripts/migrate_byos_users.py (0 runtime dependency)',
      state: 'DECOMMISSIONED',
    },
  ] as LockerPhycerServiceBoundary[],
  unverifiedClaimsBoundary: [
    'OAuth2, SAML, or LDAP/Active Directory enterprise federation',
    'HSM-backed key custody or automated HSM key rotation',
    'Deployed-environment AES-256-at-rest or TLS-version guarantees',
    'Predictive/behavioral threat analysis or automated incident response',
    'Auto-scaling, multi-cloud failover, or disaster-recovery SLAs',
    'SOC 2 Type II, ISO 27001, HIPAA, GDPR, or external certification claims',
    'Hard-coded commercial pricing, seat limits, or customer quotas',
  ],
};

export const DEFAULT_LOCKERPHYCER_VERIFICATION_INPUT: LockerPhycerVerificationInput = {
  deployedCommitSha: '',
  listenerPort: 8092,
  protocolIdentityVerified: false,
  traefikRouteMatches8092: false,
  interlinkHandshakesVerified: false,
  ciAndOutboxTestsPassing: false,
};

/**
 * Enforces the Locker Phycer README verification contract fail-closed:
 * - Ports 3000 and 8000 are strictly forbidden as Locker Phycer listeners.
 * - verified_runtime_state stays NOT_VERIFIED until all 6 runtime/deployment evidence gates agree.
 */
export function evaluateLockerPhycerTruthGate(
  input: LockerPhycerVerificationInput
): LockerPhycerTruthGateResult {
  const forbiddenPortDetected = (LOCKERPHYCER_REPO_CONTRACT.forbiddenPorts as readonly number[]).includes(
    input.listenerPort
  );
  const shaOk = /^[a-f0-9]{7,40}$/i.test(input.deployedCommitSha.trim());
  const portOk = input.listenerPort === LOCKERPHYCER_REPO_CONTRACT.canonicalPort && !forbiddenPortDetected;

  const gates = [
    {
      id: 'commit-sha',
      label: 'Deployed Commit SHA Match',
      passed: shaOk,
      detail: shaOk
        ? `Attested commit ${input.deployedCommitSha.trim()}`
        : 'NOT_VERIFIED — no live deployed SHA attested (source observed: ab12f73)',
    },
    {
      id: 'listener-8092',
      label: 'Canonical Listener Port 8092',
      passed: portOk,
      detail: forbiddenPortDetected
        ? `FORBIDDEN PORT :${input.listenerPort} — ports 3000 and 8000 are prohibited for Locker Phycer`
        : portOk
          ? 'Listener bound to canonical port :8092'
          : `Expected :8092, observed :${input.listenerPort}`,
    },
    {
      id: 'protocol-identity',
      label: 'HTTP / Protocol Identity',
      passed: input.protocolIdentityVerified,
      detail: input.protocolIdentityVerified
        ? 'Verified Locker Phycer HTTP protocol identity (beyond bare /health)'
        : 'NOT_VERIFIED — health 200 alone is not protocol identity',
    },
    {
      id: 'traefik-route',
      label: 'Traefik Route -> :8092 Agreement',
      passed: input.traefikRouteMatches8092,
      detail: input.traefikRouteMatches8092
        ? 'Traefik ingress routes directly to canonical :8092 listener'
        : 'NOT_VERIFIED — reverse-proxy route agreement unattested',
    },
    {
      id: 'interlink-handshakes',
      label: 'cAPI (:3003) / CAPPO / Gnomledger Handshakes',
      passed: input.interlinkHandshakesVerified,
      detail: input.interlinkHandshakesVerified
        ? 'Live authenticated handshakes confirmed across cAPI, CAPPO, and Gnomledger'
        : 'NOT_VERIFIED — URL configuration or reachability is not authorization proof',
    },
    {
      id: 'ci-outbox',
      label: 'CI, PyJWT/Pillow Deps & Postgres Outbox Acceptance',
      passed: input.ciAndOutboxTestsPassing,
      detail: input.ciAndOutboxTestsPassing
        ? 'Current pytest, dependency, and PostgreSQL restart outbox checks passing'
        : 'NOT_VERIFIED — attach current CI workflow & outbox acceptance run',
    },
  ];

  const passedGates = gates.filter((g) => g.passed).length;
  const verifiedRuntimeState: LockerPhycerTruthGateResult['verifiedRuntimeState'] =
    forbiddenPortDetected
      ? 'FORBIDDEN_PORT_REJECTED'
      : passedGates === gates.length
        ? 'VERIFIED'
        : 'NOT_VERIFIED';

  return {
    verifiedRuntimeState,
    forbiddenPortDetected,
    passedGates,
    totalGates: gates.length,
    gates,
  };
}

/**
 * Verifies the OSCAL 1.1.2 Assessment Results package:
 * - Contiguous Merkle DAG parent-child root linkage across sorted epochs (140 -> 141 -> 142)
 * - Exact tip alignment against sovereign-registers.cr3MerkleRoot & cr4EpochClock
 * - Law Zero consequence invariant ($0 CAD delta across registers and every event)
 * - CR1 fence lock & live-host-attestation memory sanity bounds
 */
export function verifyOscalAssessment(
  pkg: OscalAssessmentPackage,
  simulateTamperEpoch: number | null = null
): OscalVerificationResult {
  const ar = pkg['assessment-results'];
  const registers = ar['sovereign-registers'];
  const host = ar['live-host-attestation'];

  // Sort ascending by epoch for deterministic forward hash-chain verification
  const chronological = [...ar['merkle-dag-lineage']].sort((a, b) => a.epoch - b.epoch);

  let brokenAtEpoch: number | null = null;
  let expectedRoot: string | null = null;
  let observedRoot: string | null = null;
  let eventsVerified = 0;

  const eventChecks = chronological.map((evt, idx) => {
    const prev = idx > 0 ? chronological[idx - 1] : null;
    const isTampered = simulateTamperEpoch !== null && evt.epoch === simulateTamperEpoch;
    const effectivePrevRoot = isTampered
      ? `tampered_${evt.epoch}_000000000000000000000000000000000000000000000000`
      : evt.prevRoot;

    const linkedToPrev = prev ? effectivePrevRoot === prev.nextRoot : !isTampered;
    const zeroDeltaCad = evt.consequenceDeltaCad === 0;

    if (linkedToPrev && zeroDeltaCad) {
      eventsVerified += 1;
    } else if (brokenAtEpoch === null) {
      brokenAtEpoch = evt.epoch;
      expectedRoot = prev ? prev.nextRoot : evt.prevRoot;
      observedRoot = effectivePrevRoot;
    }

    return {
      id: evt.id,
      epoch: evt.epoch,
      linkedToPrev,
      zeroDeltaCad,
      tampered: isTampered,
      effectivePrevRoot,
      nextRoot: evt.nextRoot,
    };
  });

  const tip = chronological[chronological.length - 1];
  const tipRootMatchesCr3 = Boolean(tip && tip.nextRoot === registers.cr3MerkleRoot);
  const tipEpochMatchesCr4 = Boolean(tip && tip.epoch === registers.cr4EpochClock);
  const lawZeroZeroLoss =
    registers.lawZeroConsequenceDeltaCad === 0 &&
    chronological.every((e) => e.consequenceDeltaCad === 0);
  const fenceLocked = registers.cr1FenceLocked === true;
  const hostMemoryConsistent =
    host.totalMemMb > 0 &&
    host.freeMemMb <= host.totalMemMb &&
    host.processHeapUsedMb <= host.processRssMb;

  const valid =
    brokenAtEpoch === null &&
    tipRootMatchesCr3 &&
    tipEpochMatchesCr4 &&
    lawZeroZeroLoss &&
    fenceLocked &&
    hostMemoryConsistent &&
    chronological.length > 0;

  return {
    valid,
    verdictLabel: valid
      ? `VERIFIED · ${eventsVerified}/${chronological.length} MERKLE EPOCHS + CR3 TIP MATCH`
      : `FAIL-CLOSED · MERKLE BREAK AT EPOCH ${brokenAtEpoch ?? registers.cr4EpochClock}`,
    eventsVerified,
    totalEvents: chronological.length,
    tipRootMatchesCr3,
    tipEpochMatchesCr4,
    lawZeroZeroLoss,
    fenceLocked,
    hostMemoryConsistent,
    brokenAtEpoch,
    expectedRoot,
    observedRoot,
    eventChecks,
  };
}

export function buildCoupledOscalExport(
  basePkg: OscalAssessmentPackage,
  liveOverlay: {
    cloudCoupling: 'intertwined' | 'separated';
    virtualDbQueries: number;
    virtualDbSourceMutationsBytes: number;
    virtualDbBaselineDigest: string;
    latestReceiptDigest: string | null;
  }
) {
  const ar = basePkg['assessment-results'];
  return {
    'assessment-results': {
      ...ar,
      'sovereign-registers': {
        ...ar['sovereign-registers'],
        cr0Mode: liveOverlay.cloudCoupling === 'separated' ? '0x01' : '0x03',
      },
      'coupled-virtualdb-companion': {
        activeCoupling: liveOverlay.cloudCoupling,
        virtualDbQueriesExecuted: liveOverlay.virtualDbQueries,
        sourceDiskMutationsBytes: liveOverlay.virtualDbSourceMutationsBytes,
        baselineDigest: liveOverlay.virtualDbBaselineDigest,
        latestVfrac1Digest: liveOverlay.latestReceiptDigest ?? 'no-queries-dispatched-yet',
        lineageTipAnchor: 'RCPT-1190 (sha256:383529c93b4c1928)',
      },
      'provenance-disclosure':
        'Base live-host-attestation (2026-11-22T21:20:54.727Z) and Merkle epochs 140-142 preserve the imported OSCAL 1.1.2 snapshot verbatim; coupled-virtualdb-companion reflects current browser session state.',
    },
  };
}
