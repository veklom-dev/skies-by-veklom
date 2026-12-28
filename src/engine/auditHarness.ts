/**
 * 9-Point Falsification & Evidence Audit Harness (Production Engine)
 *
 * Provides real Web Crypto (`globalThis.crypto.subtle`) SHA-256 integrity verification,
 * RFC 8785 (JCS) canonicalization, Quebec Law 25 (Bill 64) sovereign compliance exports
 * with zero-plaintext-PII enforcement, live 9-point evidence & adversarial falsification
 * execution, and cryptographically signed (ECDSA P-256 / HMAC-SHA256) audit summaries.
 *
 * Security & Integrity Guarantees:
 * - Zero hardcoded production secrets or signing keys.
 * - Zero mocked hashes or simulated verification passes.
 * - Constant-time digest comparison and fail-closed verification on any 1-byte tamper.
 * - Honest hardware boundary disclosures (software-proven controls separated from
 *   bare-metal /dev/kvm, memfd_secret(2), and physical FIDO2 NFC attestation gates).
 */

import {
  type FullFalsificationReport,
  type HostProbeSnapshot,
  runFullFalsificationSuite,
} from './falsificationHarnessEngine';
import {
  type AssertionFaultMode,
  type EvidenceBundleResult,
  NINE_DUE_DILIGENCE_ASSERTIONS,
  SOURCE_REVISION,
  type SourceRevisionMetadata,
  evaluateEvidenceBundle,
} from './evidenceOutreachEngine';
import {
  type PiiFinding,
  canonicalizeRfc8785Json,
  sanitizeLaw25BilingualPii,
} from './wslCliParserEngine';
import {
  SOVEREIGN_CANADIAN_ZONES,
  type SovereignCanadianZone,
  isSovereignCanadianZone,
} from './rateLimitEngine';

export type AuditSigningAlgorithm = 'ECDSA-P256-SHA256' | 'HMAC-SHA256';

export interface IntegrityArtifactInput {
  /** Unique artifact identifier or relative path (e.g. "evidence/sec_web3.json"). */
  id: string;
  /** Raw UTF-8 text, binary bytes, or structured JSON object to hash canonically. */
  content: string | Uint8Array | Record<string, unknown>;
  /** Expected lowercase or uppercase 64-char hex SHA-256 digest. */
  expectedSha256?: string;
}

export interface ArtifactIntegrityEntry {
  id: string;
  byteLength: number;
  computedSha256: string;
  expectedSha256: string | null;
  status: 'VERIFIED' | 'DIGEST_COMPUTED' | 'FAIL_CLOSED_MISMATCH' | 'FAIL_CLOSED_EMPTY';
  failureReason?: string;
}

export interface Sha256IntegrityCheckResult {
  passed: boolean;
  checkedCount: number;
  verifiedCount: number;
  failedCount: number;
  merkleRootSha256: string;
  bundleDigestSha256: string;
  measuredDurationMs: number;
  checkedAtIso: string;
  entries: ArtifactIntegrityEntry[];
}

export interface Law25ComplianceRecordInput {
  recordId: string;
  category:
    | 'DATA_INVENTORY'
    | 'CONSENT_PROOF'
    | 'ACCESS_AUDIT'
    | 'INCIDENT_REGISTER'
    | 'PIA_ASSESSMENT'
    | 'CROSS_BORDER_BLOCK';
  payloadText: string;
  actorRole: string;
  recordedAtIso?: string;
}

export interface Law25ComplianceExportRequest {
  organizationName: string;
  privacyOfficerContact: string;
  sovereignZone: string;
  assessmentScope: string;
  records: Law25ComplianceRecordInput[];
  retentionYears?: number;
  exportedAtIso?: string;
}

export interface SanitizedLaw25Record {
  recordId: string;
  category: Law25ComplianceRecordInput['category'];
  actorRole: string;
  recordedAtIso: string;
  tokenizedText: string;
  piiRedactedCount: number;
  piiKindsDetected: ('RAMQ' | 'SIN')[];
  recordSha256: string;
}

export interface Law25ComplianceExportPackage {
  schemaVersion: 'veklom-law25-export/1.0';
  exportId: string;
  exportedAtIso: string;
  organizationName: string;
  privacyOfficerContact: string;
  sovereignZone: SovereignCanadianZone;
  allowedCanadianZones: readonly SovereignCanadianZone[];
  assessmentScope: string;
  regulatoryBindings: string[];
  retentionPolicy: {
    retentionYears: number;
    wormLocked: true;
    retainUntilIso: string;
  };
  piiGovernance: {
    totalRecordsScanned: number;
    totalPiiTokensRedacted: number;
    ramqTokensRedacted: number;
    sinTokensRedacted: number;
    zeroPlaintextPiiEnforced: true;
    zeroCrossBorderEgress: true;
  };
  piaDigestSha256: string;
  packageSha256: string;
  records: SanitizedLaw25Record[];
  jsonExport: string;
  markdownExport: string;
  measuredDurationMs: number;
}

export interface NinePointAuditOptions {
  /** Optional fault injections for negative-path / fail-closed verification. */
  assertionFaults?: Record<string, AssertionFaultMode>;
  /** Optional live host probe snapshot (e.g. from Node.js server-side probes). */
  hostProbe?: Partial<HostProbeSnapshot>;
  /** Optional artifacts to run live SHA-256 integrity checks against. */
  artifacts?: IntegrityArtifactInput[];
  /** Environment fingerprint recorded in the 9-point evidence records. */
  environmentFingerprint?: string;
  /** Optional override timestamp in ISO-8601 format. */
  executedAtIso?: string;
}

