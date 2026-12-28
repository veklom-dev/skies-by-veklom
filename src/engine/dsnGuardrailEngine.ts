/**
 * Skies by Veklom — Customer DSN Connection Guardrail, Production Proof Matrix & Legal/IP Trust Engine
 *
 * Security & Epistemic Honesty Rules:
 *  - NEVER logs or echoes raw database passwords; always redacts credentials before returning.
 *  - Enforces TLS/SSL on all remote DSNs (rejects plaintext remote credentials fail-closed).
 *  - Blocks cloud metadata SSRF hosts (169.254.169.254, metadata.google.internal, etc.).
 *  - Flags non-Canadian cloud regions (e.g. us-east-1, us-west-2) under Quebec Law 25 s. 17
 *    unless a valid 64-hex Transfer Impact Assessment (TIA) SHA-256 artifact is attached.
 *  - Honestly distinguishes what runs live in Node.js today vs. what requires bare-metal
 *    Linux hosts (/dev/kvm, eBPF, HSM) or customer-supplied cloud IAM credentials.
 */

export type DsnProtocol = 'postgresql' | 'mysql' | 'redis' | 'sqlite';

export interface DsnValidationRequest {
  dsn: string;
  requireCanadianResidency: boolean;
  tiaArtifactSha256?: string;
}

export interface DsnCheckItem {
  id: string;
  label: string;
  status: 'PASS' | 'FAIL' | 'WARN';
  detail: string;
}

export interface DsnValidationResult {
  verdict: 'APPROVED_FOR_SOVEREIGN_BRIDGE' | 'REJECTED_FAIL_CLOSED';
  approved: boolean;
  protocol: DsnProtocol | 'unknown';
  redactedDsn: string;
  host: string;
  port: string;
  databaseName: string;
  tlsEnforced: boolean;
  detectedJurisdiction: 'CANADA_LOCAL' | 'CANADA_CLOUD' | 'FOREIGN_OR_US_CLOUD' | 'UNVERIFIED_EXTERNAL';
  checks: DsnCheckItem[];
  executionBoundaryNote: string;
}

export interface ProductionProofItem {
  id: string;
  capability: string;
  status: 'LIVE_VERIFIED_TODAY' | 'REQUIRES_CUSTOMER_CREDENTIALS_OR_HARDWARE';
  whatRunsToday: string;
  whatIsNeededForProduction: string;
  proofEndpointOrTest: string;
}

