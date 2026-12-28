/**
 * Veklom SmartBridge Hub & Bidirectional Veklom V-Link Engine
 *
 * Combines:
 *   1. OpenAI-compatible router (/v1/chat/completions, /v1/responses, /v1/embeddings, /v1/models)
 *   2. Veklom V-Link bidirectional bus (/api/bridge/vlink/invoke, /.well-known/smartbridge.json, /mcp)
 *   3. Server-side SHA-256 hashed pairing credentials verified via crypto.timingSafeEqual
 *   4. Scoped http:/https: origin validation & SSRF-hardened outbound peer uplink to Veklom Nexus
 *   5. Unified Vault Kill Switch, per-port toggles, and Law 25 PII + secret token blinding
 */

import crypto from 'node:crypto';
import { sanitizeLaw25BilingualPii } from './wslCliParserEngine';

export const DEFAULT_VEKLOM_NEXUS_ORIGIN =
  'https://ais-dev-vby3nl5zmvudwdl3norqd6-660497169011.us-east1.run.app';

export const DEFAULT_VEKLOM_NEXUS_OPENAI_BASE = `${DEFAULT_VEKLOM_NEXUS_ORIGIN}/v1`;
export const DEFAULT_VEKLOM_NEXUS_VLINK_ENDPOINT = `${DEFAULT_VEKLOM_NEXUS_ORIGIN}/api/bridge/vlink/invoke`;
export const DEFAULT_VEKLOM_X402_NETWORK = 'base';

export const SMARTBRIDGE_PORT_KEYS = [
  'openai',
  'vlink',
  'mcp',
  'x402',
  'uplinkSync',
] as const;

export type SmartBridgePortKey = (typeof SMARTBRIDGE_PORT_KEYS)[number];

export interface SmartBridgePortConfig {
  openai: boolean;
  vlink: boolean;
  mcp: boolean;
  x402: boolean;
  uplinkSync: boolean;
}

export interface SmartBridgeModelSpec {
  id: string;
  object: 'model';
  created: number;
  owned_by: string;
  routingMode: 'hybrid-split' | 'sovereign-zero-egress' | 'local-quantized';
  description: string;
}

export const SMARTBRIDGE_MODELS: SmartBridgeModelSpec[] = [
  {
    id: 'veklom-hybrid-split',
    object: 'model',
    created: 1761955200,
    owned_by: 'veklom-smartbridge',
    routingMode: 'hybrid-split',
    description: 'PII-blinded Veklom V-Link hybrid split router across Skies & Veklom Nexus.',
  },
  {
    id: 'veklom-sovereign-v1',
    object: 'model',
    created: 1761955200,
    owned_by: 'veklom-smartbridge',
    routingMode: 'sovereign-zero-egress',
    description: 'Zero-egress Canadian sovereign Veklom V-Link deterministic verification model.',
  },
  {
    id: 'veklom-qwen-32b-int4',
    object: 'model',
    created: 1761955200,
    owned_by: 'veklom-money-wheel',
    routingMode: 'local-quantized',
    description: 'Ontario OEB off-peak residential GPU lane (Qwen-32B-INT4 + TOPLOC witness).',
  },
  {
    id: 'veklom-llama-8b-fp8',
    object: 'model',
    created: 1761955200,
    owned_by: 'veklom-money-wheel',
    routingMode: 'local-quantized',
    description: 'High-throughput sovereign edge lane (Llama-8B-FP8 + TOPLOC witness).',
  },
];

export interface PairedExternalAppRecord {
  id: string;
  name: string;
  origin: string;
  keyPrefix: string;
  /** Server-side SHA-256 hex digest only. Never expose raw keys after creation. */
  keyHashSha256: string;
  createdAtIso: string;
  lastUsedAtIso: string | null;
  callCount: number;
  revoked: boolean;
  systemPeer: boolean;
}

export type PublicPairedApp = Omit<PairedExternalAppRecord, 'keyHashSha256'>;

export interface SmartBridgeTrafficEvent {
  id: string;
  timestampIso: string;
  direction: 'inbound' | 'outbound' | 'loopback';
  port: SmartBridgePortKey;
  route: string;
  peerName: string;
  httpStatus: number;
  latencyMs: number;
  scrubbedCount: number;
  verdict: 'ALLOW' | 'DENY_KILL_SWITCH' | 'DENY_PORT_DISABLED' | 'DENY_AUTH' | 'UPSTREAM_DEGRADED';
  summary: string;
}

