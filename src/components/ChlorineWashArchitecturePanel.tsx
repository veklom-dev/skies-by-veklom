import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Download,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AMBIENT_AUTHORITY_INCIDENTS_2025_2026,
  buildChlorineWashSynthesisMarkdown,
  CLASSIC_CS_LINEAGE,
  evaluateEnterpriseChlorineWashSavings,
  evaluateOperationUncertaintyFence,
  FIVE_ERAS_OF_COMPUTING,
  FIVE_UNLOCKED_MARKETS,
  NINETY_DAY_BUILD_PLAN,
  runSovereignSinkAdversarialHarness,
  SEMMELWEIS_DIAGNOSIS_METRICS,
  UNIFIED_FOUR_PLANES,
  X402_HARDENING_INVARIANTS,
  X402_PRODUCTION_TRACTION_2026,
  type PlaneId,
} from '../engine/chlorineWashEngine';

function formatUsdCompact(amount: number): string {
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(2)}M`;
  }
  return `$${amount.toLocaleString()}`;
}

interface ChlorineWashArchitecturePanelProps {
  onOpenPqcSpec?: () => void;
}

export const ChlorineWashArchitecturePanel: React.FC<ChlorineWashArchitecturePanelProps> = ({
  onOpenPqcSpec,
}) => {
  const [selectedPlaneId, setSelectedPlaneId] = useState<PlaneId>('plane-4');

  const handleDownloadSynthesis = () => {
    const md = buildChlorineWashSynthesisMarkdown();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'SKIES-Chlorine-Wash-Four-Plane-Synthesis.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Operation Uncertainty Fence interactive calibration state
  const [assumedEnvelopeMmS2, setAssumedEnvelopeMmS2] = useState<number>(1200);
  const [dropoutMs, setDropoutMs] = useState<number>(154);

  // Enterprise GPU + Merkle Context Deduplication calculator state
  const [gpuCount, setGpuCount] = useState<number>(1000);
  const [pooledTargetUtilPct, setPooledTargetUtilPct] = useState<number>(35);
  const [merkleCompressionPct, setMerkleCompressionPct] = useState<number>(68);
  const [sinkSeed, setSinkSeed] = useState<number>(1847);

  const sinkReport = useMemo(() => runSovereignSinkAdversarialHarness(1000, sinkSeed), [sinkSeed]);

  const selectedPlane =
    UNIFIED_FOUR_PLANES.find((p) => p.id === selectedPlaneId) ?? UNIFIED_FOUR_PLANES[0];

  const fenceEval = useMemo(
    () =>
      evaluateOperationUncertaintyFence({
        deadbandMm: 0.8,
        assumedEnvelopeMmS2,
        trueMaxAccelMmS2: 1050,
        safetyCeilingMm: 15.0,
        dropoutMs,
      }),
    [assumedEnvelopeMmS2, dropoutMs]
  );

  const enterpriseSavings = useMemo(
    () =>
      evaluateEnterpriseChlorineWashSavings({
        gpuCount,
        blendedGpuRateUsdHr: 2.5,
        baselineUtilPct: 5,
        pooledTargetUtilPct,
        monthlyAgentCallsMillions: 100,
        rawInputTokensPerCall: 12_000,
        tokenPricePerMillionUsd: 0.68,
        merkleCompressionPct,
      }),
    [gpuCount, pooledTargetUtilPct, merkleCompressionPct]
  );

  return (
    <div className="space-y-6" data-testid="chlorine-wash-architecture-panel">
      {/* Semmelweis 1847 -> 2026 Synthesis Header & 4-KPI Evidence Strip */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="text-xs font-mono text-sky-700 dark:text-sky-400">
              The Chlorine Wash for Autonomous Computing · Unified Four-Plane Consequence-Fenced Architecture
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
              Isolating Consequence-Free Speculation from Irreversible Real-World Sinks
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Just as Ignaz Semmelweis cut Vienna First Clinic mortality from 9.0% to 1.27% in 1848 by enforcing a deterministic chlorinated-lime wash at the ward threshold, Veklom / Skies places a hardware-rooted sterilization boundary between untrusted probabilistic reasoning (Planes 1–2) and irreversible commits, payments, and actuators (Planes 3–4).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenPqcSpec && (
              <button
                type="button"
                onClick={onOpenPqcSpec}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                PQC 3-Door &amp; vChip/vGPU/vDB Spec
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadSynthesis}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Synthesis (.md)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          {SEMMELWEIS_DIAGNOSIS_METRICS.map((m) => (
            <div key={m.label} className="space-y-1">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {m.label}
              </div>
              <div className="text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {m.value}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                {m.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Four-Plane Consequence-Fenced Operating Architecture + Honest Calibration */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              Unified Four-Plane Consequence-Fenced Operating System
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Select any plane to inspect the real-world failure mode solved, 2026 proven industry counterpart, CS lineage, and honest calibration boundary.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Planes 1–2 Untrusted · Sterile Boundary · Planes 3–4 Attested
          </span>
        </div>

        {/* Plane Selector Strip */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
          {UNIFIED_FOUR_PLANES.map((plane) => {
            const active = plane.id === selectedPlane.id;
            const isAttested = plane.trustZone === 'DETERMINISTIC · CRYPTOGRAPHICALLY ATTESTED';
            return (
              <button
                key={plane.id}
                type="button"
                onClick={() => setSelectedPlaneId(plane.id)}
                className={`text-left p-3.5 rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {plane.planeTag}
                </div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1 line-clamp-2">
                  {plane.title}
                </div>
                <div
                  className={`text-[10px] font-mono mt-2 ${
                    isAttested
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : plane.id === 'x402-overlay'
                        ? 'text-sky-700 dark:text-sky-400'
                        : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {isAttested
                    ? 'Attested Fence'
                    : plane.id === 'x402-overlay'
                      ? 'Settlement Overlay'
                      : 'Consequence-Free'}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Plane Detail Inspector */}
        <div
          data-testid="chlorine-wash-plane-detail"
          className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs"
        >
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-white">{selectedPlane.planeTag}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedPlane.trustZone}</span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-700 dark:text-sky-400">
                {selectedPlane.readiness.replaceAll('_', ' ')}
              </span>
            </div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              {selectedPlane.title}
            </h4>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              {selectedPlane.summary}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <div className="font-medium text-slate-500 dark:text-slate-400">
                  Real-World Failure Mode Solved
                </div>
                <div className="text-slate-800 dark:text-slate-200 mt-0.5 leading-snug">
                  {selectedPlane.failureModeSolved}
                </div>
              </div>
              <div>
                <div className="font-medium text-slate-500 dark:text-slate-400">
                  2026 Proven Industry Counterpart
                </div>
                <div className="text-slate-800 dark:text-slate-200 mt-0.5 leading-snug">
                  {selectedPlane.proven2026Counterpart}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 lg:border-l lg:border-slate-200 lg:dark:border-slate-800 lg:pl-5 space-y-3">
            <div>
              <div className="font-semibold text-slate-900 dark:text-white">
                Honest Calibration &amp; Caveats
              </div>
              <p className="text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                {selectedPlane.honestCalibration}
              </p>
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Classic Computer Science Lineage
              </div>
              <div className="font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                {selectedPlane.csLineageAnchor}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Interactive Verification Harnesses: Operation Uncertainty Fence + Enterprise Waste Wedge */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Operation Uncertainty Fence Calibrator */}
        <section className="lg:col-span-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Operation Uncertainty Fence Calibrator
              </h3>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                U(t_drop) = 0.8 mm + 0.5 · a_env · t_drop² (True peak reversal: 1,050 mm/s²)
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setAssumedEnvelopeMmS2(1200);
                  setDropoutMs(154);
                }}
                className="px-2.5 py-1 text-[11px] font-medium rounded border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer whitespace-nowrap"
              >
                Calibrated (1,200)
              </button>
              <button
                type="button"
                onClick={() => {
                  setAssumedEnvelopeMmS2(600);
                  setDropoutMs(200);
                }}
                className="px-2.5 py-1 text-[11px] font-medium rounded border border-red-300 dark:border-red-900 text-red-800 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer whitespace-nowrap"
              >
                Under-Calibrated (600)
              </button>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span className="text-slate-600 dark:text-slate-400">
                  Assumed Acceleration Envelope (a_env)
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {assumedEnvelopeMmS2} mm/s²
                </span>
              </div>
              <input
                type="range"
                aria-label="Assumed Acceleration Envelope in mm per second squared"
                min={400}
                max={1800}
                step={50}
                value={assumedEnvelopeMmS2}
                onChange={(e) => setAssumedEnvelopeMmS2(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span className="text-slate-600 dark:text-slate-400">
                  Packet Burst Blackout Duration (t_drop)
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {dropoutMs} ms ({Math.round(dropoutMs / 16.67)} frames @ 60 Hz)
                </span>
              </div>
              <input
                type="range"
                aria-label="Packet Burst Blackout Duration in milliseconds"
                min={20}
                max={500}
                step={2}
                value={dropoutMs}
                onChange={(e) => setDropoutMs(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
            <div>
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                Predicted U(t)
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                {fenceEval.predictedUncertaintyMm} mm
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                True Worst Drift
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                {fenceEval.trueWorstCaseDriftMm} mm
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                Deterministic Freeze
              </div>
              <div className="text-sm font-semibold text-sky-700 dark:text-sky-400 mt-0.5">
                {fenceEval.freezeTriggerMs} ms
              </div>
            </div>
          </div>

          <div
            data-testid="uncertainty-fence-verdict"
            className={`rounded-md border p-3 text-xs space-y-1 ${
              fenceEval.properlyCalibrated
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                : 'border-red-300 dark:border-red-900 bg-red-50/70 dark:bg-red-950/35 text-red-900 dark:text-red-200'
            }`}
          >
            <div className="font-mono font-semibold flex items-center gap-1.5">
              {fenceEval.properlyCalibrated ? (
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {fenceEval.properlyCalibrated
                  ? 'CALIBRATED · 0 UNSAFE ACTUATION FRAMES'
                  : 'UNDER-CALIBRATED · PHYSICAL DRIFT BREACH RISK'}
              </span>
            </div>
            <p className="leading-relaxed">{fenceEval.detail}</p>
          </div>
        </section>

        {/* Right: Enterprise Cloud Waste & Merkle Context Deduplication Calculator */}
        <section className="lg:col-span-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Immediate Enterprise CFO Wedge (Cast AI 5% K8s Baseline)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Models CXL/CPU-offload GPU pooling ($2.50/hr blended) plus Plane 1 Merkle context deduplication (100M calls/mo @ $0.68/1M tokens).
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span className="text-slate-600 dark:text-slate-400">Enterprise Cluster GPUs</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {gpuCount.toLocaleString()} GPUs (5% baseline util)
                </span>
              </div>
              <input
                type="range"
                aria-label="Enterprise Cluster GPUs"
                min={100}
                max={4000}
                step={100}
                value={gpuCount}
                onChange={(e) => setGpuCount(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span className="text-slate-600 dark:text-slate-400">
                  Pooled Target Utilization (CXL + CPU Offload)
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {pooledTargetUtilPct}% ({enterpriseSavings.pooledGpusRequired} GPUs needed)
                </span>
              </div>
              <input
                type="range"
                aria-label="Pooled Target Utilization Percentage"
                min={10}
                max={65}
                step={5}
                value={pooledTargetUtilPct}
                onChange={(e) => setPooledTargetUtilPct(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span className="text-slate-600 dark:text-slate-400">
                  Merkle Context Bucket Compression
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {merkleCompressionPct}% dedup
                </span>
              </div>
              <input
                type="range"
                aria-label="Merkle Context Bucket Compression Percentage"
                min={20}
                max={96}
                step={4}
                value={merkleCompressionPct}
                onChange={(e) => setMerkleCompressionPct(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
            <div>
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                GPU Savings / Yr
              </div>
              <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                {formatUsdCompact(enterpriseSavings.gpuAnnualSavingsUsd)} ({enterpriseSavings.gpuSavingsPct}%)
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                Token Savings / Yr
              </div>
              <div className="text-sm font-semibold text-sky-700 dark:text-sky-400 mt-0.5">
                {formatUsdCompact(enterpriseSavings.tokenAnnualSavingsUsd)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                Combined Savings
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                {formatUsdCompact(enterpriseSavings.combinedAnnualSavingsUsd)}/yr
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Baseline cluster spend is <span className="font-mono font-semibold text-slate-900 dark:text-white">{formatUsdCompact(enterpriseSavings.clusterAnnualCostUsd)}/yr</span> ({formatUsdCompact(enterpriseSavings.idleWasteAnnualUsd)} idle). Pooled execution compresses hardware spend to <span className="font-mono font-semibold text-slate-900 dark:text-white">{formatUsdCompact(enterpriseSavings.pooledAnnualCostUsd)}/yr</span> while Merkle deduplication drops prompt bills from {formatUsdCompact(enterpriseSavings.rawTokenAnnualCostUsd)} to {formatUsdCompact(enterpriseSavings.dedupedTokenAnnualCostUsd)}/yr.
          </div>
        </section>
      </div>

      {/* Five Eras of Computing Trajectory */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Beyond Active Data: The Five Eras of Computing
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Active analytical data (Era 3) hits the Advice Wall. Speculative-Transactional Reality (Era 4) spins up disposable shadow universes in milliseconds so software executes safely before settling in Era 5.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 font-medium">Era</th>
                <th className="py-2 px-3 font-medium">Dominant Paradigm</th>
                <th className="py-2 px-3 font-medium">What the System Does</th>
                <th className="py-2 pl-3 font-medium">Structural Outcome / Ceiling</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {FIVE_ERAS_OF_COMPUTING.map((e) => (
                <tr
                  key={e.era}
                  className={e.highlight ? 'bg-sky-50/40 dark:bg-sky-950/20' : undefined}
                >
                  <td className="py-2.5 pr-3 font-mono whitespace-nowrap align-top">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {e.era}. {e.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{e.years}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 align-top">
                    {e.paradigm}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 align-top">
                    {e.whatItDoes}
                  </td>
                  <td className="py-2.5 pl-3 text-slate-700 dark:text-slate-300 align-top">
                    {e.ceiling}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Plane 4 Sovereign Sink 1,000-Trial Adversarial Harness + Five Trillion-Dollar Markets */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Plane 4 Sovereign Sink Adversarial Harness ({sinkReport.totalTrials.toLocaleString()} Trials)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Mixes valid epoch advances (30%), stale zombie-host writes (30%), exact retries (15%), tampered-payload replays (15%), and duplicate effects (10%).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSinkSeed((s) => s + 17)}
            data-testid="rerun-sink-harness-btn"
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Re-Run 1,000 Trials (Seed {sinkSeed})
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 py-3 border-y border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
          <div>
            <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Valid Atomic Commits</div>
            <div className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">{sinkReport.validAtomicCommits}</div>
          </div>
          <div>
            <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Stale FENCE_DENY</div>
            <div className="text-base font-semibold text-amber-700 dark:text-amber-400 mt-0.5">{sinkReport.staleFenceDenies}</div>
          </div>
          <div>
            <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Safe Idempotent Replays</div>
            <div className="text-base font-semibold text-sky-700 dark:text-sky-400 mt-0.5">{sinkReport.idempotentReplays}</div>
          </div>
          <div>
            <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Tampered / Dup Blocked</div>
            <div className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">{sinkReport.tamperedOrDuplicateConflicts}</div>
          </div>
          <div>
            <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Stale Zombie Leaks</div>
            <div className="text-base font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
              {sinkReport.staleZombieLeaks} (Epoch {sinkReport.finalHighWaterEpoch})
            </div>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <h4 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-500 dark:text-slate-400">
            Five Billion- and Trillion-Dollar Markets Unlocked by the Consequence Fence
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Market Category</th>
                  <th className="py-2 px-3 font-medium">Core Four-Plane Product</th>
                  <th className="py-2 pl-3 font-medium">Macro Market Anchor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {FIVE_UNLOCKED_MARKETS.map((m) => (
                  <tr key={m.category}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white align-top">
                      {m.category}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 align-top">
                      <div>{m.coreProduct}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{m.painSolved}</div>
                    </td>
                    <td className="py-2.5 pl-3 font-mono text-sky-700 dark:text-sky-400 align-top">
                      {m.macroAnchor}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 2025-2026 Ambient-Authority Postmortems + Hardened x402 Invariants (I1-I5) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              2025–2026 Ambient-Authority Postmortem Ledger → Sterilization Mapping
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Every headline failure stemmed from unscoped ambient access rather than model IQ—and maps directly to a deterministic Four-Plane + 3-Door Cold-Key control.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Incident</th>
                  <th className="py-2 px-3 font-medium">Root Pathogen</th>
                  <th className="py-2 pl-3 font-medium">Four-Plane + PQC 3-Door Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {AMBIENT_AUTHORITY_INCIDENTS_2025_2026.map((inc) => (
                  <tr key={inc.incident} className="align-top">
                    <td className="py-2.5 pr-3">
                      <div className="font-mono text-[10px] text-amber-700 dark:text-amber-400">{inc.date}</div>
                      <div className="font-semibold text-slate-900 dark:text-white">{inc.incident}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">{inc.rootCause}</td>
                    <td className="py-2.5 pl-3">
                      <div className="text-slate-800 dark:text-slate-200">{inc.sterilizationControl}</div>
                      <div className="font-mono text-[11px] text-sky-700 dark:text-sky-400 mt-0.5">
                        {inc.pqcDoorAndLayer}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Hardened HTTP 402 / x402 Invariants (I1–I5) &amp; Live 2026 Traction
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Closes all 49 USENIX 2026 facilitator rule violations while capturing verified machine-payment demand.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-200 dark:border-slate-800 text-xs">
            {X402_PRODUCTION_TRACTION_2026.map((t) => (
              <div key={t.label}>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.label}</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {t.value}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.note}</div>
              </div>
            ))}
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {X402_HARDENING_INVARIANTS.map((inv) => (
              <div key={inv.id} className="py-2.5 space-y-0.5">
                <div className="font-mono font-semibold text-slate-900 dark:text-white">
                  {inv.id} · {inv.name}
                </div>
                <div className="text-slate-500 dark:text-slate-400">Flaw: {inv.nakedX402Flaw}</div>
                <div className="text-emerald-800 dark:text-emerald-300">Fix: {inv.fourPlaneFix}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Classic CS Lineage + 90-Day Zero-Mock Reference Build Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Classic Computer Science Lineage (1966–2016)
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {CLASSIC_CS_LINEAGE.map((row) => (
              <div key={row.authorsYear} className="py-2.5 space-y-0.5">
                <div className="font-mono font-semibold text-slate-900 dark:text-white">
                  {row.authorsYear}
                </div>
                <div className="text-slate-600 dark:text-slate-400">{row.principle}</div>
                <div className="text-sky-700 dark:text-sky-400 font-medium">
                  Skies Mapping: {row.blueprintMapping}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            90-Day Zero-Mock Reference Build Plan
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Falsifiable end-to-end execution built strictly on mature 2026 open-source primitives—zero unbenchmarked gadgets required.
          </p>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {NINETY_DAY_BUILD_PLAN.map((phase) => (
              <div key={phase.weeks} className="py-3 space-y-1">
                <div className="flex items-center justify-between gap-2 font-mono">
                  <span className="font-semibold text-sky-700 dark:text-sky-400">{phase.weeks}</span>
                </div>
                <div className="font-semibold text-slate-900 dark:text-white">{phase.title}</div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {phase.stack}
                </div>
                <div className="text-slate-700 dark:text-slate-300 leading-snug">
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">Pass Gate: </span>
                  {phase.passCriterion}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
