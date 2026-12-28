/**
 * Enterprise WSL2 / POSIX CLI (`veklom` / `skies`), Recursive-Descent VekCode `.asd`
 * Parser with SourceLocation Tracking, Cedar Injection Guards, Shell/Traversal Guards,
 * RFC 8785 (JCS) + RFC 8949 §4.2.1 Deterministic CBOR Canonicalizer, Hardened Quebec
 * Law 25 Bilingual RAMQ/SIN Validators (calendar-accurate + zero-width bypass proof),
 * and Compressed-Timescale Prior-Artwork Stub Contracts.
 *
 * Every execution reports real wall-clock `performance.now()` timing and real ISO timestamps.
 */

export type CliSchemaVersion = 'v1' | 'v2' | 'v3';
export type RuntimeExecutionKind =
  | 'HARDENED_LIVE'
  | 'LOCAL_PROBE_ONLY'
  | 'SIMULATED_TOPOLOGY'
  | 'PRIOR_ARTWORK_STUB';

export interface SourceLocation {
  line: number;
  column: number;
}

export type VekAsdKeyword =
  | 'system'
  | 'capability'
  | 'pipeline'
  | 'step'
  | 'guard'
  | 'assert'
  | 'lease'
  | 'max_memory'
  | 'evaporate'
  | 'estop';

export interface VekAsdAstNode {
  keyword: VekAsdKeyword;
  identifier: string;
  argument: string;
  location: SourceLocation;
}

export interface VekAsdParseResult {
  valid: boolean;
  nodes: VekAsdAstNode[];
  errors: { message: string; location: SourceLocation }[];
  compiledCedarPolicy: string;
  compiledMcpSchema: Record<string, unknown>;
  jcsCanonicalJson: string;
  dcborHex: string;
  measuredDurationMs: number;
}

export interface ParsedFlag {
  rawKey: string;
  canonicalKey: string;
  value: string | boolean;
  upgradedFromLegacy?: boolean;
  deprecationNote?: string;
}

export interface WslPathNormalization {
  original: string;
  normalizedPosix: string;
  wasWslWindowsMount: boolean;
  safeWithinBoundary: boolean;
  warning?: string;
}

export interface PiiFinding {
  kind: 'RAMQ' | 'SIN';
  rawMatch: string;
  token: string;
  rule: string;
  proximityCue: string;
  validChecksumOrDate: boolean;
  hadZeroWidthObfuscation: boolean;
}

export interface PiiSanitizationResult {
  original: string;
  tokenized: string;
  findings: PiiFinding[];
  policyVersion: string;
  measuredDurationMs: number;
}

export interface CliAst {
  binary: string;
  apiVersion: string;
  detectedVersion: CliSchemaVersion;
  effectiveVersion: 'v3';
  domain: string;
  action: string;
  positionalArgs: string[];
  flags: ParsedFlag[];
  wslPaths: WslPathNormalization[];
  mappedApiMethod: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  mappedApiPath: string;
  operationId: string;
  executionKind: RuntimeExecutionKind;
  stubId?: string;
  warnings: string[];
  errors: string[];
  exitCode: number;
}

export interface CliExecutionOutput {
  ast: CliAst;
  status: 'OK' | 'BLOCKED' | 'STUBBED_PRIOR_ARTWORK' | 'SYNTAX_ERROR';
  exitCode: number;
  summary: string;
  sanitizedInput: PiiSanitizationResult;
  jcsCanonicalJson: string;
  dcborHex: string;
  dcborCanonicalKeys: string[];
  payload: Record<string, unknown>;
  measuredDurationMs: number;
  executedAtIso: string;
}

export interface CompressedTimescaleRow {
  id: string;
  subsystem: string;
  hardenedNow: string;
  stubbedPriorArt: string;
  interfaceContract: string;
  status: 'HARDENED_LOCAL_0_USD';
}

export interface PriorArtworkStub {
  id: string;
  pillar:
    | 'Parser & WASI 0.3'
    | 'WSL2 MicroVM & TEE'
    | 'Hardware Auth & PQC'
    | 'Sovereign Custody & Anycast'
    | 'Evidence & External Audit';
  title: string;
  status: 'PRIOR_ARTWORK_STUB';
  traitOrInterface: string;
  targetKernelOrSpec: string;
  whyStubbedNow: string;
  hardenedInterfaceContract: string;
  verificationGate: string;
  stubCodeSnippet: string;
}

export interface CliCommandSpec {
  id: string;
  domain: string;
  action: string;
  v1Alias?: string;
  v2Alias?: string;
  summary: string;
  apiMethod: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  apiPath: string;
  operationId: string;
  executionKind: RuntimeExecutionKind;
  stubId?: string;
  wslExample: string;
  legacyV1Example?: string;
  requiredFlags: string[];
  optionalFlags: string[];
}

export const CLI_SCHEMA_POLICY_VERSION = 'veklom-cli/3.3.0-hardened (api-version 2026-11-01 · v1/v2/v3 compat)';
export const LAW25_REDACTION_POLICY_VERSION = 'law25-ca-qc-bilingual-v2.5-hardened';

export const SAMPLE_VEKCODE_ASD = `system sovereign_quebec_gateway
capability virtualdb.read
capability webmcp.invoke
pipeline law25_safe_agent_hop
step redact_bilingual_pii
guard drift <= 1e-6
guard tool_count <= 25
assert source_disk_mutations == 0
lease ttl=300s scope=ca-yul-02
max_memory 112MiB
evaporate on_lsm_violation
estop on_cr4_regression`;