export interface PeerUplinkHeartbeat {
  peerName: string;
  peerOrigin: string;
  openaiBaseUrl: string;
  vlinkEndpoint: string;
  x402Network: string;
  apiKeyConfigured: boolean;
  autoSyncEnabled: boolean;
  autoSyncIntervalSec: number;
  status: 'CONNECTED' | 'DISCOVERY_ONLY' | 'AUTH_REQUIRED' | 'UNREACHABLE' | 'PAUSED';
  lastAttemptAtIso: string | null;
  lastSuccessAtIso: string | null;
  lastDiscoveryHttpStatus: number | null;
  lastVlinkHttpStatus: number | null;
  lastLatencyMs: number | null;
  discoveredPorts: string[];
  consecutiveSuccesses: number;
  totalSyncAttempts: number;
  lastMessage: string;
}

export interface ScrubResult {
  scrubbedText: string;
  redactedSecretsCount: number;
  redactedPiiCount: number;
  totalRedactions: number;
  redactedCategories: string[];
}

export interface OriginValidationResult {
  ok: boolean;
  normalizedOrigin?: string;
  error?: string;
}

export interface OutboundUrlValidationResult {
  ok: boolean;
  parsed?: URL;
  error?: string;
}

const TRUSTED_NEXUS_BASE_HOSTS = new Set<string>([
  'ais-dev-vby3nl5zmvudwdl3norqd6-660497169011.us-east1.run.app',
  'ais-pre-vby3nl5zmvudwdl3norqd6-660497169011.us-east1.run.app',
  'anthony-millwater-property.vercel.app',
  'veklom.com',
]);

/**
 * Hash a SmartBridge pairing key using SHA-256 (never persisted in plaintext).
 */
export function hashSmartBridgeKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey, 'utf8').digest('hex');
}

/**
 * Mint a cryptographically strong pairing key with a recognizable non-secret prefix.
 */
export function mintSmartBridgeKey(): { rawKey: string; keyPrefix: string; keyHashSha256: string } {
  const tokenBytes = crypto.randomBytes(24).toString('base64url');
  const rawKey = `vkl_sb_${tokenBytes}`;
  return {
    rawKey,
    keyPrefix: `${rawKey.slice(0, 13)}…`,
    keyHashSha256: hashSmartBridgeKey(rawKey),
  };
}

/**
 * Constant-time SHA-256 verification against paired application hashes.
 */
export function verifySmartBridgeBearerToken(
  rawToken: string | null | undefined,
  pairedApps: PairedExternalAppRecord[],
  envFallbackSecret?: string
): { valid: boolean; matchedApp: PairedExternalAppRecord | null; matchedEnvKey: boolean } {
  if (!rawToken || typeof rawToken !== 'string') {
    return { valid: false, matchedApp: null, matchedEnvKey: false };
  }
  const trimmed = rawToken.trim();
  if (trimmed.length < 12 || trimmed.length > 512) {
    return { valid: false, matchedApp: null, matchedEnvKey: false };
  }

  const candidateHashBuf = crypto.createHash('sha256').update(trimmed, 'utf8').digest();

  for (const app of pairedApps) {
    if (app.revoked || !app.keyHashSha256 || app.keyHashSha256.length !== 64) continue;
    const expectedBuf = Buffer.from(app.keyHashSha256, 'hex');
    if (expectedBuf.length === candidateHashBuf.length && crypto.timingSafeEqual(candidateHashBuf, expectedBuf)) {
      return { valid: true, matchedApp: app, matchedEnvKey: false };
    }
  }

  if (envFallbackSecret && envFallbackSecret.trim().length >= 12) {
    const envBuf = crypto.createHash('sha256').update(envFallbackSecret.trim(), 'utf8').digest();
    if (envBuf.length === candidateHashBuf.length && crypto.timingSafeEqual(candidateHashBuf, envBuf)) {
      return { valid: true, matchedApp: null, matchedEnvKey: true };
    }
  }

  return { valid: false, matchedApp: null, matchedEnvKey: false };
}

/**
 * Validate an external app's browser origin strictly to http: or https: protocols.
 */
export function validatePairedAppOrigin(rawOrigin: unknown): OriginValidationResult {
  if (typeof rawOrigin !== 'string' || rawOrigin.trim().length === 0) {
    return { ok: false, error: 'Origin URL is required (e.g. https://your-app.run.app).' };
  }
  const trimmed = rawOrigin.trim();
  if (trimmed.length > 256) {
    return { ok: false, error: 'Origin URL exceeds 256 characters.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid URL format. Provide a full http:// or https:// origin.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      error: `Protocol "${parsed.protocol}" is forbidden. Only http: and https: origins are permitted.`,
    };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Origin URL must not embed credentials.' };
  }
  return { ok: true, normalizedOrigin: parsed.origin };
}

function isBlockedPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '::' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(lower)) return true;
  if (/^10\./.test(lower)) return true;
  if (/^192\.168\./.test(lower)) return true;
  if (/^169\.254\./.test(lower)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)) return true;
  if (/^(fc|fd|fe80)/i.test(lower)) return true;
  return false;
}

/**
 * SSRF-hardened validator for server-side outbound peer sync requests.
 * Allows only HTTPS targets on explicitly allowlisted Veklom Nexus peer hosts.
 */
export function validateOutboundPeerUrl(
  rawUrl: string,
  extraAllowedHosts: string[] = []
): OutboundUrlValidationResult {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, error: 'Invalid outbound peer URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Outbound Veklom V-Link peer sync requires HTTPS.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Outbound peer URL must not include embedded credentials.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (isBlockedPrivateHost(host)) {
    return { ok: false, error: `Blocked private, loopback, or metadata host: ${host}` };
  }
  const allowSet = new Set<string>(TRUSTED_NEXUS_BASE_HOSTS);
  for (const h of extraAllowedHosts) {
    const clean = h.trim().toLowerCase();
    if (clean && !isBlockedPrivateHost(clean)) {
      allowSet.add(clean);
    }
  }
  if (!allowSet.has(host)) {
    return {
      ok: false,
      error: `Host "${host}" is not on the Veklom SmartBridge outbound peer allowlist.`,
    };
  }
  return { ok: true, parsed };
}

/**
 * Check whether an incoming CORS Origin header is explicitly paired (zero wildcard CORS).
 */
export function isOriginAllowedForSmartBridge(
  originHeader: string | undefined,
  pairedApps: PairedExternalAppRecord[],
  selfOrigin?: string
): boolean {
  if (!originHeader) return false;
  const parsed = validatePairedAppOrigin(originHeader);
  if (!parsed.ok || !parsed.normalizedOrigin) return false;
  if (selfOrigin && parsed.normalizedOrigin === selfOrigin) return true;
  return pairedApps.some((app) => !app.revoked && app.origin === parsed.normalizedOrigin);
}

/**
 * Scrub sensitive credentials, bearer tokens, and Quebec Law 25 PII before processing or forwarding.
 */
export function scrubSmartBridgeText(input: string): ScrubResult {
  const categories = new Set<string>();
  let redactedSecretsCount = 0;

  const secretPatterns: { label: string; regex: RegExp; replacement: string }[] = [
    {
      label: 'BEARER_TOKEN',
      regex: /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
      replacement: 'Bearer [REDACTED_SECRET]',
    },
    {
      label: 'VEKLOM_BRIDGE_KEY',
      regex: /\bvkl_sb_[A-Za-z0-9_-]{8,}\b/g,
      replacement: '[REDACTED_VEKLOM_KEY]',
    },
    {
      label: 'API_SECRET_KEY',
      regex: /\b(?:sk|pk|ghp|gho|AIza)[A-Za-z0-9_-]{12,}\b/g,
      replacement: '[REDACTED_API_KEY]',
    },
    {
      label: 'JWT_TOKEN',
      regex: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
      replacement: '[REDACTED_JWT]',
    },
  ];

  let working = input;
  for (const pat of secretPatterns) {
    working = working.replace(pat.regex, () => {
      redactedSecretsCount += 1;
      categories.add(pat.label);
      return pat.replacement;
    });
  }

  const piiResult = sanitizeLaw25BilingualPii(working);
  const redactedPiiCount = piiResult.findings.length;
  for (const f of piiResult.findings) {
    categories.add(f.kind);
  }

  return {
    scrubbedText: piiResult.tokenized,
    redactedSecretsCount,
    redactedPiiCount,
    totalRedactions: redactedSecretsCount + redactedPiiCount,
    redactedCategories: Array.from(categories),
  };
}

/**
 * Recursively scrub strings inside a Veklom V-Link JSON payload.
 */
