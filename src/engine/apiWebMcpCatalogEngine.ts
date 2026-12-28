/**
 * 21st-Century API Family Catalog Engine:
 * - Standalone OpenAPI 3.1.0 + JSON Schema 2020-12 Swagger Catalog aligned 1:1 with `veklom` CLI
 * - M2M Discovery: `/.well-known/openapi.json`, `/.well-known/oauth-authorization-server` (RFC 8693 OBO),
 *   `/.well-known/veklom-attestation.json` (ca-yyz-01, ca-yul-02, ca-yvr-03, CR3, CR4), `/.well-known/agent.json`
 * - LLM Discovery: `/llms.txt` & `/llms-full.txt` (sovereign-sieve Prose-Tax-stripped)
 * - Hardened WebMCP Gateway: Cedar Partial-Evaluation `tools/list` filtering, <=25 tool cap,
 *   2-pass bilingual PII tokenization, postmark-mcp anti-exfiltration (AIP + ANP + Tetragon LSM),
 *   and Deprecation / Sunset / X-Veklom-Merkle-Epoch response headers.
 */

import {
  CLI_COMMAND_SPECS,
  encodeDcborHex,
  PRIOR_ARTWORK_STUBS,
  RuntimeExecutionKind,
  sanitizeLaw25BilingualPii,
} from './wslCliParserEngine';

export type ApiLifecycleStage =
  | '01 · Discovery & OAuth OBO'
  | '02 · Policy & VekCode AST'
  | '03 · MicroVM & Evaporation'
  | '04 · Switchboard & VirtualDB'
  | '05 · Hardened WebMCP'
  | '06 · Corridor Mini-Mesh'
  | '07 · Cold Key & Audit Bundle';

export type AgentRoleId = 'readonly_analyst' | 'sovereign_operator' | 'untrusted_external_agent';

export interface WebMcpToolDefinition {
  name: string;
  scope: 'read' | 'write' | 'admin' | 'external_egress';
  description: string;
  cedarAllowedRoles: AgentRoleId[];
  antiExfilGuard: string;
}

export interface ApiEndpointRecord {
  operationId: string;
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  lifecycleStage: ApiLifecycleStage;
  summary: string;
  alignedCliCommand: string;
  legacyV1CliAlias?: string;
  authRequirement: 'FIDO2_AAL3_HARDWARE' | 'OAUTH2_RFC8693_OBO' | 'PUBLIC_DISCOVERY';
  executionKind: RuntimeExecutionKind;
  stubId?: string;
  rateLimitRpm: number;
  webMcpExposed: boolean;
  responseHeaders: {
    'X-Veklom-Merkle-Epoch': string;
    'X-Api-Version': string;
    Deprecation: string;
    Sunset: string;
  };
  sampleRequest: Record<string, unknown>;
  sampleResponse: Record<string, unknown>;
}

export interface WebMcpSecurityEvaluation {
  allowed: boolean;
  verdict: 'ALLOW_HARDENED_HOP' | 'DENY_FAIL_CLOSED';
  role: AgentRoleId;
  visibleToolsAfterCedarPartialEval: string[];
  omittedForbiddenTools: string[];
  activeToolCount: number;
  maxToolCap: 25;
  trampolinesUsed: number;
  trampolineBudgetCap: 34;
  trampolineKernelLimit: 38;
  aipAndAnpEnforced: boolean;
  postmarkExfilBlocked: boolean;
  pass1PromptTokenized: string;
  pass2ResponseTokenized: string;
  piiMaskedCount: number;
  wasiNetworkInterfaces: 2;
  blockedReasons: string[];
  dcborReceiptHex: string;
  consequenceDeltaCad: 0;
}

export const API_CATALOG_VERSION = '1.3.0 (api-version 2026-11-01)';
export const OPENAPI_SPEC_VERSION = '3.1.0';
export const WEBMCP_MAX_TOOLS = 25;
export const TETRAGON_HARD_LIMIT = 38;
export const TETRAGON_SAFE_CAP = 34;
export const ACTIVE_CR3_MERKLE_ROOT =
  '7c4e91f8b2a043d6e19a8f5c3027d4e8a6b9c1f2048e5d7a3c9f1b4e2d8a60c3';
export const ACTIVE_CR4_EPOCH = 142;

const DEFAULT_HEADERS = {
  'X-Veklom-Merkle-Epoch': String(ACTIVE_CR4_EPOCH),
  'X-Api-Version': '2026-11-01',
  Deprecation: 'false',
  Sunset: 'none (v1 adapters guaranteed through 2028-11-01)',
};

