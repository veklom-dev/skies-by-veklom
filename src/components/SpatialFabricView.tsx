import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Cloud,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  CameraPreset,
  CloudCouplingMode,
  computeSwitchboardTelemetry,
  ComputeTargetMode,
  processSpatialCommand,
  SpatialCloudId,
  SpatialCommandResult,
  SpatialFabricState,
  SpatialRuntime,
  SpatialWorkerCommand,
  SPATIAL_POOL_CAPACITY,
  SWITCHBOARD_PRESETS,
  SwitchboardPresetId,
  VGpuPowerRail,
  VLINK_SWITCH_PROFILES,
  VLinkSwitchMode,
} from '../engine/spatialFabricEngine';
import {
  buildMicroQr17x17Pointer,
  buildOpticalPacket1460,
  computeSequencerBus,
  computeVirtualDbOverlayStats,
  createInitialResourceCoordinationState,
  dispatchVChipCoordinationAction,
  executeGraphQlMcpOperation,
  executeLiveGraphQlMcpOperation,
  fetchVChipCoordinationState,
  LiveMcpQueryExecutionResult,
  McpOperationId,
  ResourceCoordinationState,
} from '../engine/switchboardCoordinationEngine';
import { fetchOverlayState } from '../engine/virtualDbEngine';
import {
  CLOUD_ENDPOINT_DISCLOSURES,
  evaluateSpatialIntent,
  SAMPLE_INTENT_PROMPTS,
  SelectedSpatialEntity,
  SPATIAL_LANDMARKS,
  SpatialIntentPlan,
} from '../engine/spatialWorkspaceEngine';
import { ColdKeyPolicyVerdict, runBrowserColdKeyGate } from '../engine/coldKeyGate';
import {
  createSpatialScene,
  HoveredSpatialEntity,
  ProjectedSpatialAnchor,
  SpatialSceneController,
} from './spatial/createSpatialScene';
import { ResourceCoordinationPanel } from './spatial/ResourceCoordinationPanel';
import { OpticalMcpPanel } from './spatial/OpticalMcpPanel';
import { SpatialObjectInspector } from './spatial/SpatialObjectInspector';
import { createSpatialRuntimeAdapter, XRSessionSupportProbe } from './spatial/webxrAdapter';
import { getSeasonalHolidayStatus } from './spatial/seasonalHolidayEffects';
import { SkiesHolidayGiftModal } from './spatial/SkiesHolidayGiftModal';
import { FirstLaunchWelcomeModal } from './spatial/FirstLaunchWelcomeModal';
import { useSkiesI18n } from '../i18n/skiesI18n';

interface SpatialFabricViewProps {
  fabric: SpatialFabricState;
  onFabricChange: (next: SpatialFabricState) => void;
  onNavigateTab?: (tab: 'deploy' | 'ecobe' | 'evidence-outreach' | 'sovereign-fabric' | 'audit') => void;
  onOpenShowcaseModal?: () => void;
}

const ANCHOR_TONE_CLASS: Record<ProjectedSpatialAnchor['tone'], string> = {
  vault: 'border-teal-500/50 bg-[#0c161d] text-teal-200 hover:border-teal-400',
  fence: 'border-sky-500/50 bg-[#0d1624] text-sky-200 hover:border-sky-400',
  cloud: 'border-indigo-400/50 bg-[#101524] text-indigo-200 hover:border-indigo-300',
  alert: 'border-red-500/50 bg-[#1a0e12] text-red-200 hover:border-red-400',
  staging: 'border-amber-500/50 bg-[#1a150b] text-amber-200 hover:border-amber-400',
  approval: 'border-emerald-500/50 bg-[#0c1a14] text-emerald-200 hover:border-emerald-400',
};