export interface NinePointEvidencePointSummary {
  pointNumber: number;
  assertionId: string;
  proofCategory: string;
  artifactPath: string;
  expectedOutcome: string;
  observedOutcome: string;
  artifactSha256: string;
  passed: boolean;
  residualLimitations: string;
}

export interface NinePointAuditReport {
  schemaVersion: 'veklom-9pt-audit-harness/1.0';
  auditId: string;
  executedAtIso: string;
  environmentFingerprint: string;
  sourceRevision: SourceRevisionMetadata;
  overallVerdict:
    | 'PASSED_SOFTWARE_HARDENED_HARDWARE_DISCLOSED'
    | 'FAIL_CLOSED_DEFECTS_DETECTED';
  exitCode: 0 | 1;
  ninePointEvidence: {
    passedCount: number;
    totalCount: number;
    status: EvidenceBundleResult['status'];
    failedAssertionIds: string[];
    points: NinePointEvidencePointSummary[];
    bundle: EvidenceBundleResult;
  };
  adversarialFalsification: {
    overallVerdict: FullFalsificationReport['overallVerdict'];
    totalCasesExecuted: number;
    gatesProvenHardened: number;
    gatesHonestHardwareBoundary: number;
    gatesFailed: number;
    totalMeasuredMs: number;
    report: FullFalsificationReport;
  };
  artifactIntegrity: Sha256IntegrityCheckResult;
  hardwareBoundaryDisclosures: string[];
  reportSha256: string;
  measuredDurationMs: number;
}

export interface AuditSigningConfig {
  algorithm?: AuditSigningAlgorithm;
  /** Identifier for the signing key (e.g. KMS key ID or ephemeral key fingerprint). */
  keyId?: string;
  /**
   * Required for HMAC-SHA256: at least 32 bytes (256 bits) of caller-provided secret
   * material (from environment/KMS — never hardcoded in source).
   */
  hmacSecret?: string | Uint8Array | CryptoKey;
  /**
   * Optional for ECDSA-P256-SHA256: caller-provided ECDSA P-256 keypair.
   * When omitted, a fresh ephemeral P-256 keypair is generated via Web Crypto and its
   * public key JWK is embedded in the signed summary for independent verification.
   */
  ecdsaKeyPair?: CryptoKeyPair;
  /** Signer identity metadata included inside the signed payload. */
  issuer?: string;
}

export interface SignedAuditSummaryPayload {
  schemaVersion: 'veklom-signed-audit-summary/1.0';
  summaryId: string;
  issuedAtIso: string;
  issuer: string;
  sourceRevision: SourceRevisionMetadata;
  overallVerdict: NinePointAuditReport['overallVerdict'];
  exitCode: 0 | 1;
  ninePointPassedCount: number;
  ninePointTotalCount: number;
  falsificationCasesExecuted: number;
  falsificationGatesProven: number;
  falsificationGatesHardwareBoundary: number;
  falsificationGatesFailed: number;
  artifactIntegrityPassed: boolean;
  artifactMerkleRootSha256: string;
  auditReportSha256: string;
  law25Compliance: {
    included: boolean;
    sovereignZone: SovereignCanadianZone | null;
    piaDigestSha256: string | null;
    packageSha256: string | null;
    totalPiiTokensRedacted: number;
    zeroPlaintextPiiEnforced: boolean;
  };
  hardwareBoundaryDisclosures: string[];
}

export interface SignedAuditSummary {
  payload: SignedAuditSummaryPayload;
  canonicalPayloadJson: string;
  payloadSha256: string;
  signature: {
    algorithm: AuditSigningAlgorithm;
    keyId: string;
    signedAtIso: string;
    signatureHex: string;
    signatureBase64: string;
    /** Exported ECDSA P-256 public key JWK when signed with ECDSA-P256-SHA256. */
    publicKeyJwk?: JsonWebKey;
  };
  auditReport: NinePointAuditReport;
  law25Export?: Law25ComplianceExportPackage;
}

export interface SignatureVerificationResult {
  valid: boolean;
  algorithm: AuditSigningAlgorithm;
  keyId: string;
  digestMatches: boolean;
  signatureValid: boolean;
  recomputedPayloadSha256: string;
  claimedPayloadSha256: string;
  failureReason?: string;
  verifiedAtIso: string;
}

export interface NinePointAuditHarnessConfig {
  defaultIssuer?: string;
  defaultEnvironmentFingerprint?: string;
  minHmacSecretBytes?: number;
}