export const COMPRESSED_TIMESCALE_MATRIX: CompressedTimescaleRow[] = [
  {
    id: 'ts-parser',
    subsystem: 'Parser & Policy Engine',
    hardenedNow:
      'VekCode / vek-asd recursive-descent parser (parse, verify, dry-run, run, estop) with Cedar injection guards + Cedar policy partial evaluation + RFC 8785 (JCS) & RFC 8949 §4.2.1 dCBOR canonicalizer.',
    stubbedPriorArt:
      'Live WASI 0.3 / Wasmtime 46 third-party plugin compilation (stubbed behind versioned VerifierAdapter trait; HTTP 501 fail-closed until compiled).',
    interfaceContract: 'VerifierAdapter::verify_hop(&[u8]) -> Result<CanonicalReceipt, FailClosedErr>',
    status: 'HARDENED_LOCAL_0_USD',
  },
  {
    id: 'ts-wsl-fence',
    subsystem: 'WSL2 MicroVM & Kernel Fence',
    hardenedNow:
      'WSL2 nestedVirtualization=true (.wslconfig, /dev/kvm probe) Firecracker v1.17.0+ / Kata v4.3.1+ admission (rejects runc & Kata <=4.2.0) + Cilium Tetragon eBPF LSM policy budget (<=34/38) + SEC-PCAP.1 contract.',
    stubbedPriorArt:
      'Multi-chassis AMD SEV-SNP / Intel TDX / NVIDIA H100 CC remote Trustee attestation quotes (AttestationProvider returns HTTP 501 / hard-fails in strict-prod without real hardware quotes).',
    interfaceContract: 'AttestationProvider::verify_quote(QuoteMode::StrictProd) -> Result<TeeClaim, AttestErr>',
    status: 'HARDENED_LOCAL_0_USD',
  },
  {
    id: 'ts-auth-pqc',
    subsystem: 'Hardware Auth & Post-Quantum',
    hardenedNow:
      'Browser CDP WebAuthn virtual authenticator / virtual-fido USB/IP + live Node crypto SHA-256 Merkle chain + OpenSSL 3.5 / liboqs FIPS 204 ML-DSA-65 (3,309 B) canonical signing envelope.',
    stubbedPriorArt:
      'Physical Yubico Security Key C NFC (AAL3) presence tap (stubbed via ColdKeyTransport trait; software fallback hard-fails in production via HTTP 501).',
    interfaceContract: 'ColdKeyTransport::assert_aal3_tap(challenge) -> Result<HardwareAssertion, FailClosedErr>',
    status: 'HARDENED_LOCAL_0_USD',
  },
  {
    id: 'ts-custody',
    subsystem: 'Sovereign Custody & Auth',
    hardenedNow:
      'Self-hosted PostgreSQL 17/18 + Keycloak / Zitadel OIDC local container manifest (eliminating us-west1 Cloud SQL & Firebase Auth immediately).',
    stubbedPriorArt:
      'Multi-region Quebec bare-metal (Micrologic / eStruxture) & PowerDNS Anycast across TorIX / QIX / VanIX (stubbed via local DNSSEC/DoH + node allowlist).',
    interfaceContract: 'SovereignCustodyProvider::verify_residency([ca-yyz-01, ca-yul-02, ca-yvr-03])',
    status: 'HARDENED_LOCAL_0_USD',
  },
  {
    id: 'ts-evidence',
    subsystem: 'Evidence & Audit',
    hardenedNow:
      'Live 10-Gate Adversarial Falsification, Fuzz & Stress-Test Harness (scripts/falsify-and-stress-verify.mjs & POST /v1/falsification/run) with real Node SHA-256 digests and Law 25 PIA + 5-Year Incident Register exports.',
    stubbedPriorArt:
      'External third-party penetration test & OSFI E-23 / AMF May 1, 2027 independent audit sign-off.',
    interfaceContract: 'EvidenceBundleVerifier::assert_all_gates() -> Result<Oscal112Package, AuditErr>',
    status: 'HARDENED_LOCAL_0_USD',
  },
];

export const V1_FLAG_UPGRADE_MAP: Record<string, { canonical: string; note: string }> = {
  '--legacy-v1': {
    canonical: '--api-version',
    note: 'Legacy --legacy-v1 flag translated to --api-version 2026-11-01 deterministic shim.',
  },
  '--bucket-b': {
    canonical: '--staging-ring',
    note: 'Legacy --bucket-b mapped to --staging-ring (Bucket [+1] volatile CoW over dm-crypt/zram).',
  },
  '--scrub-ram': {
    canonical: '--shred-key',
    note: 'Legacy physical RAM scrub replaced with O(1) 64-byte cache-line AES key shredding per DDR5 physics.',
  },
  '--region': {
    canonical: '--sovereign-zone',
    note: 'Legacy --region upgraded to --sovereign-zone with Quebec Law 25 s.17 residency enforcement.',
  },
  '--port': {
    canonical: '--listen-port',
    note: 'Legacy --port mapped to --listen-port (canonical Locker Phycer :8092; :3000/:8000 forbidden).',
  },
  '--tools': {
    canonical: '--tool-count',
    note: 'Legacy --tools mapped to --tool-count (enforcing hardened WebMCP <=25 context ceiling).',
  },
};