export function SpatialFabricView({
  fabric,
  onFabricChange,
  onNavigateTab,
  onOpenShowcaseModal,
}: SpatialFabricViewProps) {
  const { t } = useSkiesI18n();
  const [cellNameInput, setCellNameInput] = useState('edge-billing');
  const [runtimeInput, setRuntimeInput] = useState<SpatialRuntime>('Firecracker KVM');
  // Start collapsed so the full Three-Zone 3D workspace is 100% unobstructed on first paint
  const [dockCollapsed, setDockCollapsed] = useState(true);
  const [dockMode, setDockMode] = useState<'controls' | 'switchboard' | 'locks' | 'optical'>(
    'switchboard'
  );
  const [showSpatialLabels, setShowSpatialLabels] = useState(true);
  const [showArchitectureNote, setShowArchitectureNote] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [, setWorkerMode] = useState<'worker-thread' | 'inline-fallback'>('worker-thread');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [contextStatus, setContextStatus] = useState<'ready' | 'lost'>('ready');
  const [fidoVerdict, setFidoVerdict] = useState<ColdKeyPolicyVerdict | null>(null);
  const [fidoChecking, setFidoChecking] = useState(false);
  const [coordination, setCoordination] = useState<ResourceCoordinationState>(() =>
    createInitialResourceCoordinationState()
  );
  const [mcpOpId, setMcpOpId] = useState<McpOperationId>('verify-airgap');
  const [liveMcpResult, setLiveMcpResult] = useState<LiveMcpQueryExecutionResult | null>(null);
  const [liveOverlayCounts, setLiveOverlayCounts] = useState<{
    inserts: number;
    updates: number;
    tombstones: number;
    piiMasked?: number;
  } | null>(null);

  // Progressive Disclosure Tier 1 (Hover) & Tier 2 (Selected Object Inspector)
  const [selectedEntity, setSelectedEntity] = useState<SelectedSpatialEntity | null>(null);
  const [hoveredEntity, setHoveredEntity] = useState<HoveredSpatialEntity | null>(null);
  const [projectedAnchors, setProjectedAnchors] = useState<ProjectedSpatialAnchor[]>([]);

  // Minimalist Top Intent Command Bar (5-Stage Loop)
  const [intentInput, setIntentInput] = useState('');
  const [intentMenuOpen, setIntentMenuOpen] = useState(false);
  const [activeIntentPlan, setActiveIntentPlan] = useState<SpatialIntentPlan | null>(null);

  // WebXR Block-Up Stubbing Runtime Probe
  const [xrProbe, setXrProbe] = useState<XRSessionSupportProbe>({
    webxrApiPresent: false,
    immersiveVrSupported: false,
    immersiveArSupported: false,
    activeMode: 'desktop-webgl',
    statusLabel: 'Desktop 3D · WebXR Stub Ready',
  });

  const handleTestFido2Gate = async () => {
    setFidoChecking(true);
    try {
      const { verdict } = await runBrowserColdKeyGate('dev-any');
      setFidoVerdict(verdict);
    } finally {
      setFidoChecking(false);
    }
  };

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SpatialSceneController | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef<number>(1);
  const fabricRef = useRef<SpatialFabricState>(fabric);
  fabricRef.current = fabric;
  const onFabricChangeRef = useRef(onFabricChange);
  onFabricChangeRef.current = onFabricChange;

  const dispatchToWorker = (command: SpatialWorkerCommand) => {
    setErrorMsg(null);
    const worker = workerRef.current;
    if (worker) {
      const requestId = reqIdRef.current++;
      worker.postMessage({
        requestId,
        state: fabricRef.current,
        command,
      });
      return;
    }
    const res = processSpatialCommand(fabricRef.current, command);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Operation rejected.');
      return;
    }
    onFabricChangeRef.current(res.state);
  };

  const dispatchRef = useRef(dispatchToWorker);
  dispatchRef.current = dispatchToWorker;

  // Probe modular WebXR stub adapter once on mount
  useEffect(() => {
    let active = true;
    const adapter = createSpatialRuntimeAdapter();
    adapter.lifecycle.probeSupport().then((probe) => {
      if (active) setXrProbe(probe);
    });
    return () => {
      active = false;
    };
  }, []);

  // Mount decoupled Web Worker once
  useEffect(() => {
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('../workers/spatialComputeWorker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (e: MessageEvent<{ requestId: number; result: SpatialCommandResult }>) => {
        const res = e.data.result;
        if (!res.ok) {
          setErrorMsg(res.error ?? 'Operation rejected.');
          return;
        }
        onFabricChangeRef.current(res.state);
      };
      worker.onerror = () => {
        setWorkerMode('inline-fallback');
        workerRef.current = null;
      };
      workerRef.current = worker;
      setWorkerMode('worker-thread');
    } catch {
      setWorkerMode('inline-fallback');
    }
    return () => {
      worker?.terminate();
      workerRef.current = null;
    };
  }, []);

  // Mount Three.js WebGL scene once into dedicated empty mount ref
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const ctrl = createSpatialScene(mount, fabricRef.current, {
      onSelectSlot: (slotIndex) => {
        onFabricChangeRef.current({ ...fabricRef.current, selectedSlotIndex: slotIndex });
      },
      onToggleCloud: (cloudId: SpatialCloudId) => {
        dispatchRef.current({ type: 'TOGGLE_CLOUD', cloudId });
      },
      onSelectEntity: (entity) => {
        setSelectedEntity(entity);
      },
      onHoverEntity: (hover) => {
        setHoveredEntity(hover);
      },
      onAnchorsProjected: (anchors) => {
        setProjectedAnchors(anchors);
      },
      onContextStatus: (status) => setContextStatus(status),
    });
    sceneRef.current = ctrl;
    return () => {
      ctrl.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Sync pure worker state deltas into pre-warmed 3D pool
  useEffect(() => {
    sceneRef.current?.syncState(fabric);
  }, [fabric]);

  useEffect(() => {
    sceneRef.current?.setSelectedEntity(selectedEntity);
  }, [selectedEntity]);

  // First-launch welcome greeting ("Welcome to the VEKLOM Family") — shown once on first open
  const [welcomeModalOpen, setWelcomeModalOpen] = useState(() => {
    try {
      const key = 'skies_veklom_first_launch_greeted_v1';
      if (window.localStorage.getItem(key)) return false;
      window.localStorage.setItem(key, '1');
      return true;
    } catch {
      return false;
    }
  });

  // Permanent December seasonal atmosphere + Christmas Day (Dec 25) gift & hat (ONLY visible on Dec 25)
  const [seasonalStatus] = useState(() => getSeasonalHolidayStatus());
  const [winterEnabled, setWinterEnabled] = useState(true);
  const [giftModalOpen, setGiftModalOpen] = useState(() => {
    if (!seasonalStatus.isChristmasDay) return false;
    try {
      const key = `skies_xmas_greeted_${new Date().getFullYear()}`;
      if (window.localStorage.getItem(key)) return false;
      window.localStorage.setItem(key, '1');
      return true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    sceneRef.current?.setSeasonalWinterEnabled(winterEnabled);
  }, [winterEnabled]);

  // Keyboard shortcut H toggles bottom dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSelectedEntity(null);
        setActiveIntentPlan(null);
        setIntentMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    sceneRef.current?.setCameraPreset(preset);
  };

  const handleSpinUp = (e: React.FormEvent) => {
    e.preventDefault();
    dispatchToWorker({
      type: 'SPIN_UP_CELL',
      name: cellNameInput,
      runtime: runtimeInput,
    });
  };

  const executeIntentQuery = (rawQuery: string) => {
    const plan = evaluateSpatialIntent(rawQuery, fabricRef.current);
    setActiveIntentPlan(plan);
    setSelectedEntity(plan.focusEntity);
    setIntentMenuOpen(false);
    setIntentInput(plan.query);
    for (const cmd of plan.suggestedCommands) {
      dispatchToWorker(cmd);
    }
    if (plan.recommendedDockTab) {
      setDockMode(plan.recommendedDockTab);
    }
  };

  const handleIntentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!intentInput.trim()) {
      executeIntentQuery(SAMPLE_INTENT_PROMPTS[0]);
      return;
    }
    executeIntentQuery(intentInput);
  };

  const openDockTab = (mode: 'controls' | 'switchboard' | 'locks' | 'optical') => {
    setDockMode(mode);
    setDockCollapsed(false);
  };

  const activeCells = fabric.cells.filter((c) => c.status !== 'warm-standby');
  const selectedCell = fabric.cells[fabric.selectedSlotIndex] ?? fabric.cells[0];
  const swTelemetry = computeSwitchboardTelemetry(fabric);
  const isAirGap = fabric.cloudCoupling === 'separated';

  const sequencerBus = useMemo(
    () => computeSequencerBus(fabric, coordination.coordinationEpoch),
    [fabric, coordination.coordinationEpoch]
  );
  const microQrPointer = useMemo(
    () => buildMicroQr17x17Pointer(sequencerBus, fabric.workerJobsCompleted + coordination.commitsCompleted),
    [sequencerBus, fabric.workerJobsCompleted, coordination.commitsCompleted]
  );
  const opticalPacket = useMemo(
    () => buildOpticalPacket1460(sequencerBus, fabric, fabric.workerJobsCompleted + coordination.commitsCompleted),
    [sequencerBus, fabric, coordination.commitsCompleted]
  );
  const vdbOverlay = useMemo(() => {
    const base = computeVirtualDbOverlayStats(fabric, coordination);
    if (!liveOverlayCounts) return base;
    return {
      ...base,
      ramInserts: liveOverlayCounts.inserts,
      ramUpdates: liveOverlayCounts.updates,
      ramTombstones: liveOverlayCounts.tombstones,
      piiFieldsMasked: liveOverlayCounts.piiMasked ?? base.piiFieldsMasked,
    };
  }, [fabric, coordination, liveOverlayCounts]);
  const fallbackMcpResult = useMemo(
    () => executeGraphQlMcpOperation(mcpOpId, sequencerBus, opticalPacket, coordination),
    [mcpOpId, sequencerBus, opticalPacket, coordination]
  );
  const mcpResult =
    liveMcpResult && liveMcpResult.opId === mcpOpId ? liveMcpResult : fallbackMcpResult;

  // Hydrate live coordination state, VirtualDB overlay state & initial live MCP query from backend endpoints
  useEffect(() => {
    let active = true;
    fetchVChipCoordinationState(coordination.selectedResourceId).then((res) => {
      if (active && res.ok) {
        setCoordination(res.state);
      }
    });
    fetchOverlayState().then((res) => {
      if (!active || !res.ok) return;
      if (res.overlayStats) {
        setLiveOverlayCounts({
          inserts: res.overlayStats.ramInserts,
          updates: res.overlayStats.ramUpdates,
          tombstones: res.overlayStats.ramTombstones,
          piiMasked: res.overlayStats.piiFieldsMasked,
        });
      } else if (res.snapshot?.deltaCounts) {
        setLiveOverlayCounts(res.snapshot.deltaCounts);
      }
    });
    executeLiveGraphQlMcpOperation('verify-airgap', sequencerBus, opticalPacket, coordination).then(
      (mcpRes) => {
        if (active && mcpRes.provenance === 'LIVE_MEASURED') {
          setLiveMcpResult(mcpRes);
        }
      }
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLiveCoordinationAction = async (
    resourceId: string,
    action: 'approve-commit' | 'renew-lease' | 'stale-fence' | 'e-stop'
  ) => {
    const res = await dispatchVChipCoordinationAction(resourceId, action, coordination);
    setCoordination(res.state);
  };

  const handleRunLiveMcpOp = async (opId: McpOperationId) => {
    setMcpOpId(opId);
    const [mcpRes, overlayRes] = await Promise.all([
      executeLiveGraphQlMcpOperation(opId, sequencerBus, opticalPacket, coordination),
      fetchOverlayState(),
    ]);
    setLiveMcpResult(mcpRes);
    if (overlayRes.ok) {
      if (overlayRes.overlayStats) {
        setLiveOverlayCounts({
          inserts: overlayRes.overlayStats.ramInserts,
          updates: overlayRes.overlayStats.ramUpdates,
          tombstones: overlayRes.overlayStats.ramTombstones,
          piiMasked: overlayRes.overlayStats.piiFieldsMasked,
        });
      } else if (overlayRes.snapshot?.deltaCounts) {
        setLiveOverlayCounts(overlayRes.snapshot.deltaCounts);
      }
    }
  };

  // Build concise <=4-line Tier-1 hover tooltip metadata
  const hoverMeta = useMemo(() => {
    if (!hoveredEntity) return null;
    const ent = hoveredEntity.entity;
    if (ent.kind === 'cell') {
      const c = fabric.cells[ent.slotIndex] ?? fabric.cells[0];
      return {
        title: c.name,
        provenance: 'AVAILABLE',
        metric: `${c.runtime} · ${c.status.toUpperCase()}`,
        residency: `Origin Diff: ${c.hostOriginDiffBytes} B (:ro EROFS) · Click to inspect`,
      };
    }
    if (ent.kind === 'cloud') {
      const d = CLOUD_ENDPOINT_DISCLOSURES[ent.cloudId];
      return {
        title: d.canadianLabel,
        provenance: d.provenance,
        metric: d.regionTag,
        residency: `${d.residencyDisclosure} · Click to inspect`,
      };
    }
    const lm = SPATIAL_LANDMARKS[ent.landmarkId];
    return {
      title: lm.shortLabel,
      provenance: lm.provenance,
      metric: lm.primaryMetric,
      residency: `${lm.zoneLabel} · Click to inspect`,
    };
  }, [hoveredEntity, fabric.cells]);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2">
      {/* Unobstructed Three-Zone Architectural 3D Viewport (Fills Exact Viewport Height — Zero Clipping) */}
      <section
        aria-label="SKIES Three-Zone Sovereign 3D Spatial Fabric"
        data-testid="skies-spatial-viewport"
        data-active-cells={activeCells.length}
        data-selected-slot={fabric.selectedSlotIndex}
        data-vlink-mode={fabric.vlinkMode}
        data-cloud-coupling={fabric.cloudCoupling}
        data-cr0-code={sequencerBus.cr0Code}
        data-worker-ms={fabric.lastWorkerComputeMs}
        data-private-pct={swTelemetry.privateComputePct}
        data-tflops={swTelemetry.allocatedTflops}
        data-cpu-pct={swTelemetry.cpuAllocationPct}
        data-gpu-pct={swTelemetry.gpuAllocationPct}
        className="relative w-full flex-1 min-h-0 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#090d12]"
      >
        {/* Dedicated Empty WebGL Mount Container */}
        <div ref={canvasMountRef} className="w-full h-full" />

        {contextStatus === 'lost' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#090d12] text-slate-300 text-xs font-mono">
            WebGL context paused — restoring pre-warmed 3D spatial fabric…
          </div>
        )}

        {/* Top Bar Overlay inside Viewport: Single-Row Left Identity | Center Intent Search | Right Switches */}
        <div className="pointer-events-none absolute top-3 inset-x-3.5 z-20 flex items-center justify-between gap-2">
          {/* Left: Calm 2-Line Identity & Live CR0 Status */}
          <div className="min-w-0 shrink-0">
            <div className="text-[10px] font-mono tracking-wide flex items-center gap-1.5 whitespace-nowrap">
              <span className={isAirGap ? 'text-emerald-400 font-semibold' : 'text-sky-400 font-semibold'}>
                {isAirGap ? 'PRIVATE ONLY' : 'PRIVATE + CLOUD'}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-300 tabular-nums">
                {swTelemetry.cpuAllocationPct}% CPU / {swTelemetry.gpuAllocationPct}% GPU
              </span>
              <span className="hidden xl:inline text-slate-600" aria-hidden="true">·</span>
              <span className="hidden xl:inline text-emerald-400">0 B Exposed</span>
            </div>
            <h2 className="text-sm font-semibold text-white tracking-tight mt-0.5 leading-none whitespace-nowrap">
              Where the cloud meets its private side.
            </h2>
          </div>

          {/* Center: Minimalist Intent Command Bar (5-Stage Execution Loop) */}
          <div className="pointer-events-auto relative flex-1 min-w-[140px] max-w-xs mx-1">
            <form
              onSubmit={handleIntentSubmit}
              className="flex items-center rounded-md border border-slate-700 bg-[#0d1420] px-2 py-1 shadow-lg focus-within:border-sky-500"
            >
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-1.5" aria-hidden="true" />
              <label htmlFor="skies-intent-input" className="sr-only">
                Ask Skies to find, build, deploy, or troubleshoot
              </label>
              <input
                id="skies-intent-input"
                type="text"
                value={intentInput}
                onFocus={() => setIntentMenuOpen(true)}
                onChange={(e) => setIntentInput(e.target.value)}
                placeholder="Ask Skies to find, build, deploy, or troubleshoot…"
                className="w-full min-w-0 bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                className="ml-1.5 px-2 py-0.5 text-[10px] font-mono font-semibold rounded bg-sky-600 text-white hover:bg-sky-500 transition-colors cursor-pointer shrink-0"
              >
                Plan
              </button>
            </form>

            {intentMenuOpen && (
              <div className="absolute left-0 right-0 mt-1 rounded-md border border-slate-700 bg-[#0d1420] shadow-2xl p-2 space-y-1 z-30">
                <div className="flex items-center justify-between px-1.5 pb-1 border-b border-slate-800 text-[10px] font-mono text-slate-400">
                  <span>DECLARATIVE INTENT EXAMPLES</span>
                  <button
                    type="button"
                    onClick={() => setIntentMenuOpen(false)}
                    aria-label="Close intent suggestions"
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
                {SAMPLE_INTENT_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => executeIntentQuery(sample)}
                    className="w-full text-left px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800 rounded transition-colors cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Master Cloud Cut Switch + VLink Switch + Labels Toggle + Info */}
          <div className="pointer-events-auto flex items-center justify-end gap-1 shrink-0">
            <div
              role="group"
              aria-label="Master Cloud Cut Switch"
              className="inline-flex items-center rounded-md border border-slate-700 bg-[#0d1420] p-0.5 shadow-lg"
            >
              {(
                [
                  { id: 'separated', label: 'AIR-GAP' },
                  { id: 'intertwined', label: 'INTERTWINED' },
                ] as { id: CloudCouplingMode; label: string }[]
              ).map((opt) => {
                const selected = fabric.cloudCoupling === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => dispatchToWorker({ type: 'SET_CLOUD_COUPLING', mode: opt.id })}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono rounded transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? opt.id === 'separated'
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'bg-sky-600 text-white font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.id === 'separated' && <ShieldCheck className="w-3 h-3" aria-hidden="true" />}
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="VLink Speed and Rendering Switch"
              className="inline-flex items-center rounded-md border border-slate-700 bg-[#0d1420] p-0.5"
            >
              <span className="px-1 text-[10px] font-mono text-slate-400 flex items-center">
                <Zap className="w-3 h-3 text-sky-400" aria-hidden="true" />
              </span>
              {(['stealth', 'turbo', 'hyper'] as VLinkSwitchMode[]).map((mode) => {
                const prof = VLINK_SWITCH_PROFILES[mode];
                const isSelected = fabric.vlinkMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => dispatchToWorker({ type: 'SET_VLINK_MODE', mode })}
                    className={`px-1.5 py-1 text-[10px] font-mono rounded transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? mode === 'hyper'
                          ? 'bg-sky-600 text-white font-semibold'
                          : 'bg-slate-700 text-white font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {prof.shortLabel}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowSpatialLabels((v) => !v)}
              aria-pressed={showSpatialLabels}
              aria-label={showSpatialLabels ? 'Hide 3D spatial labels' : 'Show 3D spatial labels'}
              className={`inline-flex items-center gap-1 px-2 py-1.5 text-[10px] font-mono rounded-md border transition-colors cursor-pointer ${
                showSpatialLabels
                  ? 'border-sky-600/70 bg-[#0d1928] text-sky-300'
                  : 'border-slate-700 bg-[#0d1420] text-slate-400 hover:text-white'
              }`}
            >
              {showSpatialLabels ? (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden 2xl:inline">Labels</span>
            </button>

            <button
              type="button"
              onClick={() => setShowArchitectureNote((v) => !v)}
              aria-label="Toggle Three-Zone architecture guide"
              aria-expanded={showArchitectureNote}
              className="p-1.5 rounded-md border border-slate-700 bg-[#0d1420] text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Info className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Toggleable 3D-Projected Spatial Labels (Clickable — Immediately Explains Every Zone & Plinth) */}
        {showSpatialLabels && (
          <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
            {projectedAnchors
              .filter((a) => a.visible)
              .map((anchor) => (
                <button
                  key={anchor.id}
                  type="button"
                  onClick={() => setSelectedEntity(anchor.entity)}
                  style={{
                    left: `${anchor.x}px`,
                    top: `${anchor.y}px`,
                    transform: 'translate(-50%, -100%)',
                  }}
                  className={`pointer-events-auto absolute px-2 py-1 rounded border text-left transition-colors shadow-lg cursor-pointer ${ANCHOR_TONE_CLASS[anchor.tone]}`}
                >
                  <div className="text-[10px] font-mono font-semibold leading-none whitespace-nowrap">
                    {anchor.label}
                  </div>
                  {anchor.sublabel && (
                    <div className="text-[9px] font-mono opacity-80 mt-0.5 leading-none whitespace-nowrap">
                      {anchor.sublabel}
                    </div>
                  )}
                </button>
              ))}
          </div>
        )}

        {/* Tier 1: Just-in-Time Hover Tooltip (<=4 Lines, Zero Backdrop Blur) */}
        {hoverMeta && hoveredEntity && (
          <div
            role="tooltip"
            style={{
              left: `${Math.min(hoveredEntity.x + 14, 960)}px`,
              top: `${Math.max(hoveredEntity.y - 12, 68)}px`,
            }}
            className="pointer-events-none absolute z-30 w-64 rounded-md border border-slate-600 bg-[#0c131e] px-2.5 py-2 text-[11px] shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-white truncate">{hoverMeta.title}</span>
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 shrink-0">
                {hoverMeta.provenance}
              </span>
            </div>
            <div className="text-[10px] font-mono text-emerald-300 mt-0.5 truncate">
              {hoverMeta.metric}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5 truncate">{hoverMeta.residency}</div>
          </div>
        )}

        {/* Tier 2: Interactive Selected Object Inspector Card (Works even when bottom dock is collapsed!) */}
        {selectedEntity && (
          <div className="absolute top-[4.5rem] left-3.5 z-20">
            <SpatialObjectInspector
              entity={selectedEntity}
              fabric={fabric}
              onDispatch={dispatchToWorker}
              onOpenLocksTab={() => openDockTab('locks')}
              onClose={() => setSelectedEntity(null)}
            />
          </div>
        )}

        {/* Compact 5-Stage Intent Execution Card (Anchored Top-Right below Switches) */}
        {activeIntentPlan && (
          <div
            role="status"
            data-testid="intent-plan-card"
            className="absolute top-[4.5rem] right-3.5 z-20 w-[355px] max-w-[90vw] rounded-lg border border-sky-600/60 bg-[#0d1522] p-3.5 text-xs text-slate-200 shadow-2xl space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-mono text-sky-400 font-semibold uppercase">
                  5-Stage Policy Execution Plan
                </div>
                <div className="text-xs font-semibold text-white mt-0.5 leading-snug">
                  {activeIntentPlan.matchedScenario}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveIntentPlan(null)}
                aria-label="Dismiss intent plan"
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <ol className="space-y-1 text-[11px]">
              {activeIntentPlan.stages.map((st, idx) => (
                <li key={st.stage} className="flex items-start gap-2">
                  <span
                    className={`font-mono text-[10px] font-semibold shrink-0 mt-0.5 ${
                      st.status === 'completed'
                        ? 'text-emerald-400'
                        : st.status === 'awaiting-approval'
                          ? 'text-amber-300'
                          : 'text-sky-400'
                    }`}
                  >
                    {idx + 1}. {st.stage}:
                  </span>
                  <span className="text-slate-300 leading-snug">{st.detail}</span>
                </li>
              ))}
            </ol>

            <div className="pt-1.5 border-t border-slate-800 text-[10px] font-mono text-emerald-300">
              {activeIntentPlan.residencyNote}
            </div>
          </div>
        )}

        {/* Optional Concise Architecture Explainer Overlay */}
        {showArchitectureNote && !activeIntentPlan && (
          <div className="absolute top-16 right-4 z-20 w-[360px] max-w-[90vw] rounded-lg border border-slate-700 bg-[#0d1420] p-4 text-xs text-slate-300 space-y-2 shadow-xl">
            <div className="font-semibold text-white flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                Three-Zone Canadian Spatial Workspace
              </span>
              <button
                type="button"
                onClick={() => setShowArchitectureNote(false)}
                aria-label="Close architecture guide"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <p className="leading-relaxed text-slate-400">
              <strong className="text-teal-300">Zone 1 (West · Left):</strong> Canadian Private Vault (TorIX · QIX · VanIX) housing your :ro Golden Master, VIRTUALBD CSI, and 4-layer containment.
            </p>
            <p className="leading-relaxed text-slate-400">
              <strong className="text-sky-300">Zone 2 (Center):</strong> Pre-warmed cells, vChip die, frosted Write Fence (CR1), Bucket B (12.80 ms Redis lock ring), O(1) Key-Shred Plinth, and Hardware Key Dock.
            </p>
            <p className="leading-relaxed text-slate-400">
              <strong className="text-indigo-300">Zone 3 (East · Right):</strong> AWS Montreal, Azure Toronto, Google Montreal &amp; Edge burst towers receiving Mode A blinded payloads only. Click any 3D object to inspect.
            </p>
          </div>
        )}

        {/* Unified Collapsible Bottom Control & Power Switchboard Dock */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(980px,96%)]">
          {/* Always-Accessible Compact Dock Strip */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 mb-1.5">
            <div
              role="tablist"
              aria-label="Spatial Dock Mode"
              className="inline-flex flex-wrap items-center rounded-md border border-slate-700 bg-[#0d1420] p-0.5 shadow-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!dockCollapsed && dockMode === 'controls'}
                onClick={() => openDockTab('controls')}
                className={`px-2.5 py-1 text-[11px] font-mono rounded transition-colors cursor-pointer whitespace-nowrap ${
                  !dockCollapsed && dockMode === 'controls'
                    ? 'bg-slate-700 text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Spatial Control
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!dockCollapsed && dockMode === 'switchboard'}
                onClick={() => openDockTab('switchboard')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded transition-colors cursor-pointer whitespace-nowrap ${
                  !dockCollapsed && dockMode === 'switchboard'
                    ? 'bg-sky-600 text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                Compute Routing
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!dockCollapsed && dockMode === 'locks'}
                onClick={() => openDockTab('locks')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded transition-colors cursor-pointer whitespace-nowrap ${
                  !dockCollapsed && dockMode === 'locks'
                    ? 'bg-sky-600 text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Lock className="w-3 h-3" aria-hidden="true" />
                Resource Locks
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!dockCollapsed && dockMode === 'optical'}
                onClick={() => openDockTab('optical')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded transition-colors cursor-pointer whitespace-nowrap ${
                  !dockCollapsed && dockMode === 'optical'
                    ? 'bg-sky-600 text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <QrCode className="w-3 h-3" aria-hidden="true" />
                Optical &amp; MCP
              </button>
            </div>

            <div className="inline-flex items-center rounded-md border border-slate-700 bg-[#0d1420] p-0.5 shadow-lg" role="group" aria-label="Camera Viewpoints">
              {(
                [
                  { id: 'overview', label: '3-Zone' },
                  { id: 'private-side', label: 'Vault' },
                  { id: 'boundary', label: 'Fence' },
                ] as { id: CameraPreset; label: string }[]
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => handleCameraPreset(cam.id)}
                  className={`px-2 py-1 text-[10px] font-mono rounded transition-colors cursor-pointer whitespace-nowrap ${
                    cameraPreset === cam.id
                      ? 'bg-slate-700 text-white font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              aria-expanded={!dockCollapsed}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono rounded-md border border-slate-700 bg-[#0d1420] text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer whitespace-nowrap shadow-lg"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3 h-3" aria-hidden="true" />
                  Expand (H)
                </>
              ) : (
                <>
                  <ChevronDown className="w-3 h-3" aria-hidden="true" />
                  Hide (H)
                </>
              )}
            </button>

            {onOpenShowcaseModal && (
              <button
                type="button"
                onClick={onOpenShowcaseModal}
                data-testid="open-addon-showcase-spatial"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono font-semibold rounded-md border border-cyan-400/60 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 shadow-[0_0_16px_-4px_rgba(34,211,238,0.5)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3 text-cyan-300" aria-hidden="true" />
                Private Vault Add-On
              </button>
            )}
          </div>

          {!dockCollapsed && dockMode === 'switchboard' && (
            <div
              role="tabpanel"
              aria-label="vChip Internal Compute Switchboard"
              className="rounded-lg border border-slate-700/90 bg-[#0d1420] p-3 space-y-2.5 shadow-2xl"
            >
              {/* Row 1: vChip Compute Target + Allocation Slider + Presets */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label="vChip Compute Target"
                    className="inline-flex items-center rounded border border-slate-700 bg-[#090d14] p-0.5"
                  >
                    {(
                      [
                        { id: 'cpu', label: 'CPU' },
                        { id: 'both', label: 'CPU + GPU' },
                        { id: 'gpu', label: 'GPU' },
                      ] as { id: ComputeTargetMode; label: string }[]
                    ).map((m) => {
                      const active = fabric.switchboard.computeTarget === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            dispatchToWorker({
                              type: 'UPDATE_SWITCHBOARD',
                              patch: { computeTarget: m.id },
                            })
                          }
                          className={`px-2 py-0.5 text-[11px] font-mono rounded transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? m.id === 'cpu'
                                ? 'bg-emerald-600 text-white font-semibold'
                                : m.id === 'gpu'
                                  ? 'bg-sky-600 text-white font-semibold'
                                  : 'bg-slate-700 text-white font-semibold'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
                    <label htmlFor="vchip-cpu-gpu-slider" className="text-emerald-400 whitespace-nowrap">
                      CPU {swTelemetry.cpuAllocationPct}%
                    </label>
                    <input
                      id="vchip-cpu-gpu-slider"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={swTelemetry.cpuAllocationPct}
                      onChange={(e) =>
                        dispatchToWorker({
                          type: 'UPDATE_SWITCHBOARD',
                          patch: { cpuAllocationPct: Number(e.target.value) },
                        })
                      }
                      aria-label="vChip CPU versus GPU Compute Power Allocation"
                      className="w-24 accent-sky-500 cursor-pointer"
                    />
                    <span className="text-sky-400 whitespace-nowrap">
                      GPU {swTelemetry.gpuAllocationPct}%
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1" role="group" aria-label="Switchboard Power Presets">
                  {(['all-private', 'hybrid-smart', 'cloud-surge'] as SwitchboardPresetId[]).map((pid) => {
                    const p = SWITCHBOARD_PRESETS[pid];
                    const active = swTelemetry.activePreset === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        title={p.summary}
                        onClick={() => dispatchToWorker({ type: 'APPLY_SWITCHBOARD_PRESET', preset: pid })}
                        className={`px-2 py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? pid === 'all-private'
                              ? 'border-emerald-500 bg-emerald-600 text-white font-semibold'
                              : pid === 'cloud-surge'
                                ? 'border-amber-500 bg-amber-600 text-white font-semibold'
                                : 'border-sky-500 bg-sky-600 text-white font-semibold'
                            : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {pid === 'all-private'
                          ? 'All-Private'
                          : pid === 'hybrid-smart'
                            ? 'Hybrid Smart'
                            : 'Cloud Surge'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 2: Modeled Routing Estimate (Clearly Labeled — Non-Hardware) */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] text-slate-300">
                      {t.spatialModeledBadge}
                    </span>
                    <span className="text-emerald-400">~{swTelemetry.cpuOpsPerSecK} kOps/s CPU</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-sky-400">
                      ~{swTelemetry.allocatedTflops} TFLOPS · ~{swTelemetry.throughputTokPerSec} tok/s
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-amber-300">
                      est. ${swTelemetry.estimatedHourlyUsd.toFixed(2)}/hr
                      {swTelemetry.savingsVsAllCloudPct > 0 && (
                        <span className="text-emerald-400"> (Model -{swTelemetry.savingsVsAllCloudPct}%)</span>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">
                      Dispatch Model: <span className="text-white">{swTelemetry.vchipDispatchLatencyUs} µs</span>
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-emerald-400 font-semibold">Policy Split · Private Exposed: 0 B</span>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden flex" aria-hidden="true">
                  <div
                    className="bg-emerald-500 transition-all duration-200"
                    style={{ width: `${swTelemetry.privateComputePct}%` }}
                  />
                  <div
                    className="bg-sky-500 transition-all duration-200"
                    style={{ width: `${swTelemetry.cloudBurstPct}%` }}
                  />
                </div>
              </div>

              {/* Row 3: 4 Physical Circuit Breakers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <div className="rounded-md border border-slate-800 bg-[#090d14] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-200 font-semibold">SEC Math</span>
                    <span className={fabric.switchboard.secMode === 'local' ? 'text-emerald-400' : 'text-sky-400'}>
                      {fabric.switchboard.secMode === 'local' ? 'LOCAL' : 'BURST'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      aria-pressed={fabric.switchboard.secMode === 'local'}
                      onClick={() => dispatchToWorker({ type: 'UPDATE_SWITCHBOARD', patch: { secMode: 'local' } })}
                      className={`py-1 text-[10px] font-mono rounded border transition-colors cursor-pointer ${
                        fabric.switchboard.secMode === 'local'
                          ? 'border-emerald-600 bg-emerald-950/70 text-emerald-300 font-semibold'
                          : 'border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Local AVX2
                    </button>
                    <button
                      type="button"
                      aria-pressed={fabric.switchboard.secMode === 'hybrid-burst'}
                      onClick={() =>
                        dispatchToWorker({ type: 'UPDATE_SWITCHBOARD', patch: { secMode: 'hybrid-burst' } })
                      }
                      className={`py-1 text-[10px] font-mono rounded border transition-colors cursor-pointer ${
                        fabric.switchboard.secMode === 'hybrid-burst'
                          ? 'border-sky-600 bg-sky-950/70 text-sky-300 font-semibold'
                          : 'border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Cloud Gate
                    </button>
                  </div>
                </div>

                <div className="rounded-md border border-slate-800 bg-[#090d14] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-200 font-semibold">vChip Rail</span>
                    <span className={fabric.switchboard.vchipRoute === 'private' ? 'text-emerald-400' : 'text-sky-400'}>
                      {fabric.switchboard.vchipRoute === 'private' ? 'PRIVATE' : 'CLOUD'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      aria-pressed={fabric.switchboard.vchipRoute === 'private'}
                      onClick={() => dispatchToWorker({ type: 'UPDATE_SWITCHBOARD', patch: { vchipRoute: 'private' } })}
                      className={`py-1 text-[10px] font-mono rounded border transition-colors cursor-pointer ${
                        fabric.switchboard.vchipRoute === 'private'
                          ? 'border-emerald-600 bg-emerald-950/70 text-emerald-300 font-semibold'
                          : 'border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Private Silicon
                    </button>
                    <button
                      type="button"
                      aria-pressed={fabric.switchboard.vchipRoute === 'cloud-burst'}
                      onClick={() =>
                        dispatchToWorker({ type: 'UPDATE_SWITCHBOARD', patch: { vchipRoute: 'cloud-burst' } })
                      }
                      className={`py-1 text-[10px] font-mono rounded border transition-colors cursor-pointer ${
                        fabric.switchboard.vchipRoute === 'cloud-burst'
                          ? 'border-sky-600 bg-sky-950/70 text-sky-300 font-semibold'
                          : 'border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Nitro Burst
                    </button>
                  </div>
                </div>

                <div className="rounded-md border border-slate-800 bg-[#090d14] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-200 font-semibold">VirtualDB</span>
                    <span
                      className={fabric.switchboard.virtualDbRoute === 'private' ? 'text-emerald-400' : 'text-sky-400'}
                    >
                      {fabric.switchboard.virtualDbRoute === 'private' ? 'CoW RAM' : ':ro CACHE'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      aria-pressed={fabric.switchboard.virtualDbRoute === 'private'}
                      onClick={() =>
                        dispatchToWorker({ type: 'UPDATE_SWITCHBOARD', patch: { virtualDbRoute: 'private' } })
                      }
                      className={`py-1 text-[10px] font-mono rounded border transition-colors cursor-pointer ${
                        fabric.switchboard.virtualDbRoute === 'private'
                          ? 'border-emerald-600 bg-emerald-950/70 text-emerald-300 font-semibold'
                          : 'border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Private RAM
                    </button>
                    <button
                      type="button"
                      aria-pressed={fabric.switchboard.virtualDbRoute === 'cloud-cache'}
                      onClick={() =>
                        dispatchToWorker({ type: 'UPDATE_SWITCHBOARD', patch: { virtualDbRoute: 'cloud-cache' } })
                      }
                      className={`py-1 text-[10px] font-mono rounded border transition-colors cursor-pointer ${
                        fabric.switchboard.virtualDbRoute === 'cloud-cache'
                          ? 'border-sky-600 bg-sky-950/70 text-sky-300 font-semibold'
                          : 'border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Cloud Cache
                    </button>
                  </div>
                </div>

                <div className="rounded-md border border-slate-800 bg-[#090d14] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-200 font-semibold">vGPU Power</span>
                    <span
                      className={
                        fabric.switchboard.vgpuRail === 'eco-private'
                          ? 'text-emerald-400'
                          : fabric.switchboard.vgpuRail === 'surge-cloud'
                            ? 'text-amber-400'
                            : 'text-sky-400'
                      }
                    >
                      {swTelemetry.activePowerWatts}W
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'eco-private', label: 'Eco' },
                        { id: 'balanced-hybrid', label: 'Hybrid' },
                        { id: 'surge-cloud', label: 'Surge' },
                      ] as { id: VGpuPowerRail; label: string }[]
                    ).map((rail) => {
                      const active = fabric.switchboard.vgpuRail === rail.id;
                      return (
                        <button
                          key={rail.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => dispatchToWorker({ type: 'UPDATE_SWITCHBOARD', patch: { vgpuRail: rail.id } })}
                          className={`py-1 text-[10px] font-mono rounded border transition-colors cursor-pointer ${
                            active
                              ? rail.id === 'eco-private'
                                ? 'border-emerald-600 bg-emerald-950/70 text-emerald-300 font-semibold'
                                : rail.id === 'surge-cloud'
                                  ? 'border-amber-600 bg-amber-950/70 text-amber-300 font-semibold'
                                  : 'border-sky-600 bg-sky-950/70 text-sky-300 font-semibold'
                              : 'border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {rail.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Row 4: Zero-Copy Bus + WebAuthn Hardware Gate */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-[11px] font-mono">
                <span className="text-slate-400">
                  Zero-Copy Bus: /dev/shm + virtio-vsock · VLink QUIC (UDP/443 · Ch. 100000) · AAL3 Assessment Pending
                </span>
                <div className="flex items-center gap-2">
                  {fidoVerdict && (
                    <span
                      data-testid="fido-gate-status"
                      className={fidoVerdict.allowed ? 'text-emerald-400' : 'text-red-400'}
                    >
                      {fidoVerdict.assurance} · UP={String(fidoVerdict.up)} · UV={String(fidoVerdict.uv)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleTestFido2Gate}
                    disabled={fidoChecking}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono rounded border border-emerald-800 bg-emerald-950/50 text-emerald-300 hover:bg-emerald-900/60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <KeyRound className="w-3 h-3" aria-hidden="true" />
                    {fidoChecking ? 'Verifying…' : 'Test Hardware Key Gate'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {!dockCollapsed && dockMode === 'controls' && (
            <div className="rounded-lg border border-slate-700/90 bg-[#0d1420] p-3.5 space-y-3 shadow-2xl">
              <form onSubmit={handleSpinUp} className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor="spatial-cell-input">
                  Container or repository name
                </label>
                <input
                  id="spatial-cell-input"
                  type="text"
                  value={cellNameInput}
                  onChange={(e) => setCellNameInput(e.target.value)}
                  placeholder="Type repo or service name to spin up from pre-warmed pool…"
                  className="flex-1 min-w-[200px] px-3 py-1.5 text-xs font-mono rounded-md border border-slate-700 bg-[#090d14] text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
                <label className="sr-only" htmlFor="spatial-runtime-select">
                  Isolation runtime
                </label>
                <select
                  id="spatial-runtime-select"
                  value={runtimeInput}
                  onChange={(e) => setRuntimeInput(e.target.value as SpatialRuntime)}
                  className="px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-700 bg-[#090d14] text-slate-200 cursor-pointer"
                >
                  <option value="Firecracker KVM">Firecracker KVM</option>
                  <option value="WASI 0.2 WIT">WASI 0.2 WIT</option>
                  <option value="Kata + Tetragon">Kata + Tetragon</option>
                  <option value="SEV-SNP Enclave">SEV-SNP Enclave</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-sky-600 text-white hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Spin Up Cell
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-800 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 font-mono">
                    <span className="text-white font-semibold">{selectedCell.name}</span>
                    <span className="text-slate-500" aria-hidden="true">·</span>
                    <span className="text-sky-400">{selectedCell.runtime}</span>
                    <span className="text-slate-500" aria-hidden="true">·</span>
                    <span className="text-emerald-400 tabular-nums">
                      Origin Diff: {selectedCell.hostOriginDiffBytes} B (:ro)
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate max-w-[460px]">
                    {errorMsg ? <span className="text-amber-400">{errorMsg}</span> : selectedCell.lastEvent}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      dispatchToWorker({ type: 'SIMULATE_ATTACK', slotIndex: fabric.selectedSlotIndex })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-red-900 bg-red-950/50 text-red-300 hover:bg-red-900/60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                    Test Attack
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      dispatchToWorker({ type: 'SEAL_COLD_KEY', slotIndex: fabric.selectedSlotIndex })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-emerald-900 bg-emerald-950/50 text-emerald-300 hover:bg-emerald-900/60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    Hardware Key Seal
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatchToWorker({ type: 'TOGGLE_CLOUD', cloudId: 'cloudflare' })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Cloud className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                    Toggle Edge
                  </button>
                  {selectedCell.status !== 'warm-standby' && (
                    <button
                      type="button"
                      onClick={() =>
                        dispatchToWorker({ type: 'RECLAIM_CELL', slotIndex: fabric.selectedSlotIndex })
                      }
                      aria-label="Evaporate cell back to pre-warmed pool"
                      className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-md border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      Reclaim
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {!dockCollapsed && dockMode === 'locks' && (
            <ResourceCoordinationPanel
              coordination={coordination}
              bus={sequencerBus}
              onSelectResource={(resourceId) =>
                setCoordination((prev) => ({ ...prev, selectedResourceId: resourceId }))
              }
              onRenewLease={(resourceId) => {
                void handleLiveCoordinationAction(resourceId, 'renew-lease');
              }}
              onApproveCommit={(resourceId) => {
                void handleLiveCoordinationAction(resourceId, 'approve-commit');
              }}
              onSimulateStaleFence={(resourceId) => {
                void handleLiveCoordinationAction(resourceId, 'stale-fence');
              }}
              onEmergencyStop={(resourceId) => {
                void handleLiveCoordinationAction(resourceId, 'e-stop');
              }}
            />
          )}

          {!dockCollapsed && dockMode === 'optical' && (
            <OpticalMcpPanel
              pointer={microQrPointer}
              packet={opticalPacket}
              vdb={vdbOverlay}
              activeOp={mcpResult}
              onRunMcpOp={(opId) => {
                void handleRunLiveMcpOp(opId);
              }}
            />
          )}
        </div>
      </section>

      {/* Whisper-Quiet Single-Line Footer with WebXR Stub Status & Quick Jumps */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
        <span className="truncate">
          {isAirGap
            ? `Private Only · 0 Cloud Burst · 48h Ghost TTL`
            : `Private + Cloud · ${activeCells.length}/${SPATIAL_POOL_CAPACITY} Active · 48h Ghost TTL`}
        </span>

        {onNavigateTab && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('sovereign-fabric')}
              className="inline-flex items-center gap-0.5 text-slate-600 dark:text-slate-300 hover:text-sky-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              Hybrid Fabric
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            </button>
            <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigateTab('deploy')}
              className="inline-flex items-center gap-0.5 text-slate-600 dark:text-slate-300 hover:text-sky-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              Deploy
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            </button>
            <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigateTab('evidence-outreach')}
              className="inline-flex items-center gap-0.5 text-slate-600 dark:text-slate-300 hover:text-sky-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              Proof &amp; Buyers
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            </button>
            <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigateTab('audit')}
              className="inline-flex items-center gap-0.5 text-slate-600 dark:text-slate-300 hover:text-sky-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              Lab Receipts
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            </button>
            <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigateTab('ecobe')}
              className="inline-flex items-center gap-0.5 text-slate-600 dark:text-slate-300 hover:text-sky-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              Architecture
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Permanent December Holiday Pill — Snow toggle all December; Christmas Gift ONLY appears on Dec 25 */}
      {seasonalStatus.isDecember && (
        <div className="fixed bottom-4 left-4 z-30 inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-slate-950/85 backdrop-blur-md px-2 py-1 text-[11px] font-medium text-sky-100 shadow-lg shadow-sky-950/50">
          <button
            type="button"
            onClick={() => setWinterEnabled((v) => !v)}
            className={`rounded-full px-2 py-0.5 transition cursor-pointer ${
              winterEnabled ? 'bg-sky-500/25 text-sky-200' : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Toggle December snow & frost atmosphere"
          >
            ❄ {winterEnabled ? 'Snow On' : 'Snow Off'}
          </button>
          {seasonalStatus.isChristmasDay && (
            <>
              <span className="text-slate-600" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={() => setGiftModalOpen(true)}
                className="rounded-full px-2 py-0.5 text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer"
                title="Open Skies by Veklom Christmas Day Gift Pack"
              >
                🎁 Christmas Gift
              </button>
            </>
          )}
        </div>
      )}

      <FirstLaunchWelcomeModal open={welcomeModalOpen} onClose={() => setWelcomeModalOpen(false)} />
      <SkiesHolidayGiftModal open={giftModalOpen} onClose={() => setGiftModalOpen(false)} />
    </div>
  );
}
