/**
 * Deterministic Sliding-Window Rate Limiter & Input Boundary Guard
 *
 * Enforces per-route, per-client request-per-minute (RPM) limits,
 * Canadian sovereign zone allowlists, and strict payload length caps.
 */

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetEpochSec: number;
  retryAfterSec: number;
}

export interface RouteRatePolicy {
  routePattern: string;
  limitRpm: number;
  windowMs: number;
  rationale: string;
}

export const SOVEREIGN_CANADIAN_ZONES = [
  'ca-yul-02',
  'ca-yyz-01',
  'ca-yvr-03',
  'ca-central-1',
  'canadaeast',
  'canadacentral',
] as const;

export type SovereignCanadianZone = (typeof SOVEREIGN_CANADIAN_ZONES)[number];

export const ROUTE_RATE_POLICIES: RouteRatePolicy[] = [
  {
    routePattern: 'POST /v1/falsification/run',
    limitRpm: 20,
    windowMs: 60_000,
    rationale: 'CPU-intensive 3,200+ case falsification suite; protected against compute exhaustion.',
  },
  {
    routePattern: 'POST /v1/ledger/commit',
    limitRpm: 60,
    windowMs: 60_000,
    rationale: 'FIDO2 AAL3 Cold Key epoch sealing; prevents hardware tap flooding.',
  },
  {
    routePattern: 'POST /v1/cells/execute',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'MicroVM Bucket B staging boundary; guards hypervisor slot allocation.',
  },
  {
    routePattern: 'POST /v1/cells/:id/evaporate',
    limitRpm: 240,
    windowMs: 60_000,
    rationale: 'High-priority emergency O(1) key-shred stop channel.',
  },
  {
    routePattern: 'POST /v1/policies/compile',
    limitRpm: 240,
    windowMs: 60_000,
    rationale: 'VekCode .asd recursive-descent AST + Cedar compiler.',
  },
  {
    routePattern: 'POST /v1/governance/pia/validate',
    limitRpm: 180,
    windowMs: 60_000,
    rationale: 'Quebec Law 25 bilingual RAMQ/SIN validation & PIA digesting.',
  },
  {
    routePattern: 'PATCH /v1/switchboard/registers',
    limitRpm: 180,
    windowMs: 60_000,
    rationale: 'CR0–CR4 mode switching and hybrid cloud burst control.',
  },
  {
    routePattern: 'POST /v1/webmcp/tools/invoke',
    limitRpm: 300,
    windowMs: 60_000,
    rationale: 'Hardened WebMCP Cedar partial-eval + 2-pass PII gateway.',
  },
  {
    routePattern: 'POST /v1/virtualdb/deltas/query',
    limitRpm: 600,
    windowMs: 60_000,
    rationale: 'Two-Pass RAM overlay SQL throughput lane.',
  },
  {
    routePattern: 'GET /v1/mesh/corridor/nodes',
    limitRpm: 600,
    windowMs: 60_000,
    rationale: 'Federated Canadian IXP corridor status inspection.',
  },
  {
    routePattern: 'POST /v1/mesh/corridor/heal',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'Byzantine quorum (>=2 witnesses) autonomous corridor self-heal.',
  },
  {
    routePattern: 'GET /v1/audit/bundle',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'OSCAL 1.1.2 verification & live host attestation bundle.',
  },
  {
    routePattern: 'GET /v1/enterprise/audit-status',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'Live server audit, rate-limit policy & boundary disclosure endpoint.',
  },
  {
    routePattern: 'POST /v1/trust/validate-dsn',
    limitRpm: 180,
    windowMs: 60_000,
    rationale: 'Customer DSN TLS, password-redaction, metadata SSRF & Law 25 admission check.',
  },
  {
    routePattern: 'POST /v1/trust/probe-dsn-network',
    limitRpm: 30,
    windowMs: 60_000,
    rationale: 'SSRF-hardened outbound DNS + pinned-IP TLS/PG-SSL handshake probe (strict 30 RPM cap).',
  },
  {
    routePattern: 'POST /v1/trust/deploy-kit',
    limitRpm: 60,
    windowMs: 60_000,
    rationale: 'Canadian bare-metal Caddy/WireGuard/Docker/preflight deployment bundle generator.',
  },
  {
    routePattern: 'POST /v1/trust/fido2/challenge',
    limitRpm: 60,
    windowMs: 60_000,
    rationale: 'Single-use 32-byte cryptographic challenge issuance with 120s TTL.',
  },
  {
    routePattern: 'POST /v1/trust/fido2/verify',
    limitRpm: 60,
    windowMs: 60_000,
    rationale: 'Single-use WebAuthn / Ed25519 signature verification & replay-burn monotonic counter.',
  },
  {
    routePattern: 'GET /v1/trust/certification-evidence',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'Reads verified HERMETIC.1, FALS-MATRIX.1, DOSSIER.1, and SPEC.1 evidence artifacts.',
  },
  {
    routePattern: 'POST /v1/trust/certification-evidence/run',
    limitRpm: 20,
    windowMs: 60_000,
    rationale: 'Executes 26-pass adversarial falsification suite & regenerates disk evidence reports.',
  },
  {
    routePattern: 'GET /v1/substrate/host-specs',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'Live physical host CPU/RAM/OS introspection via real Node.js os.* APIs.',
  },
  {
    routePattern: 'POST /v1/substrate/placement-evaluate',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'Owned-hardware vs. Canadian cloud overflow placement strategy & locality proof evaluation.',
  },
  {
    routePattern: 'GET /v1/substrate/stamp-probes',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'RFC 8762 STAMP + MAD (50% breakdown point) outlier rejection metrology.',
  },
  {
    routePattern: 'POST /v1/substrate/trial-calendar-check',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'Mon–Fri 09:00–17:00 graceful-restriction calendar guard evaluation.',
  },
  {
    routePattern: 'GET /v1/substrate/credit-flywheel',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'Asymptotic credit regeneration curve & idle-freeze SHA-256 invariant anchor.',
  },
  {
    routePattern: 'POST /v1/substrate/sabotage-demo',
    limitRpm: 60,
    windowMs: 60_000,
    rationale: 'Live 60-second sabotage simulation with real O(1) 32-byte key-shred microsecond timing.',
  },
  {
    routePattern: 'GET /v1/substrate/metrics/stream',
    limitRpm: 30,
    windowMs: 60_000,
    rationale: 'Live SSE hardware CPU/RAM/latency telemetry stream (max 16 concurrent clients).',
  },
  {
    routePattern: 'POST /v1/substrate/test-replay',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'Single-use permit commit + immediate replay rejection (DENY_REPLAYED_OPERATION, Delta C = 0).',
  },
  {
    routePattern: 'POST /v1/substrate/arbitrage-evaluate',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'Late-2026 stranded GPU egress physics, marginal power margin, 3-year TCO & Ontario IESO grid-flex evaluator.',
  },
  {
    routePattern: 'GET /.well-known/mcp.json',
    limitRpm: 240,
    windowMs: 60_000,
    rationale: 'Machine-readable MCP & x402 Discovery manifest.',
  },
  {
    routePattern: 'GET /status',
    limitRpm: 240,
    windowMs: 60_000,
    rationale: 'Live Veklom Nexus & Skies control-plane runtime status.',
  },
  {
    routePattern: 'GET /openapi.json',
    limitRpm: 240,
    windowMs: 60_000,
    rationale: 'OpenAPI 3.1 contract for Agent Discovery & x402 endpoints.',
  },
  {
    routePattern: 'GET /v1/nexus/state',
    limitRpm: 240,
    windowMs: 60_000,
    rationale: 'Veklom Nexus Discovery markets, Lock VNP config, P0 cell traces & 6-link Locker Phycer chain.',
  },
  {
    routePattern: 'POST /v1/nexus/config',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'Updates Lock VNP spend cap, Vault Frozen kill switch, network, or registers a validated mini-market.',
  },
  {
    routePattern: 'POST /v1/nexus/x402-precheck',
    limitRpm: 180,
    windowMs: 60_000,
    rationale: 'Live HTTP 402 Payment Required challenge, anti-replay verification & Ed25519 VFRAC-1 receipt issuance.',
  },
  {
    routePattern: 'POST /v1/nexus/locker-canary',
    limitRpm: 120,
    windowMs: 60_000,
    rationale: 'Records operator agreements or executes durable outbox canary without falsifying external :8092 state.',
  },
  {
    routePattern: 'GET /.well-known/smartbridge.json',
    limitRpm: 240,
    windowMs: 60_000,
    rationale: 'Auto-discovery manifest for Veklom SmartBridge Hub (OpenAI + Veklom V-Link) ports & health.',
  },
  {
    routePattern: 'POST /v1/chat/completions',
    limitRpm: 180,
    windowMs: 60_000,
    rationale: 'OpenAI-compatible SmartBridge chat completions router with PII/secret blinding & Kill Switch.',
  },
  {
    routePattern: 'POST /api/bridge/vlink/invoke',
    limitRpm: 180,
    windowMs: 60_000,
    rationale: 'Veklom V-Link bidirectional bus for cross-app state sync, x402 safety checks & Merkle receipts.',
  },
  {
    routePattern: 'POST /mcp',
    limitRpm: 180,
    windowMs: 60_000,
    rationale: 'JSON-RPC 2.0 MCP endpoint for Veklom V-Link tools and health discovery.',
  },
  {
    routePattern: 'POST /v1/smartbridge/sync',
    limitRpm: 60,
    windowMs: 60_000,
    rationale: 'SSRF-hardened outbound bidirectional heartbeat & Veklom V-Link sync to paired Veklom Nexus hub.',
  },
];

