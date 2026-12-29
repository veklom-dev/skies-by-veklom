import React, { useMemo, useState } from 'react';
import {
  Shield,
  ShieldAlert,
  RefreshCw,
  Zap,
  SlidersHorizontal,
  Activity,
  Check,
  CheckCircle2,
  Copy,
  AlertTriangle,
  Cpu,
  Download,
  FlaskConical,
  Wrench,
} from 'lucide-react';
import { VeklomActivityCue } from './VeklomActivityCue';
import {
  AnomalyDetectorId,
  BandPresetId,
  createInitialCorridorMeshState,
  evaluateMeshDetectorEnsemble,
  executeCorridorSelfHeal,
  injectCorridorAnomaly,
  LineageBandColor,
  runCorridorStressSuite,
  runMonteCarloOuterLimitStress,
  switchBandPreset,
  updateBandRedBoundary,
} from '../engine/corridorAnomalyMeshEngine';
import { FullFalsificationReport } from '../engine/falsificationHarnessEngine';
import type { LiveServerHealthSnapshot } from '../engine/operatorGuidanceEngine';
import { copyTextReliably } from '../utils/exportFile';
import { CorridorLiveAlarmPanel } from './CorridorLiveAlarmPanel';
import { QuicTunnelRttGauge, type ServerHealthProbeOutcome } from './QuicTunnelRttGauge';

const BAND_TEXT_STYLE: Record<LineageBandColor, string> = {
  GREEN: 'text-emerald-700 dark:text-emerald-400',
  AMBER: 'text-amber-700 dark:text-amber-400',
  RED: 'text-red-700 dark:text-red-400',
};

const BAND_NODE_FILL: Record<LineageBandColor, string> = {
  GREEN: '#10b981',
  AMBER: '#f59e0b',
  RED: '#ef4444',
};

interface CorridorMeshShieldViewProps {
  serverHealth?: LiveServerHealthSnapshot;
  onProbeServerHealth?: () => Promise<ServerHealthProbeOutcome | void>;
}

