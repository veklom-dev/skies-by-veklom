import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  FileCheck2,
  FileText,
  Lock,
  Play,
  Scale,
  Server,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  DsnValidationResult,
  ProductionProofItem,
} from '../engine/dsnGuardrailEngine';
import { ExportPreviewModal } from './ExportPreviewModal';
import { ProductionDeployKitPanel } from './ProductionDeployKitPanel';
import { CertificationDossierPanel } from './CertificationDossierPanel';
import { ExportPayload, triggerReliableExport } from '../utils/exportFile';

type TrustTab =
  | 'live-proof'
  | 'cert-evidence'
  | 'production-kit'
  | 'docs-dsn'
  | 'guardrails-limits'
  | 'ip-licensing'
  | 'terms-aup'
  | 'privacy-law25';

interface RatePolicyRow {
  routePattern: string;
  limitRpm: number;
  windowMs: number;
  rationale: string;
}

interface PolicyManifestPayload {
  apiVersion: string;
  hostProbe: {
    platform: string;
    arch: string;
    nodeVersion: string;
    devKvmAvailable: boolean;
    memfdSecretAvailable: boolean;
    physicalFido2HardwareAttached: boolean;
  };
  ratePolicies: RatePolicyRow[];
  sovereignZones: string[];
  inputFieldLimits: Record<string, number>;
  productionProofMatrix: ProductionProofItem[];
}

interface LiveProofCheckResult {
  id: string;
  name: string;
  endpoint: string;
  passed: boolean;
  httpStatus: number;
  measuredServerMs: string;
  responseSha256: string;
  summary: string;
}

const SAMPLE_DSNS = [
  {
    label: 'Canadian TLS PostgreSQL (Pass)',
    dsn: 'postgresql://app_ro:SecretPass2026!@pg-mtl.ca-central-1.veklom.ca:5432/ledger?sslmode=verify-full',
  },
  {
    label: 'Missing TLS Remote Postgres (Fail-Closed)',
    dsn: 'postgresql://app_ro:SecretPass2026!@pg-mtl.ca-central-1.veklom.ca:5432/ledger',
  },
  {
    label: 'US Region Without Law 25 TIA (Fail-Closed)',
    dsn: 'postgresql://svc:SecretPass2026!@prod.us-east-1.rds.amazonaws.com:5432/customers?sslmode=verify-full',
  },
  {
    label: 'Cloud Metadata SSRF Attempt (Fail-Closed)',
    dsn: 'postgresql://admin:pw@169.254.169.254:5432/meta?sslmode=verify-full',
  },
  {
    label: 'Local Sovereign SQLite (Pass)',
    dsn: 'sqlite://data/sovereign-ledger.db',
  },
];

function buildTrustPackageMarkdown(manifest: PolicyManifestPayload | null): string {
  const lines = [
    '# Skies by Veklom — Official Documentation, IP, Terms of Service, Guardrails & Rate Limits Package',
    '',
    'Jurisdiction: Quinte West, Ontario, Canada · Effective Draft: November 25, 2026',
    'Legal Counsel Notice: Review and execute with qualified Canadian commercial & privacy counsel prior to binding commercial deployment.',
    '',
    '## 1. Live Today vs. Production Hardware/Cloud Requirements (Epistemic Truth Matrix)',
    ...(manifest?.productionProofMatrix ?? []).map(
      (p) => `- **${p.capability}** [${p.status}]\n  - Live Today: ${p.whatRunsToday}\n  - Production Requirement: ${p.whatIsNeededForProduction}`
    ),
    '',
    '## 2. Live Server Guardrails & Rate Limits',
    `- Sovereign Canadian Zone Allowlist: ${(manifest?.sovereignZones ?? []).join(', ')}`,
    ...(manifest?.ratePolicies ?? []).map(
      (r) => `- \`${r.routePattern}\`: ${r.limitRpm} req/min (sliding window ${r.windowMs / 1000}s) — ${r.rationale}`
    ),
    '',
    '## 3. Intellectual Property & Open-Source Attribution',
    '- Skies by Veklom, VekCode (.asd), VFRAC-1 dual-tier receipt specification, and the CR0–CR4 Consequence Law Zero switchboard architecture are proprietary works of Veklom / reprewindai-dev (Canada).',
    '- Open-source infrastructure foundations (Linux KVM, Firecracker Apache-2.0, Kata Containers Apache-2.0, Cilium Tetragon Apache-2.0, SQLite Public Domain, Node.js MIT, RFC 8032 Ed25519, NIST FIPS 204 ML-DSA) remain governed by their respective licenses.',
    '- Subsystems vlink, VIRTUALBD, and VGPU VEKLOM are architectural specifications built atop verified veklom-byos-backend and veklom-vnp cores pending open specification publication.',
    '',
    '## 4. Terms of Service & Acceptable Use (Ontario / Canada)',
    '- Governed by the laws of the Province of Ontario and applicable federal laws of Canada.',
    '- Customers retain 100% ownership of all workloads, database contents, keys, and models; Skies operates as a zero-unauthorized-egress control plane.',
    '- Customers are solely responsible for ensuring lawful authority to connect any external DSN, cloud IAM credential, or third-party API.',
    '- Fail-Closed Security Boundary: automated containment gates reject invalid leases, non-TLS remote DSNs, SSRF targets, and unauthorized cross-border payloads by default.',
    '',
    '## 5. Privacy Policy & Quebec Law 25 / PIPEDA / Bill C-8 (CCSPA) DPA',
    '- Quebec Law 25 s. 17: Transfers of personal information outside Quebec (including to Ontario or US-owned hyperscalers) require a documented Transfer Impact Assessment (TIA) SHA-256 artifact.',
    '- Quebec Law 25 ss. 3.5–3.8 & OSFI B-13: Confidentiality incident register maintained for >= 5 years; 24-hour critical cyber incident reporting readiness.',
    '- Quebec Law 25 s. 12.1: Automated-decision transparency and genuine human review logging (>= 10 s minimum review window).',
    '- Zero Model Training Guarantee: Customer payloads, prompts, and database snapshots are never used to train foundation models.',
  ];
  return lines.join('\n');
}

