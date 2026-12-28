import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Scale,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  buildSecAuditReportMarkdown,
  COMMIT_GATE_EPSILON,
  CommitGateInputs,
  computePhysicalBounds,
  CONSOLIDATED_RECOMMENDATIONS,
  DEFAULT_COMMIT_GATE_INPUTS,
  evaluateCommitGate,
  FEASIBILITY_AUDIT_MATRIX,
  SIZE_AUDIT_VECTOR,
  SOVEREIGN_SDK_PACKAGES,
  THREE_BUCKET_RING,
  TWO_BRAIN_ARCHITECTURE,
  VCHIP_REGISTERS,
} from '../engine/secAuditEngine';
import {
  computeSingleCoreEvaporationBounds,
  FIVE_TECHNICAL_LANDMINES,
  ML_DSA_PARAMETER_SETS,
  TOKEN_58B_LAYOUT,
} from '../engine/dueDiligenceEngine';

type ArchitectureSubTab = 'core' | 'sdk-training' | 'size-vector' | 'landmines-crypto';

export function SecAuditView() {
  const [gateInputs, setGateInputs] = useState<CommitGateInputs>(DEFAULT_COMMIT_GATE_INPUTS);
  const [activeSubTab, setActiveSubTab] = useState<ArchitectureSubTab>('landmines-crypto');

  const gateResult = useMemo(() => evaluateCommitGate(gateInputs), [gateInputs]);
  const bounds = useMemo(() => computePhysicalBounds(), []);
  const diligenceBounds = useMemo(() => computeSingleCoreEvaporationBounds(), []);

  const handleDownloadAudit = () => {
    const md = buildSecAuditReportMarkdown();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'VEKLOM-SECv2-Blueprint-and-Feasibility-Audit.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const verdictStyle = (verdict: string) => {
    switch (verdict) {
      case 'High (with tuning)':
        return 'text-emerald-700 dark:text-emerald-400';
      case 'Conditional':
      case 'Mixed':
      case 'Partial':
        return 'text-amber-700 dark:text-amber-400';
      default:
        return 'text-red-600 dark:text-red-400';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-white">LAW ZERO</span>
              <span aria-hidden="true">·</span>
              <span>SEC v2 OPERATIONAL BLUEPRINT</span>
              <span aria-hidden="true">·</span>
              <span>FIRST-PRINCIPLES FEASIBILITY AUDIT</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white mt-2">
              Sovereign Execution Core (SEC v2) &amp; Engineering Hardening Audit
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              Pairs the Two-Brain Sovereign Architecture, Three-Bucket Memory Ring, and 5-Predicate Mathematical Commit Gate with an unsparing first-principles physical &amp; cryptographic audit — replacing theoretical bounds with defensible production engineering.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadAudit}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Hardened Spec (.md)
          </button>
        </div>

        {/* 4 Key Audited Bounds Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-3.5">
            <div className="font-sans text-slate-500 dark:text-slate-400">Unauthorized Liability</div>
            <div className="text-base font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
              ΔC ≡ $0.00
            </div>
            <div className="font-sans text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              15.1 µs key-slot crypto-shredding
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-3.5">
            <div className="font-sans text-slate-500 dark:text-slate-400">Single-Core 40 µs / 112 MiB</div>
            <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              {diligenceBounds.maxMibAt40Us} MiB · {diligenceBounds.zeroFill112MibMs} ms
            </div>
            <div className="font-sans text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              30 GB/s cap ({diligenceBounds.slowdownVs04Ms}× vs 0.04 ms) → 2-tier teardown
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-3.5">
            <div className="font-sans text-slate-500 dark:text-slate-400">515-Token 8B FP16 KV</div>
            <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              {bounds.llama8bFp16KvMib} MiB ({bounds.bitsPerTokenIn58B} b/tok)
            </div>
            <div className="font-sans text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              58 B = 32B SHA-256 + 26B lineage descriptor
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-3.5">
            <div className="font-sans text-slate-500 dark:text-slate-400">9P2000.L vs. Hybrid Silicon</div>
            <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              {diligenceBounds.ninePRoundTripBytes} B ({diligenceBounds.ninePActualRatio}×) · H100 1,099×
            </div>
            <div className="font-sans text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              virtio-vsock + CBOR · Retired SW-GPU
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Mathematical Commit Gate & OPERATION UNCERTAINTY FENCE */}
      <section
        aria-label="Interactive Mathematical Commit Gate Simulator"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-sky-700 dark:text-sky-400 mt-1 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Interactive Mathematical Commit Gate &amp; OPERATION UNCERTAINTY FENCE
              </h3>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-400 mt-1">
                Commit ⇔ (lineage intact) ∧ (schema valid) ∧ (verifier passes) ∧ (authority valid) ∧ (drift ≤ 1e-6) ∧ (fresh anchor)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setGateInputs(DEFAULT_COMMIT_GATE_INPUTS)}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Reset Valid Commit
            </button>
            <button
              type="button"
              onClick={() =>
                setGateInputs({
                  ...DEFAULT_COMMIT_GATE_INPUTS,
                  packetLossPct: 30,
                  staleFrames: 5,
                })
              }
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
            >
              Simulate 30% Loss (42.7 mm Spike)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-5">
          {/* Controls */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { key: 'lineageIntact' as const, label: '1. Lineage Intact (CR4 & FIPS 204 ML-DSA)' },
                { key: 'schemaValid' as const, label: '2. Schema Valid (RFC 8785 JCS / CBOR)' },
                { key: 'verifierPasses' as const, label: '3. Deterministic Verifier PASS' },
                { key: 'authorityValid' as const, label: '4. Cold Key Capability Lease Valid' },
              ].map((item) => {
                const checked = gateInputs[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={checked}
                    onClick={() =>
                      setGateInputs((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                    }
                    className={`text-left px-3.5 py-2.5 rounded-md border text-xs font-medium transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      checked
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                        : 'border-red-300 dark:border-red-900 bg-red-50/60 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="font-mono font-semibold shrink-0">
                      {checked ? 'PASS' : 'FAIL'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">5. Drift (×10⁻⁷)</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      gateResult.driftWithinEpsilon
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {(gateInputs.driftValue / 1e-7).toFixed(1)}e-7
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={25}
                  step={1}
                  value={Math.round(gateInputs.driftValue / 1e-7)}
                  onChange={(e) =>
                    setGateInputs((prev) => ({
                      ...prev,
                      driftValue: Number(e.target.value) * 1e-7,
                    }))
                  }
                  className="w-full accent-sky-600 cursor-pointer"
                />
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Bound ε = {COMMIT_GATE_EPSILON.toExponential(0)}
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Stale Frames</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {gateInputs.staleFrames}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={1}
                  value={gateInputs.staleFrames}
                  onChange={(e) =>
                    setGateInputs((prev) => ({ ...prev, staleFrames: Number(e.target.value) }))
                  }
                  className="w-full accent-sky-600 cursor-pointer"
                />
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Lockout at ≥ 3 frames
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Packet Loss</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {gateInputs.packetLossPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={35}
                  step={1}
                  value={gateInputs.packetLossPct}
                  onChange={(e) =>
                    setGateInputs((prev) => ({ ...prev, packetLossPct: Number(e.target.value) }))
                  }
                  className="w-full accent-sky-600 cursor-pointer"
                />
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Fence trips at ≥ 15%
                </div>
              </label>
            </div>
          </div>

          {/* Live Gate Outcome */}
          <div
            className={`lg:col-span-5 rounded-md border p-5 flex flex-col justify-between gap-4 ${
              gateResult.outcome === 'COMMIT'
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/25'
                : 'border-red-300 dark:border-red-900 bg-red-50/50 dark:bg-red-950/30'
            }`}
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-mono font-semibold">
                {gateResult.outcome === 'COMMIT' ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    <span className="text-emerald-800 dark:text-emerald-300">
                      OUTCOME: COMMIT TO MERKLE DAG
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                    <span className="text-red-700 dark:text-red-300">
                      OUTCOME: OutcomeUnknown · BUCKET B EVAPORATED
                    </span>
                  </>
                )}
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 mt-2.5 leading-relaxed">
                {gateResult.explanation}
              </p>

              {gateResult.failedPredicates.length > 0 && (
                <ul className="mt-3 space-y-1 text-xs font-mono text-red-700 dark:text-red-300">
                  {gateResult.failedPredicates.map((fp) => (
                    <li key={fp}>× {fp}</li>
                  ))}
                </ul>
              )}
            </div>

            <dl className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
              <div>
                <dt className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                  Cost Leakage
                </dt>
                <dd className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                  ${gateResult.unauthorizedCostUsd.toFixed(2)}
                </dd>
              </div>
              <div>
                <dt className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                  Evaporation
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {gateResult.evaporationUs > 0 ? `${gateResult.evaporationUs} µs` : 'Committed'}
                </dd>
              </div>
              <div>
                <dt className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                  State Root S_k
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                  {gateResult.nextStateRoot.slice(0, 10)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* First-Principles Technical Feasibility Audit Matrix */}
      <section
        aria-label="First-Principles Technical Feasibility Audit"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Scale className="w-4 h-4 text-slate-700 dark:text-slate-300 mt-1 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                First-Principles Technical Feasibility Audit &amp; Hardened Production Remediations
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Every proposed mechanism mapped against hardware bandwidth, information theory, DDR5 interposer threats (TEE.fail &amp; DDRop), and SIMD lane bounds.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            6 Audited Subsystems · 5 Production Modifications
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/60">
                <th className="py-3 pl-6 pr-3">Subsystem</th>
                <th className="py-3 px-3">Verdict</th>
                <th className="py-3 px-3">Physical / Mathematical Bound</th>
                <th className="py-3 px-3">Real-World Equivalent</th>
                <th className="py-3 pl-3 pr-6 text-slate-900 dark:text-white">
                  Veklom Hardened Remediation
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {FEASIBILITY_AUDIT_MATRIX.map((row) => (
                <tr key={row.id} className="align-top hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="py-3.5 pl-6 pr-3">
                    <div className="font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {row.subsystem}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-[180px]">
                      {row.proposedMechanism}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <div className={`font-mono font-semibold ${verdictStyle(row.verdict)}`}>
                      {row.verdict}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-slate-700 dark:text-slate-300 leading-relaxed max-w-[240px]">
                    {row.mathematicalBound}
                  </td>
                  <td className="py-3.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 max-w-[180px]">
                    {row.realWorldEquivalent}
                  </td>
                  <td className="py-3.5 pl-3 pr-6 text-slate-800 dark:text-slate-200 leading-relaxed max-w-[300px]">
                    {row.hardenedRemediation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 5 Consolidated Architectural Recommendations */}
        <div className="p-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white mb-4">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            Consolidated Production Modifications (Mandatory Engineering Baselines)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            {CONSOLIDATED_RECOMMENDATIONS.map((rec) => (
              <div
                key={rec.number}
                className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-md p-4 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="text-xs font-mono text-sky-700 dark:text-sky-400">
                    MOD {rec.number}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1 leading-snug">
                    {rec.title}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                    {rec.productionSpec}
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-amber-800 dark:text-amber-400 leading-snug">
                  <span className="font-medium">Supersedes:</span> {rec.supersedes}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SEC v2 Deep Architecture Explorer (Segmented Tabs) */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              SEC v2 Operational Architecture Specification
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Two-Brain Taxonomy, CR0–CR4 Registers, Three-Bucket Ring, Sovereign SDK, Hybrid Training, and 8-Dimension Size Vector.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {[
              { id: 'landmines-crypto' as const, label: '5 Landmines, token58B & FIPS 204' },
              { id: 'core' as const, label: 'Two-Brain, CR0–CR4 & 3-Buckets' },
              { id: 'sdk-training' as const, label: 'Sovereign SDK & Training' },
              { id: 'size-vector' as const, label: '8-Dimension Size Audit S(X)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeSubTab === tab.id}
                onClick={() => setActiveSubTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeSubTab === tab.id
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-600 dark:bg-sky-600 dark:text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {activeSubTab === 'landmines-crypto' && (
          <div className="p-6 space-y-6">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Five Deal-Killing SEC v2 Claims Scrubbed &amp; Re-Engineered for M&amp;A Technical Diligence
                </div>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Credibility Is Binary · Every Claim Benchmarked to First Principles
                </span>
              </div>
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-4">Landmine</th>
                      <th className="py-2.5 px-4">Scrubbed Claim</th>
                      <th className="py-2.5 px-4">First-Principles Reality</th>
                      <th className="py-2.5 px-4 text-slate-900 dark:text-white">Hardened Engineering Fix</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {FIVE_TECHNICAL_LANDMINES.map((item) => (
                      <tr key={item.id} className="align-top hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                        <td className="py-3 px-4 max-w-[180px]">
                          <div className="font-mono text-[11px] text-sky-700 dark:text-sky-400">
                            AUDIT {item.number}
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                            {item.claimTitle}
                          </div>
                          <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                            {item.auditedStandard}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-red-700 dark:text-red-400 leading-relaxed max-w-[220px]">
                          {item.indefensibleClaim}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400 leading-relaxed max-w-[270px]">
                          {item.firstPrinciplesReality}
                        </td>
                        <td className="py-3 px-4 text-slate-800 dark:text-slate-200 leading-relaxed max-w-[290px]">
                          {item.hardenedFix}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* token58B exact byte layout */}
              <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    Hardened token58B Descriptor Layout
                  </span>
                  <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {diligenceBounds.token58BTotalBytes} Bytes Fixed
                  </span>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {TOKEN_58B_LAYOUT.map((f) => (
                      <tr key={f.field}>
                        <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                          {f.field}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold tabular-nums text-sky-700 dark:text-sky-400 whitespace-nowrap">
                          {f.bytes} B
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                          {f.purpose}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* FIPS 204 ML-DSA Precision Table */}
              <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    FIPS 204 ML-DSA Reality (Alg 7 Rejection Sampling vs. Alg 8 Verify)
                  </span>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    32B Canonical Seed · NIST ACVP KATs
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2 px-4">Variant</th>
                        <th className="py-2 px-3 text-right">Sig Size</th>
                        <th className="py-2 px-3 text-right">Avg Retries</th>
                        <th className="py-2 px-3">AVX2 Sign / Verify</th>
                        <th className="py-2 px-4">Compliance Role</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {ML_DSA_PARAMETER_SETS.map((m) => (
                        <tr key={m.variant} className="align-top">
                          <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {m.variant}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-800 dark:text-amber-400 whitespace-nowrap">
                            {m.sigBytes.toLocaleString()} B
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {m.avgRejectionIterations}×
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {m.signLatencyAvx2Us} / {m.verifyLatencyAvx2Us}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                            {m.complianceGuidance}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === 'core' && (
          <div className="p-6 space-y-6">
            {/* Two-Brain */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {TWO_BRAIN_ARCHITECTURE.map((brain) => (
                <div
                  key={brain.tier}
                  className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {brain.tier}
                    </span>
                    <span className="text-xs font-mono text-sky-700 dark:text-sky-400">
                      {brain.cadence}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-600 dark:text-slate-400">
                    {brain.runtime}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                    {brain.authority}
                  </p>
                </div>
              ))}
            </div>

            {/* Three-Bucket Ring */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {THREE_BUCKET_RING.map((bucket) => (
                <div
                  key={bucket.id}
                  className="border border-slate-200 dark:border-slate-800 rounded-md p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-mono text-sky-700 dark:text-sky-400">
                      {bucket.label}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                      {bucket.name}
                    </div>
                    <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                      {bucket.invariant}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                      {bucket.behavior}
                    </p>
                  </div>
                  <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                    {bucket.auditNote}
                  </div>
                </div>
              ))}
            </div>

            {/* CR0-CR4 Control Registers */}
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Register</th>
                    <th className="py-2.5 px-4">Designation</th>
                    <th className="py-2.5 px-4">Operational Role</th>
                    <th className="py-2.5 px-4">Hardware Scope Clarification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {VCHIP_REGISTERS.map((reg) => (
                    <tr key={reg.register}>
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {reg.register}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {reg.designation}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{reg.role}</td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {reg.scopeNote}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSubTab === 'sdk-training' && (
          <div className="p-6 space-y-6">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white mb-3">
                Sovereign SDK Pipeline (5 Zero-Dependency Packages · Write-Side Custody)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {SOVEREIGN_SDK_PACKAGES.map((pkg) => (
                  <div
                    key={pkg.name}
                    className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-3.5"
                  >
                    <div className="text-[11px] font-mono text-sky-700 dark:text-sky-400">
                      {pkg.stage}
                    </div>
                    <div className="text-xs font-mono font-semibold text-slate-900 dark:text-white mt-1">
                      {pkg.name}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                      {pkg.role}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border border-slate-200 dark:border-slate-800 rounded-md p-4">
                <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                  20% VERIFIED ANCHOR CORPUS
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  Machine-Verifiable Golden Set
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  200–2,000 primary records per domain (FIPS 204, ISO 20022, SEC XBRL, OpenAPI, RFC 8785 JCS / RFC 8949 CBOR) content-addressed by SHA-256 with deterministic verification programs.
                </p>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-md p-4">
                <div className="text-xs font-mono text-sky-700 dark:text-sky-400">
                  80% EXECUTION-VERIFIED SYNTHETIC
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  Micro-LoRA (~20 MB, &lt;5 ms Swap)
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Base weights stay frozen (Δθ ≡ 0). Isolated microVMs verify synthetic trajectories via compilers and ledgers; boltzmann-mapreduce deduplicates overlapping evidence_ids to kill echo-chamber hallucinations.
                </p>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-md p-4">
                <div className="text-xs font-mono text-amber-700 dark:text-amber-400">
                  BRAINSTEM PLASTICITY &amp; WIRE BUDGET
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  120-Node Hebbian Lattice &amp; 23 B Wire Deltas
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Local spring-stiffness adaptation without backpropagation. Packed INT16 wire-deltas cut 1,029 B JSON (2.55 ms) to 23 B (0.28 ms, 44.7× reduction) over Channel 100000.
                </p>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === 'size-vector' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                  <th className="py-3 pl-6 pr-3">Symbol</th>
                  <th className="py-3 px-3">Dimension</th>
                  <th className="py-3 px-3">Definition</th>
                  <th className="py-3 px-3">Centralized Cloud Lock-In</th>
                  <th className="py-3 pl-3 pr-6 text-slate-900 dark:text-white">
                    Veklom Sovereign Control
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {SIZE_AUDIT_VECTOR.map((dim) => (
                  <tr key={dim.symbol}>
                    <td className="py-3 pl-6 pr-3 font-mono font-semibold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                      {dim.symbol}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {dim.name}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-400">{dim.definition}</td>
                    <td className="py-3 px-3 text-amber-800 dark:text-amber-400">
                      {dim.cloudExposure}
                    </td>
                    <td className="py-3 pl-3 pr-6 font-medium text-emerald-800 dark:text-emerald-300">
                      {dim.veklomControl}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Physical Interposer Warning Footnote */}
      <div className="border border-amber-200 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/25 rounded-lg px-5 py-3.5 flex items-start gap-3 text-xs text-amber-950 dark:text-amber-200">
        <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 mt-0.5 shrink-0" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="font-semibold">Hardware Trust Boundary Notice (TEE.fail &amp; DDRop):</strong>{' '}
          Sub-$1,000 DDR5 RDIMM bus interposers can forge single-node CPU/GPU TEE attestation quotes when an adversary holds physical server access. Veklom therefore treats local-first customer custody, MPC-split root keys, epoch-rotating ephemeral keys, and Cold Key human authority as mandatory layers above hardware enclaves.
        </p>
      </div>
    </div>
  );
}
