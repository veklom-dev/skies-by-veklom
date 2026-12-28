import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  Database,
  Flame,
  Lock,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import type {
  BundleVerificationReport,
  DefectSimulationKind,
  ProductionGateItem,
  VerifierScope,
} from '../engine/evidenceBundleVerifierEngine';
import type {
  BilingualDetokenizeResult,
  BilingualTokenizeResult,
  CanadianGpuBurstPool,
  CanadianSovereigntyGapItem,
  SovereignCutoverInput,
  SovereignCutoverReport,
} from '../engine/sovereignCutoverAndMcpProxyEngine';
import {
  CANADIAN_SOVEREIGNTY_LEGAL_THESIS,
  SEVEN_PHYSICS_MATH_CORRECTIONS,
} from '../engine/sovereignCutoverAndMcpProxyEngine';

interface CutoverBlueprintResponse {
  legacyBaseline: {
    config: SovereignCutoverInput;
    report: SovereignCutoverReport;
  };
  canadianTarget: {
    config: SovereignCutoverInput;
    report: SovereignCutoverReport;
  };
  canadianGpuPools: CanadianGpuBurstPool[];
  sixSovereigntyGaps: CanadianSovereigntyGapItem[];
  sampleBilingualPrompts: {
    id: string;
    label: string;
    languageHint: 'auto' | 'fr' | 'en';
    mcpToolCount: number;
    text: string;
  }[];
  artifacts: string[];
}

const DEFECT_ACTIONS: { id: DefectSimulationKind; label: string }[] = [
  { id: 'eacces_instead_of_erofs', label: 'EACCES vs EROFS' },
  { id: 'ok_present_erofs', label: 'OK_PRESENT' },
  { id: 'pcap_packet_leak', label: 'PCAP 1-Pkt Leak' },
  { id: 'mochi_puff_revision', label: 'mochi-puff SHA' },
  { id: 'invalid_udp_100000', label: 'UDP/100000' },
  { id: 'hash_tamper', label: 'SHA-256 Tamper' },
];

