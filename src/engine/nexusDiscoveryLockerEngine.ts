/**
 * Veklom Nexus Integration Engine — Agent Discovery, x402 Precheck & Locker Phycer (:8092)
 *
 * Integrates deployment `https://anthony-millwater-property.vercel.app/`
 * (Source: `main` · commit `e0930d9` — `feat: integrate discovery and locker subsystems`)
 * into Skies by Veklom with strict fail-closed anti-replay and "No False Claims"
 * 6-link runtime verification invariants.
 */

export const NEXUS_DEPLOYMENT_META = {
  name: 'Veklom Nexus — x402 Sovereign Hub & V-Chip Cluster',
  url: 'https://anthony-millwater-property.vercel.app/',
  branch: 'main',
  commitSha: 'e0930d9',
  commitMessage: 'feat: integrate discovery and locker subsystems',
  lockerSpecCommit: 'ab12f73',
  runtimeContract: 'eip155:84532 · Base USDC',
  recipientAddress: '0x3a74772e925b54F7dAD7FD95c9f97025033f970',
  defaultSpendCapUsdc: 50,
  authorityTtlSeconds: 300,
  lockerPort: 8092,
  forbiddenPorts: [3000, 8000] as readonly number[],
  p0CellPipeline: 'cAPI:3003 → CAPPO → VFRAC-1',
} as const;

export const UNIFIED_VEKLOM_LOOP_STAGES = [
  {
    step: 1,
    title: 'Discovery Surface',
    endpoint: 'veklomdiscovery · /api/markets',
    detail: 'Lists governed x402 paid actions at $0.01+ USDC alongside /llms.txt and /.well-known/mcp.json.',
  },
  {
    step: 2,
    title: 'Scoped Authority',
    endpoint: '5m TTL + Lock VNP ($50)',
    detail: 'Backend-signed capability grant verified at both signature issuance and paid execution.',
  },
  {
    step: 3,
    title: 'Locker Phycer & V-PEC',
    endpoint: ':8092 P0 Cell · CR0 0x01',
    detail: 'Routes execution through cAPI:3003 → CAPPO → VFRAC-1 inside a microvm_guest boundary.',
  },
  {
    step: 4,
    title: 'Persisted Truth',
    endpoint: 'VFRAC-1 + Base txHash',
    detail: 'Records Base USDC settlement receipt and blocks duplicate txHash replays fail-closed.',
  },
] as const;

export interface DiscoveryMiniMarket {
  id: string;
  name: string;
  routePath: string;
  priceUsdc: number;
  category: 'compute' | 'compliance' | 'inference' | 'attestation';
  sovereignZone: string;
  description: string;
  settlementCount: number;
  verifiedRoute: boolean;
}

export interface X402AcceptOption {
  scheme: 'exact';
  network: string;
  asset: string;
  payTo: string;
  amount: string;
  maxAmountRequired: string;
  resource: string;
  extra: {
    protocol: 'veklom-nexus-vnp';
    commit: string;
    recipient: string;
  };
}

export interface Vfrac1Receipt {
  schema: 'VFRAC-1';
  issuer: 'Veklom-LockerPhycer/2.0';
  receiptId: string;
  epoch: number;
  timestamp: string;
  operation: {
    routePath: string;
    network: string;
    amountUsdc: number;
    txHash: string;
    pipeline: string;
  };
  commitments: {
    baselineDigestBefore: string;
    baselineDigestAfter: string;
    sourceMutations: 0;
    zeroMutationProven: true;
  };
  lineage: {
    parentHash: string;
    rfc8785Digest: string;
  };
  certificate: {
    algorithm: 'Ed25519';
    publicKeyHex: string;
    signatureHex: string;
  };
}

export interface X402PrecheckRequest {
  routePath: string;
  amountUsdc: number;
  spendCapUsdc: number;
  authorityGranted: boolean;
  authorityIssuedAtMs?: number;
  vaultFrozen?: boolean;
  txHash?: string;
  network?: 'Base' | 'Solana' | 'Polygon' | 'Algorand';
}

export interface X402PrecheckVerdict {
  httpStatus: 200 | 402 | 403 | 409;
  code:
    | 'SETTLED_VERIFIED'
    | 'HTTP_402_PAYMENT_REQUIRED'
    | 'DENY_VAULT_FROZEN'
    | 'DENY_SPEND_CAP_EXCEEDED'
    | 'DENY_AUTHORITY_TTL_EXPIRED'
    | 'DENY_TX_HASH_REPLAY';
  settled: boolean;
  routePath: string;
  amountUsdc: number;
  spendCapUsdc: number;
  network: string;
  txHash: string | null;
  consequenceDeltaUsdc: number;
  message: string;
  checkedAtIso: string;
  accepts?: X402AcceptOption[];
}