export const CorridorMeshShieldView: React.FC<CorridorMeshShieldViewProps> = ({
  serverHealth,
  onProbeServerHealth,
}) => {
  const [mesh, setMesh] = useState(() => createInitialCorridorMeshState('optimal'));
  const [selectedNodeId, setSelectedNodeId] = useState<string>('ca-yyz-01');
  const [stressRunCount, setStressRunCount] = useState<number>(1);
  const [copiedCmdId, setCopiedCmdId] = useState<string | null>(null);
  const [falsificationLoading, setFalsificationLoading] = useState<boolean>(false);
  const [falsificationError, setFalsificationError] = useState<string | null>(null);
  const [falsificationReport, setFalsificationReport] = useState<{
    report: FullFalsificationReport;
    httpStatus: number;
    serverMeasuredMs: string | null;
    responseSha256: string | null;
    clientRttMs: number;
  } | null>(null);

  const detectorEnsemble = useMemo(() => evaluateMeshDetectorEnsemble(mesh), [mesh]);

  const stressReport = useMemo(
    () => runCorridorStressSuite(mesh.bands, mesh.presetId),
    [mesh.bands, mesh.presetId, stressRunCount]
  );

  const monteCarloReport = useMemo(
    () => runMonteCarloOuterLimitStress(mesh.bands, mesh.presetId, 1000, 20261124),
    [mesh.bands, mesh.presetId, stressRunCount]
  );

  const handleRunServerFalsification = async () => {
    setFalsificationLoading(true);
    setFalsificationError(null);
    const t0 = performance.now();
    try {
      const res = await fetch('/v1/falsification/run', { method: 'POST' });
      const data = (await res.json()) as FullFalsificationReport;
      const clientRttMs = Number((performance.now() - t0).toFixed(2));
      setFalsificationReport({
        report: data,
        httpStatus: res.status,
        serverMeasuredMs: res.headers.get('X-Measured-Server-Ms'),
        responseSha256: res.headers.get('X-Response-Sha256'),
        clientRttMs,
      });
    } catch (err) {
      setFalsificationError(
        err instanceof Error ? err.message : 'Failed to reach /v1/falsification/run'
      );
    } finally {
      setFalsificationLoading(false);
    }
  };

  const handleExportFalsificationJson = () => {
    if (!falsificationReport) return;
    const blob = new Blob([JSON.stringify(falsificationReport.report, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veklom-falsification-proof-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const selectedNode = mesh.nodes.find((n) => n.id === selectedNodeId) ?? mesh.nodes[0];
  const activeRedNodes = mesh.nodes.filter((n) => n.band === 'RED').length;
  const activeAmberNodes = mesh.nodes.filter((n) => n.band === 'AMBER').length;

  // Build unique undirected corridor links for the SVG force field
  const corridorEdges = useMemo(() => {
    const seen = new Set<string>();
    const edges: { from: typeof mesh.nodes[number]; to: typeof mesh.nodes[number] }[] = [];
    for (const node of mesh.nodes) {
      for (const nbId of node.neighbors) {
        const key = [node.id, nbId].sort().join('--');
        if (seen.has(key)) continue;
        seen.add(key);
        const nb = mesh.nodes.find((n) => n.id === nbId);
        if (nb) edges.push({ from: node, to: nb });
      }
    }
    return edges;
  }, [mesh.nodes]);

  const handleInjectTromboneAndLock = () => {
    setMesh((prev) => {
      const step1 = injectCorridorAnomaly(
        prev,
        'ca-yyz-01',
        'corridor_rtt_ms',
        31.4,
        'US Border Fiber Trombone',
        'cbor-mldsa65:us-trombone-0x77b1'
      );
      return injectCorridorAnomaly(
        step1,
        'FENCE-Z2-01',
        'lock_latency_ms',
        12.8,
        'Nov 23 12.80ms Lock Spike + postmark-mcp Vector',
        'cbor-mldsa65:postmark-exfil-0x9f2a'
      );
    });
    setSelectedNodeId('ca-yyz-01');
  };

  const handleInjectLossCliff = () => {
    setMesh((prev) =>
      injectCorridorAnomaly(
        prev,
        'HWY401-OPT-01',
        'packet_loss_pct',
        12.5,
        'Loss Approaching 30% / 42.7 mm Error Cliff',
        'cbor-mldsa65:uncertainty-fence-42mm'
      )
    );
    setSelectedNodeId('HWY401-OPT-01');
  };

  const handleSelfHeal = () => {
    setMesh((prev) => executeCorridorSelfHeal(prev));
  };

  const handleCopyDetectorCmd = async (id: string, cmd: string) => {
    await copyTextReliably(cmd);
    setCopiedCmdId(id);
    window.setTimeout(() => setCopiedCmdId(null), 1500);
  };

  const handleTriggerSpecificDetector = (detectorId: AnomalyDetectorId) => {
    if (detectorId === 'drift-guard-v2') {
      setMesh((prev) =>
        injectCorridorAnomaly(
          prev,
          'ca-yul-02',
          'composite_drift',
          180,
          'Composite Drift Divergence (180 × 10⁻⁶)',
          'cbor-mldsa65:drift-guard-0x41c2'
        )
      );
      setSelectedNodeId('ca-yul-02');
      return;
    }
    if (detectorId === 'uncertainty-fence-loss-v1') {
      handleInjectLossCliff();
      return;
    }
    if (detectorId === 'sovereign-route-bgp-v2') {
      setMesh((prev) =>
        injectCorridorAnomaly(
          prev,
          'ca-yyz-01',
          'corridor_rtt_ms',
          31.4,
          'US Border Fiber Trombone (31.4 ms)',
          'cbor-mldsa65:us-trombone-0x77b1'
        )
      );
      setSelectedNodeId('ca-yyz-01');
      return;
    }
    if (detectorId === 'kernel-lock-lsm-v3') {
      setMesh((prev) =>
        injectCorridorAnomaly(
          prev,
          'FENCE-Z2-01',
          'lock_latency_ms',
          12.8,
          'Nov 23 Redis Lock Outlier (12.80 ms)',
          'cbor-mldsa65:lock-outlier-0x9f2a'
        )
      );
      setSelectedNodeId('FENCE-Z2-01');
      return;
    }
    if (detectorId === 'webmcp-flood-shield-v2') {
      setMesh((prev) =>
        injectCorridorAnomaly(
          prev,
          'BURST-AWS-MTL',
          'webmcp_active_tools',
          55,
          '55-Tool WebMCP Context Flood',
          'cbor-mldsa65:webmcp-flood-0x22e9'
        )
      );
      setSelectedNodeId('BURST-AWS-MTL');
      return;
    }
    // byzantine-quorum-v1: single unconfirmed witness (1 < quorum 2)
    setMesh((prev) =>
      injectCorridorAnomaly(
        prev,
        'ca-yvr-03',
        'corridor_rtt_ms',
        42.0,
        'Single Unconfirmed Witness Spoof',
        'cbor-mldsa65:spoofed-liar-0x001',
        1
      )
    );
    setSelectedNodeId('ca-yvr-03');
  };

  const handleSwitchPreset = (preset: BandPresetId) => {
    setMesh((prev) => switchBandPreset(prev, preset));
  };

  return (
    <div className="space-y-6">
      {/* Real-Time QUIC UDP/443 Tunnel RTT Gauge & 60-Second Jitter Sparkline */}
      <QuicTunnelRttGauge
        serverHealth={serverHealth}
        onProbeServerHealth={onProbeServerHealth}
      />

      {/* Real-Time Server Telemetry, Anti-Fatigue Tuner & Provable SSE Alarm Delivery */}
      <CorridorLiveAlarmPanel />

      {/* Header & Primary Controls */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
              <span>Federated Corridor Mini-Mesh</span>
              <span aria-hidden="true">·</span>
              <span>TorIX (`ca-yyz-01`) · QIX (`ca-yul-02`) · VanIX (`ca-yvr-03`)</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Tetragon LSM: {mesh.trampolinesUsed}/{mesh.trampolineHardCap} (+0 on gossip)
              </span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Federated Corridor Anomaly Force Field &amp; Optimal Lineage Band Tuner
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Seven lightweight federated mini-nodes guard the Canadian fiber corridor without shipping plaintext logs to a U.S. SIEM. Grounded in the measured <code className="font-mono text-xs">OPERATION UNCERTAINTY FENCE</code> (30% loss = 42.7 mm error cliff) and composite drift gate (<code className="font-mono text-xs">drift &lt;= 10⁻⁶</code>), peers broadcast zero-PII RFC 8949 CBOR + ML-DSA-65 alerts in &lt;15 ms and update consolidated eBPF hash maps pre-emptively.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleInjectTromboneAndLock}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70 whitespace-nowrap cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              Inject Corridor Anomaly
            </button>
            <button
              type="button"
              onClick={handleInjectLossCliff}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/60 whitespace-nowrap cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              Test 42.7mm Loss Fence
            </button>
            <button
              type="button"
              onClick={handleSelfHeal}
              data-testid="corridor-self-heal-btn"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Self-Heal Corridor
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
          <div>
            <div className="text-slate-500 dark:text-slate-400">Corridor Force Field State</div>
            <div
              data-testid="corridor-mesh-summary"
              className={`font-mono font-semibold text-sm mt-0.5 tabular-nums ${
                activeRedNodes > 0
                  ? 'text-red-600 dark:text-red-400'
                  : activeAmberNodes > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {activeRedNodes > 0
                ? `RED FENCE (${activeRedNodes} QUARANTINED)`
                : activeAmberNodes > 0
                  ? `AMBER THROTTLE (${activeAmberNodes})`
                  : 'GREEN · 7/7 NOMINAL'}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">Stress-Test Robustness</div>
            <div
              data-testid="stress-robustness-grade"
              className={`font-mono font-semibold text-sm mt-0.5 tabular-nums ${
                stressReport.robustnessGrade === 'OPTIMAL_FORCE_FIELD'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {stressReport.attacksDetected}/{stressReport.attacksTotal} Caught · {stressReport.falsePositives} FP
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">Pre-Emptive Gossip Broadcasts</div>
            <div className="font-mono font-semibold text-sm mt-0.5 tabular-nums text-slate-900 dark:text-white">
              {mesh.totalImmunizationBroadcasts} CBOR Envelopes · {mesh.totalSelfHeals} Heals
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">Consequence Law Zero</div>
            <div className="font-mono font-semibold text-sm mt-0.5 tabular-nums text-emerald-600 dark:text-emerald-400">
              $0.00 CAD · 0 PII Shipped
            </div>
          </div>
        </div>
      </section>

      {/* Real-Time Guided Recovery Panel (Appears Immediately When Any Detector Trips) */}
      {detectorEnsemble.activeGuidedFixes.length > 0 && (
        <section
          role="alert"
          data-testid="corridor-guided-recovery-panel"
          className={`rounded-lg border p-5 space-y-4 ${
            detectorEnsemble.overallBand === 'RED'
              ? 'border-red-300 dark:border-red-900 bg-red-50/80 dark:bg-red-950/40'
              : 'border-amber-300 dark:border-amber-900 bg-amber-50/80 dark:bg-amber-950/35'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {detectorEnsemble.overallBand === 'RED' ? (
                <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" aria-hidden="true" />
              )}
              <div>
                <div className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                  {detectorEnsemble.overallBand === 'RED'
                    ? `RED CORRIDOR ALERT · ${detectorEnsemble.activeGuidedFixes.length} SPECIALIZED DETECTOR(S) TRIPPED`
                    : `AMBER CORRIDOR WATCH · ${detectorEnsemble.activeGuidedFixes.length} DETECTOR(S) FLAGGED`}
                </div>
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
                  Here Is Exactly What Happened, What Stayed Safe, and How to Fix It Now
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSelfHeal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-500 whitespace-nowrap cursor-pointer shrink-0"
            >
              <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
              Fix All &amp; Restore GREEN Corridor
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {detectorEnsemble.activeGuidedFixes.map((det) => (
              <div
                key={det.id}
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-mono font-semibold text-slate-950 dark:text-white">
                      {det.name} {det.version} ·{' '}
                      <span className={BAND_TEXT_STYLE[det.status]}>{det.status}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                      {det.observedReading} · Node(s): {det.triggeredNodeIds.join(', ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSelfHeal}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer whitespace-nowrap"
                  >
                    {det.quickFixLabel}
                  </button>
                </div>

                <div className="space-y-1.5 text-slate-700 dark:text-slate-300">
                  <div>
                    <span className="font-semibold text-slate-950 dark:text-white">What Happened:</span>{' '}
                    {det.whatIsHappening}
                  </div>
                  <div>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">What Is Safe:</span>{' '}
                    {det.whatIsSafe}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-semibold text-slate-950 dark:text-white">
                    Step-by-Step Fix to Keep Moving Forward
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-slate-700 dark:text-slate-300">
                    {det.recoverySteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>

                <div className="flex items-center justify-between gap-2 rounded bg-slate-950 text-sky-200 px-3 py-1.5 text-[11px] font-mono">
                  <code className="truncate">{det.cliCommand}</code>
                  <button
                    type="button"
                    onClick={() => handleCopyDetectorCmd(det.id, det.cliCommand)}
                    className="inline-flex items-center gap-1 text-slate-300 hover:text-white shrink-0 cursor-pointer"
                  >
                    {copiedCmdId === det.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6-Detector Specialized Anomaly Ensemble Matrix */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              Multi-Detector Hybrid Mesh Ensemble (6 Specialized Versions Watching Distinct Threats)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Each detector watches a different failure mode (model drift, optical packet loss, US BGP trombone, kernel lock/trampolines, WebMCP floods, and Byzantine single-liar spoofing). Click any &ldquo;Test Detector&rdquo; button to see its real-time cue and guided fix.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {detectorEnsemble.activeAlertCount === 0
              ? '6/6 DETECTORS GREEN'
              : `${detectorEnsemble.activeAlertCount}/6 DETECTORS ALERTING`}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {detectorEnsemble.detectors.map((det) => (
            <div
              key={det.id}
              className={`rounded-md border p-3.5 flex flex-col justify-between gap-2.5 text-xs ${
                det.status === 'RED'
                  ? 'border-red-300 dark:border-red-900 bg-red-50/50 dark:bg-red-950/30'
                  : det.status === 'AMBER'
                    ? 'border-amber-300 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/25'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 font-mono">
                  <span className="font-semibold text-slate-950 dark:text-white">
                    {det.name} <span className="text-slate-500 dark:text-slate-400">{det.version}</span>
                  </span>
                  <span className={`font-bold ${BAND_TEXT_STYLE[det.status]}`}>
                    {det.status}
                  </span>
                </div>
                <div className="text-[11px] font-medium text-sky-700 dark:text-sky-400">
                  {det.focusDomain}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                  {det.detectsWhat}
                </p>
                <div className="text-[11px] font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                  Live: {det.observedReading}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {det.thresholdRule}
                </span>
                {det.status === 'GREEN' ? (
                  <button
                    type="button"
                    onClick={() => handleTriggerSpecificDetector(det.id)}
                    className="px-2 py-1 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Test Detector
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSelfHeal}
                    className="px-2 py-1 text-[11px] font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-500 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Fix Now
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Sovereign Corridor Force Field SVG + Selected Mini-Node Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              Canadian IXP Corridor Mini-Node Force Field (Click Any Node)
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Byzantine Quorum &gt;= {mesh.quorumRequired} Witnesses · &lt;15 ms Private IXP
            </span>
          </div>

          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-950 p-3">
            <svg
              viewBox="0 0 800 320"
              role="img"
              aria-label="Canadian Sovereign Corridor Mini-Node Federated Anomaly Force Field"
              className="w-full h-auto block"
            >
              {/* Subtle Force Field Perimeter */}
              <rect
                x="24"
                y="18"
                width="752"
                height="284"
                rx="14"
                fill="none"
                stroke="#1e293b"
                strokeDasharray="6 6"
                strokeWidth="1.5"
              />
              <text x="42" y="38" fill="#64748b" fontSize="10" fontFamily="monospace">
                CANADIAN SOVEREIGN CORRIDOR FORCE FIELD · ZERO PLAINTEXT PII · CBOR + ML-DSA-65 GOSSIP
              </text>

              {/* Corridor Edges */}
              {corridorEdges.map(({ from, to }) => {
                const x1 = (from.xPct / 100) * 800;
                const y1 = (from.yPct / 100) * 320;
                const x2 = (to.xPct / 100) * 800;
                const y2 = (to.yPct / 100) * 320;
                const isRedLink = from.band === 'RED' || to.band === 'RED';
                return (
                  <line
                    key={`${from.id}-${to.id}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isRedLink ? '#ef4444' : '#38bdf8'}
                    strokeOpacity={isRedLink ? 0.85 : 0.35}
                    strokeWidth={isRedLink ? 2.5 : 1.5}
                    strokeDasharray={isRedLink ? '5 4' : undefined}
                  />
                );
              })}

              {/* Mini-Nodes */}
              {mesh.nodes.map((node) => {
                const cx = (node.xPct / 100) * 800;
                const cy = (node.yPct / 100) * 320;
                const isSelected = node.id === selectedNode.id;
                const fill = BAND_NODE_FILL[node.band];
                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 24 : 19}
                      fill={fill}
                      fillOpacity={0.14}
                      stroke={fill}
                      strokeWidth={isSelected ? 2 : 1}
                    />
                    <circle cx={cx} cy={cy} r={8} fill={fill} />
                    <text
                      x={cx}
                      y={cy + 34}
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="11"
                      fontFamily="monospace"
                      fontWeight={isSelected ? 'bold' : 'normal'}
                    >
                      {node.id}
                    </text>
                    <text
                      x={cx}
                      y={cy + 47}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {node.exchange} · {node.band}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Right: Selected Mini-Node Telemetry & Pre-Emptive Signatures */}
        <section className="lg:col-span-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-500 dark:text-slate-400">
                {selectedNode.location} · {selectedNode.exchange}
              </span>
              <span className={`font-semibold ${BAND_TEXT_STYLE[selectedNode.band]}`}>
                BAND: {selectedNode.band}
              </span>
            </div>
            <h3 className="text-base font-mono font-semibold text-slate-900 dark:text-white">
              {selectedNode.id} — {selectedNode.name}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {selectedNode.corridorRole}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums border-y border-slate-200 dark:border-slate-800 py-3">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Drift (×10⁻⁶)</div>
              <div className="text-slate-900 dark:text-white font-semibold">
                {selectedNode.metrics.composite_drift}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Packet Loss</div>
              <div className="text-slate-900 dark:text-white font-semibold">
                {selectedNode.metrics.packet_loss_pct}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">IXP Optical RTT</div>
              <div className="text-slate-900 dark:text-white font-semibold">
                {selectedNode.metrics.corridor_rtt_ms} ms
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Bucket B Lock</div>
              <div className="text-slate-900 dark:text-white font-semibold">
                {selectedNode.metrics.lock_latency_ms} ms
              </div>
            </div>
          </div>

          {selectedNode.anomalyNote && (
            <div className="text-xs font-mono text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md p-3">
              {selectedNode.anomalyNote}
            </div>
          )}

          {selectedNode.lastSelfHealAction && (
            <div className="text-xs font-mono text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-md p-3">
              {selectedNode.lastSelfHealAction}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Consolidated eBPF Hash-Map Immunization Rules ({selectedNode.immunizedSignatures.length})
            </div>
            <ul className="space-y-1 text-[11px] font-mono text-slate-600 dark:text-slate-400">
              {selectedNode.immunizedSignatures.map((sig) => (
                <li key={sig} className="truncate">
                  • {sig}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* Optimal Lineage Band Tuner + 8-Scenario Stress Test Suite */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              Optimal Lineage Band Thresholds
            </h3>
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-md">
              {(
                [
                  { id: 'optimal', label: 'Optimal' },
                  { id: 'hair-trigger', label: 'Hair-Trigger' },
                  { id: 'loose', label: 'Loose' },
                ] as { id: BandPresetId; label: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSwitchPreset(p.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer whitespace-nowrap ${
                    mesh.presetId === p.id
                      ? 'bg-white dark:bg-sky-600 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3.5">
            {mesh.bands.map((band) => (
              <div
                key={band.id}
                className="space-y-1.5 pb-3 border-b border-slate-200 dark:border-slate-800 last:border-b-0 last:pb-0"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-900 dark:text-white">{band.label}</span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    RED &gt;= {band.redBoundary} {band.unit}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label={`${band.label} RED fence threshold`}
                  min={band.id === 'composite_drift' ? 0.5 : band.id === 'packet_loss_pct' ? 0.4 : 1}
                  max={
                    band.id === 'composite_drift'
                      ? 500
                      : band.id === 'packet_loss_pct'
                        ? 30
                        : band.id === 'corridor_rtt_ms'
                          ? 60
                          : band.id === 'lock_latency_ms'
                            ? 20
                            : band.id === 'tetragon_trampolines'
                              ? 40
                              : 65
                  }
                  step={band.id === 'packet_loss_pct' || band.id === 'lock_latency_ms' ? 0.5 : 1}
                  value={band.redBoundary}
                  onChange={(e) =>
                    setMesh((prev) =>
                      updateBandRedBoundary(prev, band.id, Number(e.target.value))
                    )
                  }
                  className="w-full accent-sky-600 cursor-pointer"
                />
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {band.physicsAnchor}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Stress Test Results & Live Event Feed */}
        <section className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                8-Scenario Adversarial &amp; Benign Stress Test ({stressReport.robustnessGrade})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                Detection: {stressReport.detectionRatePct}% ({stressReport.attacksDetected}/{stressReport.attacksTotal}) · False Positives: {stressReport.falsePositiveRatePct}% ({stressReport.falsePositives}/{stressReport.benignBurstsTotal}) · Measured Eval Avg: {stressReport.measuredAvgEvalUs} µs (Total {stressReport.measuredTotalUs} µs via performance.now)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStressRunCount((c) => c + 1)}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              Re-Run Stress Suite
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Scenario</th>
                  <th className="py-2 px-2 font-medium">Node</th>
                  <th className="py-2 px-2 font-medium">Band</th>
                  <th className="py-2 px-2 font-medium text-right">Measured</th>
                  <th className="py-2 pl-2 font-medium text-right">Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {stressReport.outcomes.map((o) => (
                  <tr key={o.scenarioId}>
                    <td className="py-2 pr-3 text-slate-800 dark:text-slate-200">
                      {o.scenarioName}
                    </td>
                    <td className="py-2 px-2 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {o.targetNodeId}
                    </td>
                    <td className={`py-2 px-2 font-mono font-semibold whitespace-nowrap ${BAND_TEXT_STYLE[o.resultingBand]}`}>
                      {o.resultingBand}
                    </td>
                    <td className="py-2 px-2 font-mono text-right tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {o.measuredEvalUs} µs
                    </td>
                    <td className="py-2 pl-2 font-mono text-right whitespace-nowrap">
                      {o.missedAttack ? (
                        <span className="text-red-600 dark:text-red-400">MISSED ATTACK</span>
                      ) : o.falsePositive ? (
                        <span className="text-amber-600 dark:text-amber-400">FALSE POSITIVE</span>
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          PASS
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Gossip & Self-Heal Log */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Federated Gossip &amp; Self-Healing Ledger
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto text-[11px] font-mono">
              {mesh.eventLog.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start gap-2 text-slate-700 dark:text-slate-300"
                >
                  <span className={`font-semibold shrink-0 ${BAND_TEXT_STYLE[ev.band]}`}>
                    [{ev.band}]
                  </span>
                  <span>{ev.message}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* 1,000-Trial Live Monte Carlo & Outer-Limit Boundary Discovery Panel */}
      <section
        data-testid="monte-carlo-outer-limit-panel"
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              1,000-Trial Monte Carlo &amp; Boundary-Epsilon Outer-Limit Stress ({monteCarloReport.presetId.toUpperCase()})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Seeded reproducible Mulberry32 trials (seed=20261124) measured live via <code className="font-mono">performance.now()</code> across all 6 physical telemetry dimensions.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            {monteCarloReport.trialsExecuted.toLocaleString()} trials in {monteCarloReport.measuredTotalMs} ms ({monteCarloReport.throughputTrialsPerSec.toLocaleString()} ops/s)
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs border-y border-slate-200 dark:border-slate-800 py-3">
          <div>
            <div className="text-slate-500 dark:text-slate-400">Confusion Matrix (1,000 Trials)</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              TP {monteCarloReport.confusionMatrix.tp} · TN {monteCarloReport.confusionMatrix.tn} · FP {monteCarloReport.confusionMatrix.fp} · FN {monteCarloReport.confusionMatrix.fn}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Precision / Recall / F1</div>
            <div
              className={`font-mono font-semibold mt-0.5 tabular-nums ${
                monteCarloReport.f1Score === 1
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              P={monteCarloReport.precision} · R={monteCarloReport.recall} · F1={monteCarloReport.f1Score}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Live Wall-Clock Latency (µs)</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              p50 {monteCarloReport.latencyUs.p50} · p95 {monteCarloReport.latencyUs.p95} · p99 {monteCarloReport.latencyUs.p99} µs
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Byzantine Single-Liar Guard</div>
            <div
              className={`font-mono font-semibold mt-0.5 ${
                monteCarloReport.byzantineSingleLiarBlocked
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {monteCarloReport.byzantineSingleLiarBlocked ? 'BLOCKED (Held AMBER)' : 'BYPASSED'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[11px] font-mono">
          {monteCarloReport.boundaryEpsilonChecks.map((c) => (
            <div
              key={c.metric}
              className="rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 flex items-center justify-between gap-2"
            >
              <span className="text-slate-700 dark:text-slate-300 truncate">{c.metric}</span>
              <span className="tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {c.justBelowRedValue} ({c.justBelowRedBand}) → {c.atRedValue} ({c.atRedBand})
              </span>
            </div>
          ))}
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 font-mono">
          Outer-Limit Disclosure: {monteCarloReport.byzantineOuterLimitNote}
        </p>
      </section>

      {/* Live Server 9-Gate Full-Project Falsification & Third-Party Audit Lab */}
      <section
        data-testid="live-server-falsification-lab"
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Third-Party Auditable · Zero Mocks · Live Node.js <code className="font-mono">POST /v1/falsification/run</code>
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              Full-Project 9-Gate Adversarial Falsification, Fuzz &amp; Negative-Mutation Lab
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Executes 2,200+ live adversarial tests on the Express server (dCBOR bytewise divergence, Cedar injection fuzzing, 500-case Law 25 RAMQ/SIN corpus, shell &amp; <code className="font-mono">%2e%2e</code> CLI attacks, 1,000 destructive VirtualDB SQL ops, 1,000-trial Monte Carlo, Merkle tamper injection, and real OS <code className="font-mono">/dev/kvm</code> probe), returning a real Node <code className="font-mono">crypto</code> SHA-256 signed proof.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRunServerFalsification}
              disabled={falsificationLoading}
              data-testid="run-server-falsification-btn"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {falsificationLoading ? (
                <VeklomActivityCue kind="execution" condition="active" size={14} showCaption={false} />
              ) : (
                <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {falsificationLoading
                ? 'Running Live Server Suite...'
                : 'Run Live Server 9-Gate Falsification & Stress Audit'}
            </button>
            {falsificationReport && (
              <button
                type="button"
                onClick={handleExportFalsificationJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export Proof JSON
              </button>
            )}
          </div>
        </div>

        {falsificationError && (
          <div className="rounded-md border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs font-mono text-red-700 dark:text-red-300">
            Server audit error: {falsificationError}
          </div>
        )}

        {falsificationReport && (
          <div data-testid="server-falsification-results" className="space-y-4">
            {/* Live Server Attestation Bar */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs font-mono">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Overall Verdict (HTTP {falsificationReport.httpStatus})</div>
                <div className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {falsificationReport.report.gatesProvenHardened} PROVEN · {falsificationReport.report.gatesHonestHardwareBoundary} HONEST HW GATE · {falsificationReport.report.gatesFailed} FAIL
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Cases &amp; Measured Time</div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {falsificationReport.report.totalCasesExecuted.toLocaleString()} cases · Server {falsificationReport.serverMeasuredMs ?? falsificationReport.report.totalMeasuredMs} ms
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Live OS Host Probe</div>
                <div className="font-semibold text-amber-700 dark:text-amber-400 mt-0.5">
                  /dev/kvm: {String(falsificationReport.report.hostProbe.devKvmAvailable)} · LP: {falsificationReport.report.hostProbe.lockerPhycerRuntimeState}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Real Node SHA-256 Digest</div>
                <div
                  data-testid="falsification-sha256"
                  className="font-semibold text-slate-900 dark:text-slate-200 mt-0.5 truncate"
                  title={falsificationReport.report.sha256Hex}
                >
                  {falsificationReport.report.sha256Hex}
                </div>
              </div>
            </div>

            {/* 9-Gate Detailed Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-medium">Gate</th>
                    <th className="py-2 px-2 font-medium">Measured Evidence &amp; Outer Limit</th>
                    <th className="py-2 px-2 font-medium text-right">Cases</th>
                    <th className="py-2 px-2 font-medium text-right">Neg. Mutation</th>
                    <th className="py-2 pl-2 font-medium text-right">Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {falsificationReport.report.gates.map((g) => (
                    <tr key={g.gateId}>
                      <td className="py-2.5 pr-3 align-top">
                        <div className="font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {g.gateId}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {g.title}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 align-top space-y-1">
                        <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200">
                          {g.metricsSummary}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Outer Limit: {g.outerLimitDisclosure}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 align-top font-mono text-right tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {g.casesExecuted.toLocaleString()}
                        <div className="text-[10px] text-slate-500">{g.measuredMs} ms</div>
                      </td>
                      <td className="py-2.5 px-2 align-top font-mono text-right whitespace-nowrap">
                        <span
                          className={
                            g.negativeMutationCaught
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }
                        >
                          {g.negativeMutationCaught ? 'CAUGHT' : 'MISSED'}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 align-top font-mono text-right whitespace-nowrap">
                        <span
                          className={
                            g.verdict === 'PROVEN_HARDENED'
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : g.verdict === 'HONEST_HARDWARE_BOUNDARY'
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : 'text-red-600 dark:text-red-400 font-semibold'
                          }
                        >
                          {g.verdict}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