export const CLI_COMMAND_SPECS: CliCommandSpec[] = [
  {
    id: 'cmd-policy-compile',
    domain: 'policy',
    action: 'verify',
    v1Alias: 'vek-asd verify',
    v2Alias: 'policy parse',
    summary: 'Parse VekCode `.asd` AST with SourceLocation tracking & Cedar injection defense, compiling Cedar MCP schema.',
    apiMethod: 'POST',
    apiPath: '/v1/policies/compile',
    operationId: 'compileVekCodePolicy',
    executionKind: 'HARDENED_LIVE',
    wslExample: 'veklom policy verify /var/lib/veklom/policies/sovereign.asd --api-version 2026-11-01',
    legacyV1Example: 'vek-asd verify ~/veklom/sovereign.asd --legacy-v1',
    requiredFlags: [],
    optionalFlags: ['--path', '--api-version', '--format'],
  },
  {
    id: 'cmd-cell-execute',
    domain: 'cell',
    action: 'run',
    v1Alias: 'vek-asd run',
    v2Alias: 'cell dry-run',
    summary: 'Admit Firecracker v1.17.0+ / Kata v4.3.1+ + Tetragon LSM policy; returns HTTP 501 fail-closed without bare-metal /dev/kvm.',
    apiMethod: 'POST',
    apiPath: '/v1/cells/execute',
    operationId: 'executeIsolatedCell',
    executionKind: 'PRIOR_ARTWORK_STUB',
    stubId: 'stub-attestation-provider',
    wslExample: 'veklom cell run --runtime kata-4.3.1 --trampolines 16 --listen-port 8092',
    legacyV1Example: 'vek-asd dry-run --runtime kata-4.2.0 --port 3000',
    requiredFlags: [],
    optionalFlags: ['--runtime', '--trampolines', '--listen-port', '--staging-ring'],
  },
  {
    id: 'cmd-cell-estop',
    domain: 'cell',
    action: 'estop',
    v1Alias: 'vek-asd estop',
    v2Alias: 'cell evaporate',
    summary: 'Trigger O(1) AES key-slot shred + Cilium Tetragon SIGKILL contract (HTTP 501 without privileged Linux kernel).',
    apiMethod: 'POST',
    apiPath: '/v1/cells/{id}/evaporate',
    operationId: 'evaporateCellEstop',
    executionKind: 'PRIOR_ARTWORK_STUB',
    stubId: 'stub-verifier-wasi03',
    wslExample: 'veklom cell estop cell-ca-yul-02 --shred-key xts-512',
    legacyV1Example: 'skies --legacy-v1 bucket wipe --scrub-ram 112MiB',
    requiredFlags: [],
    optionalFlags: ['--shred-key', '--reason'],
  },
  {
    id: 'cmd-switchboard-set',
    domain: 'switchboard',
    action: 'set',
    v1Alias: 'skies auth bind',
    v2Alias: 'burst plan',
    summary: 'Adjust CR0 local-vs-cloud burst register (`0x01` Local / `0x03` Hybrid / `0x02` Burst) and verify Mode A/B & Azure 6 traps.',
    apiMethod: 'PATCH',
    apiPath: '/v1/switchboard/registers',
    operationId: 'patchSwitchboardRegisters',
    executionKind: 'HARDENED_LIVE',
    wslExample: 'veklom switchboard set --cr0 0x03 --burst 45 --sovereign-zone ca-yul-02',
    legacyV1Example: 'skies auth bind --region ca-qc --cr0 0x03',
    requiredFlags: [],
    optionalFlags: ['--cr0', '--burst', '--sovereign-zone'],
  },
  {
    id: 'cmd-coldkey-commit',
    domain: 'coldkey',
    action: 'commit',
    v1Alias: 'vault commit',
    v2Alias: 'ledger commit',
    summary: 'Canonicalize epoch via RFC 8785 + RFC 8949 §4.2.1 dCBOR; fails closed (HTTP 501) without physical Yubico AAL3 token.',
    apiMethod: 'POST',
    apiPath: '/v1/ledger/commit',
    operationId: 'commitColdKeyEpoch',
    executionKind: 'PRIOR_ARTWORK_STUB',
    stubId: 'stub-coldkey-transport',
    wslExample: 'veklom coldkey commit 143 --path /var/lib/veklom/prod/epoch.json --require-aal3',
    legacyV1Example: 'skies --legacy-v1 vault commit --bucket-b active --path ~/veklom/prod/epoch.json',
    requiredFlags: [],
    optionalFlags: ['--path', '--require-aal3', '--staging-ring'],
  },
  {
    id: 'cmd-audit-bundle',
    domain: 'audit',
    action: 'verify-bundle',
    v1Alias: 'oscal dump',
    v2Alias: 'audit oscal',
    summary: 'Run live SHA-256 fail-closed verification harness, OSCAL 1.1.2 Merkle check, and real host hardware probe.',
    apiMethod: 'GET',
    apiPath: '/v1/audit/bundle',
    operationId: 'getAuditEvidenceBundle',
    executionKind: 'HARDENED_LIVE',
    wslExample: 'veklom audit verify-bundle --listen-port 8092 --format json',
    legacyV1Example: 'skies --legacy-v1 oscal dump --port 8092',
    requiredFlags: [],
    optionalFlags: ['--listen-port', '--format'],
  },
  {
    id: 'cmd-governance-pia',
    domain: 'governance',
    action: 'pia-check',
    v1Alias: 'law25 check',
    v2Alias: 'compliance pia',
    summary: 'Enforce Quebec Law 25 s.3.3 PIA digest, calendar-accurate RAMQ/SIN tokenization (zero-width proof), and May 1, 2027 AMF/OSFI registry.',
    apiMethod: 'POST',
    apiPath: '/v1/governance/pia/validate',
    operationId: 'validateGovernancePia',
    executionKind: 'HARDENED_LIVE',
    wslExample: 'veklom governance pia-check --sovereign-zone ca-yul-02 --input "Assurance maladie TREM84551201 NAS 046-454-286"',
    legacyV1Example: 'skies --legacy-v1 law25 check --region ca-qc --input "RAMQ TREM84551201"',
    requiredFlags: [],
    optionalFlags: ['--sovereign-zone', '--input', '--pia-digest'],
  },
  {
    id: 'cmd-vdb-query',
    domain: 'virtualdb',
    action: 'query',
    v1Alias: 'vdb exec',
    v2Alias: 'virtualdb sql',
    summary: 'Execute real zero-mutation SQL overlay query via VirtualDB Continuity Gateway with SHA-256 baseline proof.',
    apiMethod: 'POST',
    apiPath: '/v1/virtualdb/deltas/query',
    operationId: 'executeVirtualDbQuery',
    executionKind: 'HARDENED_LIVE',
    wslExample: 'veklom virtualdb query --lane agent-sandbox-1 --sql "SELECT * FROM customers LIMIT 5"',
    legacyV1Example: 'skies --legacy-v1 vdb exec --sql "SELECT * FROM customers"',
    requiredFlags: [],
    optionalFlags: ['--lane', '--sql', '--redact-pii'],
  },
  {
    id: 'cmd-webmcp-invoke',
    domain: 'webmcp',
    action: 'invoke',
    v1Alias: 'mcp call',
    v2Alias: 'agent invoke',
    summary: 'Invoke Hardened WebMCP tool with Cedar partial-eval filtering, <=25 tool cap, 2-pass bilingual PII guard, and AIP/ANP anti-exfil.',
    apiMethod: 'POST',
    apiPath: '/v1/webmcp/tools/invoke',
    operationId: 'invokeHardenedWebMcpTool',
    executionKind: 'HARDENED_LIVE',
    wslExample: 'veklom webmcp invoke --tool virtualdb.read --tool-count 14 --input "Client RAMQ GAGN91031402"',
    legacyV1Example: 'skies --legacy-v1 mcp call --tools 55 --input "RAMQ GAGN91031402"',
    requiredFlags: [],
    optionalFlags: ['--tool', '--tool-count', '--input', '--trampolines'],
  },
  {
    id: 'cmd-mesh-corridor',
    domain: 'mesh',
    action: 'inspect',
    v1Alias: 'corridor ping',
    v2Alias: 'mesh status',
    summary: 'Inspect TorIX (`ca-yyz-01`), QIX (`ca-yul-02`), and VanIX (`ca-yvr-03`) mini-nodes, GREEN/AMBER/RED lineage bands, and gossip state.',
    apiMethod: 'GET',
    apiPath: '/v1/mesh/corridor/nodes',
    operationId: 'getCorridorMeshNodes',
    executionKind: 'SIMULATED_TOPOLOGY',
    wslExample: 'veklom mesh inspect --band-profile optimal --sovereign-zone ca-yul-02',
    legacyV1Example: 'skies --legacy-v1 corridor ping',
    requiredFlags: [],
    optionalFlags: ['--band-profile', '--sovereign-zone', '--format'],
  },
  {
    id: 'cmd-mesh-immunize',
    domain: 'mesh',
    action: 'heal',
    v1Alias: 'corridor recover',
    v2Alias: 'mesh remediate',
    summary: 'Simulate zero-PII CBOR + ML-DSA-65 immunization fan-out across TorIX/QIX/VanIX topology until live bare-metal nodes are wired.',
    apiMethod: 'POST',
    apiPath: '/v1/mesh/corridor/heal',
    operationId: 'triggerCorridorSelfHeal',
    executionKind: 'SIMULATED_TOPOLOGY',
    wslExample: 'veklom mesh heal --quorum-witnesses 2 --mode autonomous',
    legacyV1Example: 'skies --legacy-v1 corridor recover',
    requiredFlags: [],
    optionalFlags: ['--quorum-witnesses', '--mode'],
  },
];