export interface LockerPhycerLink {
  index: number;
  id: string;
  label: string;
  target: string;
  verified: boolean;
  detail: string;
}

export interface LockerPhycerChainReport {
  verifiedRuntimeState: 'VERIFIED' | 'NOT_VERIFIED';
  passedLinks: number;
  totalLinks: number;
  truthBoundaryNotice: string;
  links: LockerPhycerLink[];
  evaluatedAtIso: string;
}

export interface P0CellTraceEntry {
  traceId: string;
  actionLabel: string;
  routePath: string;
  pipeline: string;
  cr0Mode: string;
  txHash: string;
  amountUsdc: number;
  status: 'COMMITTED' | 'BLOCKED_REPLAY' | 'BLOCKED_FROZEN' | 'CHALLENGE_402';
  receiptId?: string;
  recordedAtIso: string;
}

const VALID_ROUTE_PATH_RE = /^\/[a-zA-Z0-9/_-]{1,64}$/;
const VALID_TX_HASH_RE = /^0x[a-fA-F0-9]{16,64}$/;

export function createInitialMiniMarkets(): DiscoveryMiniMarket[] {
  return [
    {
      id: 'mkt-law25-blind-eval',
      name: 'Law 25 Blinded Prompt Verification',
      routePath: '/v1/nexus/markets/law25-blind-eval',
      priceUsdc: 0.01,
      category: 'compliance',
      sovereignZone: 'ca-yul-02',
      description: 'Validates bilingual RAMQ/SIN blinding before an external agent call leaves Canada.',
      settlementCount: 0,
      verifiedRoute: false,
    },
    {
      id: 'mkt-spot-arbitrage-quote',
      name: 'Sovereign Spot & Egress Quote',
      routePath: '/v1/nexus/markets/spot-arbitrage-quote',
      priceUsdc: 0.02,
      category: 'compute',
      sovereignZone: 'ca-yyz-01',
      description: 'Returns a signed egress-physics and Canadian spot routing quote for batch GPU jobs.',
      settlementCount: 0,
      verifiedRoute: false,
    },
  ];
}

export function createMiniMarketEntry(input: {
  name: string;
  routeSlug: string;
  priceUsdc: number;
  category: DiscoveryMiniMarket['category'];
  sovereignZone: string;
  description: string;
}): { ok: true; market: DiscoveryMiniMarket } | { ok: false; error: string } {
  const cleanName = input.name.trim();
  if (cleanName.length < 3 || cleanName.length > 72) {
    return { ok: false, error: 'Market name must be 3–72 characters.' };
  }

  const normalizedSlug = input.routeSlug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (normalizedSlug.length < 2 || normalizedSlug.length > 40) {
    return { ok: false, error: 'Route slug must contain 2–40 lowercase letters, digits, or hyphens.' };
  }

  const routePath = `/v1/nexus/markets/${normalizedSlug}`;
  if (!VALID_ROUTE_PATH_RE.test(routePath)) {
    return { ok: false, error: 'Invalid x402 route path.' };
  }

  const price = Number(input.priceUsdc);
  if (!Number.isFinite(price) || price < 0.01 || price > 50) {
    return { ok: false, error: 'Mini-market price must be between $0.01 and $50.00 USDC.' };
  }

  return {
    ok: true,
    market: {
      id: `mkt-${normalizedSlug}-${Date.now().toString(36)}`,
      name: cleanName,
      routePath,
      priceUsdc: Number(price.toFixed(2)),
      category: input.category,
      sovereignZone: input.sovereignZone,
      description: input.description.trim() || 'Scoped x402 mini-market endpoint governed by Lock VNP.',
      settlementCount: 0,
      verifiedRoute: false,
    },
  };
}

/**
 * Fail-closed x402 Precheck & Settlement Verifier:
 *  - Unpaid request (no txHash) -> HTTP 402 Payment Required (ΔC = 0)
 *  - Missing or expired 5-minute authority grant -> HTTP 403 (ΔC = 0)
 *  - Amount exceeds Lock VNP spend cap ($50 default) -> HTTP 403 (ΔC = 0)
 *  - Replayed txHash -> HTTP 409 DENY_TX_HASH_REPLAY (ΔC = 0)
 *  - Valid txHash + active grant + within cap -> HTTP 200 SETTLED_VERIFIED
 */