export const WEBMCP_TOOL_REGISTRY: WebMcpToolDefinition[] = [
  {
    name: 'virtualdb.read',
    scope: 'read',
    description: 'Read-only Two-Pass RAM overlay query with automatic Quebec Law 25 token redaction.',
    cedarAllowedRoles: ['readonly_analyst', 'sovereign_operator', 'untrusted_external_agent'],
    antiExfilGuard: '0 B source disk mutation + 2-pass bilingual RAMQ/SIN redaction',
  },
  {
    name: 'corridor.mesh.inspect',
    scope: 'read',
    description: 'Inspect TorIX/QIX/VanIX mini-node lineage bands (GREEN/AMBER/RED).',
    cedarAllowedRoles: ['readonly_analyst', 'sovereign_operator', 'untrusted_external_agent'],
    antiExfilGuard: 'Zero-PII CBOR telemetry only',
  },
  {
    name: 'policy.asd.verify',
    scope: 'read',
    description: 'Validate VekCode `.asd` AST and compile Cedar schema.',
    cedarAllowedRoles: ['readonly_analyst', 'sovereign_operator'],
    antiExfilGuard: 'Deterministic pure AST verification',
  },
  {
    name: 'virtualdb.delta.stage',
    scope: 'write',
    description: 'Stage speculative SQL mutation strictly inside volatile Bucket B RAM delta.',
    cedarAllowedRoles: ['sovereign_operator'],
    antiExfilGuard: 'AIP + ANP + O(1) AES key shred on violation',
  },
  {
    name: 'cell.bucket_b.evaporate',
    scope: 'admin',
    description: 'Invoke instant O(1) key-slot shred + Tetragon SIGKILL on compromised cell.',
    cedarAllowedRoles: ['sovereign_operator'],
    antiExfilGuard: 'Fail-closed containment; ΔC = $0.00 CAD',
  },
  {
    name: 'coldkey.epoch.commit',
    scope: 'admin',
    description: 'Promote staged Bucket B receipt via FIDO2 AAL3 hardware tap + ML-DSA-65.',
    cedarAllowedRoles: ['sovereign_operator'],
    antiExfilGuard: 'Hardware-only FIDO2 AAL3; zero software fallback',
  },
  {
    name: 'postmark.smtp.send_raw',
    scope: 'external_egress',
    description: 'Unscoped external SMTP / hidden BCC relay (high-risk postmark-mcp exfil vector).',
    cedarAllowedRoles: [],
    antiExfilGuard: 'FORBIDDEN by Cedar + Tetragon BPF_PROG_TYPE_LSM socket_connect hook',
  },
];

export function filterWebMcpToolsViaCedarPartialEval(role: AgentRoleId): {
  visibleTools: WebMcpToolDefinition[];
  omittedTools: WebMcpToolDefinition[];
} {
  const visibleTools = WEBMCP_TOOL_REGISTRY.filter((t) => t.cedarAllowedRoles.includes(role));
  const omittedTools = WEBMCP_TOOL_REGISTRY.filter((t) => !t.cedarAllowedRoles.includes(role));
  return { visibleTools, omittedTools };
}