export function SovereignCutoverAndVerifierSection() {
  // 1. Live On-Disk Black-Box Evidence Verifier state
  const [scope, setScope] = useState<VerifierScope>('all');
  const [activeDefect, setActiveDefect] = useState<DefectSimulationKind>('clean_disk');
  const [diskReport, setDiskReport] = useState<BundleVerificationReport | null>(null);
  const [fourGates, setFourGates] = useState<ProductionGateItem[]>([]);
  const [verifierLoading, setVerifierLoading] = useState<boolean>(true);
  const [verifierError, setVerifierError] = useState<string | null>(null);

  // 2. Option 1 (Canadian PG17 + OIDC Cutover) & Option 2 (Bilingual MCP PII Proxy) state
  const [blueprint, setBlueprint] = useState<CutoverBlueprintResponse | null>(null);
  const [cutoverPreset, setCutoverPreset] = useState<'canadian' | 'legacy'>('canadian');
  const [cutoverReport, setCutoverReport] = useState<SovereignCutoverReport | null>(null);

  // 3. Bilingual FR/EN MCP PII Tokenization Proxy interactive state
  const [promptInput, setPromptInput] = useState<string>(
    'Dossier clinique — Patiente: Marie-Claire Tremblay (RAMQ TREM 8456 1209), NAS 046-454-286, courriel mc.tremblay@clinique-mtl.ca, tél. 514-555-0192, code postal H2Y 1C6. Veuillez résumer les contre-indications pour Patiente: Marie-Claire Tremblay avant le suivi.'
  );
  const [mcpToolCount, setMcpToolCount] = useState<number>(14);
  const [proxyResult, setProxyResult] = useState<BilingualTokenizeResult | null>(null);
  const [detokenizeResult, setDetokenizeResult] = useState<BilingualDetokenizeResult | null>(null);
  const [proxyNotice, setProxyNotice] = useState<string | null>(null);
  const [proxyBusy, setProxyBusy] = useState<boolean>(false);

  const loadDiskVerification = useCallback(
    async (nextScope: VerifierScope, defect: DefectSimulationKind = 'clean_disk') => {
      setVerifierLoading(true);
      setVerifierError(null);
      try {
        const res =
          defect === 'clean_disk'
            ? await fetch(`/v1/evidence/verify-bundle?scope=${encodeURIComponent(nextScope)}`)
            : await fetch('/v1/evidence/verify-bundle/test-defect', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ defect, scope: nextScope }),
              });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        setDiskReport(data.report);
        if (Array.isArray(data.fourGates)) {
          setFourGates(data.fourGates);
        }
        setActiveDefect(defect);
      } catch (err) {
        setVerifierError(err instanceof Error ? err.message : 'Unable to reach live disk verifier.');
      } finally {
        setVerifierLoading(false);
      }
    },
    []
  );

  const loadCutoverBlueprint = useCallback(async () => {
    try {
      const res = await fetch('/v1/sovereign/cutover-blueprint');
      if (!res.ok) return;
      const data = (await res.json()) as CutoverBlueprintResponse;
      setBlueprint(data);
      setCutoverReport(data.canadianTarget.report);
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    void loadDiskVerification('all', 'clean_disk');
    void loadCutoverBlueprint();
  }, [loadDiskVerification, loadCutoverBlueprint]);

  const handleToggleCutoverPreset = async (mode: 'canadian' | 'legacy') => {
    setCutoverPreset(mode);
    if (!blueprint) return;
    const cfg = mode === 'canadian' ? blueprint.canadianTarget.config : blueprint.legacyBaseline.config;
    try {
      const res = await fetch('/v1/sovereign/cutover-validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg),
      });
      const data = await res.json();
      if (data.report) setCutoverReport(data.report);
    } catch {
      setCutoverReport(
        mode === 'canadian' ? blueprint.canadianTarget.report : blueprint.legacyBaseline.report
      );
    }
  };

  const handleRunTokenize = async () => {
    setProxyBusy(true);
    setProxyNotice(null);
    setDetokenizeResult(null);
    try {
      const res = await fetch('/v1/mcp/pii-proxy/tokenize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: promptInput,
          languageHint: 'auto',
          mcpToolCount,
        }),
      });
      const data = await res.json();
      if (data.result) {
        setProxyResult(data.result);
        if (!data.ok) {
          setProxyNotice(data.result.toolScoping?.detail || 'Blocked by Mode A MCP tool-scoping gate.');
        }
      } else {
        setProxyNotice(data.error || `HTTP ${res.status}`);
      }
    } catch (err) {
      setProxyNotice(err instanceof Error ? err.message : 'Tokenization request failed.');
    } finally {
      setProxyBusy(false);
    }
  };

  const handleDetokenizeRoundTrip = async (injectLeak = false) => {
    if (!proxyResult) return;
    setProxyBusy(true);
    setProxyNotice(null);
    try {
      const sampleReply = injectLeak
        ? `Cloud reply leaked unmapped RAMQ TREM 8456 1209 alongside [PERSON_1].`
        : `Synthèse vérifiée pour [PERSON_1] (RAMQ [RAMQ_1], NAS [SIN_1]) — aucune donnée brute exposée au nuage.`;
      const res = await fetch('/v1/mcp/pii-proxy/detokenize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: proxyResult.sessionId,
          tokenizedText: sampleReply,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDetokenizeResult(null);
        setProxyNotice(`${data.code || 'REFUSED'}: ${data.error || 'Upstream PII refusal.'}`);
      } else {
        setDetokenizeResult(data as BilingualDetokenizeResult);
      }
    } catch (err) {
      setProxyNotice(err instanceof Error ? err.message : 'Detokenization request failed.');
    } finally {
      setProxyBusy(false);
    }
  };

  const handleShredVault = async () => {
    if (!proxyResult) return;
    setProxyBusy(true);
    try {
      const res = await fetch('/v1/mcp/pii-proxy/shred', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: proxyResult.sessionId }),
      });
      const data = await res.json();
      setDetokenizeResult(null);
      setProxyNotice(
        data.shredded
          ? `Session ${proxyResult.sessionId} AES-256-GCM key zeroized — rehydration permanently denied.`
          : `Session ${proxyResult.sessionId} was already shredded.`
      );
    } finally {
      setProxyBusy(false);
    }
  };

  const verdictColor =
    diskReport?.overall_verdict === 'ALL_NINE_VERIFIED' ||
    diskReport?.overall_verdict === 'USERSPACE_VERIFIED_KERNEL_PENDING'
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-red-600 dark:text-red-400';

  return (
    <div className="space-y-6">
      {/* 1. LIVE ON-DISK FAIL-CLOSED BLACK-BOX VERIFIER */}
      <section
        aria-label="Live On-Disk Fail-Closed Black-Box Evidence Verifier"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              LIVE ON-DISK BLACK-BOX AUDITOR · node tools/verify-evidence-bundle.mjs
            </div>
            <h3 className="text-base font-semibold text-slate-950 dark:text-white mt-0.5">
              Hardened 9-Assertion / 5-Scope On-Disk Verifier (Presence ≠ Security Pass)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Reads real files under <code className="font-mono">evidence/assertion_records_16pt.json</code> on disk.
              Separates <code className="font-mono">artifact_present</code>,{' '}
              <code className="font-mono">artifact_hash_matches</code>, and{' '}
              <code className="font-mono">test_outcome_matches</code>; rejects{' '}
              <code className="font-mono">OK_PRESENT</code>, <code className="font-mono">EACCES</code> instead of{' '}
              <code className="font-mono">EROFS</code>, <code className="font-mono">mochi-puff</code> placeholders, and
              invalid <code className="font-mono">UDP/100000</code> port labels.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
              role="tablist"
              aria-label="On-Disk Verifier Scope"
            >
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'all'}
                onClick={() => {
                  setScope('all');
                  void loadDiskVerification('all', 'clean_disk');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  scope === 'all'
                    ? 'bg-white dark:bg-slate-950 text-slate-950 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                Strict 9/9 Gate
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'userspace'}
                onClick={() => {
                  setScope('userspace');
                  void loadDiskVerification('userspace', 'clean_disk');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  scope === 'userspace'
                    ? 'bg-white dark:bg-slate-950 text-slate-950 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                Userspace On-Disk (4/9)
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadDiskVerification(scope, 'clean_disk')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Re-Run Live Disk Audit
            </button>
          </div>
        </div>

        {/* Fault-Injection Control Bar */}
        <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Fail-Closed Defect Injection Drills (Live Express API):
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {DEFECT_ACTIONS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => void loadDiskVerification(scope, d.id)}
                className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors whitespace-nowrap cursor-pointer ${
                  activeDefect === d.id
                    ? 'border-red-600 bg-red-600 text-white'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-red-400 hover:text-red-700 dark:hover:text-red-300'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {verifierError && (
          <div
            role="alert"
            className="px-6 py-3 bg-red-50 dark:bg-red-950/40 text-xs font-mono text-red-700 dark:text-red-300 border-b border-red-200 dark:border-red-900"
          >
            Verifier error: {verifierError}
          </div>
        )}

        {verifierLoading && !diskReport ? (
          <div className="px-6 py-8 text-xs font-mono text-slate-500 dark:text-slate-400">
            Running live SHA-256 &amp; structured outcome verification against evidence/assertion_records_16pt.json…
          </div>
        ) : diskReport ? (
          <>
            {/* Summary Strip + 5-Scope Verification Flags */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-6 gap-4 text-xs font-mono tabular-nums">
              <div className="col-span-2 lg:col-span-2 min-w-0">
                <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                  Verdict ({activeDefect === 'clean_disk' ? 'Live Disk' : activeDefect})
                </div>
                <div className={`text-xs sm:text-sm font-bold mt-0.5 break-words leading-snug ${verdictColor}`}>
                  {diskReport.overall_verdict} · EXIT {diskReport.exit_code}
                </div>
              </div>
              <div className="min-w-0">
                <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                  On-Disk Presence / SHA-256
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-950 dark:text-white mt-0.5 leading-snug">
                  {diskReport.present_count}/{diskReport.total_assertions} present · {diskReport.digest_verified_count} hash ok
                </div>
              </div>
              <div className="min-w-0">
                <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                  Security Outcomes Passed
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-950 dark:text-white mt-0.5 leading-snug">
                  {diskReport.security_passed_count} PASS · {diskReport.kernel_pending_count} NOT_RUN · {diskReport.failed_count} FAIL
                </div>
              </div>
              <div className="min-w-0">
                <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                  Hygiene (Git SHA / Ports / OK_PRESENT)
                </div>
                <div
                  className={`text-xs sm:text-sm font-bold mt-0.5 leading-snug ${
                    diskReport.hygiene_summary.all_git_shas_valid &&
                    diskReport.hygiene_summary.zero_ok_present_conflations &&
                    diskReport.hygiene_summary.zero_invalid_udp_port_labels
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  SHA={String(diskReport.hygiene_summary.all_git_shas_valid)} · Port={String(diskReport.hygiene_summary.zero_invalid_udp_port_labels)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                  Independent Audit Scopes
                </div>
                <div className="text-xs sm:text-sm font-bold text-amber-700 dark:text-amber-400 mt-0.5 leading-snug">
                  Peer={String(diskReport.verification_scopes.reproduced_by_other_operator)} · 3P={String(diskReport.verification_scopes.independent_assessment_completed)}
                </div>
              </div>
            </div>

            {/* 3-Column Separated Presence / Hash / Outcome Matrix */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pl-6 pr-3">Assertion</th>
                    <th className="py-2.5 px-3">Artifact Path</th>
                    <th className="py-2.5 px-3">Present</th>
                    <th className="py-2.5 px-3">SHA-256</th>
                    <th className="py-2.5 px-3">Outcome Match</th>
                    <th className="py-2.5 px-3">Expected → Observed</th>
                    <th className="py-2.5 pl-3 pr-6 text-right">Status / Rejection Code</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                  {diskReport.results.map((r) => (
                    <tr
                      key={r.assertion_id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-2.5 pl-6 pr-3 font-semibold text-slate-950 dark:text-white whitespace-nowrap">
                        {r.assertion_id}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-400">
                        {r.evidence_artifact_path}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={
                            r.artifact_present
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {String(r.artifact_present)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={
                            r.artifact_hash_matches
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }
                        >
                          {String(r.artifact_hash_matches)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={
                            r.test_outcome_matches
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }
                        >
                          {String(r.test_outcome_matches)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-700 dark:text-slate-300 max-w-[260px]">
                        <div>exp: {r.expected_summary}</div>
                        <div className="text-slate-500 dark:text-slate-400">obs: {r.observed_summary}</div>
                      </td>
                      <td className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap">
                        {r.status === 'PASS' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            PASS
                          </span>
                        ) : r.status === 'NOT_RUN_KERNEL_PENDING' ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            NOT_RUN (skiesd)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold">
                            <AlertOctagon className="w-3.5 h-3.5" aria-hidden="true" />
                            {r.failure_codes[0] || 'FAIL_CLOSED'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </section>

      {/* 2. OPTION 1 (CANADIAN PG17 + OIDC CUTOVER) & OPTION 2 (BILINGUAL FR/EN MCP PII PROXY) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Option 1: Canadian PostgreSQL 17/18 HA + Keycloak/Zitadel Sovereign Cutover */}
        <section
          aria-label="Canadian PostgreSQL and Self-Hosted OIDC Sovereign Cutover"
          className="xl:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden flex flex-col"
        >
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
                <Database className="w-3.5 h-3.5" aria-hidden="true" />
                OPTION 1 · CANADIAN CONTROL-PLANE CUTOVER
              </div>
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
                PostgreSQL 17 HA (QIX ⇄ TorIX) + Self-Hosted OIDC WebAuthn
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Eliminates <code className="font-mono">us-west1</code> Cloud SQL &amp; Firebase Auth CLOUD Act / Law 25 s. 17 exposure.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
              <button
                type="button"
                onClick={() => void handleToggleCutoverPreset('canadian')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  cutoverPreset === 'canadian'
                    ? 'bg-white dark:bg-slate-950 text-slate-950 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Canadian Target
              </button>
              <button
                type="button"
                onClick={() => void handleToggleCutoverPreset('legacy')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  cutoverPreset === 'legacy'
                    ? 'bg-white dark:bg-slate-950 text-slate-950 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Legacy us-west1
              </button>
            </div>
          </div>

          {cutoverReport && (
            <div className="p-6 space-y-4 flex-1">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
                <span
                  className={
                    cutoverReport.cutoverReady
                      ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                      : 'text-red-600 dark:text-red-400 font-bold'
                  }
                >
                  {cutoverReport.verdict}
                </span>
                <span className="text-slate-600 dark:text-slate-400">
                  {cutoverReport.scorePassed}/{cutoverReport.scoreTotal} gates passed
                </span>
              </div>

              <ul className="space-y-2.5 text-xs">
                {cutoverReport.checks.map((chk) => (
                  <li
                    key={chk.id}
                    className="flex items-start justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800/70 last:border-b-0"
                  >
                    <div>
                      <div className="font-medium text-slate-900 dark:text-slate-100">{chk.label}</div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                        {chk.detail}
                      </div>
                    </div>
                    <span
                      className={`font-mono text-[11px] font-semibold shrink-0 ${
                        chk.passed
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {chk.passed ? 'PASS' : 'BLOCKED'}
                    </span>
                  </li>
                ))}
              </ul>

              {blueprint && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    CANADIAN-OWNED GPU BURST TARGETS · 66.7% AI COMPUTE ACCESS FUND (VS 50% FOREIGN)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    {blueprint.canadianGpuPools.map((pool) => (
                      <div
                        key={pool.id}
                        className="border border-slate-200 dark:border-slate-800 rounded p-2.5 bg-slate-50/60 dark:bg-slate-950/50"
                      >
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{pool.provider}</div>
                        <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                          {pool.ixpPeering} · {pool.fiberRttFromMontrealMs} ms
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Option 2: Bilingual FR/EN MCP PII Tokenization Proxy (Mode A) */}
        <section
          aria-label="Bilingual French and English MCP PII Tokenization Proxy"
          className="xl:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden flex flex-col"
        >
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              OPTION 2 · MODE A BILINGUAL MCP PII TOKENIZATION PROXY
            </div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
              Native Quebec RAMQ/NAM + Luhn SIN/NAS Vaulting &amp; MCP &lt;25 Tool Scoping
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Closes Presidio non-English recall gaps (0.31 F1) with deterministic validators, reversible AES-256-GCM
              session tokens (<code className="font-mono">[RAMQ_1]</code>, <code className="font-mono">[SIN_1]</code>,{' '}
              <code className="font-mono">[PERSON_1]</code>), and fail-closed <code className="font-mono">UNMAPPED_PII_REFUSED</code>.
            </p>
          </div>

          <div className="p-6 space-y-4 flex-1">
            {blueprint && (
              <div className="flex flex-wrap items-center gap-1.5">
                {blueprint.sampleBilingualPrompts.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setPromptInput(s.text);
                      setMcpToolCount(s.mcpToolCount);
                      setProxyResult(null);
                      setDetokenizeResult(null);
                      setProxyNotice(null);
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <label
                htmlFor="bilingual-mcp-prompt"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Bilingual Prompt / RAG Chunk (French or English with Quebec RAMQ / Canadian SIN)
              </label>
              <textarea
                id="bilingual-mcp-prompt"
                rows={3}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <label
                  htmlFor="mcp-tool-count-input"
                  className="text-slate-600 dark:text-slate-400 whitespace-nowrap"
                >
                  Active MCP Tools:
                </label>
                <input
                  id="mcp-tool-count-input"
                  type="number"
                  min={1}
                  max={100}
                  value={mcpToolCount}
                  onChange={(e) => setMcpToolCount(Number(e.target.value))}
                  className="w-20 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  (&lt;25 optimal · &gt;50 fail-closed)
                </span>
              </div>

              <button
                type="button"
                disabled={proxyBusy}
                onClick={() => void handleRunTokenize()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Tokenize for Cloud Burst
              </button>
            </div>

            {proxyNotice && (
              <div
                role="alert"
                className="rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 px-3 py-2 text-xs font-mono text-amber-900 dark:text-amber-200"
              >
                {proxyNotice}
              </div>
            )}

            {proxyResult && (
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                  <span
                    className={
                      proxyResult.outboundBurstPermitted
                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        : 'text-red-600 dark:text-red-400 font-semibold'
                    }
                  >
                    {proxyResult.outboundBurstPermitted
                      ? `BURST SAFE · ${proxyResult.entitiesDetected} PII SPANS VAULTED · 0 PLAINTEXT LEAKS`
                      : `BLOCKED · ${proxyResult.toolScoping.status}`}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {proxyResult.processingMs} ms · lang={proxyResult.detectedLanguage}
                  </span>
                </div>

                <div className="rounded-md bg-slate-950 text-sky-200 p-3 text-xs font-mono leading-relaxed break-words">
                  {proxyResult.tokenizedText}
                </div>

                {proxyResult.spans.length > 0 && (
                  <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 space-y-1">
                    {proxyResult.spans.map((sp, i) => (
                      <div key={`${sp.token}-${i}`} className="flex items-center justify-between gap-2">
                        <span>
                          <strong className="text-slate-900 dark:text-slate-100">{sp.token}</strong> ·{' '}
                          {sp.maskedPreview}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                          {sp.validatorNote}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={proxyBusy}
                    onClick={() => void handleDetokenizeRoundTrip(false)}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-emerald-400 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer whitespace-nowrap"
                  >
                    Rehydrate Local Reply
                  </button>
                  <button
                    type="button"
                    disabled={proxyBusy}
                    onClick={() => void handleDetokenizeRoundTrip(true)}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer whitespace-nowrap"
                  >
                    Test Upstream Leak Refusal
                  </button>
                  <button
                    type="button"
                    disabled={proxyBusy}
                    onClick={() => void handleShredVault()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <Flame className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    Shred Session Key
                  </button>
                </div>

                {detokenizeResult && (
                  <div className="rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/30 p-3 text-xs font-mono text-emerald-950 dark:text-emerald-200">
                    <div className="font-semibold mb-1">
                      LOCAL VAULT REHYDRATED ({detokenizeResult.tokensRestored} tokens restored):
                    </div>
                    <div>{detokenizeResult.restoredText}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* 3. SIX CANADIAN SOVEREIGNTY GAPS & FOUR-GATE PATH TO PRODUCTION */}
      <section
        aria-label="Six Canadian Sovereignty Gaps and Four-Gate Production Readiness"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              <Server className="w-3.5 h-3.5" aria-hidden="true" />
              HONEST MATURITY &amp; 4-GATE PATH TO PRODUCTION (&ldquo;HERE NOW&rdquo;)
            </div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
              Canadian Sovereignty Gaps (Available · Preview · Planned) &amp; WSL2 / CI Kernel Evidence Pack
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
            <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>.github/workflows/evidence-gate.yml</span>
          </div>
        </div>

        {blueprint && (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {blueprint.sixSovereigntyGaps.map((gap) => (
              <div
                key={gap.id}
                className="px-6 py-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs items-start"
              >
                <div className="lg:col-span-4">
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      GAP 0{gap.gapNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        gap.maturity === 'Available'
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : gap.maturity === 'Preview'
                            ? 'text-sky-700 dark:text-sky-400 font-semibold'
                            : 'text-amber-700 dark:text-amber-400 font-semibold'
                      }
                    >
                      {gap.maturity}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-950 dark:text-white mt-0.5">
                    {gap.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {gap.statutoryDriver}
                  </div>
                </div>
                <div className="lg:col-span-4 text-slate-700 dark:text-slate-300 leading-relaxed">
                  <span className="font-medium text-slate-900 dark:text-slate-100">Current: </span>
                  {gap.currentState}
                </div>
                <div className="lg:col-span-4 text-slate-600 dark:text-slate-400 leading-relaxed">
                  <span className="font-medium text-slate-900 dark:text-slate-100">Next Gate: </span>
                  {gap.targetRemediation}
                </div>
              </div>
            ))}
          </div>
        )}

        {fourGates.length > 0 && (
          <div className="border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 bg-slate-50/50 dark:bg-slate-950/40">
            {fourGates.map((g) => (
              <div key={g.gateNumber} className="p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="font-bold text-sky-700 dark:text-sky-400">GATE 0{g.gateNumber}</span>
                  <span className="text-slate-500 dark:text-slate-400">{g.status}</span>
                </div>
                <div className="font-semibold text-slate-950 dark:text-white">{g.title}</div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {g.summary}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            Assurance Framing: Hardware-backed WebAuthn approval (AAL3 conformance assessment pending) · NIST AI 600-1 / Law 25 / OSFI E-23 readiness mappings.
          </span>
          <span>WSL2/CI Probes: scripts/check_wsl2_kvm_prereqs.sh · tests/test_microvm_governed_cli.mjs · scripts/run_kernel_egress_audit.mjs</span>
        </div>
      </section>

      {/* 4. PART 1 & PART 2: CANADIAN LEGAL/CAPITAL THESIS & 7 PHYSICS/MATH DILIGENCE CORRECTIONS */}
      <section
        aria-label="Canadian Legal Thesis and Seven Physics and Math Engineering Corrections"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              PRINCIPAL-ENGINEER &amp; M&amp;A DILIGENCE LEDGER · FIRST-PRINCIPLES PHYSICS AUDIT
            </div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
              Canadian Sovereignty Thesis &amp; 7 Eliminated Physical / Mathematical Impossibilities
            </h3>
          </div>
          <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
            Consequence Law Zero: ΔC_unauthorized ≡ $0.00 CAD
          </span>
        </div>

        {/* Part 1: 4-Pillar Legal & Capital Stack */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40">
          {CANADIAN_SOVEREIGNTY_LEGAL_THESIS.map((pillar) => (
            <div key={pillar.id} className="p-4 space-y-1.5 text-xs">
              <div className="font-mono text-[10px] text-sky-700 dark:text-sky-400">
                {pillar.tag}
              </div>
              <div className="font-semibold text-slate-950 dark:text-white">{pillar.title}</div>
              <div className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {pillar.keyMetric}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                {pillar.summary}
              </p>
            </div>
          ))}
        </div>

        {/* Part 2: 7 Physically/Mathematically Impossible Claims -> Verified Corrections */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pl-6 pr-3 w-[24%]">Earlier Claim / Assumption</th>
                <th className="py-2.5 px-3 w-[38%]">Why Physically / Mathematically Impossible</th>
                <th className="py-2.5 pl-3 pr-6 w-[38%]">Verified Engineering Correction (Active)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {SEVEN_PHYSICS_MATH_CORRECTIONS.map((row) => (
                <tr key={row.id} className="align-top">
                  <td className="py-3 pl-6 pr-3 font-medium text-slate-950 dark:text-white">
                    {row.earlierClaim}
                  </td>
                  <td className="py-3 px-3 text-slate-600 dark:text-slate-400 leading-relaxed">
                    {row.physicalImpossibility}
                  </td>
                  <td className="py-3 pl-3 pr-6 text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    {row.verifiedCorrection}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
