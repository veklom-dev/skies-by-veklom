import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson2,
  GitCommitHorizontal,
  KeyRound,
  Link2,
  Lock,
  Server,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  buildCoupledOscalExport,
  DEFAULT_LOCKERPHYCER_VERIFICATION_INPUT,
  evaluateLockerPhycerTruthGate,
  LOCKERPHYCER_REPO_CONTRACT,
  LockerPhycerVerificationInput,
  OSCAL_FRAMEWORK_MAPPINGS,
  SKIES_OSCAL_ASSESSMENT,
  verifyOscalAssessment,
} from '../engine/oscalAssessmentEngine';
import { ExportPayload, triggerReliableExport } from '../utils/exportFile';
import { ExportPreviewModal } from './ExportPreviewModal';

interface OscalAssessmentSectionProps {
  cloudCoupling?: 'intertwined' | 'separated';
  virtualDbQueries?: number;
  virtualDbSourceMutationsBytes?: number;
  virtualDbBaselineDigest?: string;
  latestVirtualDbDigest?: string | null;
}

export function OscalAssessmentSection({
  cloudCoupling = 'intertwined',
  virtualDbQueries = 0,
  virtualDbSourceMutationsBytes = 0,
  virtualDbBaselineDigest = 'sha256:6d63f09749e29a6d',
  latestVirtualDbDigest = null,
}: OscalAssessmentSectionProps) {
  const [tamperEpoch, setTamperEpoch] = useState<number | null>(null);
  const [exportPayload, setExportPayload] = useState<ExportPayload | null>(null);
  const [lpInput, setLpInput] = useState<LockerPhycerVerificationInput>(
    DEFAULT_LOCKERPHYCER_VERIFICATION_INPUT
  );

  const ar = SKIES_OSCAL_ASSESSMENT['assessment-results'];
  const registers = ar['sovereign-registers'];
  const host = ar['live-host-attestation'];

  const verification = useMemo(
    () => verifyOscalAssessment(SKIES_OSCAL_ASSESSMENT, tamperEpoch),
    [tamperEpoch]
  );

  const lpGate = useMemo(() => evaluateLockerPhycerTruthGate(lpInput), [lpInput]);

  const handleExportVerbatim = () => {
    const payload = triggerReliableExport(
      `skies-oscal-1.1.2-${ar.uuid.slice(0, 8)}.json`,
      JSON.stringify(SKIES_OSCAL_ASSESSMENT, null, 2),
      'application/json;charset=utf-8'
    );
    setExportPayload(payload);
  };

  const handleExportCoupled = () => {
    const coupled = buildCoupledOscalExport(SKIES_OSCAL_ASSESSMENT, {
      cloudCoupling,
      virtualDbQueries,
      virtualDbSourceMutationsBytes,
      virtualDbBaselineDigest,
      latestReceiptDigest: latestVirtualDbDigest,
    });
    const payload = triggerReliableExport(
      `skies-oscal-1.1.2-coupled-cr0-${cloudCoupling === 'separated' ? '0x01' : '0x03'}.json`,
      JSON.stringify(coupled, null, 2),
      'application/json;charset=utf-8'
    );
    setExportPayload(payload);
  };

  return (
    <div className="space-y-6">
      {/* 1. OSCAL 1.1.2 Sovereign Boundary Assessment Results Package */}
      <section
        aria-label="OSCAL 1.1.2 Sovereign Boundary Assessment Results"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        {/* Top Verification Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            {verification.valid ? (
              <ShieldCheck
                className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <ShieldAlert
                className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 shrink-0"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  OSCAL {ar.metadata['oscal-version']} Assessment Results · {ar.metadata.version}
                </h2>
                <span
                  data-testid="oscal-verdict-badge"
                  className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded border ${
                    verification.valid
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                      : 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                  }`}
                >
                  {verification.verdictLabel}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                {ar.metadata.title} · UUID{' '}
                <span className="font-mono text-slate-700 dark:text-slate-300">{ar.uuid}</span> ·{' '}
                <span className="font-mono">{ar.metadata['last-modified']}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {tamperEpoch === null ? (
              <button
                type="button"
                onClick={() => setTamperEpoch(141)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap cursor-pointer"
              >
                Inject Merkle Tamper (Ep. 141)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTamperEpoch(null)}
                className="px-3 py-1.5 text-xs font-medium rounded-md bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap cursor-pointer"
              >
                Restore Verified OSCAL
              </button>
            )}
            <button
              type="button"
              onClick={handleExportVerbatim}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <FileJson2 className="w-3.5 h-3.5" aria-hidden="true" />
              Export Snapshot (.json)
            </button>
            <button
              type="button"
              onClick={handleExportCoupled}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Live Coupled OSCAL
            </button>
          </div>
        </div>

        {/* Fail-Closed Tamper Banner */}
        {!verification.valid && (
          <div
            role="alert"
            data-testid="oscal-tamper-alert"
            className="px-6 py-3 bg-red-50 dark:bg-red-950/50 border-b border-red-200 dark:border-red-900 text-xs font-mono text-red-800 dark:text-red-200 flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              OSCAL FAIL-CLOSED AT EPOCH {verification.brokenAtEpoch}: Expected prevRoot{' '}
              <strong>{verification.expectedRoot?.slice(0, 20)}…</strong>, observed{' '}
              <strong>{verification.observedRoot?.slice(0, 20)}…</strong>
            </span>
            <span>Regulatory attestation halted</span>
          </div>
        )}

        <div className="p-6 space-y-5">
          {/* Sovereign Registers + Imported Host Attestation */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Sovereign Registers (Snapshot Tip)
                </h3>
                <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                  CR3 Tip = evt-{registers.cr4EpochClock}.nextRoot
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
                <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
                  <div className="text-[10px] text-slate-500">CR0 Mode</div>
                  <div className="font-bold text-sky-700 dark:text-sky-300 mt-0.5">
                    {registers.cr0Mode} Hybrid Split
                  </div>
                </div>
                <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
                  <div className="text-[10px] text-slate-500">CR1 Write Fence</div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {registers.cr1FenceLocked ? 'LOCKED' : 'OPEN'}
                  </div>
                </div>
                <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
                  <div className="text-[10px] text-slate-500">CR4 Epoch Clock</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    Epoch {registers.cr4EpochClock}
                  </div>
                </div>
                <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
                  <div className="text-[10px] text-slate-500">Law Zero ΔC</div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                    ${registers.lawZeroConsequenceDeltaCad} CAD
                  </div>
                </div>
              </div>

              <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 truncate">
                CR3 Merkle Root:{' '}
                <span className="text-sky-700 dark:text-sky-300">{registers.cr3MerkleRoot}</span>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  Imported Host Attestation
                </h3>
                <span className="text-[10px] font-mono text-slate-500">
                  {host.platform} {host.arch} · {host.nodeVersion}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                <div>
                  Host:{' '}
                  <span className="text-slate-900 dark:text-slate-200">
                    {host.hostname} ({host.cpuCount} vCPU)
                  </span>
                </div>
                <div>
                  Load (1m):{' '}
                  <span className="text-slate-900 dark:text-slate-200">
                    {host.loadAvg1m.toFixed(2)}
                  </span>
                </div>
                <div>
                  RAM Free:{' '}
                  <span className="text-slate-900 dark:text-slate-200">
                    {host.freeMemMb} / {host.totalMemMb} MB ({host.usedMemPct}%)
                  </span>
                </div>
                <div>
                  RSS / Heap:{' '}
                  <span className="text-slate-900 dark:text-slate-200">
                    {host.processRssMb} / {host.processHeapUsedMb} MB
                  </span>
                </div>
              </div>
              <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                Recorded snapshot at <span className="font-mono">{host.measuredAtIso}</span> (uptime{' '}
                {host.uptimeSeconds}s); coupled export appends live browser CR0 &amp; VirtualDB state.
              </div>
            </div>
          </div>

          {/* 4-Jurisdiction Regulatory Control Mapping (Honest Snapshot Scope) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {OSCAL_FRAMEWORK_MAPPINGS.map((fw) => (
              <div
                key={fw.id}
                className="rounded-md border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {fw.framework}
                    </span>
                    <span className="text-[10px] font-mono font-semibold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                      SNAPSHOT MAPPED
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {fw.jurisdiction}
                  </div>
                </div>
                <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="font-mono text-[10px] text-sky-700 dark:text-sky-400 mb-0.5">
                    {fw.controlRef}
                  </div>
                  {fw.evidenceAnchor}
                </div>
              </div>
            ))}
          </div>

          {/* Merkle-DAG Lineage Table (evt-142 -> evt-141 -> evt-140) */}
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 font-mono">
                  <th className="py-2.5 px-4">Epoch / Event</th>
                  <th className="py-2.5 px-4">Type &amp; Custody</th>
                  <th className="py-2.5 px-4">Summary</th>
                  <th className="py-2.5 px-4 text-right">Merkle Link (prev → next)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {ar['merkle-dag-lineage'].map((evt) => {
                  const chk = verification.eventChecks.find((c) => c.id === evt.id);
                  return (
                    <tr
                      key={evt.id}
                      className={
                        chk?.tampered
                          ? 'bg-red-50/70 dark:bg-red-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }
                    >
                      <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Link2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                          {evt.id} · EP {evt.epoch}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">{evt.createdAt}</div>
                      </td>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {evt.eventType}
                        </div>
                        <div className="text-[10px] mt-0.5 flex items-center gap-1">
                          {evt.coldKeySigned ? (
                            <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                              <KeyRound className="w-3 h-3" aria-hidden="true" />
                              Cold Key AAL3 Signed
                            </span>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-400">
                              Autonomous eBPF Reflex
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 max-w-md">
                        {evt.summary}
                        <span className="ml-2 font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                          (ΔC=${evt.consequenceDeltaCad})
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-[11px] tabular-nums whitespace-nowrap">
                        <div
                          className={
                            chk?.tampered
                              ? 'text-red-600 dark:text-red-400 font-semibold'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          prev: {(chk?.effectivePrevRoot ?? evt.prevRoot).slice(0, 14)}…
                        </div>
                        <div className="text-sky-700 dark:text-sky-300">
                          next: {evt.nextRoot.slice(0, 14)}…
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 2. Locker Phycer Runtime Contract & Truth Boundary Gate (reprewindai-dev/lockerphycer) */}
      <section
        aria-label="Locker Phycer Runtime Contract and Truth Boundary Gate"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <Lock
              className="w-5 h-5 text-sky-600 dark:text-sky-400 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Locker Phycer Runtime Contract &amp; Truth Boundary ({LOCKERPHYCER_REPO_CONTRACT.repo})
                </h2>
                <span
                  data-testid="lockerphycer-runtime-state"
                  className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded border ${
                    lpGate.verifiedRuntimeState === 'VERIFIED'
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                      : lpGate.verifiedRuntimeState === 'FORBIDDEN_PORT_REJECTED'
                        ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                        : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300'
                  }`}
                >
                  verified_runtime_state: {lpGate.verifiedRuntimeState} ({lpGate.passedGates}/{lpGate.totalGates})
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Source commit <span className="font-mono text-slate-800 dark:text-slate-200">{LOCKERPHYCER_REPO_CONTRACT.observedCommitSha}</span>{' '}
                (<span className="font-mono">{LOCKERPHYCER_REPO_CONTRACT.observedCommitMsg}</span>). Code presence is not deployment proof: runtime state stays{' '}
                <span className="font-mono font-semibold">NOT_VERIFIED</span> until live commit SHA, canonical port{' '}
                <span className="font-mono">:8092</span> (ports <span className="font-mono">3000/8000</span> forbidden), protocol identity, Traefik route, interlink handshakes, and CI outbox acceptance agree.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 text-[11px] font-mono">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300">
              <GitCommitHorizontal className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              {LOCKERPHYCER_REPO_CONTRACT.observedCommitSha}
            </span>
            <span className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300">
              BYOS: DECOMMISSIONED
            </span>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Veklom 5-Service Responsibility Boundary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {LOCKERPHYCER_REPO_CONTRACT.serviceBoundaries.map((svc) => (
              <div
                key={svc.service}
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {svc.service}
                    </span>
                    <span className="text-[10px] font-mono text-sky-700 dark:text-sky-400">
                      :{svc.canonicalPort}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-snug">
                    {svc.ownership}
                  </p>
                </div>
                <div
                  className={`text-[10px] font-mono font-semibold pt-2 border-t border-slate-200 dark:border-slate-800 ${
                    svc.state === 'DECOMMISSIONED'
                      ? 'text-slate-500 dark:text-slate-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {svc.state}
                </div>
              </div>
            ))}
          </div>

          {/* Interactive 6-Gate Deployment Evidence Verifier & Forbidden Port Drill */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-md border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Production Verification Gate (6 Required Agreements)
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLpInput((prev) => ({ ...prev, listenerPort: 3000 }))}
                    className="px-2 py-1 text-[10px] font-mono rounded border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    Test Forbidden :3000
                  </button>
                  <button
                    type="button"
                    onClick={() => setLpInput((prev) => ({ ...prev, listenerPort: 8092 }))}
                    className="px-2 py-1 text-[10px] font-mono rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Canonical :8092
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label htmlFor="lp-sha-input" className="font-mono text-slate-600 dark:text-slate-400">
                  Attested Deployed SHA:
                </label>
                <input
                  id="lp-sha-input"
                  type="text"
                  value={lpInput.deployedCommitSha}
                  onChange={(e) =>
                    setLpInput((prev) => ({ ...prev, deployedCommitSha: e.target.value }))
                  }
                  placeholder="empty = NOT_VERIFIED (e.g. ab12f73)"
                  className="flex-1 min-w-[200px] px-2.5 py-1 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded">
                {lpGate.gates.map((g) => {
                  const toggleKey =
                    g.id === 'protocol-identity'
                      ? 'protocolIdentityVerified'
                      : g.id === 'traefik-route'
                        ? 'traefikRouteMatches8092'
                        : g.id === 'interlink-handshakes'
                          ? 'interlinkHandshakesVerified'
                          : g.id === 'ci-outbox'
                            ? 'ciAndOutboxTestsPassing'
                            : null;
                  return (
                    <div
                      key={g.id}
                      className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        {g.passed ? (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircle
                            className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 dark:text-white">{g.label}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{g.detail}</div>
                        </div>
                      </div>
                      {toggleKey && (
                        <button
                          type="button"
                          onClick={() =>
                            setLpInput((prev) => ({ ...prev, [toggleKey]: !prev[toggleKey] }))
                          }
                          className="px-2 py-1 text-[10px] font-mono rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer shrink-0"
                        >
                          {lpInput[toggleKey] ? 'Clear Proof' : 'Attach Proof'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Security & Commercial Truth Boundary (Explicitly NOT_VERIFIED) */}
            <div className="lg:col-span-5 rounded-md border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                Strict Truth Boundary (Unclaimed Until Attested)
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {LOCKERPHYCER_REPO_CONTRACT.unverifiedClaimsBoundary.map((item) => (
                  <li key={item} className="flex items-start gap-2 leading-snug">
                    <span className="font-mono text-[10px] text-amber-700 dark:text-amber-400 shrink-0 mt-0.5">
                      NOT_VERIFIED
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                <div>Local dev example (non-production):</div>
                <div className="text-sky-700 dark:text-sky-300 break-all">
                  {LOCKERPHYCER_REPO_CONTRACT.localInvocation}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {exportPayload && (
        <ExportPreviewModal payload={exportPayload} onClose={() => setExportPayload(null)} />
      )}
    </div>
  );
}