export function evaluateX402Precheck(
  req: X402PrecheckRequest,
  seenTxHashes: ReadonlySet<string>,
  nowMs: number = Date.now()
): X402PrecheckVerdict {
  const checkedAtIso = new Date(nowMs).toISOString();
  const routePath = VALID_ROUTE_PATH_RE.test(req.routePath) ? req.routePath : '/api/v1';
  const amountUsdc = Math.max(0.01, Math.min(10_000, Number(req.amountUsdc) || 0.01));
  const spendCapUsdc = Math.max(1, Math.min(5_000, Number(req.spendCapUsdc) || NEXUS_DEPLOYMENT_META.defaultSpendCapUsdc));
  const network = req.network ?? 'Base';
  const cleanTx = req.txHash?.trim() ?? '';
  const amountMicroUsdc = String(Math.round(amountUsdc * 1_000_000));
  const accepts: X402AcceptOption[] = [
    {
      scheme: 'exact',
      network: network === 'Base' ? 'eip155:84532' : network.toLowerCase(),
      asset: 'USDC',
      payTo: NEXUS_DEPLOYMENT_META.recipientAddress,
      amount: amountMicroUsdc,
      maxAmountRequired: amountMicroUsdc,
      resource: routePath,
      extra: {
        protocol: 'veklom-nexus-vnp',
        commit: NEXUS_DEPLOYMENT_META.commitSha,
        recipient: NEXUS_DEPLOYMENT_META.recipientAddress,
      },
    },
  ];

  if (req.vaultFrozen) {
    return {
      httpStatus: 403,
      code: 'DENY_VAULT_FROZEN',
      settled: false,
      routePath,
      amountUsdc,
      spendCapUsdc,
      network,
      txHash: cleanTx || null,
      consequenceDeltaUsdc: 0,
      message: `Vault Frozen Kill Switch active: blocked $${amountUsdc.toFixed(2)} USDC on ${routePath} fail-closed (ΔC = $0.00).`,
      checkedAtIso,
    };
  }

  if (amountUsdc > spendCapUsdc) {
    return {
      httpStatus: 403,
      code: 'DENY_SPEND_CAP_EXCEEDED',
      settled: false,
      routePath,
      amountUsdc,
      spendCapUsdc,
      network,
      txHash: cleanTx || null,
      consequenceDeltaUsdc: 0,
      message: `Lock VNP blocked $${amountUsdc.toFixed(2)} USDC: exceeds configured $${spendCapUsdc.toFixed(2)} cap (ΔC = $0.00).`,
      checkedAtIso,
    };
  }

  if (!cleanTx) {
    return {
      httpStatus: 402,
      code: 'HTTP_402_PAYMENT_REQUIRED',
      settled: false,
      routePath,
      amountUsdc,
      spendCapUsdc,
      network,
      txHash: null,
      consequenceDeltaUsdc: 0,
      message: `HTTP 402 Payment Required on ${routePath}. Present $${amountUsdc.toFixed(2)} USDC (${NEXUS_DEPLOYMENT_META.runtimeContract}) to ${NEXUS_DEPLOYMENT_META.recipientAddress.slice(0, 12)}…`,
      checkedAtIso,
      accepts,
    };
  }

  const authorityExpired =
    !req.authorityGranted ||
    (typeof req.authorityIssuedAtMs === 'number' &&
      nowMs - req.authorityIssuedAtMs > NEXUS_DEPLOYMENT_META.authorityTtlSeconds * 1000);

  if (authorityExpired) {
    return {
      httpStatus: 403,
      code: 'DENY_AUTHORITY_TTL_EXPIRED',
      settled: false,
      routePath,
      amountUsdc,
      spendCapUsdc,
      network,
      txHash: cleanTx,
      consequenceDeltaUsdc: 0,
      message: 'Scoped 5-minute backend authority grant is missing or expired. Authorize before execution.',
      checkedAtIso,
    };
  }

  if (!VALID_TX_HASH_RE.test(cleanTx)) {
    return {
      httpStatus: 402,
      code: 'HTTP_402_PAYMENT_REQUIRED',
      settled: false,
      routePath,
      amountUsdc,
      spendCapUsdc,
      network,
      txHash: cleanTx,
      consequenceDeltaUsdc: 0,
      message: 'Malformed Base txHash proof. Provide a valid 0x-prefixed hex settlement hash.',
      checkedAtIso,
    };
  }

  if (seenTxHashes.has(cleanTx.toLowerCase())) {
    return {
      httpStatus: 409,
      code: 'DENY_TX_HASH_REPLAY',
      settled: false,
      routePath,
      amountUsdc,
      spendCapUsdc,
      network,
      txHash: cleanTx,
      consequenceDeltaUsdc: 0,
      message: `Replay blocked: txHash ${cleanTx.slice(0, 14)}… was already consumed in persisted VFRAC-1 ledger (ΔC = $0.00).`,
      checkedAtIso,
    };
  }

  return {
    httpStatus: 200,
    code: 'SETTLED_VERIFIED',
    settled: true,
    routePath,
    amountUsdc,
    spendCapUsdc,
    network,
    txHash: cleanTx,
    consequenceDeltaUsdc: amountUsdc,
    message: `Settled $${amountUsdc.toFixed(2)} USDC on ${network} for ${routePath} under Lock VNP ($${spendCapUsdc.toFixed(2)} cap).`,
    checkedAtIso,
  };
}