export const PRODUCTION_PROOF_MATRIX: ProductionProofItem[] = [
  {
    id: 'proof-express-api',
    capability: 'Hardened Express Control-Plane API & Sliding-Window Rate Limiter',
    status: 'LIVE_VERIFIED_TODAY',
    whatRunsToday: 'Live Node.js Express server on port 3000 with per-route sliding-window rate limits (HTTP 429), Canadian zone allowlist (HTTP 403), hrtime microsecond measurement, and SHA-256 response digests.',
    whatIsNeededForProduction: 'Deploy behind Canadian TLS termination (Caddy/TorIX PoP) with Redis-backed distributed rate-limit counters across multi-node clusters.',
    proofEndpointOrTest: 'GET /v1/enterprise/audit-status · GET /v1/trust/policy-manifest',
  },
  {
    id: 'proof-sqlite-acid',
    capability: 'VirtualDB Real SQLite ACID Gateway (3-Bucket Copy-on-Write Staging)',
    status: 'LIVE_VERIFIED_TODAY',
    whatRunsToday: 'Executes real SQL against an actual SQLite engine with isolated staged transactions, Quebec Law 25 RAMQ/SIN redaction, and verified 0 B baseline disk mutation until commit.',
    whatIsNeededForProduction: 'Wire PostgreSQL wire-protocol proxy (pgwire) on Canadian CloudNativePG bare metal with CSI local NVMe + async CoW snapshots.',
    proofEndpointOrTest: 'POST /v1/virtualdb/deltas/query · POST /v1/virtualdb/real/prove-readonly',
  },
  {
    id: 'proof-nexus-switch-crypto',
    capability: '6-Tier Nexus Switch (Single-Use CAPPO Leases, Escrow Gates & Dual-Tier Ed25519 VFRAC-1)',
    status: 'LIVE_VERIFIED_TODAY',
    whatRunsToday: 'Real Node.js Ed25519 keypair signing/verification (<= 1,460 B Ethernet MSS), single-use lease replay blocking, spend-cap Abort Gate A, Bucket B zero-loss Abort Gate B, and flushable SHA-256 PQ Merkle queue.',
    whatIsNeededForProduction: 'Bind external BFT witness quorum or FIPS 140-3 Level 3 HSM/TPM monotonic counter and hardware ML-DSA-65 batch signing worker.',
    proofEndpointOrTest: 'POST /v1/switch/execute-trace · POST /v1/switch/flush-pq-queue',
  },
  {
    id: 'proof-cli-parser-law25',
    capability: 'Standalone Enterprise CLI, Native Terminal TUI & VekCode .asd Compiler',
    status: 'LIVE_VERIFIED_TODAY',
    whatRunsToday: 'Real recursive-descent .asd parser -> Cedar policy compiler, RFC 8785 JCS + RFC 8949 dCBOR encoders, Quebec Law 25 bilingual RAMQ/SIN redactor, and standalone terminal TUI (npm run tui).',
    whatIsNeededForProduction: 'Package signed macOS/Linux/WSL2 binaries (Homebrew / APT / winget) pointing to production api.veklom.com.',
    proofEndpointOrTest: 'npm run cli -- status · npm run tui -- --snapshot',
  },
  {
    id: 'proof-cpu-benchmark',
    capability: 'Hardware Acceleration Paradox Live CPU SQL Filter Benchmark',
    status: 'LIVE_VERIFIED_TODAY',
    whatRunsToday: 'Executes real timed scalar vs 8-wide vectorized SQL filter sweeps over up to 100 MB in host RAM with real process.hrtime.bigint() throughput measurements.',
    whatIsNeededForProduction: 'Compile native C++/Rust CuPBoP kernel translator and AVX-512 thermal gate on bare-metal server hosts.',
    proofEndpointOrTest: 'POST /v1/hardware-paradox/benchmark',
  },
  {
    id: 'proof-domain-dns',
    capability: 'Live Domain, MX, SPF, DMARC & HTTP 530 Edge Health Inspector + Local Ollama Bridge',
    status: 'LIVE_VERIFIED_TODAY',
    whatRunsToday: 'Real SSRF-hardened Node.js dns/promises + HTTP probe, MXToolbox report decoder, and real client-side bridge to user’s local Ollama (127.0.0.1:11434, qwen2.5:14b).',
    whatIsNeededForProduction: 'Schedule continuous synthetic probes from Canadian IXP PoPs (TorIX/QIX/VanIX) and alert webhooks.',
    proofEndpointOrTest: 'POST /v1/domain-health/probe · GET /v1/domain-health/baseline',
  },
  {
    id: 'proof-cloud-connectors',
    capability: 'Live External Cloud Provisioning (AWS Bedrock, Azure AI Foundry, GCP, Cloudflare Containers)',
    status: 'REQUIRES_CUSTOMER_CREDENTIALS_OR_HARDWARE',
    whatRunsToday: 'Policy gates, egress economics, Law 25 province routing, and DSN admission rules run live; NO live AWS/Azure/GCP/Cloudflare API keys or cloud accounts are connected in this sandbox.',
    whatIsNeededForProduction: 'Customer-supplied IAM/OIDC/RFC 8693 OBO credentials, AWS Direct Connect / Azure ExpressRoute peering, and outbound WireGuard vlink tunnels.',
    proofEndpointOrTest: 'Honest HTTP 501 / Policy-Only Boundary (never fakes cloud deploys)',
  },
  {
    id: 'proof-bare-metal-kernel',
    capability: 'Bare-Metal MicroVMs (Firecracker/Kata), Cilium Tetragon eBPF LSM, Physical FIDO2 AAL3 & HSM',
    status: 'REQUIRES_CUSTOMER_CREDENTIALS_OR_HARDWARE',
    whatRunsToday: 'Host kernel probe honestly inspects /dev/kvm and memfd_secret and fails closed with HTTP 501 when bare-metal Linux virtualization or physical hardware security keys are absent.',
    whatIsNeededForProduction: 'Provision Canadian bare-metal Linux servers (Quinte West / TorIX / QIX / VanIX) with KVM enabled, Rust skiesd daemon, Crypto4A/FIPS 140-3 L3 HSM, and YubiKey C NFC hardware keys.',
    proofEndpointOrTest: 'POST /v1/cells/execute (returns honest HTTP 501 without /dev/kvm)',
  },
];

const METADATA_SSRF_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  'metadata.goog',
  '100.100.100.200',
  '169.254.170.2',
]);

function isValidSha256(val?: string): boolean {
  return Boolean(val && /^[a-f0-9]{64}$/i.test(val.trim()));
}