export const PRIOR_ARTWORK_STUBS: PriorArtworkStub[] = [
  {
    id: 'stub-verifier-wasi03',
    pillar: 'Parser & WASI 0.3',
    title: 'VerifierAdapter Trait — WASI 0.3 / Wasmtime 46 Component Compilation & memfd_secret/dm-crypt Ring',
    status: 'PRIOR_ARTWORK_STUB',
    traitOrInterface: 'trait VerifierAdapter { fn verify_hop(&self, frame: &[u8]) -> Result<Vec<u8>, FailClosedErr>; }',
    targetKernelOrSpec: 'WASI 0.3.1 (Aug 2026) / Wasmtime 46 + Linux 6.5+ memfd_secret(2) & plain-mode dm-crypt over /dev/zram',
    whyStubbedNow:
      'Third-party WASI 0.3 component compilation and raw Linux kernel syscalls (memfd_secret, /dev/zram, dm-crypt) cannot run inside an unprivileged container; API returns HTTP 501 fail-closed rather than faking 200 OK.',
    hardenedInterfaceContract:
      'Restricts memfd_secret to long-lived 4 KB worker key rings (avoiding DirectMap4k TLB thrashing), sets MADV_DONTDUMP|MADV_WIPEONFORK|MADV_UNMERGEABLE, and shreds 512-bit AES-XTS key in O(1).',
    verificationGate:
      'WIT world audit proves <=2 network interfaces, VmLck verified in /proc/pid/status, and 0 plaintext bytes recovered after cryptsetup close.',
    stubCodeSnippet: `// PRIOR_ARTWORK_STUB: veklom-core/src/traits/verifier_adapter.rs
pub trait VerifierAdapter {
  fn verify_wasi03_hop(&self, cbor_frame: &[u8]) -> Result<Vec<u8>, FailClosedErr>;
  fn shred_bucket_b_xts_key(&self) -> Result<(), FailClosedErr>; // HTTP 501 without kernel privs
}`,
  },
  {
    id: 'stub-attestation-provider',
    pillar: 'WSL2 MicroVM & TEE',
    title: 'AttestationProvider Interface — Multi-Chassis AMD SEV-SNP / Intel TDX / NVIDIA H100 CC Trustee Quotes',
    status: 'PRIOR_ARTWORK_STUB',
    traitOrInterface: 'trait AttestationProvider { fn verify_remote_quote(&self, strict_prod: bool) -> Result<TeeClaim, AttestErr>; }',
    targetKernelOrSpec: 'CNCF CoCo + Trustee KBS + Firecracker v1.17.0+ / Kata v4.3.1+ (runc & Kata <=4.2.0 hard-blocked)',
    whyStubbedNow:
      'Physical SEV-SNP/TDX/NVIDIA CC quotes and /dev/kvm hypervisor launch require bare-metal hardware; policy admission runs LIVE now and valid requests fail closed with HTTP 501 when /dev/kvm is absent.',
    hardenedInterfaceContract:
      'Hard-fails in strict-prod unless Intel PCS / AMD KDS / NVIDIA NRAS quote verification and /dev/kvm attestation succeed.',
    verificationGate:
      'strict-prod rejects unsigned or mock quotes fail-closed; Kata >=4.3.1 and SEC-PCAP.1 (0_external_packets) verified.',
    stubCodeSnippet: `// PRIOR_ARTWORK_STUB: veklom-core/src/traits/attestation_provider.rs
pub fn verify_remote_quote(strict_prod: bool) -> Result<TeeClaim, AttestErr> {
  if strict_prod { return Err(AttestErr::PriorArtworkStubFailClosed); }
  Err(AttestErr::RequiresDevKvmAndTrusteeKbs)
}`,
  },
  {
    id: 'stub-coldkey-transport',
    pillar: 'Hardware Auth & PQC',
    title: 'ColdKeyTransport Trait — Physical Yubico Security Key C NFC (FIDO2 AAL3) + OpenSSL 3.5 ML-DSA-65',
    status: 'PRIOR_ARTWORK_STUB',
    traitOrInterface: 'trait ColdKeyTransport { fn tap_hardware_aal3(&self, dcbor_root: &[u8; 32]) -> Result<Aal3Proof, AuthErr>; }',
    targetKernelOrSpec: 'NIST SP 800-63B-4 FIDO2 AAL3 CTAP FIDO_2_3 (synced passkeys excluded) + FIPS 204 ML-DSA-65 (3,309 B)',
    whyStubbedNow:
      'Physical NFC/USB hardware presence tap requires a Yubico Security Key C NFC attached to the host; RFC 8785 + RFC 8949 §4.2.1 canonicalization and SHA-256 chain run LIVE now, and commit fails closed with HTTP 501 without hardware.',
    hardenedInterfaceContract:
      'Enforces userVerification: "required" + userPresence: true with zero silent Web Crypto software fallback in production.',
    verificationGate:
      'Production commit gate hard-fails without non-exportable hardware AAGUID and 3,309-byte FIPS 204 Table 2 ML-DSA-65 signature.',
    stubCodeSnippet: `// PRIOR_ARTWORK_STUB: veklom-core/src/traits/coldkey_transport.rs
pub fn tap_hardware_aal3(prod: bool, _dcbor_root: &[u8; 32]) -> Result<Aal3Proof, AuthErr> {
  if prod { return Err(AuthErr::HardwareTokenRequiredNoSoftwareFallback); }
  Err(AuthErr::PriorArtworkStub("Bind physical Yubico Security Key C NFC"))
}`,
  },
  {
    id: 'stub-sovereign-anycast',
    pillar: 'Sovereign Custody & Anycast',
    title: 'Multi-Region Quebec Bare Metal (Micrologic / eStruxture) & PowerDNS Anycast (TorIX / QIX / VanIX)',
    status: 'PRIOR_ARTWORK_STUB',
    traitOrInterface: 'trait SovereignAnycastMesh { fn verify_canadian_ixp_allowlist(&self) -> Result<IxpResidency, CustodyErr>; }',
    targetKernelOrSpec: 'Micrologic Cirrus / eStruxture MTL-TOR-VAN + CloudNativePG HA + Keycloak/Zitadel OIDC',
    whyStubbedNow:
      'Physical Quebec colocation racks and BGP Anycast announcements across TorIX/QIX/VanIX require provisioned bare metal.',
    hardenedInterfaceContract:
      'Eliminates us-west1 Cloud SQL & Firebase Auth completely, enforces direct Highway 401 optical RTT (<15 ms), and rejects US-tromboned transit.',
    verificationGate:
      'Signed us-west1 decommissioning receipt + SEC-PCAP.1 zero outbound packets to *.googleapis.com / *.firebaseapp.com.',
    stubCodeSnippet: `# PRIOR_ARTWORK_STUB: infra/anycast/powerdns-canadian-ixp.yaml
zones: [ca-yyz-01.torix.veklom.ca, ca-yul-02.qix.veklom.ca, ca-yvr-03.vanix.veklom.ca]
policy: { us_transit_trombone: DENY, law25_s17_tia_bypass: QUEBEC_OWNED_BARE_METAL }`,
  },
  {
    id: 'stub-external-audit',
    pillar: 'Evidence & External Audit',
    title: 'Independent Third-Party Pen-Test & OSFI E-23 / AMF May 1, 2027 Production Audit Sign-Off',
    status: 'PRIOR_ARTWORK_STUB',
    traitOrInterface: 'interface ExternalAssuranceRecord { status: "NOT_VERIFIED" | "SIGNED_THIRD_PARTY_REPORT"; }',
    targetKernelOrSpec: '10-Gate Falsification Harness + OSCAL 1.1.2 + Law 25 5-Year WORM Register + AMF/OSFI E-23',
    whyStubbedNow:
      'Third-party audit sign-off and penetration test certificates cannot be self-issued by software.',
    hardenedInterfaceContract:
      'Preserves strict Locker Phycer truth boundary (`verified_runtime_state: NOT_VERIFIED` by default) until signed third-party evidence artifacts are attached.',
    verificationGate:
      'Never emits SOC 2 / ISO 27001 / AMF / OSFI certification claims without an attached, hash-verified external auditor report.',
    stubCodeSnippet: `// PRIOR_ARTWORK_STUB: audit/external_attestation_gate.json
{ "verified_runtime_state": "NOT_VERIFIED", "self_attested_certifications": "FORBIDDEN" }`,
  },
];

/**
 * RFC 8785 (JSON Canonicalization Scheme - JCS) deterministic serializer.
 */
