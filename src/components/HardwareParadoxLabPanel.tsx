import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Flame,
  Gauge,
  HardDrive,
  Layers,
  Network,
  Play,
  Scale,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  ArchitecturalRevisionRecord,
  ClusterTelemetryEvidenceRow,
  CpuSqlFilterBenchmarkResult,
  StrategicDiscoveryAdvisorRecord,
  ToolchainRoleBoundary,
  VirtualDbSnapshotMode,
  VirtualStackAuditRow,
  VLinkTieringEvaluation,
  VLinkTieringMode,
  WorkloadRoutingDecision,
} from '../engine/hardwareAccelerationParadoxEngine';

interface HostHardwareSnapshot {
  cpuModel: string;
  cpuCores: number;
  totalRamMb: number;
  freeRamMb: number;
  rssMb: number;
  avx512Detected: boolean;
  avx2Detected: boolean;
  nvidiaGpuDetected: boolean;
  thpSettingOnHost: string;
  vmOvercommitOnHost: string;
}

type LabTabId = 'router' | 'stack-audit' | 'vlink-telemetry';

const WORKLOAD_PRESETS = [
  { id: 'sql_filter_100mb', label: '100 MB SQL Filter (1.72 FLOPs/B)' },
  { id: 'kmeans_roofline_avx512', label: 'K-Means 45 FLOPs/B (AVX-512)' },
  { id: 'divergent_warp_kernel', label: 'Divergent SIMT (38% Branch)' },
  { id: 'avx512_thermal_throttle_test', label: '84°C Xeon Downclock Guard' },
  { id: 'dense_tensor_gemm', label: 'Dense Tensor GEMM (MIG GPU)' },
  { id: 'cow_ram_spike_test', label: 'CoW Burst + THP 2 MB Guard' },
  { id: 'upmem_pim_gemv', label: 'INT8/4 GEMV (UPMEM PIM)' },
] as const;

const VLINK_PRESET_BUTTONS: { id: VLinkTieringMode; label: string }[] = [
  { id: 'local_dram_ipc', label: 'Local NUMA RDMA / IPC' },
  { id: 'cxlmemsim_tiering', label: 'CXLMemSim (150–260 ns + ROB)' },
  { id: 'cxlsim_fpga_expander', label: 'CXLSim FPGA (600 ns, No ROB)' },
  { id: 'writeback_saturation_fence', label: 'Write-Back Saturation (10 µs)' },
];