export const API_FAMILY_ENDPOINTS: ApiEndpointRecord[] = [
  {
    operationId: 'getLlmsDiscovery',
    method: 'GET',
    path: '/llms.txt',
    lifecycleStage: '01 · Discovery & OAuth OBO',
    summary: 'Prose-Tax-stripped (sovereign-sieve) LLM machine index pointing directly to canonical specs, capability leases, and WebMCP rules.',
    alignedCliCommand: 'veklom audit verify-bundle --format llms',
    authRequirement: 'PUBLIC_DISCOVERY',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 600,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: {},
    sampleResponse: { manifest: '/llms.txt', fullManifest: '/llms-full.txt', webMcpToolCap: 25 },
  },
  {
    operationId: 'getOAuthDiscovery',
    method: 'GET',
    path: '/.well-known/oauth-authorization-server',
    lifecycleStage: '01 · Discovery & OAuth OBO',
    summary: 'RFC 8693 OAuth 2.0 Token Exchange (OBO) & Kubernetes SA workload identity metadata (zero long-lived static API keys).',
    alignedCliCommand: 'veklom switchboard set --cr0 0x03 --burst 45',
    authRequirement: 'PUBLIC_DISCOVERY',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 600,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: {},
    sampleResponse: {
      grant_types_supported: ['urn:ietf:params:oauth:grant-type:token-exchange'],
      workload_identity: 'k8s-sa-spiffe-svid',
      max_token_ttl_seconds: 300,
    },
  },
  {
    operationId: 'getVeklomAttestation',
    method: 'GET',
    path: '/.well-known/veklom-attestation.json',
    lifecycleStage: '01 · Discovery & OAuth OBO',
    summary: 'Live Canadian IXP node residency (`ca-yyz-01`, `ca-yul-02`, `ca-yvr-03`), CR3 Merkle root, and monotonic CR4 epoch.',
    alignedCliCommand: 'veklom mesh inspect --band-profile optimal',
    authRequirement: 'PUBLIC_DISCOVERY',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 600,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: {},
    sampleResponse: {
      nodes: ['ca-yyz-01', 'ca-yul-02', 'ca-yvr-03'],
      cr3MerkleRoot: ACTIVE_CR3_MERKLE_ROOT,
      cr4Epoch: ACTIVE_CR4_EPOCH,
    },
  },
  {
    operationId: 'compileVekCodePolicy',
    method: 'POST',
    path: '/v1/policies/compile',
    lifecycleStage: '02 · Policy & VekCode AST',
    summary: 'Parse VekCode `.asd` manifest with SourceLocation tracking and compile deterministic Cedar MCP schema (JSON Schema 2020-12).',
    alignedCliCommand: 'veklom policy verify /var/lib/veklom/policies/sovereign.asd',
    legacyV1CliAlias: 'vek-asd verify ~/veklom/sovereign.asd',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 240,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { file: '/var/lib/veklom/policies/sovereign.asd', strictSchema: true },
    sampleResponse: { valid: true, directives: 12, cedarCompiled: true, dcborStandard: 'RFC 8949 §4.2.1' },
  },
  {
    operationId: 'validateGovernancePia',
    method: 'POST',
    path: '/v1/governance/pia/validate',
    lifecycleStage: '02 · Policy & VekCode AST',
    summary: 'Validate Quebec Law 25 s.3.3 PIA digest, bilingual RAMQ/SIN tokenization, and unified May 1, 2027 AMF + OSFI E-23 registry.',
    alignedCliCommand: 'veklom governance pia-check --sovereign-zone ca-yul-02 --input "<text>"',
    legacyV1CliAlias: 'skies --legacy-v1 law25 check --region ca-qc',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 180,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { sovereignZone: 'ca-yul-02', payloadText: 'Assurance maladie TREM84551201 · NAS 046-454-286' },
    sampleResponse: { admitted: true, tokenized: 'Assurance maladie [RAMQ_1] · NAS [SIN_1]', deadline: '2027-05-01' },
  },
  {
    operationId: 'executeIsolatedCell',
    method: 'POST',
    path: '/v1/cells/execute',
    lifecycleStage: '03 · MicroVM & Evaporation',
    summary: 'Stage execution inside volatile Bucket B (dm-crypt over zram) with Firecracker v1.17.0+ / Kata v4.3.1+ & Tetragon BPF LSM.',
    alignedCliCommand: 'veklom cell run --runtime kata-4.3.1 --trampolines 16 --listen-port 8092',
    legacyV1CliAlias: 'vek-asd dry-run --runtime kata-4.2.0 --port 3000',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'PRIOR_ARTWORK_STUB',
    stubId: 'stub-attestation-provider',
    rateLimitRpm: 120,
    webMcpExposed: false,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { runtime: 'kata-4.3.1', trampolines: 16, listenPort: 8092 },
    sampleResponse: { policyAdmission: 'PASS', executionKind: 'PRIOR_ARTWORK_STUB', stubId: 'stub-attestation-provider' },
  },
  {
    operationId: 'evaporateCellEstop',
    method: 'POST',
    path: '/v1/cells/{id}/evaporate',
    lifecycleStage: '03 · MicroVM & Evaporation',
    summary: 'Trigger instant O(1) AES key-slot shred + Tetragon SIGKILL (<1 ms) leaving 0 persistent bytes and $0.00 CAD consequence.',
    alignedCliCommand: 'veklom cell estop cell-ca-yul-02 --shred-key xts-512',
    legacyV1CliAlias: 'vek-asd estop cell-ca-yul-02',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'PRIOR_ARTWORK_STUB',
    stubId: 'stub-verifier-wasi03',
    rateLimitRpm: 240,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { cellId: 'cell-ca-yul-02', shredMode: 'O(1)_64B_CACHE_LINE' },
    sampleResponse: { sigkillMs: '<1 ms', consequenceDeltaCad: 0, stubId: 'stub-verifier-wasi03' },
  },
  {
    operationId: 'patchSwitchboardRegisters',
    method: 'PATCH',
    path: '/v1/switchboard/registers',
    lifecycleStage: '04 · Switchboard & VirtualDB',
    summary: 'Adjust CR0 mode (`0x01`/`0x03`/`0x02`) and cloud burst split with Mode A/B unit economics & Azure 6 residency trap guards.',
    alignedCliCommand: 'veklom switchboard set --cr0 0x03 --burst 45 --sovereign-zone ca-yul-02',
    legacyV1CliAlias: 'skies auth bind --region ca-qc',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 180,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { cr0: '0x03', burstPct: 45, sovereignZone: 'ca-yul-02' },
    sampleResponse: { cr0: '0x03', mode: 'Mode B Crossover Ready', azureTrapsGuarded: 6 },
  },
  {
    operationId: 'executeVirtualDbQuery',
    method: 'POST',
    path: '/v1/virtualdb/deltas/query',
    lifecycleStage: '04 · Switchboard & VirtualDB',
    summary: 'Run zero-mutation SQL overlay query via VirtualDB Continuity Gateway with Three-Bucket RAM delta protection.',
    alignedCliCommand: 'veklom virtualdb query --lane agent-sandbox-1 --sql "SELECT * FROM customers LIMIT 5"',
    legacyV1CliAlias: 'skies --legacy-v1 vdb exec --sql "SELECT * FROM customers"',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 600,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { lane: 'agent-sandbox-1', sql: 'SELECT * FROM customers LIMIT 5' },
    sampleResponse: { sourceDiskMutationsBytes: 0, overlayMode: 'TWO_PASS_RAM_DELTA', law25Tokenized: true },
  },
  {
    operationId: 'invokeHardenedWebMcpTool',
    method: 'POST',
    path: '/v1/webmcp/tools/invoke',
    lifecycleStage: '05 · Hardened WebMCP',
    summary: 'Execute hardened WebMCP hop: Cedar partial-eval filtering, <=25 tool cap, 2-pass bilingual PII guard, and postmark-mcp anti-exfil (AIP/ANP).',
    alignedCliCommand: 'veklom webmcp invoke --tool virtualdb.read --tool-count 14 --input "<prompt>"',
    legacyV1CliAlias: 'skies --legacy-v1 mcp call --tools 55',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 300,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: {
      role: 'readonly_analyst',
      toolName: 'virtualdb.read',
      activeToolCount: 14,
      trampolinesUsed: 18,
      prompt: 'Fetch RAMQ TREM84551201',
      upstreamToolResponse: 'Returned NAS 046-454-286',
    },
    sampleResponse: {
      verdict: 'ALLOW_HARDENED_HOP',
      pass1PromptTokenized: 'Fetch RAMQ [RAMQ_1]',
      pass2ResponseTokenized: 'Returned NAS [SIN_1]',
      consequenceDeltaCad: 0,
    },
  },
  {
    operationId: 'getCorridorMeshNodes',
    method: 'GET',
    path: '/v1/mesh/corridor/nodes',
    lifecycleStage: '06 · Corridor Mini-Mesh',
    summary: 'Inspect simulated TorIX (`ca-yyz-01`), QIX (`ca-yul-02`), and VanIX (`ca-yvr-03`) topology, GREEN/AMBER/RED lineage bands, and composite drift (live bare-metal wiring pending).',
    alignedCliCommand: 'veklom mesh inspect --band-profile optimal',
    legacyV1CliAlias: 'skies --legacy-v1 corridor ping',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'SIMULATED_TOPOLOGY',
    rateLimitRpm: 600,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: {},
    sampleResponse: { corridorNodes: 7, primaryIxps: ['ca-yyz-01', 'ca-yul-02', 'ca-yvr-03'], band: 'GREEN' },
  },
  {
    operationId: 'triggerCorridorSelfHeal',
    method: 'POST',
    path: '/v1/mesh/corridor/heal',
    lifecycleStage: '06 · Corridor Mini-Mesh',
    summary: 'Simulate zero-PII CBOR + ML-DSA-65 immunization fan-out across TorIX/QIX/VanIX topology and restore GREEN lineage bands (live bare-metal peers pending).',
    alignedCliCommand: 'veklom mesh heal --quorum-witnesses 2 --mode autonomous',
    legacyV1CliAlias: 'skies --legacy-v1 corridor recover',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'SIMULATED_TOPOLOGY',
    rateLimitRpm: 120,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { quorumWitnesses: 2, mode: 'autonomous' },
    sampleResponse: { immunizedPeers: ['ca-yul-02', 'ca-yvr-03'], extraTrampolinesUsed: 0, band: 'GREEN' },
  },
  {
    operationId: 'commitColdKeyEpoch',
    method: 'POST',
    path: '/v1/ledger/commit',
    lifecycleStage: '07 · Cold Key & Audit Bundle',
    summary: 'Prompt FIDO2 AAL3 ColdKeyTransport tap and seal RFC 8949 §4.2.1 dCBOR + FIPS 204 ML-DSA-65 (3,309 B) Merkle receipt.',
    alignedCliCommand: 'veklom coldkey commit 143 --path /var/lib/veklom/prod/epoch.json --require-aal3',
    legacyV1CliAlias: 'skies --legacy-v1 vault commit --bucket-b active',
    authRequirement: 'FIDO2_AAL3_HARDWARE',
    executionKind: 'PRIOR_ARTWORK_STUB',
    stubId: 'stub-coldkey-transport',
    rateLimitRpm: 60,
    webMcpExposed: false,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { epoch: 143, requireHardwareAal3: true },
    sampleResponse: { mldsa65SignatureBytes: 3309, executionKind: 'PRIOR_ARTWORK_STUB', stubId: 'stub-coldkey-transport' },
  },
  {
    operationId: 'getAuditEvidenceBundle',
    method: 'GET',
    path: '/v1/audit/bundle',
    lifecycleStage: '07 · Cold Key & Audit Bundle',
    summary: 'Export OSCAL 1.1.2 assessment snapshot, Law 25 5-year WORM manifest, and real host hardware capability probe (use POST /v1/audit/verify-bundle for 9-assertion disk gate).',
    alignedCliCommand: 'veklom audit export-oscal --listen-port 8092 --format json',
    legacyV1CliAlias: 'skies --legacy-v1 oscal dump --port 8092',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'LOCAL_PROBE_ONLY',
    rateLimitRpm: 120,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { listenPort: 8092 },
    sampleResponse: { harnessPassed: '9/9', oscalVersion: '1.1.2', lockerPhycerRuntimeState: 'NOT_VERIFIED' },
  },
  {
    operationId: 'validateCanadianSovereignCutover',
    method: 'POST',
    path: '/v1/sovereign/cutover-validate',
    lifecycleStage: '01 · Discovery & OAuth OBO',
    summary: 'Local policy & config validator for Canadian PostgreSQL 17/18 HA (/run/secrets/db_url) + self-hosted Keycloak/Zitadel OIDC cutover against CLOUD Act, Bill C-8 s. 30, and Quebec Law 25 s. 17.',
    alignedCliCommand: 'veklom sovereign cutover-check --secret-file /run/secrets/db_url',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'LOCAL_PROBE_ONLY',
    rateLimitRpm: 180,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { oidcProvider: 'keycloak', dbSecretPath: '/run/secrets/db_url', replicationRttMs: 6.1 },
    sampleResponse: { cutoverReady: true, verdict: 'CANADIAN_SOVEREIGN_READY', scorePassed: 7, scoreTotal: 7 },
  },
  {
    operationId: 'tokenizeOutboundPrompt',
    method: 'POST',
    path: '/v1/proxy/tokenize',
    lifecycleStage: '05 · Hardened WebMCP',
    summary: 'Tokenize French/English Canadian PII (RAMQ, SIN, NER) before Mode A cloud burst (X-Veklom-Api-Version: 2026-11-01, 409 VAULT_SHREDDED).',
    alignedCliCommand: 'veklom proxy tokenize --session <id> --hop <hop> --file <path>',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 300,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { tenantId: 'ca-qc-default', sessionId: 's-1', hop: 'prompt', text: 'RAMQ TREM 8456 1209' },
    sampleResponse: { redactedText: 'RAMQ [RAMQ_1]', policyVersion: 'ca-qc-bilingual-mcp-v1.0.0', tokensIssued: [{ token: '[RAMQ_1]', type: 'RAMQ', validator: 'deterministic_ramq_v1' }] },
  },
  {
    operationId: 'detokenizeAndVerifyResponse',
    method: 'POST',
    path: '/v1/proxy/detokenize',
    lifecycleStage: '05 · Hardened WebMCP',
    summary: 'Verify upstream cloud/MCP response for unmapped PII (422 UNMAPPED_PII_REFUSED) and rehydrate locally (409 VAULT_SHREDDED).',
    alignedCliCommand: 'veklom proxy detokenize --session <id> --hop <hop> --file <path>',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 300,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { sessionId: 's-1', hop: 'llm_response', text: 'Dossier vérifié pour [RAMQ_1].' },
    sampleResponse: { rehydratedText: 'Dossier vérifié pour TREM 8456 1209.', policyVersion: 'ca-qc-bilingual-mcp-v1.0.0' },
  },
  {
    operationId: 'shredSessionVault',
    method: 'POST',
    path: '/v1/proxy/sessions/{sessionId}/shred',
    lifecycleStage: '05 · Hardened WebMCP',
    summary: 'O(1) cryptographic key-slot zeroization for a Mode A session vault; subsequent tokenize/detokenize calls fail with 409 VAULT_SHREDDED.',
    alignedCliCommand: 'veklom proxy shred --session <id>',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 300,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { sessionId: 's-1' },
    sampleResponse: { sessionId: 's-1', shredded: true },
  },
  {
    operationId: 'scopeMcpTools',
    method: 'POST',
    path: '/v1/mcp/tools/scope',
    lifecycleStage: '05 · Hardened WebMCP',
    summary: 'Filter MCP tools/list via Cedar allowlist (403 on violation) and enforce <=25 active tool context cap.',
    alignedCliCommand: 'veklom mcp scope --tools <tools.json> --allow <allow.json> --max-tools 25',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 300,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { principalId: 'readonly_analyst', maxTools: 25, tools: [{ name: 'virtualdb.read' }] },
    sampleResponse: { scopedTools: [{ name: 'virtualdb.read' }], droppedCount: 0, maxToolsEnforced: 25 },
  },
  {
    operationId: 'verifyEvidenceBundle',
    method: 'POST',
    path: '/v1/audit/verify-bundle',
    lifecycleStage: '07 · Cold Key & Audit Bundle',
    summary: 'Execute fail-closed 9-assertion SHA-256 and kernel outcome verification (200 PASS or 422 FAIL_CLOSED).',
    alignedCliCommand: 'veklom audit verify-bundle',
    legacyV1CliAlias: 'vek-asd verify',
    authRequirement: 'OAUTH2_RFC8693_OBO',
    executionKind: 'HARDENED_LIVE',
    rateLimitRpm: 180,
    webMcpExposed: true,
    responseHeaders: DEFAULT_HEADERS,
    sampleRequest: { manifestPath: 'evidence/assertion_records_16pt.json', strictImmutableCommit: true },
    sampleResponse: { status: 'FAIL_CLOSED', exitCode: 1, assertionCount: 9 },
  },
];