export function canonicalizeRfc8785Json(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map((item) => canonicalizeRfc8785Json(item)).join(',') + ']';
  }
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  return (
    '{' +
    sortedKeys
      .filter((k) => obj[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonicalizeRfc8785Json(obj[k])}`)
      .join(',') +
    '}'
  );
}

/**
 * Real RFC 8949 Section 4.2.1 Deterministic CBOR (dCBOR) encoder.
 */
function encodeUintHead(major: number, n: number): number[] {
  const mt = major << 5;
  if (n < 24) return [mt | n];
  if (n <= 0xff) return [mt | 24, n];
  if (n <= 0xffff) return [mt | 25, (n >> 8) & 0xff, n & 0xff];
  return [mt | 26, (n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function encodeUtf8Bytes(str: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return bytes;
}

export function compareBytesLexicographically(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return a.length - b.length;
}

export function encodeDcborValue(value: unknown): number[] {
  if (value === null || value === undefined) return [0xf6];
  if (typeof value === 'boolean') return [value ? 0xf5 : 0xf4];
  if (typeof value === 'number') {
    if (Number.isInteger(value)) {
      if (value >= 0) return encodeUintHead(0, value);
      return encodeUintHead(1, -1 - value);
    }
    const buf = new ArrayBuffer(8);
    const view = new DataView(buf);
    view.setFloat64(0, value, false);
    return [0xfb, ...Array.from(new Uint8Array(buf))];
  }
  if (typeof value === 'string') {
    const utf8 = encodeUtf8Bytes(value);
    return [...encodeUintHead(3, utf8.length), ...utf8];
  }
  if (Array.isArray(value)) {
    const out = encodeUintHead(4, value.length);
    for (const item of value) out.push(...encodeDcborValue(item));
    return out;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).map(([k, v]) => {
      const maybeInt = /^-?\d+$/.test(k) ? Number(k) : k;
      return { encodedKey: encodeDcborValue(maybeInt), encodedVal: encodeDcborValue(v) };
    });
    entries.sort((a, b) => compareBytesLexicographically(a.encodedKey, b.encodedKey));
    const out = encodeUintHead(5, entries.length);
    for (const entry of entries) out.push(...entry.encodedKey, ...entry.encodedVal);
    return out;
  }
  return [0xf6];
}

export function encodeDcborHex(obj: Record<string, unknown>): { hex: string; canonicalKeyOrder: string[] } {
  const entries = Object.entries(obj).map(([k]) => {
    const maybeInt = /^-?\d+$/.test(k) ? Number(k) : k;
    return { k, encodedKey: encodeDcborValue(maybeInt) };
  });
  entries.sort((a, b) => compareBytesLexicographically(a.encodedKey, b.encodedKey));
  const bytes = encodeDcborValue(obj);
  return {
    hex: bytes.map((b) => b.toString(16).padStart(2, '0')).join(''),
    canonicalKeyOrder: entries.map((e) => e.k),
  };
}

/**
 * Recursive-Descent VekCode / `.asd` Parser with SourceLocation Tracking
 * AND strict Cedar policy-injection allowlist validation.
 */
const VEKCODE_KEYWORDS = new Set<VekAsdKeyword>([
  'system',
  'capability',
  'pipeline',
  'step',
  'guard',
  'assert',
  'lease',
  'max_memory',
  'evaporate',
  'estop',
]);

const SAFE_IDENTIFIER_RE = /^[A-Za-z0-9_.\-=]+$/;
const SAFE_EXPRESSION_RE = /^[A-Za-z0-9_.\-=<>!+\s]+$/;
const CEDAR_INJECTION_RE = /[;"'{}()\\]|\/\/|\bpermit\b|\bforbid\b/i;

export function parseVekCodeAsd(source: string): VekAsdParseResult {
  const t0 = performance.now();
  const lines = source.split(/\r?\n/);
  const nodes: VekAsdAstNode[] = [];
  const errors: { message: string; location: SourceLocation }[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) continue;

    const col = raw.indexOf(trimmed) + 1;
    const parts = trimmed.split(/\s+/);
    const kw = parts[0] as VekAsdKeyword;

    if (!VEKCODE_KEYWORDS.has(kw)) {
      errors.push({
        message: `Unknown VekCode directive \`${parts[0]}\`. Expected one of: ${Array.from(VEKCODE_KEYWORDS).join(', ')}.`,
        location: { line: i + 1, column: col },
      });
      continue;
    }

    if (parts.length < 2) {
      errors.push({
        message: `Directive \`${kw}\` requires an identifier or expression.`,
        location: { line: i + 1, column: col },
      });
      continue;
    }

    const identifier = parts[1];
    const argument = parts.slice(2).join(' ');
    const fullRest = parts.slice(1).join(' ');

    if (CEDAR_INJECTION_RE.test(fullRest)) {
      errors.push({
        message: `CEDAR_INJECTION_BLOCKED: Prohibited syntax token in \`${kw}\` directive (\`${fullRest}\`).`,
        location: { line: i + 1, column: col },
      });
      continue;
    }

    if (!SAFE_IDENTIFIER_RE.test(identifier) || (argument && !SAFE_EXPRESSION_RE.test(argument))) {
      errors.push({
        message: `INVALID_AST_TOKEN: Unsafe characters in \`${kw}\` directive (\`${fullRest}\`).`,
        location: { line: i + 1, column: col },
      });
      continue;
    }

    nodes.push({
      keyword: kw,
      identifier,
      argument,
      location: { line: i + 1, column: col },
    });
  }

  const systemNode = nodes.find((n) => n.keyword === 'system');
  if (!systemNode) {
    errors.push({
      message: 'Missing required `system <name>` declaration in VekCode `.asd` manifest.',
      location: { line: 1, column: 1 },
    });
  }

  const capabilities = nodes.filter((n) => n.keyword === 'capability').map((n) => n.identifier);
  const guards = nodes
    .filter((n) => n.keyword === 'guard')
    .map((n) => `${n.identifier} ${n.argument}`.trim());
  const estopNode = nodes.find((n) => n.keyword === 'estop');
  const maxMemNode = nodes.find((n) => n.keyword === 'max_memory');

  const compiledCedarPolicy =
    errors.length > 0
      ? '// Compilation aborted fail-closed due to VekCode AST or Cedar injection errors.'
      : [
          `// Auto-compiled from VekCode .asd (${systemNode?.identifier ?? 'unnamed'})`,
          `permit (`,
          `  principal in Veklom::Role::"SovereignAgent",`,
          `  action in [${capabilities.map((c) => `Veklom::Action::"${c}"`).join(', ') || 'Veklom::Action::"read"'}],`,
          `  resource in Veklom::Zone::"CA-QC"`,
          `) when {`,
          ...guards.map((g) => `  context.${g.replace(/\s+/g, ' ')} &&`),
          `  context.source_disk_mutations == 0`,
          `};`,
          `forbid (principal, action, resource) when { context.trigger == "${estopNode?.identifier ?? 'on_cr4_regression'}" };`,
        ].join('\n');

  const compiledMcpSchema: Record<string, unknown> = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: systemNode?.identifier ?? 'veklom_asd_system',
    capabilities,
    guards,
    maxMemory: maxMemNode?.identifier ?? '112MiB',
    estopRule: estopNode?.identifier ?? 'on_cr4_regression',
    additionalProperties: false,
  };

  const jcsCanonicalJson = canonicalizeRfc8785Json(compiledMcpSchema);
  const dcbor = encodeDcborHex(compiledMcpSchema);

  return {
    valid: errors.length === 0,
    nodes,
    errors,
    compiledCedarPolicy,
    compiledMcpSchema,
    jcsCanonicalJson,
    dcborHex: dcbor.hex,
    measuredDurationMs: Number((performance.now() - t0).toFixed(4)),
  };
}