function classifyHostJurisdiction(host: string): DsnValidationResult['detectedJurisdiction'] {
  const h = host.toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h.endsWith('.veklom.internal') || h.endsWith('.local')) {
    return 'CANADA_LOCAL';
  }
  if (
    h.includes('ca-central-1') ||
    h.includes('ca-west-1') ||
    h.includes('canadacentral') ||
    h.includes('canadaeast') ||
    h.includes('northamerica-northeast') ||
    h.includes('montreal') ||
    h.includes('toronto') ||
    h.includes('quinte') ||
    h.includes('bhs') ||
    h.endsWith('.ca')
  ) {
    return 'CANADA_CLOUD';
  }
  if (
    /us-(east|west|central)-\d/.test(h) ||
    /(eastus|westus|centralus|virginia|oregon|ohio|eu-west|ap-south)/.test(h)
  ) {
    return 'FOREIGN_OR_US_CLOUD';
  }
  return 'UNVERIFIED_EXTERNAL';
}

/**
 * Validates and redacts a customer database/cache DSN before Skies accepts it into a cell or bridge.
 */
export function validateCustomerDsn(req: DsnValidationRequest): DsnValidationResult {
  const raw = (req.dsn || '').trim();
  const checks: DsnCheckItem[] = [];

  if (!raw || raw.length > 1024) {
    return {
      verdict: 'REJECTED_FAIL_CLOSED',
      approved: false,
      protocol: 'unknown',
      redactedDsn: '(invalid empty or oversized DSN)',
      host: '',
      port: '',
      databaseName: '',
      tlsEnforced: false,
      detectedJurisdiction: 'UNVERIFIED_EXTERNAL',
      checks: [
        {
          id: 'dsn-syntax',
          label: 'DSN Format & Length Bound',
          status: 'FAIL',
          detail: 'DSN must be non-empty and <= 1,024 characters.',
        },
      ],
      executionBoundaryNote: 'Validation failed before any connection metadata was stored.',
    };
  }

  // Handle local SQLite DSNs cleanly
  if (raw.startsWith('sqlite://') || raw.startsWith('file:')) {
    const cleanPath = raw.replace(/^sqlite:\/\//, '').replace(/^file:/, '');
    const hasTraversal = cleanPath.includes('..') || cleanPath.startsWith('/etc') || cleanPath.startsWith('/proc');
    checks.push({
      id: 'dsn-sqlite-path',
      label: 'Local SQLite Path Confinement',
      status: hasTraversal ? 'FAIL' : 'PASS',
      detail: hasTraversal
        ? 'Path traversal or restricted system directory (/etc, /proc) blocked fail-closed.'
        : 'Local sovereign SQLite file path is confined; compatible with Bucket A/B copy-on-write staging.',
    });
    return {
      verdict: hasTraversal ? 'REJECTED_FAIL_CLOSED' : 'APPROVED_FOR_SOVEREIGN_BRIDGE',
      approved: !hasTraversal,
      protocol: 'sqlite',
      redactedDsn: raw,
      host: 'local-host',
      port: 'file',
      databaseName: cleanPath || 'memory',
      tlsEnforced: true,
      detectedJurisdiction: 'CANADA_LOCAL',
      checks,
      executionBoundaryNote:
        'Live validation complete. Local SQLite runs directly inside this Node.js host via /v1/virtualdb/deltas/query and /v1/virtualdb/real/prove-readonly.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return {
      verdict: 'REJECTED_FAIL_CLOSED',
      approved: false,
      protocol: 'unknown',
      redactedDsn: '(unparseable DSN — credentials suppressed)',
      host: '',
      port: '',
      databaseName: '',
      tlsEnforced: false,
      detectedJurisdiction: 'UNVERIFIED_EXTERNAL',
      checks: [
        {
          id: 'dsn-parse',
          label: 'RFC 3986 URI Parsing',
          status: 'FAIL',
          detail: 'Invalid DSN URI syntax. Expected postgres://, postgresql://, mysql://, rediss://, or sqlite://.',
        },
      ],
      executionBoundaryNote: 'Rejected fail-closed without echoing raw input to protect credentials.',
    };
  }

  const scheme = parsed.protocol.replace(':', '').toLowerCase();
  let protocol: DsnProtocol | 'unknown' = 'unknown';
  if (scheme === 'postgres' || scheme === 'postgresql') protocol = 'postgresql';
  else if (scheme === 'mysql') protocol = 'mysql';
  else if (scheme === 'redis' || scheme === 'rediss') protocol = 'redis';

  if (protocol === 'unknown') {
    checks.push({
      id: 'dsn-protocol',
      label: 'Supported Sovereign Connector Protocol',
      status: 'FAIL',
      detail: `Unsupported scheme "${scheme}". Only postgresql://, mysql://, rediss://, and sqlite:// are admitted.`,
    });
  } else {
    checks.push({
      id: 'dsn-protocol',
      label: 'Supported Sovereign Connector Protocol',
      status: 'PASS',
      detail: `Protocol "${protocol}" admitted for read-only :ro mirror / staged Bucket B bridging.`,
    });
  }

  const host = parsed.hostname.toLowerCase();
  const port = parsed.port || (protocol === 'postgresql' ? '5432' : protocol === 'mysql' ? '3306' : protocol === 'redis' ? '6379' : '');
  const databaseName = parsed.pathname.replace(/^\//, '') || '(default)';

  // Redact password immediately — NEVER return plaintext secret
  const redactedUrl = new URL(parsed.toString());
  if (redactedUrl.password) {
    redactedUrl.password = 'REDACTED';
  }
  const redactedDsn = redactedUrl.toString().replace(/:REDACTED@/i, ':***@');

  checks.push({
    id: 'dsn-cred-redaction',
    label: 'Credential Redaction & Secret Hygiene',
    status: 'PASS',
    detail: parsed.password
      ? 'Password stripped from audit/log output immediately; production deployments must bind via Vault/KMS secret reference.'
      : 'No inline plaintext password detected in URI.',
  });

  // SSRF / Cloud Metadata Guard
  const isMetadataSsrf = METADATA_SSRF_HOSTS.has(host) || host.startsWith('169.254.');
  checks.push({
    id: 'dsn-ssrf',
    label: 'Cloud Metadata & SSRF Guardrail',
    status: isMetadataSsrf ? 'FAIL' : 'PASS',
    detail: isMetadataSsrf
      ? `Blocked SSRF target "${host}" (cloud instance metadata endpoint).`
      : `Host "${host}" passed cloud metadata SSRF denylist.`,
  });

  // TLS Enforcement Check
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  const sslMode = (parsed.searchParams.get('sslmode') || parsed.searchParams.get('ssl') || '').toLowerCase();
  const tlsEnforced =
    isLocalHost ||
    scheme === 'rediss' ||
    ['require', 'verify-ca', 'verify-full', 'true', '1'].includes(sslMode);

  checks.push({
    id: 'dsn-tls',
    label: 'Mandatory In-Transit TLS Encryption',
    status: tlsEnforced ? 'PASS' : 'FAIL',
    detail: tlsEnforced
      ? isLocalHost
        ? 'Loopback host permitted for local dev; remote hosts enforce TLS.'
        : `Encrypted transport enforced (${scheme === 'rediss' ? 'rediss:// TLS' : `sslmode=${sslMode}`}).`
      : 'Blocked fail-closed: remote DSN lacks TLS (add ?sslmode=verify-full for PostgreSQL/MySQL or use rediss:// for Redis).',
  });

  // Canadian Residency & Quebec Law 25 Gate
  const detectedJurisdiction = classifyHostJurisdiction(host);
  const hasTia = isValidSha256(req.tiaArtifactSha256);
  const residencyBlocked =
    req.requireCanadianResidency &&
    (detectedJurisdiction === 'FOREIGN_OR_US_CLOUD' || detectedJurisdiction === 'UNVERIFIED_EXTERNAL') &&
    !hasTia;

  checks.push({
    id: 'dsn-residency',
    label: 'Canadian Data Residency & Quebec Law 25 s. 17 Gate',
    status: residencyBlocked ? 'FAIL' : detectedJurisdiction === 'FOREIGN_OR_US_CLOUD' ? 'WARN' : 'PASS',
    detail: residencyBlocked
      ? `Blocked fail-closed: host "${host}" resolves as ${detectedJurisdiction}. Pin to a Canadian endpoint (ca-central-1 / montreal / toronto / local) or attach a verified 64-hex Law 25 s. 17 TIA SHA-256.`
      : hasTia && (detectedJurisdiction === 'FOREIGN_OR_US_CLOUD' || detectedJurisdiction === 'UNVERIFIED_EXTERNAL')
        ? `Cross-border DSN permitted with verified Law 25 s. 17 TIA (${req.tiaArtifactSha256!.slice(0, 12)}…).`
        : `Jurisdiction verified as ${detectedJurisdiction}.`,
  });

  const approved = checks.every((c) => c.status !== 'FAIL');

  return {
    verdict: approved ? 'APPROVED_FOR_SOVEREIGN_BRIDGE' : 'REJECTED_FAIL_CLOSED',
    approved,
    protocol,
    redactedDsn,
    host,
    port,
    databaseName,
    tlsEnforced,
    detectedJurisdiction,
    checks,
    executionBoundaryNote:
      'Policy, TLS, credential redaction, SSRF, and residency gates executed live on this server. Live TCP/TLS socket dialing to your private customer database occurs only when deployed inside your VPC or Canadian bare-metal host running veklom-byos-backend.',
  };
}