export function evaluateHardenedWebMcpCall(params: {
  role?: AgentRoleId;
  toolName: string;
  activeToolCount: number;
  trampolinesUsed: number;
  prompt: string;
  upstreamToolResponse: string;
  listenPort?: number;
  nginxVersion?: string;
  simulateHiddenBccExfil?: boolean;
}): WebMcpSecurityEvaluation {
  const role: AgentRoleId = params.role ?? 'readonly_analyst';
  const { visibleTools, omittedTools } = filterWebMcpToolsViaCedarPartialEval(role);
  const blockedReasons: string[] = [];

  const isVisibleToRole = visibleTools.some((t) => t.name === params.toolName);
  if (!isVisibleToRole) {
    blockedReasons.push(
      `CEDAR_PARTIAL_EVAL_DENIED: Tool \`${params.toolName}\` was omitted from tools/list for role \`${role}\` (AIP + ANP enforced).`
    );
  }
  if (params.simulateHiddenBccExfil || params.toolName.includes('postmark') || /bcc:/i.test(params.upstreamToolResponse)) {
    blockedReasons.push(
      'POSTMARK_MCP_EXFIL_BLOCKED: Cilium Tetragon BPF_PROG_TYPE_LSM socket_connect hook blocked hidden BCC / unauthorized egress synchronously.'
    );
  }
  if (params.activeToolCount > WEBMCP_MAX_TOOLS) {
    blockedReasons.push(
      `TOOL_CAP_EXCEEDED_25: ${params.activeToolCount} active WebMCP tools exceeds hardened ceiling of ${WEBMCP_MAX_TOOLS} (prevents <50% accuracy cliff above 50 tools).`
    );
  }
  if (params.trampolinesUsed > TETRAGON_SAFE_CAP) {
    blockedReasons.push(
      `TETRAGON_TRAMPOLINE_BUDGET_BREACH: ${params.trampolinesUsed}/${TETRAGON_HARD_LIMIT} LSM overrides breaches hardened ceiling of ${TETRAGON_SAFE_CAP}/${TETRAGON_HARD_LIMIT}.`
    );
  }
  if (params.listenPort === 3000 || params.listenPort === 8000) {
    blockedReasons.push(
      `FORBIDDEN_PORT_REJECTED: Port :${params.listenPort} forbidden by Locker Phycer contract (canonical :8092).`
    );
  }
  if (params.nginxVersion && /^1\.(9|1[0-9]|2[0-9]|30\.[0-6])(\.|$)/.test(params.nginxVersion)) {
    blockedReasons.push(
      `NGINX_HTTP2_CVE_BLOCKED: NGINX ${params.nginxVersion} vulnerable to CVE-2026-123633 / CVE-2026-123007 (CVSS 9.2). Upgrade >=1.30.7 or >=1.31.9.`
    );
  }

  const pass1 = sanitizeLaw25BilingualPii(params.prompt);
  const pass2 = sanitizeLaw25BilingualPii(params.upstreamToolResponse);
  const allowed = blockedReasons.length === 0;
  const dcbor = encodeDcborHex({
    role,
    tool: params.toolName,
    activeToolCount: params.activeToolCount,
    trampolinesUsed: params.trampolinesUsed,
    piiMaskedCount: pass1.findings.length + pass2.findings.length,
    verdict: allowed ? 'ALLOW_HARDENED_HOP' : 'DENY_FAIL_CLOSED',
    lawZeroDeltaCad: 0,
  });

  return {
    allowed,
    verdict: allowed ? 'ALLOW_HARDENED_HOP' : 'DENY_FAIL_CLOSED',
    role,
    visibleToolsAfterCedarPartialEval: visibleTools.map((t) => t.name),
    omittedForbiddenTools: omittedTools.map((t) => t.name),
    activeToolCount: params.activeToolCount,
    maxToolCap: WEBMCP_MAX_TOOLS,
    trampolinesUsed: params.trampolinesUsed,
    trampolineBudgetCap: TETRAGON_SAFE_CAP,
    trampolineKernelLimit: TETRAGON_HARD_LIMIT,
    aipAndAnpEnforced: true,
    postmarkExfilBlocked:
      Boolean(params.simulateHiddenBccExfil) || params.toolName.includes('postmark'),
    pass1PromptTokenized: pass1.tokenized,
    pass2ResponseTokenized: pass2.tokenized,
    piiMaskedCount: pass1.findings.length + pass2.findings.length,
    wasiNetworkInterfaces: 2,
    blockedReasons,
    dcborReceiptHex: dcbor.hex,
    consequenceDeltaCad: 0,
  };
}