export const HardwareParadoxLabPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<LabTabId>('router');
  const [advisor, setAdvisor] = useState<StrategicDiscoveryAdvisorRecord | null>(null);
  const [host, setHost] = useState<HostHardwareSnapshot | null>(null);
  const [stackAudit, setStackAudit] = useState<VirtualStackAuditRow[]>([]);
  const [toolchains, setToolchains] = useState<ToolchainRoleBoundary[]>([]);
  const [clusterTelemetry, setClusterTelemetry] = useState<ClusterTelemetryEvidenceRow[]>([]);
  const [revisions, setRevisions] = useState<ArchitecturalRevisionRecord[]>([]);

  const [datasetMb, setDatasetMb] = useState<number>(32);
  const [runningBench, setRunningBench] = useState<boolean>(false);
  const [benchmark, setBenchmark] = useState<CpuSqlFilterBenchmarkResult | null>(null);

  const [activePreset, setActivePreset] = useState<string>('sql_filter_100mb');
  const [snapshotModeOverride, setSnapshotModeOverride] = useState<VirtualDbSnapshotMode>('fork_cow');
  const [thpOverride, setThpOverride] = useState<boolean>(false);
  const [routing, setRouting] = useState<WorkloadRoutingDecision | null>(null);
  const [routingBusy, setRoutingBusy] = useState<boolean>(false);

  const [activeVLinkMode, setActiveVLinkMode] = useState<VLinkTieringMode>('cxlmemsim_tiering');
  const [includeRob, setIncludeRob] = useState<boolean>(true);
  const [vlinkEval, setVlinkEval] = useState<VLinkTieringEvaluation | null>(null);
  const [vlinkBusy, setVlinkBusy] = useState<boolean>(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const resp = await fetch('/v1/hardware-paradox/status');
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();
        if (!mounted) return;
        setAdvisor(data.advisor ?? null);
        setHost(data.host ?? null);
        setRouting(data.defaultRouting ?? null);
        setStackAudit(Array.isArray(data.stackAuditMatrix) ? data.stackAuditMatrix : []);
        setToolchains(Array.isArray(data.toolchainBoundaries) ? data.toolchainBoundaries : []);
        setClusterTelemetry(Array.isArray(data.clusterTelemetry) ? data.clusterTelemetry : []);
        setRevisions(Array.isArray(data.fiveRevisions) ? data.fiveRevisions : []);
        setVlinkEval(data.defaultVLinkTiering ?? null);
      } catch (err) {
        if (mounted) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to load Active Data stack engine.');
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const runLiveBenchmark = async (sizeMb = datasetMb) => {
    setRunningBench(true);
    setErrorMsg(null);
    setDatasetMb(sizeMb);
    try {
      const resp = await fetch('/v1/hardware-paradox/benchmark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ datasetMb: sizeMb }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error ?? `HTTP ${resp.status}`);
      setBenchmark(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Benchmark failed.');
    } finally {
      setRunningBench(false);
    }
  };

  const evaluatePresetRoute = async (
    presetId: string,
    overrides?: { snapshotMode?: VirtualDbSnapshotMode; thpEnabled?: boolean }
  ) => {
    setActivePreset(presetId);
    setRoutingBusy(true);
    setErrorMsg(null);
    try {
      const payload: Record<string, unknown> = { presetId };
      if (overrides?.snapshotMode) payload.snapshotMode = overrides.snapshotMode;
      if (typeof overrides?.thpEnabled === 'boolean') payload.thpEnabled = overrides.thpEnabled;

      const resp = await fetch('/v1/hardware-paradox/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error ?? `HTTP ${resp.status}`);
      setRouting(data.decision);
      if (data.decision) {
        setSnapshotModeOverride(data.decision.snapshotMode);
        setThpOverride(!data.decision.thpCompliant);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Routing evaluation failed.');
    } finally {
      setRoutingBusy(false);
    }
  };

  const evaluateVLinkMode = async (mode: VLinkTieringMode, robFlag?: boolean) => {
    setActiveVLinkMode(mode);
    setVlinkBusy(true);
    setErrorMsg(null);
    const nextRob = typeof robFlag === 'boolean' ? robFlag : mode !== 'cxlsim_fpga_expander';
    setIncludeRob(nextRob);
    try {
      const resp = await fetch('/v1/hardware-paradox/vlink-tiering', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, includeRobEmulation: nextRob }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error ?? `HTTP ${resp.status}`);
      setVlinkEval(data.evaluation);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'V-Link tiering evaluation failed.');
    } finally {
      setVlinkBusy(false);
    }
  };

  const verdictTextTone = (verdict?: 'KEEP' | 'REVISE' | 'KILL') => {
    if (verdict === 'KEEP') return 'text-emerald-700 dark:text-emerald-300';
    if (verdict === 'KILL') return 'text-red-700 dark:text-red-300';
    return 'text-amber-700 dark:text-amber-300';
  };

  const gateTone = (status: string) => {
    if (status === 'ENABLED_512BIT' || status === 'ADMITTED' || status === 'NOMINAL_IN_SITU_IPC') {
      return 'text-emerald-700 dark:text-emerald-300';
    }
    if (status === 'BLOCKED_RAM_SPIKE_GUARD' || status === 'DRAIN_FENCE_SATURATED') {
      return 'text-red-700 dark:text-red-300';
    }
    return 'text-amber-700 dark:text-amber-300';
  };

  return (
    <section
      aria-label="Active Data Paradigm and Hardware Acceleration Paradox Lab"
      data-testid="hardware-paradox-lab-panel"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Header Band */}
      <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 bg-slate-900 text-white">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-sky-300">
              <span>{advisor?.receiptId ?? 'RCPT-1191'}</span>
              <span aria-hidden="true">·</span>
              <span>Active Data Paradigm &amp; Virtual Hardware Stack</span>
              <span aria-hidden="true">·</span>
              <span>5 Architectural Revisions Enforced</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-white">
              {advisor?.title ?? 'Active Data Paradigm & Hardware Acceleration Paradox Engine'}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {advisor?.whatWeDiscovered}
            </p>
          </div>

          <div className="border-t sm:border-t-0 sm:border-l border-slate-700 pt-3 sm:pt-0 sm:pl-5 text-left sm:text-right shrink-0">
            <div className="text-xs font-mono text-slate-400">Host DDR5 Roofline Knee</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-white">
              25 FLOPs/Byte
            </div>
            <div className="text-xs text-slate-300 font-mono tabular-nums">
              614 GB/s peak · ~370 GB/s sustained
            </div>
          </div>
        </div>

        {/* Segmented Tab Switcher */}
        <div
          role="tablist"
          aria-label="Active Data Stack Assessment Views"
          className="mt-5 inline-flex flex-wrap items-center gap-1 p-1 rounded-md bg-slate-800/90 border border-slate-700"
        >
          {(
            [
              { id: 'router', label: 'Roofline Router & CoW Guard' },
              { id: 'stack-audit', label: 'Virtual Stack Audit & Toolchains' },
              { id: 'vlink-telemetry', label: 'V-Link Tiering & Cluster Telemetry' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-6 space-y-6">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-800 dark:text-red-200"
          >
            {errorMsg}
          </div>
        )}

        {/* TAB 1: Roofline Router, CoW Memory Guard & Live Disproving Experiment */}
        {activeTab === 'router' && (
          <div className="space-y-6">
            {/* 5 Revisions Summary Strip */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
              {revisions.map((rev) => (
                <div key={rev.id} className="space-y-1">
                  <div className="text-xs font-mono text-sky-700 dark:text-sky-400">
                    Revision {rev.number}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                    {rev.title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {rev.summary}
                  </p>
                </div>
              ))}
            </div>

            {/* Interactive Roofline AVX-512 Gate & Virtual DB CoW Guard */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <Cpu className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    01. DDR5 Roofline AVX-512 Gate &amp; Virtual DB CoW Scheduler
                  </h3>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    CuPBoP / PIM / MIG Split
                  </span>
                </div>

                {/* Preset Buttons */}
                <div className="flex flex-wrap gap-2">
                  {WORKLOAD_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={routingBusy}
                      onClick={() => void evaluatePresetRoute(p.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activePreset === p.id
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-sky-500'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Live CoW Snapshot Mode & Linux THP Override Controls */}
                <div className="flex flex-wrap items-center gap-4 py-3 border-y border-slate-200 dark:border-slate-800 text-xs">
                  <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <span className="font-medium">Snapshot Mode</span>
                    <select
                      aria-label="Virtual DB Snapshot Mode"
                      value={snapshotModeOverride}
                      disabled={routingBusy}
                      onChange={(e) => {
                        const mode = e.target.value as VirtualDbSnapshotMode;
                        setSnapshotModeOverride(mode);
                        void evaluatePresetRoute(activePreset, {
                          snapshotMode: mode,
                          thpEnabled: thpOverride,
                        });
                      }}
                      className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs font-mono text-slate-900 dark:text-slate-100"
                    >
                      <option value="fork_cow">UNIX fork() CoW (50% RAM cap)</option>
                      <option value="forkless_valkey92">Valkey 9.2 Forkless (bounded RAM)</option>
                      <option value="storage_branch_neon">Neon Storage CoW Branch (~1 s)</option>
                    </select>
                  </label>

                  <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={thpOverride}
                      disabled={routingBusy}
                      onChange={(e) => {
                        const nextThp = e.target.checked;
                        setThpOverride(nextThp);
                        void evaluatePresetRoute(activePreset, {
                          snapshotMode: snapshotModeOverride,
                          thpEnabled: nextThp,
                        });
                      }}
                      className="rounded border-slate-300 dark:border-slate-600"
                    />
                    <span>Simulate Linux THP Enabled (2 MB huge pages)</span>
                  </label>
                </div>

                {routing && (
                  <div
                    data-testid="routing-decision-output"
                    className="space-y-4 text-xs"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="font-semibold text-sm text-slate-900 dark:text-white">
                        {routing.workloadName}
                      </div>
                      <div className="font-mono tabular-nums text-sky-700 dark:text-sky-300">
                        AI {routing.arithmeticIntensityFlopsPerByte} FLOPs/B · Knee {routing.rooflineKneeFlopsPerByte} FLOPs/B · {routing.assignedStation}
                      </div>
                    </div>

                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      {routing.kitchenAnalogy}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                          <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                          <span>AVX-512 Gate:</span>
                          <span className={gateTone(routing.avx512Gate)}>{routing.avx512Gate}</span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                          {routing.avx512Reason}
                        </p>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          Compiler: {routing.compilerTarget}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          Telemetry: {routing.monitoringMetric}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                          <HardDrive className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                          <span>CoW Guard:</span>
                          <span className={gateTone(routing.cowSchedulerStatus)}>
                            {routing.cowSchedulerStatus}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                          {routing.cowReason}
                        </p>
                        <div className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-400">
                          Peak RSS {routing.cowProjectedPeakRssMb} MB ({routing.cowRssAmplificationFactor}×) · Page {routing.cowPageGranularityKb} KB · THP {routing.thpCompliant ? 'never (compliant)' : 'ENABLED (512× risk)'} · overcommit {routing.vmOvercommitCompliant ? '1 (ok)' : 'non-1'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Adversarial Replay & KEEP / REVISE / KILL Rules */}
              <div className="lg:col-span-5 lg:border-l border-slate-200 dark:border-slate-800 lg:pl-6 space-y-4">
                <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <Scale className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  02. Adversarial Replay &amp; Decision Rule
                </h3>

                <div className="space-y-1 text-xs pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Strongest Objection to Hybrid Split
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {advisor?.adversarialReplayObjection}
                  </p>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <strong className="text-emerald-700 dark:text-emerald-300">KEEP: </strong>
                      <span className="text-slate-700 dark:text-slate-300">{advisor?.decisionRule.keep}</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <strong className="text-amber-700 dark:text-amber-300">REVISE: </strong>
                      <span className="text-slate-700 dark:text-slate-300">{advisor?.decisionRule.revise}</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <strong className="text-red-700 dark:text-red-300">KILL: </strong>
                      <span className="text-slate-700 dark:text-slate-300">{advisor?.decisionRule.kill}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Live Cheapest Disproving Experiment */}
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <Gauge className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      03. Live Cheapest Disproving Experiment (Node.js Columnar Scan)
                    </h3>
                    {benchmark && (
                      <span
                        data-testid="paradox-verdict-badge"
                        className={`text-xs font-mono font-bold ${verdictTextTone(
                          benchmark.decision.verdict
                        )}`}
                      >
                        VERDICT: {benchmark.decision.verdict}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {advisor?.cheapestDisprovingExperiment}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {[16, 50, 100].map((mb) => (
                    <button
                      key={mb}
                      type="button"
                      disabled={runningBench}
                      onClick={() => void runLiveBenchmark(mb)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
                        mb === 100
                          ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-500'
                          : 'bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-sky-500'
                      }`}
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                      {runningBench && datasetMb === mb ? `Running ${mb} MB…` : `Run ${mb} MB SQL Filter`}
                    </button>
                  ))}
                </div>
              </div>

              {host && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  <span>Host CPU: {host.cpuModel} ({host.cpuCores} cores)</span>
                  <span aria-hidden="true">·</span>
                  <span>RAM Free: {Math.round(host.freeRamMb).toLocaleString()} / {Math.round(host.totalRamMb).toLocaleString()} MB</span>
                  <span aria-hidden="true">·</span>
                  <span>AVX-512: {host.avx512Detected ? 'Present' : 'Absent (AVX2/Scalar)'}</span>
                  <span aria-hidden="true">·</span>
                  <span>Host THP: {host.thpSettingOnHost}</span>
                  <span aria-hidden="true">·</span>
                  <span>vm.overcommit_memory: {host.vmOvercommitOnHost}</span>
                </div>
              )}

              {benchmark ? (
                <div className="space-y-3" data-testid="paradox-benchmark-results">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-3 border-y border-slate-200 dark:border-slate-800 font-mono tabular-nums text-xs">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Scalar Row Filter</div>
                      <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {benchmark.scalarMs} ms
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {benchmark.scalarThroughputMbPerSec.toLocaleString()} MB/s
                      </div>
                    </div>
                    <div>
                      <div className="text-emerald-700 dark:text-emerald-300">8-Wide Columnar Scan</div>
                      <div className="text-base font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                        {benchmark.vectorizedMs} ms ({benchmark.speedupFactor}×)
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {benchmark.vectorizedThroughputMbPerSec.toLocaleString()} MB/s
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">PCIe Gen4 Offload Floor</div>
                      <div className="text-base font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                        {benchmark.estimatedGpuOffloadTotalMs} ms
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        CPU/GPU {benchmark.decision.cpuToGpuLatencyRatioPct}% (&lt;50% KEEP)
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Correctness &amp; RSS Delta</div>
                      <div className="text-base font-bold text-sky-700 dark:text-sky-300 mt-0.5">
                        {benchmark.matchedRowsVectorized.toLocaleString()} rows
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        Bit-identical: {String(benchmark.resultsBitIdentical)} · +{benchmark.rssDeltaMb} MB
                      </div>
                    </div>
                  </div>

                  <div className="text-xs space-y-1">
                    <div className={`font-semibold flex items-center gap-1.5 ${verdictTextTone(benchmark.decision.verdict)}`}>
                      {benchmark.decision.verdict === 'KEEP' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : benchmark.decision.verdict === 'KILL' ? (
                        <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        Decision: {benchmark.decision.verdict} — {benchmark.decision.recommendedAction}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{benchmark.decision.reasons.join(' ')}</p>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">
                      Receipt SHA-256: {benchmark.receiptSha256} · {benchmark.datasetMb} MB ({benchmark.rowCount.toLocaleString()} rows) · {benchmark.gpuModelNote}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Click <strong>Run 100 MB SQL Filter</strong> (or 16 MB / 50 MB) to allocate a real columnar dataset in Node.js memory, compare scalar vs. 8-wide branchless columnar scanning, and evaluate the KEEP / REVISE / KILL rule live.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Virtual Hardware Stack Mapping & Compiler vs. Simulator Boundaries */}
        {activeTab === 'stack-audit' && (
          <div className="space-y-6" data-testid="virtual-stack-audit-tab">
            <div className="space-y-2">
              <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Layers className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Virtual Hardware Stack Mapping: Verified Equivalents &amp; Adopted Revisions
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-4xl leading-relaxed">
                Separates verified copy-on-write state mechanics from silicon protocol state machines (CXL/UCIe vLSM) and functional simulators (PantheonSim, GPEmu) so Veklom never overpromises hardware parity on host CPUs.
              </p>

              <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800 pt-2">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-semibold">Stack Layer</th>
                      <th className="py-2.5 pr-4 font-semibold">Closest Verified Research / Industry Equivalent</th>
                      <th className="py-2.5 pr-4 font-semibold">Physical Constraints &amp; Gaps</th>
                      <th className="py-2.5 font-semibold">Adopted Veklom Revision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {stackAudit.map((row) => (
                      <tr key={row.layer} className="align-top">
                        <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          <div>{row.layer}</div>
                          <div className="text-[11px] font-mono font-normal text-sky-700 dark:text-sky-400 mt-0.5">
                            {row.alignmentGrade}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-slate-700 dark:text-slate-300 leading-relaxed">
                          {row.verifiedEquivalent}
                        </td>
                        <td className="py-3 pr-4 text-slate-600 dark:text-slate-400 leading-relaxed">
                          {row.physicalConstraints}
                        </td>
                        <td className="py-3 text-slate-800 dark:text-slate-200 leading-relaxed">
                          {row.adoptedRevision}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Compiler Toolchains vs Functional Simulators */}
            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Production Compilers vs. CI/CD &amp; Scheduling Simulators
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-semibold">Toolchain</th>
                      <th className="py-2.5 pr-4 font-semibold">Approved Role</th>
                      <th className="py-2.5 pr-4 font-semibold">Prohibited Claim / Use</th>
                      <th className="py-2.5 pr-4 font-semibold whitespace-nowrap">AVX-512 / Coalescing</th>
                      <th className="py-2.5 font-semibold">Verified Benchmark Evidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {toolchains.map((tc) => (
                      <tr key={tc.tool} className="align-top">
                        <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          <div>{tc.tool}</div>
                          <div className="text-[11px] font-mono font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                            {tc.category}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-slate-700 dark:text-slate-300 leading-relaxed">
                          {tc.allowedUse}
                        </td>
                        <td className="py-3 pr-4 text-amber-800 dark:text-amber-300 leading-relaxed">
                          {tc.prohibitedUse}
                        </td>
                        <td className="py-3 pr-4 font-mono tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                          AVX-512: {tc.avx512Supported ? 'Gated' : 'No'} · HW Coalesce: {tc.hardwareMemoryCoalescing ? 'Yes' : 'No'}
                        </td>
                        <td className="py-3 text-slate-600 dark:text-slate-400 leading-relaxed">
                          {tc.verifiedBenchmarkNote}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Veklom V-Link Memory-Tiering & ECA Plane + Cluster Telemetry */}
        {activeTab === 'vlink-telemetry' && (
          <div className="space-y-6" data-testid="vlink-telemetry-tab">
            {/* Interactive Veklom V-Link Software Memory-Tiering Simulator */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <Network className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  Veklom V-Link Software Memory-Tiering &amp; Starburst ECA Plane (No Software vLSM Claim)
                </h3>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  CXLMemSim / ROB / 10 µs Drain Fence
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {VLINK_PRESET_BUTTONS.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    disabled={vlinkBusy}
                    onClick={() => void evaluateVLinkMode(btn.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeVLinkMode === btn.id
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600'
                        : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-sky-500'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}

                <label className="ml-auto inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeRob}
                    disabled={vlinkBusy}
                    onChange={(e) => void evaluateVLinkMode(activeVLinkMode, e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600"
                  />
                  <span>Include ROB Emulation (prevents +30% latency overestimate)</span>
                </label>
              </div>

              {vlinkEval && (
                <div
                  data-testid="vlink-tiering-output"
                  className="py-4 border-y border-slate-200 dark:border-slate-800 space-y-3 text-xs"
                >
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 font-mono tabular-nums">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Modeled Access Latency</div>
                      <div className={`text-base font-bold mt-0.5 ${gateTone(vlinkEval.verdict)}`}>
                        {vlinkEval.estimatedAccessLatencyNs.toLocaleString()} ns
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">{vlinkEval.verdict}</div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Write-Back Drain Fence</div>
                      <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {vlinkEval.writebackFenceActive ? 'ACTIVE (10 µs)' : 'Nominal'}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        Floor: {vlinkEval.writebackFenceFloorNs.toLocaleString()} ns
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">ROB Accuracy Penalty</div>
                      <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        +{vlinkEval.robOmissionOverestimationPct}%
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        ROB: {vlinkEval.robEmulationIncluded ? 'Included' : 'Omitted'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Starburst ECA Transitions</div>
                      <div className="text-base font-bold text-sky-700 dark:text-sky-300 mt-0.5">
                        {vlinkEval.ecaEventsPerSec.toLocaleString()} /s
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {vlinkEval.activeEcaTransitionTables.join(' · ')}
                      </div>
                    </div>
                  </div>

                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {vlinkEval.guidance}
                  </p>
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Silicon Boundary: {vlinkEval.siliconVlsmBoundaryNote}
                  </p>
                </div>
              )}
            </div>

            {/* Deconstructing the Hardware Acceleration Paradox: Published Cluster Telemetry */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Published Cluster Telemetry &amp; Physical Near-Data Benchmarks
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Verified production cluster traces confirm severe GPU underutilization alongside coarse NVML metric distortion (97%–99% coarse utilization hiding ~40% actual SM activity), justifying MIG isolation, Tally/ElastiCo scheduling, and physical UPMEM PIM / SNIA CSD pairing.
              </p>

              <div className="overflow-x-auto pt-2">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-semibold">Published Source</th>
                      <th className="py-2.5 pr-4 font-semibold">Metric</th>
                      <th className="py-2.5 pr-4 font-semibold text-right whitespace-nowrap">Measured Value</th>
                      <th className="py-2.5 font-semibold">Architectural Implication</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {clusterTelemetry.map((row) => (
                      <tr key={row.source} className="align-top">
                        <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">
                          <div>{row.source}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{row.scope}</div>
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-slate-700 dark:text-slate-300">
                          {row.reportedMetric}
                        </td>
                        <td className="py-2.5 pr-4 font-mono tabular-nums font-semibold text-right whitespace-nowrap text-sky-700 dark:text-sky-300">
                          {row.measuredValue}
                        </td>
                        <td className="py-2.5 text-slate-600 dark:text-slate-400 leading-relaxed">
                          {row.engineeringImplication}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