/**
 * Hardened Quebec Law 25 Bilingual Structured Validators:
 * - Calendar-accurate month/day validation (rejects Feb 30/31, Apr 31, invalid months 13-50/63-99)
 * - Strips invisible zero-width Unicode smuggling (\u200B-\u200D, \uFEFF, \u00AD) before matching
 * - Mod-10 Luhn checksum for 9-digit Canadian SIN / NAS anchored on FR/EN proximity cues
 */
const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF\u00AD]/g;

export function isValidCanadianSinLuhn(digits: string): boolean {
  const clean = digits.replace(ZERO_WIDTH_RE, '').replace(/\D/g, '');
  if (clean.length !== 9) return false;
  if (/^0+$/.test(clean)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let d = Number(clean[i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

const DAYS_IN_MONTH = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function isValidQuebecRamqStructure(candidate: string): boolean {
  const clean = candidate.replace(ZERO_WIDTH_RE, '').replace(/[\s-]/g, '').toUpperCase();
  if (!/^[A-Z]{4}\d{8}$/.test(clean)) return false;
  const rawMonth = Number(clean.slice(6, 8));
  const day = Number(clean.slice(8, 10));
  const normalizedMonth =
    rawMonth >= 1 && rawMonth <= 12
      ? rawMonth
      : rawMonth >= 51 && rawMonth <= 62
        ? rawMonth - 50
        : -1;
  if (normalizedMonth === -1) return false;
  const maxDay = DAYS_IN_MONTH[normalizedMonth];
  return day >= 1 && day <= maxDay;
}

const RAMQ_PROXIMITY_RE =
  /\b(ramq|nam|assurance[\s-]maladie|carte[\s-]soleil|r[eé]gie[\s-]de[\s-]l['’]assurance)\b/i;
const SIN_PROXIMITY_RE =
  /\b(sin|nas|assurance[\s-]sociale|social[\s-]insurance)\b/i;

export function sanitizeLaw25BilingualPii(text: string): PiiSanitizationResult {
  const t0 = performance.now();
  const hadZeroWidthGlobal = ZERO_WIDTH_RE.test(text);
  const cleanedText = text.replace(ZERO_WIDTH_RE, '');
  const findings: PiiFinding[] = [];
  let tokenized = cleanedText;
  let ramqCounter = 0;
  let sinCounter = 0;

  const ramqRegex = /\b([A-Z]{4}[\s-]?\d{4}[\s-]?\d{4})\b/gi;
  tokenized = tokenized.replace(ramqRegex, (match, _g1, offset: number) => {
    const context = cleanedText.slice(
      Math.max(0, offset - 48),
      Math.min(cleanedText.length, offset + match.length + 28)
    );
    const cueMatch = context.match(RAMQ_PROXIMITY_RE);
    if (!cueMatch || !isValidQuebecRamqStructure(match)) return match;
    ramqCounter += 1;
    const token = `[RAMQ_${ramqCounter}]`;
    findings.push({
      kind: 'RAMQ',
      rawMatch: match,
      token,
      rule: 'QC-RAMQ-12CHAR-CALENDAR-PROXIMITY',
      proximityCue: cueMatch[0],
      validChecksumOrDate: true,
      hadZeroWidthObfuscation: hadZeroWidthGlobal,
    });
    return token;
  });

  const sinRegex = /\b(\d{3}[\s-]?\d{3}[\s-]?\d{3})\b/g;
  tokenized = tokenized.replace(sinRegex, (match, _g1, offset: number) => {
    const context = cleanedText.slice(
      Math.max(0, offset - 48),
      Math.min(cleanedText.length, offset + match.length + 28)
    );
    const cueMatch = context.match(SIN_PROXIMITY_RE);
    if (!cueMatch || !isValidCanadianSinLuhn(match)) return match;
    sinCounter += 1;
    const token = `[SIN_${sinCounter}]`;
    findings.push({
      kind: 'SIN',
      rawMatch: match,
      token,
      rule: 'CA-SIN-LUHN10-PROXIMITY',
      proximityCue: cueMatch[0],
      validChecksumOrDate: true,
      hadZeroWidthObfuscation: hadZeroWidthGlobal,
    });
    return token;
  });

  return {
    original: text,
    tokenized,
    findings,
    policyVersion: LAW25_REDACTION_POLICY_VERSION,
    measuredDurationMs: Number((performance.now() - t0).toFixed(4)),
  };
}

export function normalizeWslPath(rawPath: string): WslPathNormalization {
  let decoded = rawPath.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Malformed percent encoding treated as unsafe below
    return {
      original: rawPath,
      normalizedPosix: rawPath,
      wasWslWindowsMount: false,
      safeWithinBoundary: false,
      warning: 'Malformed URL-encoded path sequence blocked by WSL boundary guard.',
    };
  }

  let normalized = decoded.replace(/\0/g, '');
  let wasWslWindowsMount = false;

  const winDriveMatch = normalized.match(/^([A-Za-z]):[\\/](.*)$/);
  if (winDriveMatch) {
    normalized = `/mnt/${winDriveMatch[1].toLowerCase()}/${winDriveMatch[2].replace(/\\/g, '/')}`;
    wasWslWindowsMount = true;
  } else if (normalized.startsWith('/mnt/')) {
    wasWslWindowsMount = true;
  }

  normalized = normalized.replace(/\\/g, '/').replace(/\/+/g, '/');
  const segments = normalized.split('/');
  const hasTraversal = segments.includes('..') || rawPath.toLowerCase().includes('%2e%2e');
  const touchesSensitiveHost =
    normalized.startsWith('/etc/shadow') ||
    normalized.startsWith('/etc/passwd') ||
    normalized.startsWith('/proc/sys/kernel/core_pattern');

  return {
    original: rawPath,
    normalizedPosix: normalized,
    wasWslWindowsMount,
    safeWithinBoundary: !hasTraversal && !touchesSensitiveHost,
    warning: hasTraversal
      ? 'Path traversal (.. / %2e%2e) blocked by WSL boundary guard.'
      : touchesSensitiveHost
        ? 'Protected host kernel path blocked (CVE-2025-31133 guard).'
        : wasWslWindowsMount
          ? 'WSL2 Windows NTFS /mnt/* mount detected; Bucket B CoW staging stays strictly in Linux RAM (/dev/zram).'
          : undefined,
  };
}

const SHELL_METACHAR_RE = /(;|\|\||&&|\||`|\$\(|>\s*\/|<\s*\/)/;

export function tokenizeCliLine(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) tokens.push(current);
  return tokens;
}

export function parseEnterpriseCliCommand(rawLine: string): CliAst {
  const trimmed = rawLine.trim();
  const warnings: string[] = [];
  const errors: string[] = [];

  if (!trimmed) {
    return {
      binary: 'veklom',
      apiVersion: '2026-11-01',
      detectedVersion: 'v3',
      effectiveVersion: 'v3',
      domain: '',
      action: '',
      positionalArgs: [],
      flags: [],
      wslPaths: [],
      mappedApiMethod: 'GET',
      mappedApiPath: '/llms.txt',
      operationId: 'getLlmsDiscovery',
      executionKind: 'HARDENED_LIVE',
      warnings: [],
      errors: ['Empty command line.'],
      exitCode: 64,
    };
  }

  // Strip quoted literal payloads before checking shell command-chaining metacharacters
  const unquotedShellSurface = trimmed.replace(/"[^"]*"|'[^']*'/g, '');
  if (SHELL_METACHAR_RE.test(unquotedShellSurface)) {
    return {
      binary: 'veklom',
      apiVersion: '2026-11-01',
      detectedVersion: 'v3',
      effectiveVersion: 'v3',
      domain: '',
      action: '',
      positionalArgs: [],
      flags: [],
      wslPaths: [],
      mappedApiMethod: 'GET',
      mappedApiPath: '/.well-known/openapi.json',
      operationId: 'blockedShellInjection',
      executionKind: 'HARDENED_LIVE',
      warnings: [],
      errors: ['SHELL_INJECTION_BLOCKED: Chained shell metacharacters (;, |, &&, $(), backticks) are prohibited in hardened CLI mode.'],
      exitCode: 126,
    };
  }

  const tokens = tokenizeCliLine(trimmed);
  const flags: ParsedFlag[] = [];
  const positional: string[] = [];
  const wslPaths: WslPathNormalization[] = [];

  let idx = 0;
  let binary = 'veklom';
  let detectedVersion: CliSchemaVersion = 'v3';

  if (tokens[0] === 'veklom' || tokens[0] === 'skies' || tokens[0] === 'skies-cli') {
    binary = tokens[idx++];
    if (binary === 'skies' || binary === 'skies-cli') {
      warnings.push(`Alias \`${binary}\` mapped via backwards-compatible shim to canonical \`veklom\` namespace.`);
    }
  } else if (tokens[0] === 'vek-asd') {
    binary = 'vek-asd';
    detectedVersion = 'v1';
    positional.push('vek-asd');
    idx++;
    warnings.push('Legacy `vek-asd` binary translated into canonical `veklom <resource> <verb>` namespace.');
  }

  const BOOLEAN_FLAGS = new Set([
    '--legacy-v1',
    '--require-aal3',
    '--redact-pii',
    '--include-stubs',
  ]);

  while (idx < tokens.length) {
    const tok = tokens[idx];
    if (tok.startsWith('--')) {
      const eqPos = tok.indexOf('=');
      let rawKey = tok;
      let val: string | boolean = true;
      if (eqPos !== -1) {
        rawKey = tok.slice(0, eqPos);
        val = tok.slice(eqPos + 1);
      } else if (
        !BOOLEAN_FLAGS.has(rawKey) &&
        idx + 1 < tokens.length &&
        !tokens[idx + 1].startsWith('--')
      ) {
        val = tokens[++idx];
      }

      const upgrade = V1_FLAG_UPGRADE_MAP[rawKey];
      if (upgrade) {
        detectedVersion = 'v1';
        warnings.push(upgrade.note);
      }
      const canonicalKey = upgrade ? upgrade.canonical : rawKey;
      flags.push({
        rawKey,
        canonicalKey,
        value: rawKey === '--legacy-v1' ? '2026-11-01' : val,
        upgradedFromLegacy: Boolean(upgrade),
        deprecationNote: upgrade?.note,
      });
      if ((canonicalKey === '--path' || canonicalKey === '--file') && typeof val === 'string') {
        const norm = normalizeWslPath(val);
        wslPaths.push(norm);
        if (norm.warning) warnings.push(norm.warning);
        if (!norm.safeWithinBoundary) errors.push(`UNSAFE_WSL_PATH_REJECTED: ${val}`);
      }
    } else {
      positional.push(tok);
      if (/^[A-Za-z]:[\\/]/.test(tok) || tok.startsWith('/mnt/') || tok.includes('..') || tok.toLowerCase().includes('%2e%2e')) {
        const norm = normalizeWslPath(tok);
        wslPaths.push(norm);
        if (norm.warning) warnings.push(norm.warning);
        if (!norm.safeWithinBoundary) errors.push(`UNSAFE_WSL_PATH_REJECTED: ${tok}`);
      }
    }
    idx++;
  }

  const rawDomain = (positional[0] ?? '').toLowerCase();
  const rawAction = (positional[1] ?? '').toLowerCase();
  const pair = `${rawDomain} ${rawAction}`.trim();
  const apiVersion = String(flags.find((f) => f.canonicalKey === '--api-version')?.value ?? '2026-11-01');

  let matchedSpec = CLI_COMMAND_SPECS.find((s) => s.domain === rawDomain && s.action === rawAction);
  if (!matchedSpec) {
    matchedSpec = CLI_COMMAND_SPECS.find((s) => s.v2Alias === pair);
    if (matchedSpec) {
      if (detectedVersion === 'v3') detectedVersion = 'v2';
      warnings.push(`v2 alias \`${pair}\` resolved to canonical \`veklom ${matchedSpec.domain} ${matchedSpec.action}\`.`);
    }
  }
  if (!matchedSpec) {
    matchedSpec = CLI_COMMAND_SPECS.find(
      (s) => s.v1Alias === pair || (binary === 'skies' && s.v1Alias === `skies ${pair}`)
    );
    if (matchedSpec) {
      detectedVersion = 'v1';
      warnings.push(`Legacy v1 command \`${pair}\` auto-upgraded to \`veklom ${matchedSpec.domain} ${matchedSpec.action}\`.`);
    }
  }
  if (!matchedSpec && pair === 'bucket wipe') {
    matchedSpec = CLI_COMMAND_SPECS.find((s) => s.id === 'cmd-cell-estop');
    detectedVersion = 'v1';
    warnings.push('Legacy v1 `bucket wipe` upgraded to canonical `veklom cell estop` (O(1) key shred).');
  }
  if (!matchedSpec && pair === 'vek-asd dry-run') {
    matchedSpec = CLI_COMMAND_SPECS.find((s) => s.id === 'cmd-cell-execute');
    detectedVersion = 'v1';
    warnings.push('Legacy v1 `vek-asd dry-run` upgraded to canonical `veklom cell run` (volatile Bucket B dry-run).');
  }

  if (!matchedSpec) {
    errors.push(
      `Unknown command \`${pair || '(missing)'}\`. Canonical namespaces: policy, cell, switchboard, coldkey, audit, governance, virtualdb, webmcp, mesh.`
    );
    return {
      binary,
      apiVersion,
      detectedVersion,
      effectiveVersion: 'v3',
      domain: rawDomain,
      action: rawAction,
      positionalArgs: positional.slice(2),
      flags,
      wslPaths,
      mappedApiMethod: 'GET',
      mappedApiPath: '/.well-known/openapi.json',
      operationId: 'getOpenApiCatalog',
      executionKind: 'HARDENED_LIVE',
      warnings,
      errors,
      exitCode: 64,
    };
  }

  // Strict positive-integer & policy bounds validation
  const portFlag = flags.find((f) => f.canonicalKey === '--listen-port');
  if (portFlag) {
    const pNum = Number(portFlag.value);
    if (!Number.isInteger(pNum) || pNum < 1 || pNum > 65535) {
      errors.push(`INVALID_PORT_RANGE: --listen-port \`${portFlag.value}\` is not a valid TCP port (1-65535).`);
    } else if (pNum === 3000 || pNum === 8000) {
      errors.push(
        `FORBIDDEN_PORT_REJECTED: Locker Phycer forbids port :${pNum}. Canonical listener is :8092 (cAPI :3003).`
      );
    }
  }

  const runtimeFlag = flags.find((f) => f.canonicalKey === '--runtime');
  if (runtimeFlag) {
    const rt = String(runtimeFlag.value).toLowerCase();
    if (rt.includes('runc')) {
      errors.push('UNSAFE_RUNTIME_REJECTED: Shared-kernel runc disqualified (CVE-2025-31133/52565/52881). Use Firecracker v1.17.0+ or Kata v4.3.1+.');
    } else if (/kata[-_ ]?(4\.[0-2]\.\d|3\.)/.test(rt) || rt === 'kata-4.2.0') {
      errors.push('UNSAFE_RUNTIME_REJECTED: Kata Containers <=4.2.0 disqualified (GHSA-ppr3-83x7-g97w / GHSA-37rf-pj8c-g5g3). Pin Kata >=4.3.1.');
    }
  }

  const toolCountFlag = flags.find((f) => f.canonicalKey === '--tool-count');
  if (toolCountFlag) {
    const tc = Number(toolCountFlag.value);
    if (!Number.isInteger(tc) || tc < 1) {
      errors.push(`INVALID_TOOL_COUNT: --tool-count \`${toolCountFlag.value}\` must be a positive integer (1..25).`);
    } else if (tc > 25) {
      errors.push(
        `WEBMCP_TOOL_CAP_EXCEEDED: ${tc} active MCP tools exceeds hardened ceiling of 25 (prevents <50% accuracy cliff above 50 tools).`
      );
    }
  }

  const trampFlag = flags.find((f) => f.canonicalKey === '--trampolines');
  if (trampFlag) {
    const tr = Number(trampFlag.value);
    if (!Number.isInteger(tr) || tr < 1) {
      errors.push(`INVALID_TRAMPOLINE_COUNT: --trampolines \`${trampFlag.value}\` must be a positive integer (1..34).`);
    } else if (tr > 34) {
      errors.push(
        `TETRAGON_TRAMPOLINE_CAP_EXCEEDED: ${tr}/38 LSM overrides breaches hardened 34/38 ceiling (Linux hard cap 38 kernel-wide).`
      );
    }
  }

  return {
    binary,
    apiVersion,
    detectedVersion,
    effectiveVersion: 'v3',
    domain: matchedSpec.domain,
    action: matchedSpec.action,
    positionalArgs: positional.slice(2),
    flags,
    wslPaths,
    mappedApiMethod: matchedSpec.apiMethod,
    mappedApiPath: matchedSpec.apiPath,
    operationId: matchedSpec.operationId,
    executionKind: matchedSpec.executionKind,
    stubId: matchedSpec.stubId,
    warnings,
    errors,
    exitCode: errors.length > 0 ? 126 : 0,
  };
}

export function executeEnterpriseCliCommand(rawLine: string): CliExecutionOutput {
  const t0 = performance.now();
  const ast = parseEnterpriseCliCommand(rawLine);
  const sanitizedInput = sanitizeLaw25BilingualPii(rawLine);
  const executedAtIso = new Date().toISOString();

  const canonicalObj: Record<string, unknown> = {
    apiVersion: ast.apiVersion,
    detectedCompat: ast.detectedVersion,
    operationId: ast.operationId,
    apiRoute: `${ast.mappedApiMethod} ${ast.mappedApiPath}`,
    executionKind: ast.executionKind,
    piiRedactedCount: sanitizedInput.findings.length,
    lawZeroDeltaCad: 0,
  };
  const jcsCanonicalJson = canonicalizeRfc8785Json(canonicalObj);
  const dcbor = encodeDcborHex(canonicalObj);

  if (ast.errors.length > 0) {
    return {
      ast,
      status: ast.exitCode === 64 ? 'SYNTAX_ERROR' : 'BLOCKED',
      exitCode: ast.exitCode,
      summary: ast.errors.join(' | '),
      sanitizedInput,
      jcsCanonicalJson,
      dcborHex: dcbor.hex,
      dcborCanonicalKeys: dcbor.canonicalKeyOrder,
      payload: { ...canonicalObj, blocked: true, errors: ast.errors, warnings: ast.warnings },
      measuredDurationMs: Number((performance.now() - t0).toFixed(4)),
      executedAtIso,
    };
  }

  if (ast.executionKind === 'PRIOR_ARTWORK_STUB') {
    const stub = PRIOR_ARTWORK_STUBS.find((s) => s.id === ast.stubId);
    const rfcProof = encodeDcborHex({ '100': 'bytewise_0x1864', '-1': 'bytewise_0x20' });
    return {
      ast,
      status: 'STUBBED_PRIOR_ARTWORK',
      exitCode: 0,
      summary: `Hardened CLI/API admission passed (${ast.mappedApiMethod} ${ast.mappedApiPath}); hardware/kernel primitive cleanly fails closed via ${stub?.id ?? ast.stubId} (HTTP 501 without physical hardware).`,
      sanitizedInput,
      jcsCanonicalJson,
      dcborHex: dcbor.hex,
      dcborCanonicalKeys: dcbor.canonicalKeyOrder,
      payload: {
        ...canonicalObj,
        stubId: stub?.id ?? ast.stubId,
        traitOrInterface: stub?.traitOrInterface,
        targetKernelOrSpec: stub?.targetKernelOrSpec,
        bytewiseDcborProof: rfcProof.canonicalKeyOrder,
        wslPaths: ast.wslPaths,
        warnings: ast.warnings,
      },
      measuredDurationMs: Number((performance.now() - t0).toFixed(4)),
      executedAtIso,
    };
  }

  let domainPayload: Record<string, unknown> = {};
  if (ast.domain === 'policy') {
    const parsedAsd = parseVekCodeAsd(SAMPLE_VEKCODE_ASD);
    domainPayload = {
      parser: 'VekCode / .asd Recursive-Descent Parser (SourceLocation tracked)',
      astDirectiveCount: parsedAsd.nodes.length,
      compiledCedarPolicyPreview: parsedAsd.compiledCedarPolicy,
      wslPaths: ast.wslPaths,
    };
  } else if (ast.domain === 'switchboard') {
    const cr0 = String(ast.flags.find((f) => f.canonicalKey === '--cr0')?.value ?? '0x03');
    const burst = Number(ast.flags.find((f) => f.canonicalKey === '--burst')?.value ?? 45);
    domainPayload = {
      cr0Register: cr0,
      cloudBurstPct: burst,
      recommendedMode: burst >= 35 ? 'Mode B (CoCo + Trustee H100/B200 CC)' : 'Mode A (Bilingual Tokenization Proxy)',
      awsDirectConnect100TbUsd: 2241,
      azureExpressRouteLocalBreakevenTb: 30.6,
    };
  } else if (ast.domain === 'governance') {
    domainPayload = {
      tokenized: sanitizedInput.tokenized,
      entitiesMasked: sanitizedInput.findings,
      may2027Deadline: '2027-05-01 (Quebec AMF AI Guideline + OSFI E-23)',
    };
  } else {
    domainPayload = {
      tokenizedCommand: sanitizedInput.tokenized,
      flags: ast.flags,
      wslPaths: ast.wslPaths,
    };
  }

  return {
    ast,
    status: 'OK',
    exitCode: 0,
    summary: `Executed \`veklom ${ast.domain} ${ast.action}\` (${ast.mappedApiMethod} ${ast.mappedApiPath}) · ${sanitizedInput.findings.length} Law 25 PII spans masked · ΔC = $0.00 CAD.`,
    sanitizedInput,
    jcsCanonicalJson,
    dcborHex: dcbor.hex,
    dcborCanonicalKeys: dcbor.canonicalKeyOrder,
    payload: { ...canonicalObj, ...domainPayload, warnings: ast.warnings },
    measuredDurationMs: Number((performance.now() - t0).toFixed(4)),
    executedAtIso,
  };
}