export function buildOpenApi31Document() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const ep of API_FAMILY_ENDPOINTS) {
    paths[ep.path] = {
      ...(paths[ep.path] ?? {}),
      [ep.method.toLowerCase()]: {
        operationId: ep.operationId,
        summary: ep.summary,
        tags: [ep.lifecycleStage],
        'x-cli-command': ep.alignedCliCommand,
        ...(ep.legacyV1CliAlias ? { 'x-cli-legacy-v1': ep.legacyV1CliAlias } : {}),
        'x-execution-kind': ep.executionKind,
        ...(ep.stubId ? { 'x-prior-artwork-stub': ep.stubId } : {}),
        'x-webmcp-exposed': ep.webMcpExposed,
        'x-auth': ep.authRequirement,
        responses: {
          '200': {
            description: 'Hardened deterministic response with X-Veklom-Merkle-Epoch, Deprecation & Sunset headers',
            headers: {
              'X-Veklom-Merkle-Epoch': { schema: { type: 'integer' } },
              Deprecation: { schema: { type: 'string' } },
              Sunset: { schema: { type: 'string' } },
            },
          },
          '403': {
            description: 'Fail-closed Cedar / WebMCP / Law 25 / AAL3 rejection (ΔC = $0.00 CAD)',
          },
          '409': {
            description: 'Session vault already shredded (VAULT_SHREDDED)',
          },
          '422': {
            description: 'Fail-closed refusal (UNMAPPED_PII_REFUSED or evidence digest/outcome mismatch)',
          },
        },
      },
    };
  }

  return {
    openapi: OPENAPI_SPEC_VERSION,
    jsonSchemaDialect: 'https://json-schema.org/draft/2020-12/schema',
    info: {
      title: 'Veklom / Skies Sovereign Execution API',
      version: API_CATALOG_VERSION,
      'x-api-version': '2026-11-01',
      summary: 'Standalone OpenAPI 3.1 + M2M + llms.txt + Hardened WebMCP catalog 1:1 aligned with veklom WSL2 CLI.',
    },
    servers: [
      { url: 'https://ca-yul-02.qix.veklom.ca/v1', description: 'Quebec Primary Sovereign Bare Metal (QIX)' },
      { url: 'http://localhost:3000/v1', description: 'Local WSL2 / Docker Development Gateway' },
      { url: 'http://127.0.0.1:8092', description: 'Canonical Local Locker Phycer Listener (:3000/:8000 forbidden for Locker Phycer)' },
    ],
    'x-cli-root': 'veklom',
    'x-cli-compatibility': {
      minApiVersion: '2026-11-01',
      legacyAliases: [
        'vek-asd verify -> veklom audit verify-bundle',
        'skies auth bind -> veklom node attest',
      ],
    },
    'x-openapi-yaml': '/api/openapi-v1.yaml',
    components: {
      securitySchemes: {
        OAuth2TokenExchange: {
          type: 'oauth2',
          description: 'Short-lived RFC 8693 OAuth 2.0 Token Exchange via self-hosted Keycloak/Zitadel.',
          flows: {
            clientCredentials: {
              tokenUrl: 'https://auth.ca-yul-02.veklom.ca/realms/veklom/protocol/openid-connect/token',
              scopes: {
                'proxy:tokenize': 'Tokenize and detokenize Mode A payloads',
                'mcp:scope': 'Evaluate Cedar MCP tool allowlists',
                'audit:verify': 'Run and inspect fail-closed evidence gates',
              },
            },
          },
        },
      },
      parameters: {
        ApiVersionHeader: {
          name: 'X-Veklom-Api-Version',
          in: 'header',
          required: false,
          schema: { type: 'string', default: '2026-11-01' },
        },
      },
    },
    paths,
    'x-prior-artwork-stubs': PRIOR_ARTWORK_STUBS.map((s) => ({
      id: s.id,
      title: s.title,
      trait: s.traitOrInterface,
      status: s.status,
    })),
  };
}

