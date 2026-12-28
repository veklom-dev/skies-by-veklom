import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  Database,
  KeyRound,
  Layers,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  ClaimedClientIdentity,
  ClientEntrySurfaceId,
  ClientEntrySurfaceSpec,
  ClosedLoopRailDecision,
  SimulationQuarantinePolicy,
  SkiesZtaMappingRow,
  ThreeLayerDispatchResult,
} from '../engine/skiesClientRuntimeEngine';

type ZtaFrameworkTab = 'zta' | 'acs' | 'rig' | 'sp1800';

export const SkiesClientRuntimePanel: React.FC = () => {
  const [surfaces, setSurfaces] = useState<ClientEntrySurfaceSpec[]>([]);
  const [quarantine, setQuarantine] = useState<SimulationQuarantinePolicy[]>([]);
  const [crosswalk, setCrosswalk] = useState<SkiesZtaMappingRow[]>([]);
  const [ztaTab, setZtaTab] = useState<ZtaFrameworkTab>('zta');

  // Claimable CLI & SDK state
  const [callerType, setCallerType] = useState<'human_operator' | 'ai_agent' | 'oci_workload'>('ai_agent');
  const [subjectId, setSubjectId] = useState('skies-agent-01@veklom.ca');
  const [sovereignZone, setSovereignZone] = useState('ca-yul-02');
  const [claimResult, setClaimResult] = useState<{
    ok: boolean;
    claim?: ClaimedClientIdentity;
    message?: string;
  } | null>(null);

  // Closed-Loop Telemetry Rail & 3-Layer Dispatch state
  const [surface, setSurface] = useState<ClientEntrySurfaceId>('mcp_server');
  const [operation, setOperation] = useState<'sql_query' | 'agent_tool_call' | 'tensor_inference' | 'cold_scan'>('sql_query');
  const [cowFaults, setCowFaults] = useState(950);
  const [wbSaturation, setWbSaturation] = useState(24);
  const [dcgmSmActive, setDcgmSmActive] = useState(38);
  const [aiFlops, setAiFlops] = useState(4.2);
  const [divergencePct, setDivergencePct] = useState(22);
  const [unmaskedPii, setUnmaskedPii] = useState(false);
  const [requestedEngine, setRequestedEngine] = useState<'Auto' | 'PantheonSim' | 'GPEmu'>('Auto');
  const [dispatchResult, setDispatchResult] = useState<ThreeLayerDispatchResult | null>(null);
  const [closedLoopOnly, setClosedLoopOnly] = useState<ClosedLoopRailDecision | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/v1/skies/client-runtime/status');
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        setSurfaces(data.entrySurfaces ?? []);
        setQuarantine(data.simulationQuarantine ?? []);
        setCrosswalk(data.ztaCrosswalk ?? []);
        setClosedLoopOnly(data.defaultClosedLoop ?? null);
      } catch {
        // ignore startup fetch errors
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleClaim = async () => {
    setBusy(true);
    try {
      const res = await fetch('/v1/skies/client-runtime/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callerType, subjectId, sovereignZone }),
      });
      const data = await res.json();
      setClaimResult(data);
    } finally {
      setBusy(false);
    }
  };

  const handleDispatch = async (overrideEngine?: 'Auto' | 'PantheonSim' | 'GPEmu') => {
    setBusy(true);
    const engine = overrideEngine ?? requestedEngine;
    try {
      const res = await fetch('/v1/skies/client-runtime/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          surface,
          sovereignZone,
          subjectId,
          operation,
          requestedEngine: engine,
          containsUnmaskedPii: unmaskedPii,
          cowPageFaultsPerSec: cowFaults,
          writeBackSaturationPct: wbSaturation,
          dcgmSmActivePct: dcgmSmActive,
          arithmeticIntensityFlopsPerByte: aiFlops,
          branchDivergencePct: divergencePct,
          datasetMb: operation === 'cold_scan' ? 4096 : 128,
        }),
      });
      const data = await res.json();
      setDispatchResult(data);
      if (data.closedLoop) setClosedLoopOnly(data.closedLoop);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900/90">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              100% Client Product · Zero Simulation in Live Data Path
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
              Skies by Veklom — 3-Layer Drop-In Client Runtime & Closed-Loop Silicon Router
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-4xl">
              Non-destructive drop-in control plane in front of Postgres, Valkey 9.2, AI agents, and CPU/GPU/PIM clusters.
              PantheonSim and GPEmu are strictly quarantined in isolated CI/CD pipelines.
            </p>
          </div>
          <div className="text-right text-xs font-mono text-slate-500 dark:text-slate-400">
            <div>ΔC_unauthorized ≡ $0.00</div>
            <div>ZTA: NIST SP 800-207 + ACS + RIG</div>
          </div>
        </div>

        {/* Entry Surfaces & Quarantine */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
          {surfaces.map((s) => (
            <div
              key={s.id}
              className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-slate-50 dark:bg-slate-950/60"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-white">{s.name}</div>
              <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400 mt-0.5">{s.endpointOrBinary}</div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5">{s.summary}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
          {quarantine.map((q) => (
            <div
              key={q.tool}
              className="border border-amber-200 dark:border-amber-900/50 rounded-lg px-3 py-2 bg-amber-50/70 dark:bg-amber-950/20 flex items-start gap-2.5"
            >
              <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-[11px]">
                <span className="font-semibold text-slate-900 dark:text-white">{q.tool}</span>{' '}
                <span className="font-mono text-amber-700 dark:text-amber-300">[{q.allowedScope}]</span>
                <div className="text-slate-600 dark:text-slate-400">{q.rationale}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Claimable CLI & SDK + Live 3-Layer & Closed-Loop Telemetry Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Claimable Identity Binder */}
        <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900/90 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <KeyRound className="w-4 h-4 text-sky-500" />
            Claimable CLI & SDK (First-Run Binding)
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="space-y-1">
              <span className="text-slate-500">Caller Type</span>
              <select
                value={callerType}
                onChange={(e) => setCallerType(e.target.value as typeof callerType)}
                className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5"
              >
                <option value="ai_agent">AI Agent (MCP)</option>
                <option value="human_operator">Human Operator</option>
                <option value="oci_workload">OCI Workload</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Sovereign Zone</span>
              <input
                value={sovereignZone}
                onChange={(e) => setSovereignZone(e.target.value)}
                className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs">
            <span className="text-slate-500">Subject Identity</span>
            <input
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono"
            />
          </label>
          <button
            type="button"
            onClick={handleClaim}
            disabled={busy}
            className="w-full py-2 px-3 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            Cryptographically Claim & Scope Identity
          </button>

          {claimResult && (
            <div
              className={`rounded-lg p-3 text-[11px] font-mono border ${
                claimResult.ok
                  ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                  : 'border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200'
              }`}
            >
              {claimResult.ok && claimResult.claim ? (
                <>
                  <div>CLAIM_ID: {claimResult.claim.claimId}</div>
                  <div>TOKEN_PREFIX: {claimResult.claim.claimTokenPrefix}…</div>
                  <div>DIGEST: {claimResult.claim.bindingDigestSha256.slice(0, 28)}…</div>
                </>
              ) : (
                <div>FAIL_CLOSED: {claimResult.message}</div>
              )}
            </div>
          )}
        </div>

        {/* 3-Layer Request + Closed-Loop Telemetry Rail */}
        <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900/90 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Activity className="w-4 h-4 text-emerald-500" />
              Closed-Loop Telemetry Rail & 3-Layer Dispatch
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => handleDispatch('Auto')}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" /> Run 3-Layer Dispatch
              </button>
              <button
                type="button"
                onClick={() => handleDispatch('PantheonSim')}
                disabled={busy}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5" /> Test Sim Quarantine
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <label className="space-y-1">
              <span className="text-slate-500">Entry Surface</span>
              <select
                value={surface}
                onChange={(e) => setSurface(e.target.value as ClientEntrySurfaceId)}
                className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1"
              >
                <option value="mcp_server">MCP Server</option>
                <option value="claimable_cli_sdk">Claimable CLI/SDK</option>
                <option value="oci_containers">OCI Containers</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Workload</span>
              <select
                value={operation}
                onChange={(e) => setOperation(e.target.value as typeof operation)}
                className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1"
              >
                <option value="sql_query">SQL / Analytics</option>
                <option value="agent_tool_call">Agent Tool Call</option>
                <option value="tensor_inference">Tensor / AI GEMM</option>
                <option value="cold_scan">Cold Scan (CSD/PIM)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">AI (FLOPs/B)</span>
              <input
                type="number"
                step="0.5"
                value={aiFlops}
                onChange={(e) => setAiFlops(Number(e.target.value))}
                className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Divergence (%)</span>
              <input
                type="number"
                value={divergencePct}
                onChange={(e) => setDivergencePct(Number(e.target.value))}
                className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-500">L1: CoW Page Faults ({cowFaults}/s)</span>
              <input
                type="range"
                min={100}
                max={7000}
                step={100}
                value={cowFaults}
                onChange={(e) => setCowFaults(Number(e.target.value))}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">L2: Write-Back Sat ({wbSaturation}%)</span>
              <input
                type="range"
                min={0}
                max={100}
                value={wbSaturation}
                onChange={(e) => setWbSaturation(Number(e.target.value))}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">L3: DCGM SM Active ({dcgmSmActive}%)</span>
              <input
                type="range"
                min={0}
                max={100}
                value={dcgmSmActive}
                onChange={(e) => setDcgmSmActive(Number(e.target.value))}
                className="w-full"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={unmaskedPii}
              onChange={(e) => setUnmaskedPii(e.target.checked)}
            />
            Inject unmasked PII to test In-Transaction ECA Engine fail-closed rollback
          </label>

          {(dispatchResult || closedLoopOnly) && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-slate-50 dark:bg-slate-950/60 text-[11px]">
                <div className="font-semibold flex items-center gap-1.5 text-slate-900 dark:text-white">
                  <Database className="w-3.5 h-3.5 text-sky-500" />
                  Layer 1 · Virtual DB & ECA
                </div>
                <div className="font-mono text-sky-600 dark:text-sky-400 mt-1">
                  {(dispatchResult?.closedLoop ?? closedLoopOnly)?.layer1Action.recommendedSnapshotMode}
                </div>
                <p className="text-slate-600 dark:text-slate-400 mt-1">
                  {(dispatchResult?.closedLoop ?? closedLoopOnly)?.layer1Action.reason}
                </p>
              </div>
              <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-slate-50 dark:bg-slate-950/60 text-[11px]">
                <div className="font-semibold flex items-center gap-1.5 text-slate-900 dark:text-white">
                  <Layers className="w-3.5 h-3.5 text-indigo-500" />
                  Layer 2 · VLink & DAMON
                </div>
                <div className="font-mono text-indigo-600 dark:text-indigo-400 mt-1">
                  {(dispatchResult?.closedLoop ?? closedLoopOnly)?.layer2Action.targetMemoryTier}
                </div>
                <p className="text-slate-600 dark:text-slate-400 mt-1">
                  {(dispatchResult?.closedLoop ?? closedLoopOnly)?.layer2Action.reason}
                </p>
              </div>
              <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-slate-50 dark:bg-slate-950/60 text-[11px]">
                <div className="font-semibold flex items-center gap-1.5 text-slate-900 dark:text-white">
                  <Cpu className="w-3.5 h-3.5 text-emerald-500" />
                  Layer 3 · Silicon Router
                </div>
                <div className="font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                  {(dispatchResult?.closedLoop ?? closedLoopOnly)?.layer3Action.siliconLabel}
                </div>
                <p className="text-slate-600 dark:text-slate-400 mt-1">
                  {(dispatchResult?.closedLoop ?? closedLoopOnly)?.layer3Action.workloadRouterReason}
                </p>
              </div>
            </div>
          )}

          {dispatchResult && (
            <div
              className={`rounded-lg px-3 py-2 text-xs flex items-center justify-between gap-2 border ${
                dispatchResult.allowed
                  ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                  : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {dispatchResult.allowed ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0" />
                )}
                <span>
                  <strong>{dispatchResult.verdict}</strong>
                  {dispatchResult.blockedReason ? ` — ${dispatchResult.blockedReason}` : ` · ECA=${dispatchResult.layer1.ecaGateVerdict}`}
                </span>
              </div>
              <span className="font-mono shrink-0">ΔC = $0.00</span>
            </div>
          )}
        </div>
      </div>

      {/* ZTA (NIST SP 800-207), ACS, RIG & SP 1800-35E Crosswalk */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Zero Trust Control Plane Crosswalk (NIST SP 800-207 · ACS · Runtime Identity Governance · SP 1800-35E)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Maps Skies Policy Engine, Ledger, Identity Resolution, Gating, and Telemetry across all four runtime security standards.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ['zta', '1. ZTA (SP 800-207)'],
                ['acs', '2. ACS Interception'],
                ['rig', '3. Five Pillars RIG'],
                ['sp1800', '4. NIST SP 1800-35E'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setZtaTab(id)}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  ztaTab === id
                    ? 'bg-slate-900 dark:bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-4">Skies Component</th>
                <th className="py-2 pr-4">Plane</th>
                <th className="py-2 pr-4">Mapped Logical Element</th>
                <th className="py-2">Rationale & Enforcement Contribution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {crosswalk.map((row) => {
                const mapped =
                  ztaTab === 'zta'
                    ? row.ztaLogicalComponent
                    : ztaTab === 'acs'
                      ? row.acsInterceptionPoint
                      : ztaTab === 'rig'
                        ? row.rigPillar
                        : row.sp1800_35eFunction;
                const detail =
                  ztaTab === 'zta'
                    ? row.ztaRationale
                    : ztaTab === 'acs'
                      ? row.acsRole
                      : ztaTab === 'rig'
                        ? row.rigContribution
                        : row.sp1800_35eExplanation;
                return (
                  <tr key={row.skiesComponent}>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-white">{row.skiesComponent}</td>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-500">{row.plane}</td>
                    <td className="py-2.5 pr-4 font-medium text-sky-700 dark:text-sky-400">{mapped}</td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-300">{detail}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