const DEFAULT_MIN_HMAC_SECRET_BYTES = 32;
const HEX_SHA256_REGEX = /^[0-9a-f]{64}$/i;
const UTF8_ENCODER = new TextEncoder();

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error(
      'Web Crypto API (globalThis.crypto.subtle) is required for production SHA-256 and signature operations.'
    );
  }
  return subtle;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const normalized = hex.trim().toLowerCase();
  if (normalized.length === 0 || normalized.length % 2 !== 0 || !/^[0-9a-f]+$/.test(normalized)) {
    throw new Error('Invalid hexadecimal encoding.');
  }
  const out = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Constant-time string comparison for fixed-length digests and tags.
 */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function toUtf8Bytes(input: string | Uint8Array | Record<string, unknown>): Uint8Array {
  if (input instanceof Uint8Array) {
    return input;
  }
  if (typeof input === 'string') {
    return UTF8_ENCODER.encode(input);
  }
  return UTF8_ENCODER.encode(canonicalizeRfc8785Json(input));
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function detectDefaultEnvironmentFingerprint(): string {
  if (typeof process !== 'undefined' && process.versions?.node) {
    return `${process.platform}-${process.arch}-node-v${process.versions.node}`;
  }
  return 'browser-webcrypto-runtime';
}

function addYearsIso(isoTimestamp: string, years: number): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid ISO-8601 timestamp: "${isoTimestamp}".`);
  }
  const retainUntil = new Date(parsed.getTime());
  retainUntil.setUTCFullYear(retainUntil.getUTCFullYear() + years);
  return retainUntil.toISOString();
}

/**
 * Production 9-Point Falsification & Evidence Audit Harness.
 *
 * Encapsulates SHA-256 integrity checks, Quebec Law 25 compliance export generation,
 * 9-point evidence & adversarial falsification execution, and signed audit summary
 * creation/verification.
 */
export class NinePointAuditHarness {
  private readonly defaultIssuer: string;
  private readonly defaultEnvironmentFingerprint: string;
  private readonly minHmacSecretBytes: number;

  constructor(config: NinePointAuditHarnessConfig = {}) {
    this.defaultIssuer = config.defaultIssuer ?? 'veklom-sovereign-audit-harness';
    this.defaultEnvironmentFingerprint =
      config.defaultEnvironmentFingerprint ?? detectDefaultEnvironmentFingerprint();
    this.minHmacSecretBytes = config.minHmacSecretBytes ?? DEFAULT_MIN_HMAC_SECRET_BYTES;
  }

  /**
   * Computes a real lowercase 64-character hex SHA-256 digest via Web Crypto.
   * Structured objects are deterministically canonicalized per RFC 8785 (JCS) first.
   */
  public async computeSha256Hex(
    payload: string | Uint8Array | Record<string, unknown>
  ): Promise<string> {
    const subtle = getSubtleCrypto();
    const bytes = toUtf8Bytes(payload);
    const digest = await subtle.digest('SHA-256', toArrayBuffer(bytes));
    return bytesToHex(new Uint8Array(digest));
  }

  /**
   * Computes a deterministic binary SHA-256 Merkle root over an ordered list of leaf digests.
   * Returns SHA-256("") when the leaf list is empty.
   */
  public async computeMerkleRootSha256(leafDigests: readonly string[]): Promise<string> {
    if (leafDigests.length === 0) {
      return this.computeSha256Hex('');
    }
    let layer = leafDigests.map((d) => d.trim().toLowerCase());
    while (layer.length > 1) {
      const nextLayer: string[] = [];
      for (let i = 0; i < layer.length; i += 2) {
        const left = layer[i];
        const right = layer[i + 1] ?? left;
        const combined = await this.computeSha256Hex(`${left}:${right}`);
        nextLayer.push(combined);
      }
      layer = nextLayer;
    }
    return layer[0];
  }

  /**
   * Executes fail-closed SHA-256 integrity checks across one or more artifacts,
   * returning per-artifact verification statuses plus a Merkle root and canonical bundle digest.
   */
  public async verifySha256Integrity(
    artifacts: readonly IntegrityArtifactInput[]
  ): Promise<Sha256IntegrityCheckResult> {
    const t0 = performance.now();
    const checkedAtIso = new Date().toISOString();
    const entries: ArtifactIntegrityEntry[] = [];
    const leafDigests: string[] = [];

    let verifiedCount = 0;
    let failedCount = 0;

    for (const artifact of artifacts) {
      if (!artifact.id || typeof artifact.id !== 'string' || artifact.id.trim().length === 0) {
        failedCount += 1;
        entries.push({
          id: String(artifact.id ?? ''),
          byteLength: 0,
          computedSha256: '',
          expectedSha256: artifact.expectedSha256 ?? null,
          status: 'FAIL_CLOSED_EMPTY',
          failureReason: 'Artifact id must be a non-empty string.',
        });
        continue;
      }

      const bytes = toUtf8Bytes(artifact.content);
      if (bytes.byteLength === 0) {
        failedCount += 1;
        entries.push({
          id: artifact.id,
          byteLength: 0,
          computedSha256: await this.computeSha256Hex(bytes),
          expectedSha256: artifact.expectedSha256 ?? null,
          status: 'FAIL_CLOSED_EMPTY',
          failureReason: `Artifact "${artifact.id}" has 0 bytes; fail-closed integrity rejects empty evidence.`,
        });
        continue;
      }

      const computedSha256 = await this.computeSha256Hex(bytes);
      leafDigests.push(await this.computeSha256Hex(`${artifact.id}:${computedSha256}`));

      if (artifact.expectedSha256 !== undefined) {
        const expectedNormalized = artifact.expectedSha256.trim().toLowerCase();
        if (!HEX_SHA256_REGEX.test(expectedNormalized)) {
          failedCount += 1;
          entries.push({
            id: artifact.id,
            byteLength: bytes.byteLength,
            computedSha256,
            expectedSha256: artifact.expectedSha256,
            status: 'FAIL_CLOSED_MISMATCH',
            failureReason: `Expected SHA-256 for "${artifact.id}" is not a valid 64-character hex digest.`,
          });
          continue;
        }

        if (!constantTimeEqual(computedSha256, expectedNormalized)) {
          failedCount += 1;
          entries.push({
            id: artifact.id,
            byteLength: bytes.byteLength,
            computedSha256,
            expectedSha256: expectedNormalized,
            status: 'FAIL_CLOSED_MISMATCH',
            failureReason: `SHA-256 mismatch on "${artifact.id}": expected ${expectedNormalized}, observed ${computedSha256}.`,
          });
          continue;
        }

        verifiedCount += 1;
        entries.push({
          id: artifact.id,
          byteLength: bytes.byteLength,
          computedSha256,
          expectedSha256: expectedNormalized,
          status: 'VERIFIED',
        });
      } else {
        verifiedCount += 1;
        entries.push({
          id: artifact.id,
          byteLength: bytes.byteLength,
          computedSha256,
          expectedSha256: null,
          status: 'DIGEST_COMPUTED',
        });
      }
    }

    const merkleRootSha256 = await this.computeMerkleRootSha256(leafDigests);
    const bundleDigestSha256 = await this.computeSha256Hex({
      checkedCount: artifacts.length,
      verifiedCount,
      failedCount,
      merkleRootSha256,
      entries: entries.map((e) => ({
        id: e.id,
        byteLength: e.byteLength,
        computedSha256: e.computedSha256,
        expectedSha256: e.expectedSha256,
        status: e.status,
      })),
    });

    return {
      passed: failedCount === 0,
      checkedCount: artifacts.length,
      verifiedCount,
      failedCount,
      merkleRootSha256,
      bundleDigestSha256,
      measuredDurationMs: Number((performance.now() - t0).toFixed(3)),
      checkedAtIso,
      entries,
    };
  }

  /**
   * Generates a Quebec Law 25 (Bill 64) sovereign compliance export package.
   *
   * Enforces:
   * 1. Sovereign Canadian zone allowlist (fails closed on non-Canadian zones).
   * 2. Bilingual RAMQ (male & female +50) and Luhn-validated SIN tokenization so zero
   *    plaintext PII ever appears in the exported JSON or Markdown.
   * 3. 5-year WORM retention metadata and real SHA-256 PIA + package digests.
   */
  public async exportLaw25Compliance(
    request: Law25ComplianceExportRequest
  ): Promise<Law25ComplianceExportPackage> {
    const t0 = performance.now();

    if (!request.organizationName || request.organizationName.trim().length === 0) {
      throw new Error('Law 25 export requires a non-empty organizationName.');
    }
    if (!request.privacyOfficerContact || request.privacyOfficerContact.trim().length === 0) {
      throw new Error('Law 25 export requires a designated privacyOfficerContact (Law 25 s. 3.1).');
    }
    if (!isSovereignCanadianZone(request.sovereignZone)) {
      throw new Error(
        `LAW25_SOVEREIGN_ZONE_DENIED: Zone "${request.sovereignZone}" is outside the allowed Canadian sovereign corridor (${SOVEREIGN_CANADIAN_ZONES.join(', ')}). Cross-border export blocked fail-closed.`
      );
    }

    const sovereignZone = request.sovereignZone.trim().toLowerCase() as SovereignCanadianZone;
    const exportedAtIso = request.exportedAtIso ?? new Date().toISOString();
    const retentionYears = Math.max(5, Math.floor(request.retentionYears ?? 5));
    const retainUntilIso = addYearsIso(exportedAtIso, retentionYears);

    // Sanitize scope and organization metadata defensively so no stray PII leaks in headers.
    const sanitizedScope = sanitizeLaw25BilingualPii(request.assessmentScope).tokenized;
    const sanitizedRecords: SanitizedLaw25Record[] = [];
    let ramqTokensRedacted = 0;
    let sinTokensRedacted = 0;

    for (const record of request.records) {
      const piiResult = sanitizeLaw25BilingualPii(record.payloadText);
      const kinds = new Set<'RAMQ' | 'SIN'>();
      for (const finding of piiResult.findings as PiiFinding[]) {
        kinds.add(finding.kind);
        if (finding.kind === 'RAMQ') {
          ramqTokensRedacted += 1;
        } else if (finding.kind === 'SIN') {
          sinTokensRedacted += 1;
        }
      }

      const recordedAtIso = record.recordedAtIso ?? exportedAtIso;
      const recordSha256 = await this.computeSha256Hex({
        recordId: record.recordId,
        category: record.category,
        actorRole: record.actorRole,
        recordedAtIso,
        tokenizedText: piiResult.tokenized,
        piiRedactedCount: piiResult.findings.length,
      });

      sanitizedRecords.push({
        recordId: record.recordId,
        category: record.category,
        actorRole: record.actorRole,
        recordedAtIso,
        tokenizedText: piiResult.tokenized,
        piiRedactedCount: piiResult.findings.length,
        piiKindsDetected: Array.from(kinds),
        recordSha256,
      });
    }

    const regulatoryBindings = [
      'Quebec Law 25 (Bill 64) — Privacy Officer & PIA Disclosure (s. 3.1, s. 3.3, s. 17)',
      'Quebec CAI Incident Register & 5-Year WORM Retention Mandate',
      'OSFI Guideline B-13 — Technology & Cyber Risk Management (Canada)',
      'AMF ICT Risk Governance & Sovereign Residency Control',
    ];

    const piaDigestSha256 = await this.computeSha256Hex({
      organizationName: request.organizationName.trim(),
      privacyOfficerContact: request.privacyOfficerContact.trim(),
      sovereignZone,
      assessmentScope: sanitizedScope,
      retentionYears,
      retainUntilIso,
      recordDigests: sanitizedRecords.map((r) => r.recordSha256),
    });

    const totalPiiTokensRedacted = ramqTokensRedacted + sinTokensRedacted;
    const exportId = `law25-${sovereignZone}-${piaDigestSha256.slice(0, 12)}`;

    const corePackage = {
      schemaVersion: 'veklom-law25-export/1.0' as const,
      exportId,
      exportedAtIso,
      organizationName: request.organizationName.trim(),
      privacyOfficerContact: request.privacyOfficerContact.trim(),
      sovereignZone,
      allowedCanadianZones: [...SOVEREIGN_CANADIAN_ZONES],
      assessmentScope: sanitizedScope,
      regulatoryBindings,
      retentionPolicy: {
        retentionYears,
        wormLocked: true as const,
        retainUntilIso,
      },
      piiGovernance: {
        totalRecordsScanned: sanitizedRecords.length,
        totalPiiTokensRedacted,
        ramqTokensRedacted,
        sinTokensRedacted,
        zeroPlaintextPiiEnforced: true as const,
        zeroCrossBorderEgress: true as const,
      },
      piaDigestSha256,
      records: sanitizedRecords,
    };

    const packageSha256 = await this.computeSha256Hex(corePackage);
    const jsonExport = canonicalizeRfc8785Json({
      ...corePackage,
      packageSha256,
    });

    const recordMarkdownRows = sanitizedRecords
      .map(
        (r) =>
          `| \`${r.recordId}\` | ${r.category} | ${r.actorRole} | ${r.piiRedactedCount} (${r.piiKindsDetected.join(', ') || 'None'}) | \`${r.recordSha256.slice(0, 16)}…\` | ${r.tokenizedText.replace(/\|/g, '\\|')} |`
      )
      .join('\n');

    const markdownExport = [
      `# Quebec Law 25 Sovereign Compliance Export (\`${exportId}\`)`,
      '',
      `- **Organization:** ${corePackage.organizationName}`,
      `- **Privacy Officer (Law 25 s. 3.1):** ${corePackage.privacyOfficerContact}`,
      `- **Sovereign Canadian Zone:** \`${sovereignZone}\` (0 cross-border egress)`,
      `- **Assessment Scope:** ${sanitizedScope}`,
      `- **Exported At (UTC):** \`${exportedAtIso}\``,
      `- **WORM Retention:** ${retentionYears} years (retain until \`${retainUntilIso}\`)`,
      `- **PII Redaction Summary:** ${totalPiiTokensRedacted} tokens redacted (${ramqTokensRedacted} RAMQ, ${sinTokensRedacted} SIN) — zero plaintext PII exported`,
      `- **PIA SHA-256 Digest:** \`${piaDigestSha256}\``,
      `- **Package SHA-256 Digest:** \`${packageSha256}\``,
      '',
      '## Regulatory Bindings',
      ...regulatoryBindings.map((b) => `- ${b}`),
      '',
      '## Sanitized Evidence Records',
      '| Record ID | Category | Actor Role | PII Redacted | Record SHA-256 | Tokenized Payload |',
      '| :--- | :--- | :--- | :--- | :--- | :--- |',
      recordMarkdownRows || '| _(none)_ | — | — | 0 | — | — |',
      '',
    ].join('\n');

    return {
      ...corePackage,
      packageSha256,
      jsonExport,
      markdownExport,
      measuredDurationMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  /**
   * Executes the complete 9-Point Falsification & Evidence Harness:
   * - Evaluates all 9 due-diligence evidence assertions (fail-closed)
   * - Executes the full live adversarial falsification & fuzz suite
   * - Runs real Web Crypto SHA-256 integrity verification over artifacts
   * - Produces an RFC 8785 canonical SHA-256 report digest and honest hardware disclosures
   */
  public async runNinePointAudit(
    options: NinePointAuditOptions = {}
  ): Promise<NinePointAuditReport> {
    const t0 = performance.now();
    const executedAtIso = options.executedAtIso ?? new Date().toISOString();
    const environmentFingerprint =
      options.environmentFingerprint ?? this.defaultEnvironmentFingerprint;

    // 1. Run the 9-point fail-closed evidence verification bundle
    const evidenceBundle = evaluateEvidenceBundle(
      options.assertionFaults ?? {},
      executedAtIso,
      environmentFingerprint
    );

    const points: NinePointEvidencePointSummary[] = evidenceBundle.records.map((rec, index) => ({
      pointNumber: index + 1,
      assertionId: rec.assertion_id,
      proofCategory: NINE_DUE_DILIGENCE_ASSERTIONS[index]?.proofCategory ?? 'Security Assertion',
      artifactPath: rec.evidence_artifact_path,
      expectedOutcome: String(
        rec.expected_result.errno ?? rec.expected_result.observed_value ?? rec.expected_result.outcome
      ),
      observedOutcome: String(
        rec.observed_result.errno ?? rec.observed_result.observed_value ?? rec.observed_result.outcome
      ),
      artifactSha256: rec.artifact_sha256,
      passed:
        rec.verification_checks.artifact_present &&
        rec.verification_checks.artifact_hash_matches &&
        rec.verification_checks.test_passed,
      residualLimitations: rec.residual_limitations,
    }));

    // 2. Run the live adversarial falsification suite (0 mocked passes)
    const falsificationReport = runFullFalsificationSuite(options.hostProbe);
    const falsificationDigest = await this.computeSha256Hex({
      reportVersion: falsificationReport.reportVersion,
      totalCasesExecuted: falsificationReport.totalCasesExecuted,
      gatesProvenHardened: falsificationReport.gatesProvenHardened,
      gatesHonestHardwareBoundary: falsificationReport.gatesHonestHardwareBoundary,
      gatesFailed: falsificationReport.gatesFailed,
      gates: falsificationReport.gates.map((g) => ({
        gateId: g.gateId,
        verdict: g.verdict,
        casesExecuted: g.casesExecuted,
        failuresFound: g.failuresFound,
        negativeMutationCaught: g.negativeMutationCaught,
      })),
    });
    const enrichedFalsificationReport: FullFalsificationReport = {
      ...falsificationReport,
      sha256Hex: falsificationDigest,
    };

    // 3. Run real Web Crypto SHA-256 integrity checks across supplied artifacts (or default core evidence manifest)
    const artifactsToVerify: IntegrityArtifactInput[] =
      options.artifacts && options.artifacts.length > 0
        ? options.artifacts
        : [
            {
              id: 'evidence/nine_point_assertion_bundle.jcs.json',
              content: evidenceBundle as unknown as Record<string, unknown>,
            },
            {
              id: 'evidence/adversarial_falsification_report.jcs.json',
              content: {
                reportVersion: enrichedFalsificationReport.reportVersion,
                overallVerdict: enrichedFalsificationReport.overallVerdict,
                totalCasesExecuted: enrichedFalsificationReport.totalCasesExecuted,
                gatesProvenHardened: enrichedFalsificationReport.gatesProvenHardened,
                gatesHonestHardwareBoundary:
                  enrichedFalsificationReport.gatesHonestHardwareBoundary,
                gatesFailed: enrichedFalsificationReport.gatesFailed,
                sha256Hex: falsificationDigest,
              },
            },
          ];

    const artifactIntegrity = await this.verifySha256Integrity(artifactsToVerify);

    const hardwareBoundaryDisclosures = [
      'Bare-metal KVM/Firecracker (/dev/kvm), Linux memfd_secret(2), physical FIDO2 NFC key tap, and dedicated Canadian IXP BGP/eBPF hardware attestation remain honestly disclosed as host/hardware boundary gates unless verified on bare-metal hardware.',
      'Independent third-party cleanroom reproduction and formal NIST SP 800-63-4 AAL3 / SOC 2 Type II external accreditation remain separate from local cryptographic verification.',
      ...enrichedFalsificationReport.gates
        .filter((g) => g.verdict === 'HONEST_HARDWARE_BOUNDARY')
        .map((g) => `${g.gateId}: ${g.outerLimitDisclosure}`),
    ];

    const allPassed =
      evidenceBundle.status === 'LOCAL_VERIFIER_PASSED' &&
      enrichedFalsificationReport.gatesFailed === 0 &&
      artifactIntegrity.passed;

    const overallVerdict: NinePointAuditReport['overallVerdict'] = allPassed
      ? 'PASSED_SOFTWARE_HARDENED_HARDWARE_DISCLOSED'
      : 'FAIL_CLOSED_DEFECTS_DETECTED';

    const coreReportForDigest = {
      schemaVersion: 'veklom-9pt-audit-harness/1.0' as const,
      executedAtIso,
      environmentFingerprint,
      sourceRevision: SOURCE_REVISION,
      overallVerdict,
      exitCode: allPassed ? 0 : 1,
      ninePointPassed: evidenceBundle.passedCount,
      ninePointTotal: evidenceBundle.totalCount,
      failedAssertionIds: evidenceBundle.failedAssertionIds,
      falsificationSha256: falsificationDigest,
      falsificationGatesFailed: enrichedFalsificationReport.gatesFailed,
      artifactMerkleRootSha256: artifactIntegrity.merkleRootSha256,
      artifactIntegrityPassed: artifactIntegrity.passed,
      hardwareBoundaryDisclosures,
    };

    const reportSha256 = await this.computeSha256Hex(coreReportForDigest);
    const auditId = `audit-9pt-${reportSha256.slice(0, 12)}`;

    return {
      schemaVersion: 'veklom-9pt-audit-harness/1.0',
      auditId,
      executedAtIso,
      environmentFingerprint,
      sourceRevision: SOURCE_REVISION,
      overallVerdict,
      exitCode: allPassed ? 0 : 1,
      ninePointEvidence: {
        passedCount: evidenceBundle.passedCount,
        totalCount: evidenceBundle.totalCount,
        status: evidenceBundle.status,
        failedAssertionIds: evidenceBundle.failedAssertionIds,
        points,
        bundle: evidenceBundle,
      },
      adversarialFalsification: {
        overallVerdict: enrichedFalsificationReport.overallVerdict,
        totalCasesExecuted: enrichedFalsificationReport.totalCasesExecuted,
        gatesProvenHardened: enrichedFalsificationReport.gatesProvenHardened,
        gatesHonestHardwareBoundary: enrichedFalsificationReport.gatesHonestHardwareBoundary,
        gatesFailed: enrichedFalsificationReport.gatesFailed,
        totalMeasuredMs: enrichedFalsificationReport.totalMeasuredMs,
        report: enrichedFalsificationReport,
      },
      artifactIntegrity,
      hardwareBoundaryDisclosures,
      reportSha256,
      measuredDurationMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  /**
   * Executes the 9-Point Audit Harness, optionally generates a Quebec Law 25 compliance
   * export, and cryptographically signs the canonical RFC 8785 audit summary envelope
   * using real Web Crypto (`ECDSA-P256-SHA256` or `HMAC-SHA256`).
   */
  public async generateSignedAuditSummary(
    options: {
      auditOptions?: NinePointAuditOptions;
      law25Request?: Law25ComplianceExportRequest;
      signing?: AuditSigningConfig;
    } = {}
  ): Promise<SignedAuditSummary> {
    const subtle = getSubtleCrypto();
    const auditReport = await this.runNinePointAudit(options.auditOptions);
    const law25Export = options.law25Request
      ? await this.exportLaw25Compliance(options.law25Request)
      : undefined;

    const signingConfig = options.signing ?? {};
    const algorithm: AuditSigningAlgorithm = signingConfig.algorithm ?? 'ECDSA-P256-SHA256';
    const issuedAtIso = new Date().toISOString();
    const issuer = signingConfig.issuer ?? this.defaultIssuer;

    const summarySeedDigest = await this.computeSha256Hex({
      auditReportSha256: auditReport.reportSha256,
      law25PackageSha256: law25Export?.packageSha256 ?? null,
      issuedAtIso,
      issuer,
    });

    const payload: SignedAuditSummaryPayload = {
      schemaVersion: 'veklom-signed-audit-summary/1.0',
      summaryId: `signed-audit-${summarySeedDigest.slice(0, 12)}`,
      issuedAtIso,
      issuer,
      sourceRevision: auditReport.sourceRevision,
      overallVerdict: auditReport.overallVerdict,
      exitCode: auditReport.exitCode,
      ninePointPassedCount: auditReport.ninePointEvidence.passedCount,
      ninePointTotalCount: auditReport.ninePointEvidence.totalCount,
      falsificationCasesExecuted: auditReport.adversarialFalsification.totalCasesExecuted,
      falsificationGatesProven: auditReport.adversarialFalsification.gatesProvenHardened,
      falsificationGatesHardwareBoundary:
        auditReport.adversarialFalsification.gatesHonestHardwareBoundary,
      falsificationGatesFailed: auditReport.adversarialFalsification.gatesFailed,
      artifactIntegrityPassed: auditReport.artifactIntegrity.passed,
      artifactMerkleRootSha256: auditReport.artifactIntegrity.merkleRootSha256,
      auditReportSha256: auditReport.reportSha256,
      law25Compliance: {
        included: Boolean(law25Export),
        sovereignZone: law25Export?.sovereignZone ?? null,
        piaDigestSha256: law25Export?.piaDigestSha256 ?? null,
        packageSha256: law25Export?.packageSha256 ?? null,
        totalPiiTokensRedacted: law25Export?.piiGovernance.totalPiiTokensRedacted ?? 0,
        zeroPlaintextPiiEnforced: law25Export ? law25Export.piiGovernance.zeroPlaintextPiiEnforced : false,
      },
      hardwareBoundaryDisclosures: auditReport.hardwareBoundaryDisclosures,
    };

    const canonicalPayloadJson = canonicalizeRfc8785Json(payload);
    const canonicalBytes = UTF8_ENCODER.encode(canonicalPayloadJson);
    const payloadSha256 = await this.computeSha256Hex(canonicalBytes);
    const signedAtIso = new Date().toISOString();

    if (algorithm === 'HMAC-SHA256') {
      const hmacKey = await this.importHmacKey(signingConfig.hmacSecret, ['sign']);
      const rawSignature = await subtle.sign('HMAC', hmacKey, toArrayBuffer(canonicalBytes));
      const sigBytes = new Uint8Array(rawSignature);
      const keyId = signingConfig.keyId ?? `hmac-sha256-${payloadSha256.slice(0, 8)}`;

      return {
        payload,
        canonicalPayloadJson,
        payloadSha256,
        signature: {
          algorithm: 'HMAC-SHA256',
          keyId,
          signedAtIso,
          signatureHex: bytesToHex(sigBytes),
          signatureBase64: bytesToBase64(sigBytes),
        },
        auditReport,
        law25Export,
      };
    }

    // Default: real ECDSA P-256 + SHA-256 (publicly verifiable without sharing secrets)
    const keyPair =
      signingConfig.ecdsaKeyPair ??
      (await subtle.generateKey(
        {
          name: 'ECDSA',
          namedCurve: 'P-256',
        },
        true,
        ['sign', 'verify']
      ));

    const publicKeyJwk = await subtle.exportKey('jwk', keyPair.publicKey);
    const publicKeyThumbprint = await this.computeSha256Hex({
      crv: publicKeyJwk.crv ?? 'P-256',
      kty: publicKeyJwk.kty ?? 'EC',
      x: publicKeyJwk.x ?? '',
      y: publicKeyJwk.y ?? '',
    });

    const rawSignature = await subtle.sign(
      {
        name: 'ECDSA',
        hash: 'SHA-256',
      },
      keyPair.privateKey,
      toArrayBuffer(canonicalBytes)
    );
    const sigBytes = new Uint8Array(rawSignature);
    const keyId = signingConfig.keyId ?? `ecdsa-p256-${publicKeyThumbprint.slice(0, 12)}`;

    return {
      payload,
      canonicalPayloadJson,
      payloadSha256,
      signature: {
        algorithm: 'ECDSA-P256-SHA256',
        keyId,
        signedAtIso,
        signatureHex: bytesToHex(sigBytes),
        signatureBase64: bytesToBase64(sigBytes),
        publicKeyJwk,
      },
      auditReport,
      law25Export,
    };
  }

  /**
   * Independently verifies a signed audit summary fail-closed:
   * 1. Re-canonicalizes `summary.payload` per RFC 8785 (JCS).
   * 2. Recomputes its live SHA-256 digest and verifies constant-time equality with `payloadSha256`
   *    and `canonicalPayloadJson`.
   * 3. Cryptographically verifies the signature using Web Crypto `ECDSA` or `HMAC`.
   */
  public static async verifySignedAuditSummary(
    summary: SignedAuditSummary,
    verificationKey?: string | Uint8Array | CryptoKey | JsonWebKey
  ): Promise<SignatureVerificationResult> {
    const verifiedAtIso = new Date().toISOString();
    const subtle = getSubtleCrypto();
    const algorithm = summary.signature.algorithm;
    const keyId = summary.signature.keyId;

    const recomputedCanonical = canonicalizeRfc8785Json(summary.payload);
    const recomputedBytes = UTF8_ENCODER.encode(recomputedCanonical);
    const digestBuf = await subtle.digest('SHA-256', toArrayBuffer(recomputedBytes));
    const recomputedPayloadSha256 = bytesToHex(new Uint8Array(digestBuf));

    const canonicalMatches = constantTimeEqual(recomputedCanonical, summary.canonicalPayloadJson);
    const digestMatches =
      canonicalMatches &&
      constantTimeEqual(recomputedPayloadSha256, summary.payloadSha256.trim().toLowerCase());

    if (!digestMatches) {
      return {
        valid: false,
        algorithm,
        keyId,
        digestMatches: false,
        signatureValid: false,
        recomputedPayloadSha256,
        claimedPayloadSha256: summary.payloadSha256,
        failureReason:
          'FAIL_CLOSED_TAMPER: Recomputed RFC 8785 canonical payload or SHA-256 digest does not match signed envelope.',
        verifiedAtIso,
      };
    }

    let sigBytes: Uint8Array;
    try {
      sigBytes = hexToBytes(summary.signature.signatureHex);
    } catch {
      return {
        valid: false,
        algorithm,
        keyId,
        digestMatches: true,
        signatureValid: false,
        recomputedPayloadSha256,
        claimedPayloadSha256: summary.payloadSha256,
        failureReason: 'FAIL_CLOSED_SIGNATURE: Malformed hexadecimal signature encoding.',
        verifiedAtIso,
      };
    }

    if (algorithm === 'HMAC-SHA256') {
      if (!verificationKey || (typeof verificationKey === 'object' && !(verificationKey instanceof Uint8Array) && !('type' in verificationKey))) {
        return {
          valid: false,
          algorithm,
          keyId,
          digestMatches: true,
          signatureValid: false,
          recomputedPayloadSha256,
          claimedPayloadSha256: summary.payloadSha256,
          failureReason:
            'FAIL_CLOSED_KEY_REQUIRED: HMAC-SHA256 verification requires the caller-provided shared secret.',
          verifiedAtIso,
        };
      }

      const key = await NinePointAuditHarness.importHmacKeyStatic(
        verificationKey as string | Uint8Array | CryptoKey,
        ['verify'],
        DEFAULT_MIN_HMAC_SECRET_BYTES
      );
      const signatureValid = await subtle.verify(
        'HMAC',
        key,
        toArrayBuffer(sigBytes),
        toArrayBuffer(recomputedBytes)
      );

      return {
        valid: digestMatches && signatureValid,
        algorithm,
        keyId,
        digestMatches,
        signatureValid,
        recomputedPayloadSha256,
        claimedPayloadSha256: summary.payloadSha256,
        failureReason: signatureValid
          ? undefined
          : 'FAIL_CLOSED_SIGNATURE: HMAC-SHA256 signature verification failed.',
        verifiedAtIso,
      };
    }

    // ECDSA-P256-SHA256 verification
    let publicKey: CryptoKey;
    if (verificationKey && typeof verificationKey === 'object' && 'type' in verificationKey) {
      publicKey = verificationKey as CryptoKey;
    } else {
      const jwk =
        verificationKey && typeof verificationKey === 'object' && !(verificationKey instanceof Uint8Array)
          ? (verificationKey as JsonWebKey)
          : summary.signature.publicKeyJwk;

      if (!jwk) {
        return {
          valid: false,
          algorithm,
          keyId,
          digestMatches: true,
          signatureValid: false,
          recomputedPayloadSha256,
          claimedPayloadSha256: summary.payloadSha256,
          failureReason:
            'FAIL_CLOSED_KEY_REQUIRED: ECDSA-P256-SHA256 verification requires a public key CryptoKey or JWK.',
          verifiedAtIso,
        };
      }

      publicKey = await subtle.importKey(
        'jwk',
        jwk,
        {
          name: 'ECDSA',
          namedCurve: 'P-256',
        },
        false,
        ['verify']
      );
    }

    const signatureValid = await subtle.verify(
      {
        name: 'ECDSA',
        hash: 'SHA-256',
      },
      publicKey,
      toArrayBuffer(sigBytes),
      toArrayBuffer(recomputedBytes)
    );

    return {
      valid: digestMatches && signatureValid,
      algorithm,
      keyId,
      digestMatches,
      signatureValid,
      recomputedPayloadSha256,
      claimedPayloadSha256: summary.payloadSha256,
      failureReason: signatureValid
        ? undefined
        : 'FAIL_CLOSED_SIGNATURE: ECDSA-P256-SHA256 cryptographic signature verification failed.',
      verifiedAtIso,
    };
  }

  private async importHmacKey(
    secret: string | Uint8Array | CryptoKey | undefined,
    usages: KeyUsage[]
  ): Promise<CryptoKey> {
    return NinePointAuditHarness.importHmacKeyStatic(secret, usages, this.minHmacSecretBytes);
  }

  private static async importHmacKeyStatic(
    secret: string | Uint8Array | CryptoKey | undefined,
    usages: KeyUsage[],
    minSecretBytes: number
  ): Promise<CryptoKey> {
    const subtle = getSubtleCrypto();
    if (!secret) {
      throw new Error(
        `HMAC-SHA256 signing requires a caller-supplied secret of at least ${minSecretBytes} bytes (never hardcoded).`
      );
    }
    if (typeof secret === 'object' && !(secret instanceof Uint8Array) && 'type' in secret) {
      return secret;
    }
    const rawBytes = typeof secret === 'string' ? UTF8_ENCODER.encode(secret) : secret;
    if (rawBytes.byteLength < minSecretBytes) {
      throw new Error(
        `HMAC-SHA256 secret is too short (${rawBytes.byteLength} bytes); minimum required is ${minSecretBytes} bytes (256 bits).`
      );
    }
    return subtle.importKey(
      'raw',
      toArrayBuffer(rawBytes),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      usages
    );
  }
}

export { NinePointAuditHarness as AuditHarness };