export function DocsAndLegalView() {
  const [activeTab, setActiveTab] = useState<TrustTab>('live-proof');
  const [manifest, setManifest] = useState<PolicyManifestPayload | null>(null);
  const [exportPayload, setExportPayload] = useState<ExportPayload | null>(null);

  // Live Proof Runner state
  const [proofResults, setProofResults] = useState<LiveProofCheckResult[]>([]);
  const [runningProof, setRunningProof] = useState<boolean>(false);

  // Live DSN Validator state
  const [dsnInput, setDsnInput] = useState<string>(SAMPLE_DSNS[0].dsn);
  const [requireCanadianResidency, setRequireCanadianResidency] = useState<boolean>(true);
  const [tiaInput, setTiaInput] = useState<string>('');
  const [dsnResult, setDsnResult] = useState<DsnValidationResult | null>(null);
  const [validatingDsn, setValidatingDsn] = useState<boolean>(false);

  // Live 403 Foreign Zone Guardrail test
  const [zoneBlockTest, setZoneBlockTest] = useState<{ status: number; body: string; measuredMs: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const resp = await fetch('/v1/trust/policy-manifest');
        if (resp.ok && !cancelled) {
          const data = (await resp.json()) as PolicyManifestPayload;
          setManifest(data);
        }
      } catch {
        // Ignore load error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const runLiveDsnCheck = async (overrideDsn?: string) => {
    const targetDsn = overrideDsn ?? dsnInput;
    setValidatingDsn(true);
    try {
      const resp = await fetch('/v1/trust/validate-dsn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dsn: targetDsn,
          requireCanadianResidency,
          tiaArtifactSha256: tiaInput.trim() || undefined,
        }),
      });
      const data = await resp.json();
      setDsnResult(data.result);
    } finally {
      setValidatingDsn(false);
    }
  };

  useEffect(() => {
    void runLiveDsnCheck(SAMPLE_DSNS[0].dsn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runLiveProofSuite = async () => {
    setRunningProof(true);
    const checks: LiveProofCheckResult[] = [];

    const executeCheck = async (
      id: string,
      name: string,
      endpoint: string,
      init?: RequestInit,
      expectFn?: (status: number, body: Record<string, unknown>) => { ok: boolean; summary: string }
    ) => {
      const resp = await fetch(endpoint, init);
      const measuredServerMs = resp.headers.get('x-measured-server-ms') ?? 'n/a';
      const responseSha256 = resp.headers.get('x-response-sha256') ?? 'n/a';
      const body = (await resp.json()) as Record<string, unknown>;
      const verdict = expectFn
        ? expectFn(resp.status, body)
        : { ok: resp.ok, summary: `HTTP ${resp.status} OK` };
      checks.push({
        id,
        name,
        endpoint,
        passed: verdict.ok,
        httpStatus: resp.status,
        measuredServerMs,
        responseSha256,
        summary: verdict.summary,
      });
    };

    try {
      await executeCheck(
        'proof-1',
        'Express Control Plane & Host Kernel Probe',
        '/v1/enterprise/audit-status',
        undefined,
        (status, body) => ({
          ok: status === 200,
          summary: `HTTP ${status} · Real host probed (/dev/kvm=${String((body.hostProbe as { devKvmAvailable?: boolean } | undefined)?.devKvmAvailable ?? false)})`,
        })
      );

      await executeCheck(
        'proof-2',
        'Real SQLite ACID Gateway (Native SQLITE_READONLY Disk Lock)',
        '/v1/virtualdb/real/prove-readonly',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        },
        (status, body) => ({
          ok: status === 200 && Boolean(body.provenReadOnly),
          summary: `HTTP ${status} · Real SQLite baseline disk mutation rejected (${String(body.sqliteErrorCode ?? 'SQLITE_READONLY')})`,
        })
      );

      await executeCheck(
        'proof-3',
        'Hardened 6-Tier Switch (Real Node.js Ed25519 <= 1,460 B MSS)',
        '/v1/switch/execute-trace',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ presetId: 'happy_confidential_gpu_x402' }),
        },
        (status, body) => {
          const trace = body.trace as { outcome?: string; vfracReceipt?: { hotPathReceiptBytes?: number; ed25519Verified?: boolean } } | undefined;
          return {
            ok: status === 200 && trace?.outcome === 'COMMITTED_ATOMIC' && Boolean(trace?.vfracReceipt?.ed25519Verified),
            summary: `${trace?.outcome} · Ed25519 verified=${String(trace?.vfracReceipt?.ed25519Verified)} (${trace?.vfracReceipt?.hotPathReceiptBytes} B / 1,460 B MSS)`,
          };
        }
      );

      await executeCheck(
        'proof-4',
        'Quebec Law 25 s. 17 Border Block (QC -> ON without TIA)',
        '/v1/fabric/evaluate-vlink',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceProvince: 'CA-QC',
            destinationId: 'ca-torix-toronto-metal',
            containsPersonalData: true,
            egressTbPerMonth: 100,
          }),
        },
        (status, body) => {
          const ev = body.evaluation as { verdict?: string; blocked?: boolean } | undefined;
          return {
            ok: status === 200 && ev?.blocked === true,
            summary: `Fail-Closed Confirmed: ${ev?.verdict}`,
          };
        }
      );

      await executeCheck(
        'proof-5',
        'Customer DSN Guardrail (Blocks Unencrypted Remote Postgres + Redacts Secret)',
        '/v1/trust/validate-dsn',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dsn: 'postgresql://svc:DoNotLeakMe@db.ca-central-1.veklom.ca:5432/prod',
            requireCanadianResidency: true,
          }),
        },
        (status, body) => {
          const res = body.result as { verdict?: string; redactedDsn?: string } | undefined;
          const noLeak = !String(res?.redactedDsn ?? '').includes('DoNotLeakMe');
          return {
            ok: status === 422 && res?.verdict === 'REJECTED_FAIL_CLOSED' && noLeak,
            summary: `HTTP 422 Fail-Closed · Secret redacted (${res?.redactedDsn})`,
          };
        }
      );

      await executeCheck(
        'proof-6',
        'Foreign Region HTTP 403 Residency Block (us-east-1)',
        '/v1/webmcp/tools/invoke',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: 'readonly_analyst',
            toolName: 'virtualdb.read',
            sovereignZone: 'us-east-1',
          }),
        },
        (status, body) => ({
          ok: status === 403,
          summary: `HTTP ${status} Blocked · ${String(body.error ?? 'SOVEREIGN_ZONE_DENIED')}`,
        })
      );

      // Proof 7: Single-use cryptographic challenge verification + immediate HTTP 409 replay rejection
      const chResp = await fetch('/v1/trust/fido2/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionScope: 'PROOF_SUITE_EPOCH_SEAL' }),
      });
      const chData = (await chResp.json()) as { challenge?: { challengeId?: string } };
      const challengeId = chData.challenge?.challengeId ?? '';
      const v1Resp = await fetch('/v1/trust/fido2/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'software_witness', challengeId, useServerWitnessSelfTest: true }),
      });
      const v1Data = (await v1Resp.json()) as { result?: { verified?: boolean; monotonicCommitCounter?: number } };
      const replayResp = await fetch('/v1/trust/fido2/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'software_witness', challengeId, useServerWitnessSelfTest: true }),
      });
      const replayData = (await replayResp.json()) as { result?: { status?: string } };
      checks.push({
        id: 'proof-7',
        name: 'Single-Use FIDO2/Ed25519 Challenge + HTTP 409 Replay Burn',
        endpoint: '/v1/trust/fido2/verify',
        passed:
          v1Resp.status === 200 &&
          Boolean(v1Data.result?.verified) &&
          replayResp.status === 409 &&
          replayData.result?.status === 'CHALLENGE_REPLAY_BLOCKED',
        httpStatus: replayResp.status,
        measuredServerMs: replayResp.headers.get('x-measured-server-ms') ?? 'n/a',
        responseSha256: replayResp.headers.get('x-response-sha256') ?? 'n/a',
        summary: `Verified (#${v1Data.result?.monotonicCommitCounter ?? '?'}) & Replay Blocked (HTTP ${replayResp.status} ${replayData.result?.status ?? ''})`,
      });

      // Proof 8: Canadian Bare-Metal Deployment Kit + SSRF Private-IP Network Probe Block
      await executeCheck(
        'proof-8',
        'DSN Network Prober Private-IP Block (10.0.0.25 -> HTTP 403)',
        '/v1/trust/probe-dsn-network',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dsn: 'postgresql://svc:DoNotSend@10.0.0.25:5432/prod?sslmode=verify-full',
            requireCanadianResidency: false,
          }),
        },
        (status, body) => {
          const probe = body.probe as { verdict?: string; validation?: { redactedDsn?: string } } | undefined;
          const noSecretLeak = !String(probe?.validation?.redactedDsn ?? '').includes('DoNotSend');
          return {
            ok: status === 403 && probe?.verdict === 'BLOCKED_SSRF_PRIVATE_IP' && noSecretLeak,
            summary: `HTTP ${status} Blocked · ${probe?.verdict ?? 'BLOCKED'} (zero password sent)`,
          };
        }
      );

      setProofResults(checks);
    } finally {
      setRunningProof(false);
    }
  };

  const handleTestForeignZone403 = async () => {
    const resp = await fetch('/v1/webmcp/tools/invoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: 'readonly_analyst',
        toolName: 'virtualdb.read',
        sovereignZone: 'us-east-1',
      }),
    });
    const measuredMs = resp.headers.get('x-measured-server-ms') ?? 'n/a';
    const data = await resp.json();
    setZoneBlockTest({
      status: resp.status,
      measuredMs,
      body: JSON.stringify(data, null, 2),
    });
  };

  const handleExportTrustPackage = () => {
    const md = buildTrustPackageMarkdown(manifest);
    const payload = triggerReliableExport(
      'skies-by-veklom-docs-ip-terms-guardrails.md',
      md,
      'text/markdown;charset=utf-8'
    );
    setExportPayload(payload);
  };

  const tabs: { id: TrustTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'live-proof', label: 'Live Proof', icon: Play },
    { id: 'cert-evidence', label: 'Certification & Evidence', icon: FileCheck2 },
    { id: 'production-kit', label: 'Production Kit', icon: Server },
    { id: 'docs-dsn', label: 'Docs & DSN', icon: BookOpen },
    { id: 'guardrails-limits', label: 'Guardrails & Limits', icon: Lock },
    { id: 'ip-licensing', label: 'IP & Licensing', icon: Scale },
    { id: 'terms-aup', label: 'Terms & AUP', icon: FileText },
    { id: 'privacy-law25', label: 'Law 25 DPA', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="text-xs font-mono text-sky-700 dark:text-sky-400">
              Skies by Veklom · Canada&apos;s Sovereign Hybrid Cloud Operating Fabric · Trust, Legal &amp; Proof Center
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Documentation, Intellectual Property, Terms, Guardrails, Rate Limits &amp; Live Verification
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Built for technical due diligence, enterprise procurement, and Canadian legal review. Separates every capability that executes live on this server today from hardware or external cloud integrations that require customer credentials or bare-metal Canadian hosts.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportTrustPackage}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Full Trust Package (.md)
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Documentation and Legal Sections"
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-md border border-slate-200 dark:border-slate-800"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: LIVE PROOF & REALITY */}
      {activeTab === 'live-proof' && (
        <div role="tabpanel" className="space-y-6">
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  1. Live Meeting Proof Runner (Executes Real Server Checks Right Now)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Run this live in front of buyers or engineers. Every check hits the live Express backend and returns real HTTP status codes, measured microsecond timings, and SHA-256 response digests.
                </p>
              </div>
              <button
                type="button"
                disabled={runningProof}
                onClick={runLiveProofSuite}
                data-testid="run-live-proof-btn"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                {runningProof ? 'Running Live Proof Suite…' : 'Run Live 8-Check Proof Suite'}
              </button>
            </div>

            {proofResults.length > 0 ? (
              <div className="overflow-x-auto" data-testid="live-proof-results">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3">Result</th>
                      <th className="py-2 px-3">Live Test</th>
                      <th className="py-2 px-3">Endpoint</th>
                      <th className="py-2 px-3">Measured Evidence</th>
                      <th className="py-2 px-3 text-right">Server ms</th>
                      <th className="py-2 pl-3">Response SHA-256</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                    {proofResults.map((row) => (
                      <tr key={row.id} className="align-top">
                        <td className="py-2.5 pr-3 font-bold whitespace-nowrap">
                          <span className={row.passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                            {row.passed ? 'PASS' : 'FAIL'} ({row.httpStatus})
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-sans font-semibold text-slate-900 dark:text-white">
                          {row.name}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-sky-700 dark:text-sky-400 whitespace-nowrap">
                          {row.endpoint}
                        </td>
                        <td className="py-2.5 px-3 font-sans text-slate-600 dark:text-slate-300">
                          {row.summary}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-900 dark:text-white whitespace-nowrap">
                          {row.measuredServerMs} ms
                        </td>
                        <td className="py-2.5 pl-3 text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {row.responseSha256.slice(0, 16)}…
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 text-xs text-slate-600 dark:text-slate-400">
                Click <strong>Run Live 8-Check Proof Suite</strong> to verify live Express health, SQLite read-only disk locking, Ed25519 single-MTU signing, Law 25 border blocking, DSN secret redaction, HTTP 403 foreign-region rejection, single-use FIDO2/Ed25519 replay blocking (HTTP 409), and private-IP network probe blocking right now.
              </div>
            )}
          </section>

          {/* Honest Production Readiness Matrix */}
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                2. Honest Engineering Truth Matrix: What Runs Live Today vs. What Requires Bare Metal / Cloud Credentials
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Never oversell a prototype in a technical buyer meeting. Use this exact boundary table so engineers immediately trust the architecture.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3">Capability</th>
                    <th className="py-2 px-3">Current Status</th>
                    <th className="py-2 px-3">Proven Live Right Now</th>
                    <th className="py-2 pl-3">Required for Full Production Scale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {(manifest?.productionProofMatrix ?? []).map((item) => (
                    <tr key={item.id} className="align-top">
                      <td className="py-3 pr-3 font-semibold text-slate-900 dark:text-white">
                        {item.capability}
                        <div className="font-mono text-[10px] text-slate-500 mt-0.5">{item.proofEndpointOrTest}</div>
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap">
                        <span
                          className={
                            item.status === 'LIVE_VERIFIED_TODAY'
                              ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                              : 'text-amber-700 dark:text-amber-400 font-bold'
                          }
                        >
                          {item.status === 'LIVE_VERIFIED_TODAY' ? 'LIVE TODAY' : 'NEEDS CLOUD / METAL'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 leading-snug">
                        {item.whatRunsToday}
                      </td>
                      <td className="py-3 pl-3 text-slate-600 dark:text-slate-400 leading-snug">
                        {item.whatIsNeededForProduction}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: CERTIFICATION & EVIDENCE (HERMETIC.1 · FALS-MATRIX.1 · DOSSIER.1 · SPEC.1) */}
      {activeTab === 'cert-evidence' && (
        <div role="tabpanel">
          <CertificationDossierPanel />
        </div>
      )}

      {/* TAB 3: PRODUCTION KIT & LIVE PROBES */}
      {activeTab === 'production-kit' && (
        <div role="tabpanel">
          <ProductionDeployKitPanel />
        </div>
      )}

      {/* TAB 3: DOCUMENTATION & LIVE CUSTOMER DSN VALIDATOR */}
      {activeTab === 'docs-dsn' && (
        <div role="tabpanel" className="space-y-6">
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Live Customer DSN Admission Guardrail (PostgreSQL · MySQL · Redis · SQLite)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Before any customer connects a database DSN to a Skies cell or VirtualDB mirror, the control plane enforces TLS encryption, instant password redaction, SSRF cloud-metadata blocking, and Quebec Law 25 Canadian residency checks.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_DSNS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setDsnInput(sample.dsn);
                    void runLiveDsnCheck(sample.dsn);
                  }}
                  className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
              <div className="lg:col-span-6 space-y-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Database / Cache DSN URI</span>
                  <input
                    type="text"
                    value={dsnInput}
                    onChange={(e) => setDsnInput(e.target.value)}
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Optional Law 25 s. 17 TIA SHA-256 (64 hex chars for cross-border)</span>
                  <input
                    type="text"
                    value={tiaInput}
                    onChange={(e) => setTiaInput(e.target.value)}
                    placeholder="Leave blank to enforce strict Canadian residency"
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-white"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={requireCanadianResidency}
                      onChange={(e) => setRequireCanadianResidency(e.target.checked)}
                      className="rounded accent-sky-600"
                    />
                    <span className="text-slate-700 dark:text-slate-300">Enforce Canadian Residency &amp; Law 25 s. 17</span>
                  </label>
                  <button
                    type="button"
                    disabled={validatingDsn}
                    onClick={() => void runLiveDsnCheck()}
                    data-testid="validate-dsn-btn"
                    className="px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {validatingDsn ? 'Validating…' : 'Validate DSN Live'}
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-4 space-y-3">
                {dsnResult && (
                  <>
                    <div className="flex items-center gap-2">
                      {dsnResult.approved ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                      )}
                      <span
                        data-testid="dsn-verdict"
                        className={`font-mono font-bold ${
                          dsnResult.approved ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {dsnResult.verdict}
                      </span>
                    </div>

                    <div className="font-mono text-[11px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 break-all text-slate-800 dark:text-slate-200">
                      Redacted URI: {dsnResult.redactedDsn}
                    </div>

                    <div className="space-y-1.5">
                      {dsnResult.checks.map((chk) => (
                        <div key={chk.id} className="text-[11px] flex items-start gap-2">
                          <span
                            className={`font-mono font-bold shrink-0 ${
                              chk.status === 'PASS'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : chk.status === 'FAIL'
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            [{chk.status}]
                          </span>
                          <span className="text-slate-700 dark:text-slate-300">
                            <strong className="text-slate-900 dark:text-white">{chk.label}:</strong> {chk.detail}
                          </span>
                        </div>
                      ))}
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-2">
                      {dsnResult.executionBoundaryNote}
                    </p>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* Operator Documentation Reference */}
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Platform Operator Documentation (Quickstart · CLI · API · Local AI · Cloud Integration)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 leading-relaxed text-slate-700 dark:text-slate-300">
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-900 dark:text-white">1. Standalone CLI &amp; Native Terminal TUI</h4>
                <p>
                  Operators run Skies directly in macOS, Linux, or WSL2 terminals without touching a browser. Every CLI command maps 1:1 to a versioned OpenAPI 3.1 route (<code className="font-mono text-[11px]">api-version: 2026-11-01</code>).
                </p>
                <pre className="rounded bg-slate-950 text-sky-200 p-3 font-mono text-[11px] overflow-x-auto">
{`npm run tui                        # Full-screen keyboard TUI
npm run cli -- status              # Live node & policy status
npm run cli -- verify examples/sovereign-prod.asd`}
                </pre>
              </div>
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-900 dark:text-white">2. Connecting Private Local AI (Ollama)</h4>
                <p>
                  Connect your own workstation LLM (<code className="font-mono text-[11px]">qwen2.5:14b</code> on <code className="font-mono text-[11px]">127.0.0.1:11434</code>) directly from the <strong>Deploy</strong> or <strong>WSL CLI</strong> workspace. Prompts pass through the Law 25 PII redactor first and never leave your machine.
                </p>
                <pre className="rounded bg-slate-950 text-sky-200 p-3 font-mono text-[11px] overflow-x-auto">
{`ollama pull qwen2.5:14b
# Set OLLAMA_ORIGINS=* and restart Ollama
curl http://127.0.0.1:11434/api/tags`}
                </pre>
              </div>
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-900 dark:text-white">3. Connecting External Clouds (Production Deployment)</h4>
                <p>
                  To bridge AWS Bedrock (<code className="font-mono text-[11px]">ca-central-1</code>), Azure AI Foundry (<code className="font-mono text-[11px]">canadacentral</code>), or Google Cloud, deploy <code className="font-mono text-[11px]">veklom-byos-backend</code> inside your private VPC or Canadian colocation rack (TorIX/QIX/VanIX), bind short-lived RFC 8693 OBO / OIDC tokens (never static long-lived IAM keys), and enable outbound-only WireGuard <code className="font-mono text-[11px]">vlink</code> tunnels.
                </p>
              </div>
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-900 dark:text-white">4. Connecting Production Databases (DSNs)</h4>
                <p>
                  Primary stateful databases remain anchored on Canadian private metal (CloudNativePG / Ceph RBD / local NVMe DRBD) and are exposed to AI agents exclusively through read-only <code className="font-mono text-[11px]">:ro</code> mirrors and volatile Bucket B staging (<code className="font-mono text-[11px]">mlock()</code> + 2 MiB HugePages) so rejected mutations leave <code className="font-mono text-[11px]">0 B</code> diff on disk.
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: GUARDRAILS & LIVE RATE LIMITS */}
      {activeTab === 'guardrails-limits' && (
        <div role="tabpanel" className="space-y-6">
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Live Server-Enforced Guardrails, Sovereign Zones &amp; Sliding-Window Rate Limits
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Pulled directly from <code className="font-mono text-[11px]">/v1/trust/policy-manifest</code>. Every route enforces per-client sliding-window HTTP 429 limits, strict field length bounds, and Canadian residency allowlists.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleTestForeignZone403()}
                className="px-3.5 py-2 text-xs font-semibold rounded-md border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer whitespace-nowrap"
              >
                Test Live HTTP 403 Foreign Zone Block
              </button>
            </div>

            {zoneBlockTest && (
              <div className="rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 p-3 space-y-1 text-xs font-mono">
                <div className="font-bold text-amber-900 dark:text-amber-300">
                  Live Server Response: HTTP {zoneBlockTest.status} ({zoneBlockTest.measuredMs} ms)
                </div>
                <pre className="text-[11px] text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                  {zoneBlockTest.body}
                </pre>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-md border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <div className="font-semibold text-slate-900 dark:text-white">Allowed Sovereign Canadian Zones</div>
                <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 leading-relaxed">
                  {(manifest?.sovereignZones ?? []).join(' · ')}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Any request targeting <code className="font-mono">us-east-1</code>, <code className="font-mono">us-west-2</code>, or unlisted regions is rejected fail-closed with HTTP 403.
                </p>
              </div>

              <div className="rounded-md border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <div className="font-semibold text-slate-900 dark:text-white">Input Field Length Guardrails (Anti-DoS)</div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums text-slate-700 dark:text-slate-300">
                  {Object.entries(manifest?.inputFieldLimits ?? {}).map(([key, limit]) => (
                    <div key={key} className="flex justify-between">
                      <span className="text-slate-500">{key}</span>
                      <strong>{limit.toLocaleString()} chars</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3">Route Policy</th>
                    <th className="py-2 px-3 text-right">Limit / Min</th>
                    <th className="py-2 px-3 text-right">Window</th>
                    <th className="py-2 pl-3">Security Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                  {(manifest?.ratePolicies ?? []).map((p) => (
                    <tr key={p.routePattern}>
                      <td className="py-2 pr-3 text-sky-700 dark:text-sky-400">{p.routePattern}</td>
                      <td className="py-2 px-3 text-right font-semibold text-slate-900 dark:text-white">
                        {p.limitRpm} req/min
                      </td>
                      <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">
                        {Math.round(p.windowMs / 1000)}s
                      </td>
                      <td className="py-2 pl-3 font-sans text-slate-600 dark:text-slate-300">{p.rationale}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: INTELLECTUAL PROPERTY */}
      {activeTab === 'ip-licensing' && (
        <section role="tabpanel" className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 max-w-4xl">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Intellectual Property Ownership, Patent Boundaries &amp; Open-Source Attributions
            </h3>
            <p className="text-slate-500 dark:text-slate-400">
              Skies by Veklom · RewindAI-Dev (<code className="font-mono text-[11px]">reprewindai-dev</code>) · Quinte West, Ontario, Canada
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">1. Proprietary Veklom Control-Plane Intellectual Property</h4>
            <p>
              All original source code, user interfaces, brand marks (<strong>Skies by Veklom</strong>, <strong>Veklom</strong>, <strong>VekCode .asd</strong>), the CR0–CR4 Consequence Law Zero switchboard state machine, single-use CAPPO semantic binding orchestration, dual-tier VFRAC-1 receipt framing, and Canadian Law 25 province-key routing logic remain the exclusive intellectual property of Veklom / RewindAI-Dev unless expressly released under an open-source license file in a public repository.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">2. Customer Data, Workloads &amp; Model Weights (Zero Claim)</h4>
            <p>
              Veklom asserts <strong>zero ownership or license rights</strong> over customer source code, container images, database records, SQL queries, cryptographic keys, prompts, or fine-tuned model weights processed through Skies. Customers retain 100% right, title, and interest in their data at all times.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">3. Open-Source &amp; Standards Attribution Boundary</h4>
            <p>
              Skies composes established, audited open-source and standards-body foundations rather than claiming proprietary invention over underlying primitives: Linux KVM &amp; eBPF (GPLv2), AWS Firecracker &amp; Kata Containers &amp; Cilium Tetragon (Apache-2.0), SQLite (Public Domain), Node.js &amp; Express &amp; React (MIT), RFC 8032 Ed25519, RFC 8785 JCS, RFC 8949 dCBOR, ISO/IEC 18004 QR Code, and NIST FIPS 204 ML-DSA.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">4. Epistemic Honesty &amp; Public Footprint Disclosure</h4>
            <p>
              Public records verify <code className="font-mono text-[11px]">reprewindai-dev</code> (<code className="font-mono text-[11px]">veklom-byos-backend</code> and <code className="font-mono text-[11px]">veklom-vnp</code>). Specifications for <code className="font-mono text-[11px]">vlink</code>, <code className="font-mono text-[11px]">VIRTUALBD</code>, <code className="font-mono text-[11px]">VGPU VEKLOM</code>, and compiled bare-metal <code className="font-mono text-[11px]">skiesd</code> are clearly labeled as architectural blueprints and preview interfaces until their standalone repositories and hardware benchmarks are publicly released.
            </p>
          </div>
        </section>
      )}

      {/* TAB 5: TERMS OF SERVICE & ACCEPTABLE USE */}
      {activeTab === 'terms-aup' && (
        <section role="tabpanel" className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 max-w-4xl">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Enterprise Terms of Service &amp; Acceptable Use Policy (Canadian Commercial Draft)
            </h3>
            <p className="text-amber-700 dark:text-amber-400 font-mono text-[11px]">
              Operational Legal Draft · Review with qualified Canadian commercial counsel before executing binding customer MSAs.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">1. Governing Law &amp; Venue</h4>
            <p>
              These Terms are governed exclusively by the laws of the <strong>Province of Ontario</strong> and the federal laws of <strong>Canada</strong> applicable therein, without regard to conflict-of-law principles. Any disputes fall under the exclusive jurisdiction of the courts sitting in Ontario, Canada.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">2. Customer Authority Over Connected Infrastructure &amp; DSNs</h4>
            <p>
              When connecting external databases (DSNs), cloud provider accounts (AWS, Azure, Google Cloud, Cloudflare), or private bare-metal servers to Skies, Customer represents and warrants that it holds lawful ownership or written authorization to connect, mirror, query, or deploy onto those systems, and that all third-party cloud terms and GPU software licenses (such as NVIDIA Enterprise BYOL) are validly maintained.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">3. Fail-Closed Security &amp; Consequence Law Zero Boundary</h4>
            <p>
              Skies enforces fail-closed admission controls: expired or replayed leases, unencrypted remote DSNs, unauthorized non-Canadian destinations, spend-cap overruns, and schema-invalid writes are automatically blocked. Customer acknowledges that software-only control-plane deployments are bounded by host OS trust until hardware enclaves, HSM/TPM monotonic counters, and physical FIDO2 security keys are provisioned.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">4. Prohibited Conduct (Acceptable Use Policy)</h4>
            <p>
              Customers may not use Skies to probe unauthorized networks, bypass third-party rate limits or license enforcement mechanisms, host unlawful content, transmit unconsented spam, or attempt to circumvent tenant isolation boundaries, SSRF protections, or cryptographic audit logs.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">5. Service Levels, Warranties &amp; Liability Cap</h4>
            <p>
              Evaluation and preview environments are provided &quot;AS IS&quot; without uptime SLA. Production Enterprise Agreements include dedicated Canadian bare-metal SLAs, 24-hour critical security incident notification (OSFI B-13 aligned), and standard mutual limitation of liability capped at twelve (12) months of fees paid, excluding willful misconduct or confidentiality breaches.
            </p>
          </div>
        </section>
      )}

      {/* TAB 6: PRIVACY POLICY & LAW 25 DPA */}
      {activeTab === 'privacy-law25' && (
        <section role="tabpanel" className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 max-w-4xl">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Privacy Policy &amp; Canadian Data Processing Addendum (Quebec Law 25 · PIPEDA · Bill C-8 CCSPA · OSFI E-23/B-13)
            </h3>
            <p className="text-slate-500 dark:text-slate-400">
              Designed for Canadian regulated enterprises, financial institutions, healthcare, and public-sector buyers.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">1. Zero Training &amp; Zero Plaintext Exfiltration Commitment</h4>
            <p>
              Skies never uses customer database contents, prompts, outputs, or logs to train AI models. Sensitive Canadian identifiers (including Quebec RAMQ numbers and Luhn-validated SINs) are intercepted at the local policy boundary before any outbound call, and regulated entity-rich LLM workloads default to hardware-attested Confidential Computing rather than lossy ad-hoc redaction alone.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">2. Quebec Law 25 Section 17 — Province-of-Residence &amp; TIA Mandate</h4>
            <p>
              Because Quebec Law 25 treats transfers of personal information outside Quebec (including to Ontario or US-owned hyperscalers subject to the US CLOUD Act) identically to foreign transfers, Skies routes on verified province-of-residence metadata and blocks outbound personal information unless a documented 64-hex Transfer Impact Assessment (TIA) SHA-256 artifact is bound to the policy store.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">3. Confidentiality Incident Register &amp; Breach Reporting</h4>
            <p>
              Every policy violation, blocked mutation, or containment event is recorded in a hash-chained Confidentiality Incident Register designed for 5-year retention under Quebec Law 25 ss. 3.5–3.8 (exceeding PIPEDA&apos;s 24-month baseline) and supports 24-hour critical incident reporting under OSFI B-13 and federal Bill C-8 (Critical Cyber Systems Protection Act, enacted June 15, 2026).
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white">4. Automated-Decision Transparency &amp; Human Review (Law 25 s. 12.1 / AMF / OSFI E-23)</h4>
            <p>
              High-impact mutations and automated decisions halt at the write fence until a human operator completes a logged review (<code className="font-mono text-[11px]">&ge; 10 seconds</code> anti-rubber-stamp verification) and hardware key authorization, with full decision lineage retained for at least one (1) year in preparation for the May 1, 2027 AMF AI Guideline and OSFI E-23 compliance deadline.
            </p>
          </div>
        </section>
      )}

      <ExportPreviewModal
        payload={exportPayload}
        onClose={() => setExportPayload(null)}
      />
    </div>
  );
}