export function scrubSmartBridgePayload(
  value: unknown,
  depth = 0
): { scrubbed: unknown; totalRedactions: number; categories: string[] } {
  if (depth > 6) {
    return { scrubbed: '[MAX_DEPTH_TRIMMED]', totalRedactions: 0, categories: [] };
  }
  if (typeof value === 'string') {
    const res = scrubSmartBridgeText(value);
    return {
      scrubbed: res.scrubbedText,
      totalRedactions: res.totalRedactions,
      categories: res.redactedCategories,
    };
  }
  if (Array.isArray(value)) {
    let total = 0;
    const cats = new Set<string>();
    const out = value.slice(0, 50).map((item) => {
      const r = scrubSmartBridgePayload(item, depth + 1);
      total += r.totalRedactions;
      r.categories.forEach((c) => cats.add(c));
      return r.scrubbed;
    });
    return { scrubbed: out, totalRedactions: total, categories: Array.from(cats) };
  }
  if (value && typeof value === 'object') {
    let total = 0;
    const cats = new Set<string>();
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>).slice(0, 50)) {
      if (/(api[_-]?key|secret|password|token|authorization)/i.test(k) && typeof v === 'string') {
        out[k] = '[REDACTED_FIELD]';
        total += 1;
        cats.add('SENSITIVE_FIELD');
      } else {
        const r = scrubSmartBridgePayload(v, depth + 1);
        out[k] = r.scrubbed;
        total += r.totalRedactions;
        r.categories.forEach((c) => cats.add(c));
      }
    }
    return { scrubbed: out, totalRedactions: total, categories: Array.from(cats) };
  }
  return { scrubbed: value, totalRedactions: 0, categories: [] };
}

/**
 * Deterministic 64-dimension unit-normalized embedding vector for /v1/embeddings.
 */
export function buildDeterministicEmbeddingVector(text: string, dims = 64): number[] {
  const digest = crypto.createHash('sha256').update(text, 'utf8').digest();
  const raw: number[] = [];
  for (let i = 0; i < dims; i++) {
    const byteA = digest[i % digest.length];
    const byteB = digest[(i * 7 + 13) % digest.length];
    const signed = ((byteA ^ byteB) - 128) / 128;
    raw.push(signed);
  }
  const norm = Math.sqrt(raw.reduce((sum, x) => sum + x * x, 0)) || 1;
  return raw.map((x) => Number((x / norm).toFixed(6)));
}

/**
 * Evaluate whether a SmartBridge port request is permitted under the unified Kill Switch & port map.
 */
export function evaluateSmartBridgeGate(params: {
  vaultFrozen: boolean;
  ports: SmartBridgePortConfig;
  port: SmartBridgePortKey;
}): { allowed: boolean; code: 'ALLOW' | 'DENY_KILL_SWITCH' | 'DENY_PORT_DISABLED'; message: string } {
  if (params.vaultFrozen) {
    return {
      allowed: false,
      code: 'DENY_KILL_SWITCH',
      message: 'Vault Kill Switch is active: all SmartBridge & Veklom V-Link traffic is blocked (Delta C = $0.00).',
    };
  }
  if (!params.ports[params.port]) {
    return {
      allowed: false,
      code: 'DENY_PORT_DISABLED',
      message: `SmartBridge port "${params.port}" is disabled by operator policy.`,
    };
  }
  return {
    allowed: true,
    code: 'ALLOW',
    message: `SmartBridge port "${params.port}" open under Veklom V-Link governance.`,
  };
}

/**
 * Build the /.well-known/smartbridge.json discovery manifest for Skies by Veklom.
 */
export function buildSmartBridgeDiscoveryManifest(params: {
  selfOrigin: string;
  peerOrigin: string;
  vaultFrozen: boolean;
  ports: SmartBridgePortConfig;
  merkleEpoch: number;
  pairedAppCount: number;
  uplinkStatus: PeerUplinkHeartbeat['status'];
}) {
  return {
    schema: 'veklom-smartbridge/1.0',
    brand: 'Skies by Veklom — SmartBridge Hub (OpenAI + Veklom V-Link)',
    busName: 'Veklom V-Link Bidirectional Bus',
    selfOrigin: params.selfOrigin,
    peerNexusOrigin: params.peerOrigin,
    bidirectionalLinkState: params.uplinkStatus,
    vaultFrozen: params.vaultFrozen,
    merkleEpoch: params.merkleEpoch,
    pairedAppCount: params.pairedAppCount,
    x402Network: DEFAULT_VEKLOM_X402_NETWORK,
    ports: {
      openai: {
        enabled: !params.vaultFrozen && params.ports.openai,
        baseUrl: `${params.selfOrigin}/v1`,
        endpoints: ['/v1/chat/completions', '/v1/responses', '/v1/embeddings', '/v1/models'],
        models: SMARTBRIDGE_MODELS.map((m) => m.id),
      },
      vlink: {
        enabled: !params.vaultFrozen && params.ports.vlink,
        endpoint: `${params.selfOrigin}/api/bridge/vlink/invoke`,
        protocol: 'Veklom V-Link JSON + Merkle DAG + Law 25 PII Blinding',
      },
      mcp: {
        enabled: !params.vaultFrozen && params.ports.mcp,
        endpoint: `${params.selfOrigin}/mcp`,
        manifest: `${params.selfOrigin}/.well-known/mcp.json`,
      },
      x402: {
        enabled: !params.vaultFrozen && params.ports.x402,
        precheckEndpoint: `${params.selfOrigin}/v1/nexus/x402-precheck`,
        network: DEFAULT_VEKLOM_X402_NETWORK,
      },
      uplinkSync: {
        enabled: !params.vaultFrozen && params.ports.uplinkSync,
        targetPeer: params.peerOrigin,
        discoveryPath: `${params.peerOrigin}/.well-known/smartbridge.json`,
      },
    },
    security: {
      credentialHashing: 'SHA-256 + crypto.timingSafeEqual (raw keys never stored on disk)',
      corsPolicy: 'Strict paired-origin allowlist (no wildcard CORS on authenticated endpoints)',
      piiAndSecretBlinding: 'Active (Bearer/API keys + Quebec Law 25 RAMQ/SIN redacted)',
      killSwitchEnforced: true,
    },
  };
}

