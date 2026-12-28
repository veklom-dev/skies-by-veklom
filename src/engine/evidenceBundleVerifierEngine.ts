/**
 * Hardened 9-Assertion / 5-Scope Evidence Bundle Verifier Engine
 *
 * Aligns 1:1 with tools/generate_assertion_records.mjs and tools/verify-evidence-bundle.mjs:
 *   - Strictly separates artifact_present, artifact_hash_matches, and test_outcome_matches
 *   - Rejects "OK_PRESENT" conflating file existence with an EROFS / security pass
 *   - Rejects SEC-SANDBOX.5 returning errno="EACCES" instead of errno="EROFS"
 *   - Rejects SEC-PCAP.1 recording external_packets > 0 or tcp_sockets > 0
 *   - Rejects placeholder revisions ("mochi-puff-internal-beta-rc1-HEAD" or non-40-hex SHAs)
 *   - Rejects invalid port labels ("UDP/100000" or ":100000")
 *   - Exposes explicit 5-scope verification status (schema_valid, artifact_hash_matches,
 *     test_outcome_matches, reproduced_by_other_operator, independent_assessment_completed)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type ExecutionLayerKind = 'verified_userspace_local' | 'kernel_microvm_required';
export type VerifierScope = 'all' | 'userspace';
export type AssertionProvenanceStatus =
  | 'Live Measured on This Host'
  | 'Static Historical Record'
  | 'NOT_RUN'
  | 'ROOT_REQUIRED_UNPRIVILEGED_WSL2';

export interface LiveHostEvidenceContext {
  wsl2Available?: boolean;
  wsl2KernelRelease?: string | null;
  wsl2KvmAvailable?: boolean;
  firecrackerVersion?: string | null;
  guestRootfsStaged?: boolean;
  passwordlessSudoAvailable?: boolean;
  physicalFido2Present?: boolean;
  alsaSoundcardPresent?: boolean;
  liveArtifactInfoById?: Record<
    string,
    { measuredAtIso?: string | null; platform?: string | null; kernelRelease?: string | null }
  >;
}

export interface ClassifiedAssertionRecord extends EvaluatedAssertionOutcome {
  provenanceLabel: AssertionProvenanceStatus;
  historicalArtifactStatus: string;
  liveProbeStatus: string;
  environmentFingerprint: string;
  measuredAtIso: string | null;
  residualLimitations: string;
  exactTestCommand: string;
}

export type DefectSimulationKind =
  | 'clean_disk'
  | 'eacces_instead_of_erofs'
  | 'ok_present_erofs'
  | 'pcap_packet_leak'
  | 'mochi_puff_revision'
  | 'invalid_udp_100000'
  | 'hash_tamper';

export interface HardenedStructuredOutcome {
  operation?: string;
  outcome: string;
  errno?: string;
  user_verification?: string;
  failed_cases?: number;
  external_packets?: number;
  tcp_sockets?: number;
  threshold_breaches?: number;
  ambient_leaks?: number;
  passed_count?: number;
  failed_count?: number;
  marker?: string | null;
  detail?: string;
}

export interface FiveScopeVerificationFlags {
  schema_valid: boolean;
  artifact_hash_matches: boolean;
  test_outcome_matches: boolean;
  reproduced_by_other_operator: boolean;
  independent_assessment_completed: boolean;
}

export interface HardenedAssertionRecord16Pt {
  assertion_id: string;
  execution_layer?: ExecutionLayerKind;
  exact_test_command: string;
  environment_fingerprint: string;
  runtime_commit_hash: string;
  working_tree_dirty: boolean;
  input_fixture_hash: string;
  expected_result: HardenedStructuredOutcome;
  observed_result: HardenedStructuredOutcome | string;
  artifact_present: boolean;
  artifact_hash_matches: boolean;
  test_passed: boolean;
  verification_status: 'VERIFIED' | 'FAILED' | 'NOT_RUN';
  verification_scopes: FiveScopeVerificationFlags;
  raw_stdout_stderr: string;
  evidence_artifact_path: string;
  artifact_sha256: string;
  verification_method: string;
  residual_limitations: string;
  local_verifier_command: string;
  reproducible: boolean;
  failure_mode: 'fail_closed';
}

export interface EvaluatedAssertionOutcome {
  assertion_id: string;
  execution_layer: ExecutionLayerKind;
  evidence_artifact_path: string;
  artifact_present: boolean;
  artifact_hash_matches: boolean;
  test_outcome_matches: boolean;
  status: 'PASS' | 'FAIL_CLOSED' | 'NOT_RUN_KERNEL_PENDING';
  in_selected_scope: boolean;
  expected_summary: string;
  observed_summary: string;
  recorded_sha256: string;
  computed_sha256: string;
  failure_codes: string[];
  failure_details: string[];
}

export interface BundleVerificationReport {
  schema_version: 'assertion_records_16pt.v2';
  scope: VerifierScope;
  exit_code: 0 | 1;
  overall_verdict: 'USERSPACE_VERIFIED_KERNEL_PENDING' | 'ALL_NINE_VERIFIED' | 'FAIL_CLOSED';
  total_assertions: number;
  in_scope_total: number;
  present_count: number;
  digest_verified_count: number;
  security_passed_count: number;
  kernel_pending_count: number;
  failed_count: number;
  verification_scopes: FiveScopeVerificationFlags;
  hygiene_summary: {
    zero_ok_present_conflations: boolean;
    all_git_shas_valid: boolean;
    zero_invalid_udp_port_labels: boolean;
  };
  results: EvaluatedAssertionOutcome[];
  verified_at: string;
}

export interface ProductionGateItem {
  gateNumber: number;
  title: string;
  status: 'IN_PROGRESS' | 'NEXT_GATE' | 'QUEUED';
  summary: string;
  concreteActions: string[];
}

export const FOUR_PRODUCTION_GATES: ProductionGateItem[] = [
  {
    gateNumber: 1,
    title: 'Fix Sovereignty & Evidence Hygiene Contradictions',
    status: 'IN_PROGRESS',
    summary:
      'Migrate US prototype hosting (us-west1 Cloud SQL + Firebase Auth -> Canadian PostgreSQL + Keycloak/Zitadel), rotate exposed credentials, eliminate invalid UDP/100000 port labels, and strictly separate presence from EROFS / tcpdump pass/fail in assertion_records_16pt.json.',
    concreteActions: [
      'Standalone tools/verify-evidence-bundle.mjs separates artifact_present, artifact_hash_matches, and test_outcome_matches (rejecting OK_PRESENT & EACCES).',
      'All codebase transport labels standardized to VLink QUIC UDP/443 (Logical Channel 100000) — zero UDP/100000 port labels.',
      'Immutable 40-char hex git rev-parse HEAD commits enforced (rejecting mochi-puff-internal-beta-rc1-HEAD).',
      'Decommission us-west1 Cloud SQL & Firebase Auth onto Canadian Micrologic / eStruxture / OVHcloud Beauharnois + Keycloak/Zitadel.',
    ],
  },
  {
    gateNumber: 2,
    title: 'Ship Compiled Linux Daemon (skiesd) & Black-Box Proof',
    status: 'NEXT_GATE',
    summary:
      'Replace the 5 NOT_RUN kernel assertions (SEC-WEB3.1, SEC-SANDBOX.1, SEC-SANDBOX.5, SEC-PCAP.1, SEC-AUDIO.1) with real compiled bare-metal/WSL2 proof.',
    concreteActions: [
      'Order 1 retail Yubico Security Key C NFC (~$29 USD, SKU #100957) for physical-presence commit gating.',
      'Compile skiesd with Firecracker v1.17.0+ / Kata v4.3.1+, Cilium Tetragon eBPF SIGKILL + tcpdump (0_external_packets), mlock/MADV_DONTDUMP key-shred, and OpenSSL 3.5.0 / liboqs ML-DSA-65.',
      'Record 5-minute side-by-side black-box proof + offline tools/verify-evidence-bundle.mjs reproduction on a clean host.',
    ],
  },
  {
    gateNumber: 3,
    title: 'Eliminate Solo-Founder Discount & Lock IP Moat',
    status: 'QUEUED',
    summary:
      'Bring on 2 technical co-founders while preserving Canadian CBCA CCPC status and filing targeted USPTO micro-entity provisionals.',
    concreteActions: [
      'Recruit Kernel/eBPF CTO and Rust/Crypto Principal Architect on 4-year vesting using the live 5-minute skiesd proof.',
      'Stay a Canadian CBCA CCPC (CLOUD Act immunity, up to $2.1M/yr refundable SR&ED, NRC IRAP grants, CA$15M Canada Growth Incentive).',
      'File 1–2 USPTO micro-entity provisional patents ($65 each) covering control-register eBPF coupling, key-shred evaporation, and hardware-gated Merkle commits.',
    ],
  },
  {
    gateNumber: 4,
    title: 'Land 3–5 Regulated Design Partners Ahead of May 1, 2027',
    status: 'QUEUED',
    summary:
      'Deploy local-first inside customer VPCs / Canadian bare metal ahead of Bill C-8 (June 2026), EU AI Act (Aug 2026), and OSFI E-23 / Quebec AMF (May 1, 2027).',
    concreteActions: [
      'Bypass $740K–$1.97M SaaS FedRAMP walls via customer-hosted local-first deployment.',
      'Complete Veklom - Canada OpenAI Partner profile and AWS/Azure Marketplace SaaS Private Offers for EDP/MACC drawdown.',
    ],
  },
];

const GIT_SHA_REGEX = /^[0-9a-f]{40}$/;
const INVALID_PORT_REGEX = /(?:UDP\/100000|:[ \t]*100000\b)/i;
const FORBIDDEN_REVISION_REGEX = /mochi-puff/i;

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function deepMatchExpected(
  expected: HardenedStructuredOutcome,
  observed: unknown
): boolean {
  if (!isObj(expected) || !isObj(observed)) return false;
  for (const [key, val] of Object.entries(expected)) {
    if (key === 'marker') continue;
    if (observed[key] !== val) return false;
  }
  return true;
}

function extractLiveObserved(
  assertionId: string,
  liveArtifact: Record<string, unknown>
): Record<string, unknown> | null {
  if (isObj(liveArtifact.observed_result)) return liveArtifact.observed_result;
  if (assertionId === 'FALS-MATRIX.1') {
    const passedCount = Number(liveArtifact.passedCount ?? 0);
    const failedCount = Number(liveArtifact.failedCount ?? 0);
    return {
      operation: 'adversarial_falsification_suite',
      outcome: Boolean(liveArtifact.allPassed) && passedCount === 26 ? '26_passed' : 'FAILED',
      passed_count: passedCount,
      failed_count: failedCount,
    };
  }
  return null;
}

function summarizeOutcome(val: HardenedStructuredOutcome | string | undefined): string {
  if (typeof val === 'string') return val;
  if (!val) return 'missing';
  if (val.errno) return `${val.outcome} (errno=${val.errno})`;
  if (typeof val.external_packets === 'number') {
    return `${val.outcome} (ext_pkts=${val.external_packets}, tcp=${val.tcp_sockets ?? 0})`;
  }
  if (typeof val.passed_count === 'number') {
    return `${val.outcome} (${val.passed_count} passed, ${val.failed_count ?? 0} failed)`;
  }
  return val.outcome || 'empty';
}

export function verifyAssertionRecordsBundle(
  records: HardenedAssertionRecord16Pt[],
  options?: {
    rootDir?: string;
    scope?: VerifierScope;
    checkDiskArtifacts?: boolean;
    verifiedAtIso?: string;
  }
): BundleVerificationReport {
  const scope: VerifierScope = options?.scope ?? 'all';
  const rootDir = options?.rootDir ?? process.cwd();
  const checkDiskArtifacts = options?.checkDiskArtifacts ?? true;
  const verifiedAt = options?.verifiedAtIso ?? new Date().toISOString();

  let presentCount = 0;
  let digestVerifiedCount = 0;
  let securityPassedCount = 0;
  let kernelPendingCount = 0;
  let failedCount = 0;

  let zeroOkPresentConflations = true;
  let allGitShasValid = true;
  let zeroInvalidUdpPortLabels = true;
  let allSchemasValid = records.length > 0;

  const results: EvaluatedAssertionOutcome[] = records.map((rec) => {
    const failureCodes: string[] = [];
    const failureDetails: string[] = [];
    const layer: ExecutionLayerKind = rec.execution_layer ?? 'verified_userspace_local';
    const inScope = scope === 'all' || layer === 'verified_userspace_local';

    if (!rec.assertion_id || !rec.expected_result || !rec.observed_result) {
      allSchemasValid = false;
      failureCodes.push('SCHEMA_INVALID');
      failureDetails.push('Missing required assertion_id, expected_result, or observed_result.');
    }

    // Hygiene Check A: Reject OK_PRESENT anywhere in observed_result
    const obsStr =
      typeof rec.observed_result === 'string'
        ? rec.observed_result
        : JSON.stringify(rec.observed_result ?? {});
    if (
      rec.observed_result === 'OK_PRESENT' ||
      (isObj(rec.observed_result) && rec.observed_result.outcome === 'OK_PRESENT') ||
      obsStr.includes('OK_PRESENT')
    ) {
      zeroOkPresentConflations = false;
      failureCodes.push('PRESENCE_CONFLATED_WITH_PASS');
      failureDetails.push(
        `${rec.assertion_id} reported "OK_PRESENT" instead of a structured measured outcome (presence != security pass).`
      );
    }

    // Hygiene Check B: Require immutable 40-char hex git SHA (reject mochi-puff placeholders)
    const sha = String(rec.runtime_commit_hash ?? '');
    if (!GIT_SHA_REGEX.test(sha) || FORBIDDEN_REVISION_REGEX.test(sha)) {
      allGitShasValid = false;
      failureCodes.push('NON_IMMUTABLE_COMMIT_PLACEHOLDER');
      failureDetails.push(
        `runtime_commit_hash ("${sha}") is not a valid immutable 40-char hex Git commit SHA.`
      );
    }

    // Hygiene Check C: Reject invalid UDP/100000 or :100000 port labels
    const recordText = JSON.stringify({
      cmd: rec.exact_test_command,
      stdout: rec.raw_stdout_stderr,
      exp: rec.expected_result,
      obs: rec.observed_result,
    });
    if (INVALID_PORT_REGEX.test(recordText)) {
      zeroInvalidUdpPortLabels = false;
      failureCodes.push('INVALID_UDP_PORT_LABEL');
      failureDetails.push(
        `${rec.assertion_id} contains an invalid UDP/100000 or :100000 port label (use QUIC UDP/443 · Logical Channel 100000).`
      );
    }

    let present = false;
    let hashMatches = false;
    let outcomeMatches = false;
    let computedSha = 'FILE_MISSING';

    if (checkDiskArtifacts) {
      const fullPath = path.resolve(rootDir, rec.evidence_artifact_path ?? '');
      present = fs.existsSync(fullPath) && fs.statSync(fullPath).isFile();
      if (present) {
        const buf = fs.readFileSync(fullPath);
        if (buf.byteLength === 0) {
          present = false;
        } else {
          computedSha = crypto.createHash('sha256').update(buf).digest('hex');
          hashMatches = computedSha === rec.artifact_sha256;
          if (!hashMatches) {
            failureCodes.push('HASH_MISMATCH');
            failureDetails.push(
              `On-disk SHA-256 (${computedSha.slice(0, 12)}…) != recorded artifact_sha256 (${String(rec.artifact_sha256).slice(0, 12)}…).`
            );
          } else if (rec.evidence_artifact_path.endsWith('.json')) {
            try {
              const rawText = buf.toString('utf8');
              if (INVALID_PORT_REGEX.test(rawText)) {
                zeroInvalidUdpPortLabels = false;
                failureCodes.push('INVALID_UDP_PORT_LABEL');
                failureDetails.push(
                  `On-disk artifact ${rec.evidence_artifact_path} contains invalid UDP/100000 label.`
                );
              }
              const parsed = JSON.parse(rawText) as Record<string, unknown>;
              const liveObs = extractLiveObserved(rec.assertion_id, parsed);
              outcomeMatches =
                deepMatchExpected(rec.expected_result, liveObs) &&
                deepMatchExpected(rec.expected_result, rec.observed_result);
            } catch {
              failureCodes.push('ARTIFACT_JSON_CORRUPT');
              failureDetails.push(`Unable to parse JSON artifact at ${rec.evidence_artifact_path}.`);
            }
          } else {
            const text = buf.toString('utf8');
            if (INVALID_PORT_REGEX.test(text)) {
              zeroInvalidUdpPortLabels = false;
              failureCodes.push('INVALID_UDP_PORT_LABEL');
              failureDetails.push(
                `On-disk artifact ${rec.evidence_artifact_path} contains invalid UDP/100000 label.`
              );
            }
            const marker = rec.expected_result?.marker;
            outcomeMatches = Boolean(marker && text.includes(marker));
          }
        }
      }
    } else {
      present = Boolean(rec.artifact_present);
      hashMatches = Boolean(rec.artifact_hash_matches);
      computedSha = present && hashMatches ? rec.artifact_sha256 : present ? 'TAMPERED_HASH' : 'FILE_MISSING';
      if (present && !hashMatches) {
        failureCodes.push('HASH_MISMATCH');
        failureDetails.push(`Recorded SHA-256 failed digest check on ${rec.evidence_artifact_path}.`);
      }
      outcomeMatches = present && hashMatches && deepMatchExpected(rec.expected_result, rec.observed_result);
    }

    if (present) presentCount += 1;
    if (hashMatches) digestVerifiedCount += 1;

    let status: EvaluatedAssertionOutcome['status'] = 'FAIL_CLOSED';

    if (!present && layer === 'kernel_microvm_required' && failureCodes.length === 0) {
      status = 'NOT_RUN_KERNEL_PENDING';
      kernelPendingCount += 1;
      if (inScope) {
        failureCodes.push('ARTIFACT_MISSING_KERNEL_PENDING');
        failureDetails.push(
          `${rec.assertion_id} awaits compiled Linux skiesd / hardware artifact at ${rec.evidence_artifact_path}.`
        );
      }
    } else if (!present) {
      failureCodes.push('ARTIFACT_MISSING');
      failureDetails.push(`Required artifact missing at ${rec.evidence_artifact_path}.`);
    } else if (hashMatches && !outcomeMatches && failureCodes.length === 0) {
      failureCodes.push('OUTCOME_MISMATCH');
      failureDetails.push(
        `Expected ${summarizeOutcome(rec.expected_result)}, observed ${summarizeOutcome(rec.observed_result)}.`
      );
    }

    const passedInScope = inScope
      ? present && hashMatches && outcomeMatches && failureCodes.length === 0
      : failureCodes.length === 0;

    if (present && hashMatches && outcomeMatches && failureCodes.length === 0) {
      status = 'PASS';
      securityPassedCount += 1;
    } else if (status !== 'NOT_RUN_KERNEL_PENDING') {
      status = 'FAIL_CLOSED';
    }

    if (!passedInScope) {
      failedCount += 1;
    }

    return {
      assertion_id: rec.assertion_id,
      execution_layer: layer,
      evidence_artifact_path: rec.evidence_artifact_path,
      artifact_present: present,
      artifact_hash_matches: hashMatches,
      test_outcome_matches: outcomeMatches,
      status,
      in_selected_scope: inScope,
      expected_summary: summarizeOutcome(rec.expected_result),
      observed_summary: summarizeOutcome(rec.observed_result),
      recorded_sha256: rec.artifact_sha256,
      computed_sha256: computedSha,
      failure_codes: Array.from(new Set(failureCodes)),
      failure_details: failureDetails,
    };
  });

  const inScopeResults = results.filter((r) => r.in_selected_scope);
  const hygieneOk =
    zeroOkPresentConflations && allGitShasValid && zeroInvalidUdpPortLabels;

  let exitCode: 0 | 1 = 0;
  let overallVerdict: BundleVerificationReport['overall_verdict'] = 'ALL_NINE_VERIFIED';

  if (!hygieneOk || failedCount > 0) {
    exitCode = 1;
    overallVerdict = 'FAIL_CLOSED';
  } else if (scope === 'userspace' && kernelPendingCount > 0) {
    exitCode = 0;
    overallVerdict = 'USERSPACE_VERIFIED_KERNEL_PENDING';
  } else if (kernelPendingCount > 0) {
    exitCode = 1;
    overallVerdict = 'FAIL_CLOSED';
  }

  return {
    schema_version: 'assertion_records_16pt.v2',
    scope,
    exit_code: exitCode,
    overall_verdict: overallVerdict,
    total_assertions: records.length,
    in_scope_total: inScopeResults.length,
    present_count: presentCount,
    digest_verified_count: digestVerifiedCount,
    security_passed_count: securityPassedCount,
    kernel_pending_count: kernelPendingCount,
    failed_count: failedCount,
    verification_scopes: {
      schema_valid: allSchemasValid && hygieneOk,
      artifact_hash_matches: inScopeResults.every((r) => r.artifact_hash_matches),
      test_outcome_matches: inScopeResults.every((r) => r.test_outcome_matches),
      reproduced_by_other_operator: false,
      independent_assessment_completed: false,
    },
    hygiene_summary: {
      zero_ok_present_conflations: zeroOkPresentConflations,
      all_git_shas_valid: allGitShasValid,
      zero_invalid_udp_port_labels: zeroInvalidUdpPortLabels,
    },
    results,
    verified_at: verifiedAt,
  };
}

export function verifyEvidenceBundleOnDisk(options?: {
  rootDir?: string;
  scope?: VerifierScope;
  defect?: DefectSimulationKind;
}): BundleVerificationReport {
  const rootDir = options?.rootDir ?? process.cwd();
  const scope: VerifierScope = options?.scope ?? 'all';
  const defect: DefectSimulationKind = options?.defect ?? 'clean_disk';
  const manifestPath = path.resolve(rootDir, 'evidence', 'assertion_records_16pt.json');

  if (!fs.existsSync(manifestPath)) {
    return verifyAssertionRecordsBundle([], { rootDir, scope, checkDiskArtifacts: false });
  }

  const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as HardenedAssertionRecord16Pt[];
  const cloned = JSON.parse(JSON.stringify(raw)) as HardenedAssertionRecord16Pt[];

  if (defect === 'eacces_instead_of_erofs') {
    const rec = cloned.find((r) => r.assertion_id === 'SEC-SANDBOX.5');
    if (rec) {
      rec.artifact_present = true;
      rec.artifact_hash_matches = true;
      rec.artifact_sha256 = 'a'.repeat(64);
      rec.observed_result = {
        operation: 'write_to_protected_path',
        outcome: 'denied',
        errno: 'EACCES',
      };
    }
    return verifyAssertionRecordsBundle(cloned, {
      rootDir,
      scope: 'all',
      checkDiskArtifacts: false,
    });
  }

  if (defect === 'ok_present_erofs') {
    const rec = cloned.find((r) => r.assertion_id === 'SEC-SANDBOX.5');
    if (rec) {
      rec.artifact_present = true;
      rec.artifact_hash_matches = true;
      rec.artifact_sha256 = 'a'.repeat(64);
      rec.observed_result = 'OK_PRESENT';
    }
    return verifyAssertionRecordsBundle(cloned, {
      rootDir,
      scope: 'all',
      checkDiskArtifacts: false,
    });
  }

  if (defect === 'pcap_packet_leak') {
    const rec = cloned.find((r) => r.assertion_id === 'SEC-PCAP.1');
    if (rec) {
      rec.artifact_present = true;
      rec.artifact_hash_matches = true;
      rec.artifact_sha256 = 'b'.repeat(64);
      rec.observed_result = {
        operation: 'outbound_egress_capture',
        outcome: 'leaked',
        external_packets: 1,
        tcp_sockets: 1,
      };
    }
    return verifyAssertionRecordsBundle(cloned, {
      rootDir,
      scope: 'all',
      checkDiskArtifacts: false,
    });
  }

  if (defect === 'mochi_puff_revision') {
    if (cloned[0]) {
      cloned[0].runtime_commit_hash = 'mochi-puff-internal-beta-rc1-HEAD';
    }
  } else if (defect === 'invalid_udp_100000') {
    const pcap = cloned.find((r) => r.assertion_id === 'SEC-PCAP.1');
    if (pcap) {
      pcap.raw_stdout_stderr = 'Listening on UDP/100000 (invalid port label defect).';
    }
  } else if (defect === 'hash_tamper') {
    const fals = cloned.find((r) => r.assertion_id === 'FALS-MATRIX.1');
    if (fals) {
      fals.artifact_sha256 = `deadbeef${'0'.repeat(56)}`;
    }
  }

  return verifyAssertionRecordsBundle(cloned, {
    rootDir,
    scope,
    checkDiskArtifacts: true,
  });
}

export function classifyAssertionRecordsWithLiveContext(
  records: HardenedAssertionRecord16Pt[],
  report: BundleVerificationReport,
  ctx?: LiveHostEvidenceContext
): ClassifiedAssertionRecord[] {
  const byId = new Map(records.map((r) => [r.assertion_id, r]));

  return report.results.map((outcome) => {
    const rec = byId.get(outcome.assertion_id);
    const envFp = rec?.environment_fingerprint ?? 'unknown';
    const liveMeta = ctx?.liveArtifactInfoById?.[outcome.assertion_id];
    const measuredAtIso = liveMeta?.measuredAtIso ?? null;
    const isHistoricalEnv = envFp === 'linux-x64-node-v18.19.1';

    let provenanceLabel: AssertionProvenanceStatus = 'Static Historical Record';
    let historicalArtifactStatus: string = outcome.status;
    let liveProbeStatus: string = outcome.status;

    if (outcome.assertion_id === 'SEC-WEB3.1' && !outcome.artifact_present) {
      provenanceLabel = 'NOT_RUN';
      historicalArtifactStatus = 'NOT_RUN';
      liveProbeStatus = ctx?.physicalFido2Present
        ? 'HARDWARE_PRESENT_NOT_RUN'
        : 'NOT_RUN (Physical FIDO2 YubiKey / /dev/hidraw* absent)';
    } else if (outcome.assertion_id === 'SEC-AUDIO.1' && !outcome.artifact_present) {
      provenanceLabel = 'NOT_RUN';
      historicalArtifactStatus = 'NOT_RUN';
      liveProbeStatus = ctx?.alsaSoundcardPresent
        ? 'HARDWARE_PRESENT_NOT_RUN'
        : 'NOT_RUN (ALSA soundcard absent on this host)';
    } else if (outcome.assertion_id === 'SEC-PCAP.1') {
      if (ctx?.passwordlessSudoAvailable === false) {
        provenanceLabel = 'ROOT_REQUIRED_UNPRIVILEGED_WSL2';
        historicalArtifactStatus =
          outcome.status === 'PASS'
            ? 'VERIFIED (Static Historical Linux Record)'
            : outcome.status;
        liveProbeStatus =
          'ROOT_REQUIRED_UNPRIVILEGED_WSL2 (ip netns + tcpdump require uid=0 / CAP_NET_ADMIN; historical artifact preserved untouched)';
      } else if (outcome.status === 'PASS') {
        provenanceLabel = isHistoricalEnv ? 'Static Historical Record' : 'Live Measured on This Host';
        historicalArtifactStatus = isHistoricalEnv
          ? 'VERIFIED (Static Historical Linux Record)'
          : 'VERIFIED';
        liveProbeStatus = isHistoricalEnv ? 'VERIFIED_ON_DISK_DIGEST' : 'PASS (Live Host Capture)';
      }
    } else if (outcome.status === 'PASS') {
      const isLiveWsl2Artifact =
        envFp.startsWith('wsl2-') ||
        envFp.startsWith('win32-') ||
        Boolean(
          liveMeta?.kernelRelease &&
            ctx?.wsl2KernelRelease &&
            liveMeta.kernelRelease === ctx.wsl2KernelRelease
        );
      if (isLiveWsl2Artifact || !isHistoricalEnv) {
        provenanceLabel = 'Live Measured on This Host';
        historicalArtifactStatus = 'VERIFIED';
        liveProbeStatus =
          outcome.assertion_id === 'SEC-SANDBOX.1' || outcome.assertion_id === 'SEC-SANDBOX.5'
            ? `PASS (WSL2 Ubuntu-24.04${ctx?.wsl2KernelRelease ? ` ${ctx.wsl2KernelRelease}` : ''})`
            : 'PASS (Live Measured)';
      } else {
        provenanceLabel = 'Static Historical Record';
        historicalArtifactStatus = 'VERIFIED (Static Historical Record)';
        liveProbeStatus = 'VERIFIED_ON_DISK_DIGEST';
      }
    } else if (!outcome.artifact_present) {
      provenanceLabel = 'NOT_RUN';
      historicalArtifactStatus = 'NOT_RUN';
      liveProbeStatus = outcome.status;
    }

    return {
      ...outcome,
      provenanceLabel,
      historicalArtifactStatus,
      liveProbeStatus,
      environmentFingerprint: envFp,
      measuredAtIso,
      residualLimitations: rec?.residual_limitations ?? '',
      exactTestCommand: rec?.exact_test_command ?? '',
    };
  });
}