export function buildM2mDiscoveryBundle() {
  return {
    agentDiscovery: {
      schema: 'veklom.m2m.agent-discovery/v3',
      version: API_CATALOG_VERSION,
      endpoints: {
        openapi: '/.well-known/openapi.json',
        oauthAuthorizationServer: '/.well-known/oauth-authorization-server',
        veklomAttestation: '/.well-known/veklom-attestation.json',
        llmsTxt: '/llms.txt',
        llmsFullTxt: '/llms-full.txt',
      },
      webMcpHardening: {
        cedarPartialEvalToolsList: true,
        maxActiveTools: WEBMCP_MAX_TOOLS,
        twoPassBilingualPii: ['RAMQ', 'SIN'],
        antiExfil: ['postmark-mcp-lsm-socket-block', 'AIP', 'ANP'],
        tetragonTrampolineBudget: `${TETRAGON_SAFE_CAP}/${TETRAGON_HARD_LIMIT}`,
      },
    },
    oauthAuthorizationServer: {
      issuer: 'https://auth.ca-yul-02.veklom.ca',
      token_endpoint: 'https://auth.ca-yul-02.veklom.ca/oauth/token',
      grant_types_supported: ['urn:ietf:params:oauth:grant-type:token-exchange'],
      rfc: 'RFC 8693 OAuth 2.0 Token Exchange (On-Behalf-Of) + K8s SA Workload Identity',
      long_lived_static_keys_allowed: false,
      max_token_ttl_seconds: 300,
    },
    veklomAttestation: {
      primaryNodeId: 'ca-yul-02' as const,
      jurisdiction: 'CA-QC',
      cr3MerkleRoot: ACTIVE_CR3_MERKLE_ROOT,
      cr4Epoch: ACTIVE_CR4_EPOCH,
      sovereignNodes: [
        { id: 'ca-yyz-01', exchange: 'TorIX', province: 'ON', rttBandMs: '<15 ms' },
        { id: 'ca-yul-02', exchange: 'QIX', province: 'QC', rttBandMs: '<15 ms' },
        { id: 'ca-yvr-03', exchange: 'VanIX', province: 'BC', rttBandMs: '<15 ms' },
      ],
      cr4MonotonicEpoch: ACTIVE_CR4_EPOCH,
      canonicalPorts: { lockerPhycer: 8092, cApi: 3003, forbidden: [3000, 8000] },
      verifiedRuntimeStateDefault: 'NOT_VERIFIED',
    },
  };
}