/**
 * Evaluates the Locker Phycer (:8092) 6-Link Runtime Verification Chain.
 * Enforces the strict "No False Claims" rule: ALL 6 links must pass before
 * `verifiedRuntimeState` transitions from `NOT_VERIFIED` to `VERIFIED`.
 */
export function evaluateLockerPhycerChain(signals: {
  discoverySpecsLive: boolean;
  lockVnpCapArmed: boolean;
  agreementsAccepted: boolean;
  outboxCanaryDelivered: boolean;
  p0CellTraceRecorded: boolean;
  externalLocker8092Attested: boolean;
}): LockerPhycerChainReport {
  const links: LockerPhycerLink[] = [
    {
      index: 1,
      id: 'discovery-specs',
      label: 'Machine Discovery Endpoints',
      target: '/llms.txt · /.well-known/mcp.json · /openapi.json · /status',
      verified: signals.discoverySpecsLive,
      detail: signals.discoverySpecsLive
        ? 'All 4 machine-readable discovery endpoints responding HTTP 200 on live Skies control plane.'
        : 'Probe machine discovery endpoints to verify live availability.',
    },
    {
      index: 2,
      id: 'lock-vnp-cap',
      label: 'Lock VNP Spend Cap & 5m TTL',
      target: 'HTTP 402 Gate · $50 USDC Cap',
      verified: signals.lockVnpCapArmed,
      detail: signals.lockVnpCapArmed
        ? 'x402 precheck gate armed; unpaid calls return HTTP 402 and duplicate txHashes fail closed.'
        : 'Lock VNP precheck gate not yet armed.',
    },
    {
      index: 3,
      id: 'agreements-gate',
      label: 'Operator Agreements & Law 25 Disclosure',
      target: 'Signed-in Agreement Ledger',
      verified: signals.agreementsAccepted,
      detail: signals.agreementsAccepted
        ? 'Current sovereign operating agreements accepted and recorded.'
        : 'Pending explicit operator agreement acceptance.',
    },
    {
      index: 4,
      id: 'outbox-canary',
      label: 'Durable Outbox Canary Relay',
      target: 'POST /v1/nexus/locker-canary',
      verified: signals.outboxCanaryDelivered,
      detail: signals.outboxCanaryDelivered
        ? 'Outbox canary delivered cleanly with monotonic sequence receipt.'
        : 'Run Test Outbox Canary to verify durable relay state.',
    },
    {
      index: 5,
      id: 'p0-cell-trace',
      label: 'P0 Governed Execution Cell',
      target: 'cell_executor · microvm_guest · CR0 0x01',
      verified: signals.p0CellTraceRecorded,
      detail: signals.p0CellTraceRecorded
        ? 'At least one governed Discovery / x402 execution recorded through cAPI:3003 → CAPPO → VFRAC-1.'
        : 'Execute a paid Discovery Mini-Market or x402 probe to record a P0 Cell trace.',
    },
    {
      index: 6,
      id: 'locker-8092-daemon',
      label: 'External Locker Phycer Daemon (:8092)',
      target: '127.0.0.1:8092 (Ports 3000 & 8000 forbidden)',
      verified: signals.externalLocker8092Attested,
      detail: signals.externalLocker8092Attested
        ? 'External Locker Phycer (:8092) hardware daemon attested.'
        : 'External :8092 daemon not locally bound in this cloud sandbox — held honestly at NOT_VERIFIED.',
    },
  ];

  const passedLinks = links.filter((l) => l.verified).length;
  const allVerified = passedLinks === links.length;

  return {
    verifiedRuntimeState: allVerified ? 'VERIFIED' : 'NOT_VERIFIED',
    passedLinks,
    totalLinks: links.length,
    truthBoundaryNotice:
      'No False Claims: Source commits main@e0930d9 and ab12f73 define intended behavior, not live external :8092 deployment proof. All 6 links must agree before verified_runtime_state leaves NOT_VERIFIED.',
    links,
    evaluatedAtIso: new Date().toISOString(),
  };
}