/**
 * Generate zero-rewrite connection snippets for wiring Veklom Nexus or any external app
 * back into THIS app's SmartBridge Hub (always branded Veklom V-Link).
 */
export function generateSmartBridgeConnectSnippets(params: {
  hubOrigin: string;
  appName: string;
  keyPlaceholder?: string;
}) {
  const origin = params.hubOrigin.replace(/\/+$/, '');
  const key = params.keyPlaceholder || '<YOUR_PAIRED_SMARTBRIDGE_KEY>';
  const appName = params.appName.trim() || 'Veklom Nexus';

  return {
    env: `# Paste into ${appName}'s .env (Minimal HITL SmartBridge Config — server-side only)
OPENAI_BASE_URL="${origin}/v1"
OPENAI_API_KEY="${key}"
VEKLOM_SMARTBRIDGE_ORIGIN="${origin}"
VEKLOM_VLINK_ENDPOINT="${origin}/api/bridge/vlink/invoke"
VEKLOM_X402_NETWORK="base"`,

    typescript: `import OpenAI from "openai";

// Plug into Veklom SmartBridge Hub (OpenAI + Veklom V-Link) with zero code rewrite:
export const smartBridge = new OpenAI({
  baseURL: "${origin}/v1",
  apiKey: process.env.OPENAI_API_KEY || "${key}",
});

const completion = await smartBridge.chat.completions.create({
  model: "veklom-hybrid-split",
  messages: [{ role: "user", content: "Verify & summarize task via Veklom V-Link" }],
});
console.log(completion.choices[0].message.content);`,

    python: `from openai import OpenAI
import os

client = OpenAI(
    base_url="${origin}/v1",
    api_key=os.environ.get("OPENAI_API_KEY", "${key}"),
)
resp = client.chat.completions.create(
    model="veklom-sovereign-v1",
    messages=[{"role": "user", "content": "Run deterministic Veklom V-Link check"}],
)
print(resp.choices[0].message.content)`,

    vlinkDirect: `// Direct Veklom V-Link Hub call (routes AI, x402, TOPLOC, or VirtualDB through 1 pipe)
const res = await fetch("${origin}/api/bridge/vlink/invoke", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": \`Bearer \${process.env.OPENAI_API_KEY}\`,
  },
  body: JSON.stringify({
    capability: "vlink.dispatch",
    task: "sync_external_app_state",
    sensitivity: "regulated",
    payload: { sourceApp: "${appName}", action: "verify_and_route" },
  }),
});
const receipt = await res.json();`,

    curl: `curl -X POST "${origin}/v1/chat/completions" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${key}" \\
  -d '{"model":"veklom-hybrid-split","messages":[{"role":"user","content":"Ping Veklom SmartBridge Hub"}]}'`,

    aiPrompt: `Connect this application to my Veklom SmartBridge Hub so AI inference, Veklom V-Link routing, and x402 safety checks work automatically with minimal setup:
1. Add these environment variables to .env / .env.example (keeping the token on the server only, never in browser client bundles):
   OPENAI_BASE_URL=${origin}/v1
   OPENAI_API_KEY=${key}
   VEKLOM_VLINK_ENDPOINT=${origin}/api/bridge/vlink/invoke
2. Point any OpenAI SDK client or server proxy to baseURL = process.env.OPENAI_BASE_URL using model "veklom-hybrid-split" (or "veklom-sovereign-v1" for zero-egress PII).
3. For direct Veklom V-Link hub commands, POST JSON to process.env.VEKLOM_VLINK_ENDPOINT with Authorization: Bearer \${process.env.OPENAI_API_KEY}.
4. Auto-discover all hub ports & health anytime via GET ${origin}/.well-known/smartbridge.json.`,
  };
}