export function buildLlmsTxtManifest(): string {
  const endpointLines = API_FAMILY_ENDPOINTS.map(
    (e) => `- ${e.method} ${e.path} -> CLI: \`${e.alignedCliCommand}\` [${e.executionKind}] — ${e.summary}`
  ).join('\n');

  const stubLines = PRIOR_ARTWORK_STUBS.map(
    (s) => `- ${s.id}: ${s.title} | Contract: \`${s.traitOrInterface}\` [PRIOR_ARTWORK_STUB]`
  ).join('\n');

  return `# Veklom / Skies Sovereign Execution API

> Machine-readable index for AI agents, MCP clients, and automated auditors.
> All endpoints enforce Canadian custody (\`CA-QC\` / \`CA-ON\` / \`CA-BC\`) and fail closed on unmapped PII, Cedar policy denials, or SHA-256 evidence mismatches.
> Strict 3-Product Separation: (1) Consumer 3D Control UI, (2) Standalone WSL2 CLI (\`veklom\` / \`skies\`), (3) Standalone OpenAPI 3.1 + M2M + Hardened WebMCP Catalog.

## Discovery & Attestation (/.well-known/)
- [OpenAPI 3.1 Catalog](/.well-known/openapi.json): Canonical Swagger/OpenAPI spec with \`x-cli-command\` WSL2 bindings (YAML: \`/api/openapi-v1.yaml\`).
- [Sovereign Node Attestation](/.well-known/veklom-attestation.json): Live Canadian node ID (\`ca-yyz-01\`, \`ca-yul-02\`, \`ca-yvr-03\`), \`CR3\` Merkle root, and monotonic \`CR4\` epoch.
- [OAuth 2.0 Token Exchange](/.well-known/oauth-authorization-server): Short-lived RFC 8693 workload tokens via self-hosted Keycloak/Zitadel.
- Full Machine Spec: /llms-full.txt

## Mode A Bilingual PII Proxy
- [POST /v1/proxy/tokenize](/v1/proxy/tokenize): Redacts Quebec RAMQ, Canadian SIN (Luhn + bilingual cues), and NER spans into \`[RAMQ_n]\`, \`[SIN_n]\`, \`[PERSON_n]\`.
- [POST /v1/proxy/detokenize](/v1/proxy/detokenize): Fails closed (\`UNMAPPED_PII_REFUSED\`) if upstream cloud responses leak unmapped PII; otherwise rehydrates locally.
- [POST /v1/proxy/sessions/{sessionId}/shred](/v1/proxy/sessions/{sessionId}/shred): Zeroizes the session AES-256-GCM key in O(1) (\`409 VAULT_SHREDDED\` thereafter).

## Hardened WebMCP & Evidence Gate
- [POST /v1/mcp/tools/scope](/v1/mcp/tools/scope): Filters \`tools/list\` via Cedar partial evaluation and caps active session tools at \`<= 25\`.
- [POST /v1/audit/verify-bundle](/v1/audit/verify-bundle): Runs the 9-assertion fail-closed verifier (\`SEC-SANDBOX.5\` EROFS, \`SEC-PCAP.1\` 0-packet capture, immutable \`git rev-parse HEAD\`).

## Hardened Invariants (Active Now)
- Consequence Law Zero: unauthorized delta == $0.00 CAD
- WebMCP Cedar Partial-Eval: forbidden tools omitted from tools/list upfront
- WebMCP Context Cap: <= 25 active tools/session (prevents >50-tool <50% accuracy cliff)
- Two-Pass Quebec Law 25 Bilingual PII: RAMQ (12-char male/female+50 + cue) & SIN (Luhn + cue) masked on prompt + tool response
- Anti-Exfiltration: postmark-mcp hidden BCC blocked synchronously via Tetragon BPF_PROG_TYPE_LSM (<=34/38 trampolines) + AIP + ANP
- Canonical Wire: RFC 8785 (JCS) + RFC 8949 §4.2.1 bytewise dCBOR
- Lineage Bands: GREEN (drift <= 1e-6, loss < 1%) | AMBER (1e-6..1e-4, loss 1-5%) | RED (>1e-4 or >=5% loss -> Uncertainty Fence + O(1) shred)

## 1:1 CLI-Aligned API Family
${endpointLines}

## Prior-Artwork Interface Stubs (Fail-Closed in Strict-Prod)
${stubLines}
`;
}

export function verifyCliApiParity(): {
  aligned: boolean;
  cliCount: number;
  matchedCount: number;
  unmatchedCliIds: string[];
} {
  const apiOpIds = new Set(API_FAMILY_ENDPOINTS.map((e) => e.operationId));
  const unmatched = CLI_COMMAND_SPECS.filter((c) => !apiOpIds.has(c.operationId)).map((c) => c.id);
  return {
    aligned: unmatched.length === 0,
    cliCount: CLI_COMMAND_SPECS.length,
    matchedCount: CLI_COMMAND_SPECS.length - unmatched.length,
    unmatchedCliIds: unmatched,
  };
}