export const INPUT_FIELD_LIMITS = {
  maxAsdSourceChars: 16_384,
  maxPiiTextChars: 8_192,
  maxSqlChars: 2_048,
  maxToolNameChars: 96,
  maxRuntimeNameChars: 48,
} as const;

export function isSovereignCanadianZone(zone: unknown): zone is SovereignCanadianZone {
  return (
    typeof zone === 'string' &&
    (SOVEREIGN_CANADIAN_ZONES as readonly string[]).includes(zone.trim().toLowerCase())
  );
}

export function validateStringLength(
  value: unknown,
  maxChars: number,
  fieldName: string
): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof value !== 'string') {
    return { ok: false, error: `${fieldName} must be a UTF-8 string.` };
  }
  if (value.length > maxChars) {
    return {
      ok: false,
      error: `${fieldName} exceeds maximum allowed length of ${maxChars} characters (received ${value.length}).`,
    };
  }
  return { ok: true, value };
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly maxTrackedKeys: number;

  constructor(maxTrackedKeys = 5_000) {
    this.maxTrackedKeys = maxTrackedKeys;
  }

  public check(
    bucketKey: string,
    limit: number,
    windowMs = 60_000,
    nowMs = Date.now()
  ): RateLimitDecision {
    const cutoff = nowMs - windowMs;
    const existing = this.buckets.get(bucketKey) ?? [];
    const active = existing.filter((ts) => ts > cutoff);

    if (active.length >= limit) {
      const oldestActive = active[0] ?? nowMs;
      const retryAfterMs = Math.max(1_000, oldestActive + windowMs - nowMs);
      this.buckets.set(bucketKey, active);
      return {
        allowed: false,
        limit,
        remaining: 0,
        resetEpochSec: Math.ceil((oldestActive + windowMs) / 1000),
        retryAfterSec: Math.ceil(retryAfterMs / 1000),
      };
    }

    active.push(nowMs);

    // Bounded memory eviction: prevent unbounded map growth under IP spray
    if (!this.buckets.has(bucketKey) && this.buckets.size >= this.maxTrackedKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) {
        this.buckets.delete(oldestKey);
      }
    }
    this.buckets.set(bucketKey, active);

    const oldest = active[0] ?? nowMs;
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - active.length),
      resetEpochSec: Math.ceil((oldest + windowMs) / 1000),
      retryAfterSec: 0,
    };
  }

  public reset(): void {
    this.buckets.clear();
  }
}
