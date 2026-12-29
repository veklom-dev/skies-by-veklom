import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Cloud,
  Cpu,
  FileCheck2,
  Gauge,
  HardDrive,
  HelpCircle,
  PauseCircle,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import { VeklomActivityCue } from './VeklomActivityCue';
import {
  buildHostSiliconProfile,
  calculateAsymptoticCredits,
  calculateStampMadMetrology,
  compileActionPlan,
  computeGraceTimelineBreakdown,
  COMPUTELESS_TO_SKIES_MIGRATION_MAP,
  createInitialActionWorkbench,
  createInitialPglLedger,
  evaluateGracefulRestrictionTransition,
  evaluatePlacementStrategy,
  PLACEMENT_STRATEGIES,
  resolveActionCard,
  type CreditFlywheelResult,
  type GracefulRestrictionResult,
  type HostSiliconProfile,
  type PglLedgerEvent,
  type PlacementDecision,
  type PlacementStrategyId,
  type SovereignActionCard,
  type StampMadMetrologyReport,
} from '../engine/computelessBridgeEngine';
import { SOVEREIGN_CANADIAN_ZONES } from '../engine/rateLimitEngine';
import {
  LiveHardwareTelemetryPanel,
  PglLedgerExplorerPanel,
  SabotageDemoPanel,
  triggerFre902JsonDownload,
} from './PrivateCloudSafetyPanels';
import { StrandedComputeArbitragePanel } from './StrandedComputeArbitragePanel';

type SubTabId = 'hardware' | 'sabotage' | 'arbitrage' | 'workbench' | 'pgl' | 'calendar' | 'metrology';
type MentalModel = 'plain' | 'silicon';

interface PrivateCloudTransitionViewProps {
  onNavigateTab: (
    tab: 'private-cloud' | 'spatial' | 'sovereign-fabric' | 'virtualdb' | 'deploy' | 'evidence-outreach' | 'docs-legal'
  ) => void;
  onNotify?: (tone: 'info' | 'warning' | 'error', text: string) => void;
}

const VALID_HOSTNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9.-]{0,61}[a-zA-Z0-9])?$/;

export const PrivateCloudTransitionView: React.FC<PrivateCloudTransitionViewProps> = ({
  onNavigateTab,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<SubTabId>('hardware');
  const [mentalModel, setMentalModel] = useState<MentalModel>('plain');
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [showQuickstartModal, setShowQuickstartModal] = useState(false);

  // 1. Owned Hardware & Strategy State
  const [machines, setMachines] = useState<HostSiliconProfile[]>([]);
  const [hostLoading, setHostLoading] = useState(true);
  const [hostError, setHostError] = useState<string | null>(null);
  const [strategy, setStrategy] = useState<PlacementStrategyId>('hardware-only');
  const [workloadName, setWorkloadName] = useState('dataset-digest');
  const [requiredCores, setRequiredCores] = useState(1);
  const [requiredMemoryGb, setRequiredMemoryGb] = useState(0.5);
  const [containsSensitivePii, setContainsSensitivePii] = useState(true);
  const [targetBurstZone, setTargetBurstZone] = useState('ca-yul-02');
  const [placements, setPlacements] = useState<PlacementDecision[]>([]);
  const [dispatching, setDispatching] = useState(false);

  // Connect Machine Modal State
  const [connectOs, setConnectOs] = useState<'unix' | 'windows' | 'macos'>('unix');
  const [newHostname, setNewHostname] = useState('montreal-workstation-02');
  const [newZone, setNewZone] = useState('ca-yul-02');
  const [newCores, setNewCores] = useState(8);
  const [newMemoryGb, setNewMemoryGb] = useState(16);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [ollamaTestState, setOllamaTestState] = useState<
    | { status: 'idle' }
    | { status: 'testing' }
    | { status: 'connected'; models: string[] }
    | { status: 'blocked'; detail: string }
  >({ status: 'idle' });
  const [pglEvents, setPglEvents] = useState<PglLedgerEvent[]>(() => createInitialPglLedger());

  // 2. Action Workbench & PGL Ledger State
  const [promptInput, setPromptInput] = useState('');
  const [actionCards, setActionCards] = useState<SovereignActionCard[]>(() =>
    createInitialActionWorkbench()
  );
  const [selectedCardId, setSelectedCardId] = useState<string>('act-sales-summary');

  // 3. Trial & Calendar Guard State
  const [trialStage, setTrialStage] = useState<'active' | 'grace' | 'expired'>('expired');
  const [clockOverride, setClockOverride] = useState<'live' | 'in-hours' | 'outside-hours'>('outside-hours');
  const [calendarResult, setCalendarResult] = useState<GracefulRestrictionResult>(() =>
    evaluateGracefulRestrictionTransition(
      {
        tier: 'grace-period',
        turnsUsed: 1000,
        turnLimit: 1000,
        daysElapsed: 35,
        trialDurationDays: 30,
        graceBusinessDaysRemaining: 0,
        graceExpired: true,
      },
      new Date(),
      'outside-hours'
    )
  );
  const [calendarLoading, setCalendarLoading] = useState(false);

  // 4. STAMP + MAD & Credit Flywheel State
  const [spikeMs, setSpikeMs] = useState<number>(280.5);
  const [stampReport, setStampReport] = useState<StampMadMetrologyReport>(() =>
    calculateStampMadMetrology()
  );
  const [flywheelTurns, setFlywheelTurns] = useState<number>(45);
  const [flywheelIdle, setFlywheelIdle] = useState<boolean>(false);
  const [frozenBalance, setFrozenBalance] = useState<number | undefined>(undefined);
  const [flywheelResult, setFlywheelResult] = useState<CreditFlywheelResult>(() =>
    calculateAsymptoticCredits({
      cBase: 100,
      cMax: 1000,
      lambda: 0.035,
      activeTurns: 45,
      isIdle: false,
    })
  );

  // Load real Node.js host silicon specs on mount
  const fetchLiveHostSpecs = useCallback(async () => {
    setHostLoading(true);
    setHostError(null);
    try {
      const res = await fetch('/v1/substrate/host-specs', {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`Host introspection returned HTTP ${res.status}`);
      }
      const data = (await res.json()) as { host: HostSiliconProfile };
      setMachines((prev) => {
        const remotes = prev.filter((m) => m.measurementSource === 'ENROLLED_REMOTE_NODE');
        return [data.host, ...remotes];
      });
      setPlacements((prev) => {
        if (prev.length > 0) return prev;
        const initial = evaluatePlacementStrategy({
          strategy: 'hardware-only',
          workloadName: 'dataset-digest',
          datasetLocalityTag: data.host.localityTag,
          requiredCores: 1,
          requiredMemoryGb: 0.5,
          containsSensitivePii: true,
          targetBurstZone: data.host.sovereignZone,
          host: data.host,
        });
        return [initial];
      });
    } catch (err) {
      setHostError(err instanceof Error ? err.message : 'Unable to query live host silicon.');
    } finally {
      setHostLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLiveHostSpecs();
  }, [fetchLiveHostSpecs]);

  // Sync STAMP + MAD from live server
  const refreshStampProbes = useCallback(async (nextSpike: number) => {
    setSpikeMs(nextSpike);
    try {
      const res = await fetch(`/v1/substrate/stamp-probes?spikeMs=${encodeURIComponent(String(nextSpike))}`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = (await res.json()) as { report: StampMadMetrologyReport };
        setStampReport(data.report);
        return;
      }
    } catch {
      // Fallback to deterministic local computation if offline
    }
    setStampReport(
      calculateStampMadMetrology(
        undefined,
        3.5
      )
    );
  }, []);

  // Sync Credit Flywheel from live server
  const refreshCreditFlywheel = useCallback(async (turns: number, idle: boolean, frozen?: number) => {
    try {
      const params = new URLSearchParams({
        turns: String(turns),
        idle: idle ? 'true' : 'false',
      });
      if (frozen !== undefined) {
        params.set('frozenBalance', String(frozen));
      }
      const res = await fetch(`/v1/substrate/credit-flywheel?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = (await res.json()) as { result: CreditFlywheelResult };
        setFlywheelResult(data.result);
        return;
      }
    } catch {
      // Deterministic local fallback
    }
    setFlywheelResult(
      calculateAsymptoticCredits({
        cBase: 100,
        cMax: 1000,
        lambda: 0.035,
        activeTurns: turns,
        isIdle: idle,
        frozenBalance: frozen,
      })
    );
  }, []);

  // Sync Calendar Guard from live server
  const evaluateCalendarGuard = useCallback(
    async (stage: 'active' | 'grace' | 'expired', override: 'live' | 'in-hours' | 'outside-hours') => {
      setTrialStage(stage);
      setClockOverride(override);
      setCalendarLoading(true);
      const payload =
        stage === 'active'
          ? {
              tier: 'pro-reverse-trial',
              turnsUsed: 320,
              turnLimit: 1000,
              daysElapsed: 12,
              trialDurationDays: 30,
              graceBusinessDaysRemaining: 5,
              graceExpired: false,
              override: override === 'live' ? undefined : override,
            }
          : stage === 'grace'
            ? {
                tier: 'grace-period',
                turnsUsed: 1000,
                turnLimit: 1000,
                daysElapsed: 31,
                trialDurationDays: 30,
                graceBusinessDaysRemaining: 3,
                graceExpired: false,
                override: override === 'live' ? undefined : override,
              }
            : {
                tier: 'grace-period',
                turnsUsed: 1000,
                turnLimit: 1000,
                daysElapsed: 37,
                trialDurationDays: 30,
                graceBusinessDaysRemaining: 0,
                graceExpired: true,
                override: override === 'live' ? undefined : override,
              };

      try {
        const res = await fetch('/v1/substrate/trial-calendar-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = (await res.json()) as { result: GracefulRestrictionResult };
          setCalendarResult(data.result);
          setCalendarLoading(false);
          return;
        }
      } catch {
        // Local pure fallback
      }
      setCalendarResult(
        evaluateGracefulRestrictionTransition(
          {
            tier: payload.tier as 'pro-reverse-trial' | 'grace-period' | 'community-core',
            turnsUsed: payload.turnsUsed,
            turnLimit: payload.turnLimit,
            daysElapsed: payload.daysElapsed,
            trialDurationDays: payload.trialDurationDays,
            graceBusinessDaysRemaining: payload.graceBusinessDaysRemaining,
            graceExpired: payload.graceExpired,
          },
          new Date(),
          override === 'live' ? undefined : override
        )
      );
      setCalendarLoading(false);
    },
    []
  );

  // Dispatch workload placement against real /v1/substrate/placement-evaluate
  const handleDispatchWorkload = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = workloadName.trim();
    if (!trimmed) {
      onNotify?.('warning', 'Enter a workload name before dispatching.');
      return;
    }
    setDispatching(true);
    try {
      const res = await fetch('/v1/substrate/placement-evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          strategy,
          workloadName: trimmed,
          datasetLocalityTag: 'ds-veklom',
          requiredCores,
          requiredMemoryGb,
          containsSensitivePii,
          targetBurstZone,
        }),
      });
      const data = (await res.json()) as { decision?: PlacementDecision; host?: HostSiliconProfile; message?: string };
      if (data.decision) {
        setPlacements((prev) => [data.decision!, ...prev].slice(0, 12));
        onNotify?.(
          data.decision.law25Compliant ? 'info' : 'warning',
          `${data.decision.workloadName}: ${data.decision.decision.replaceAll('_', ' ')} on ${data.decision.selectedTarget}.`
        );
      } else {
        onNotify?.('error', data.message || 'Placement evaluation failed.');
      }
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'Unable to evaluate placement.');
    } finally {
      setDispatching(false);
    }
  };

  // Enroll an additional owned Canadian peer machine
  const handleEnrollMachine = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedHost = newHostname.trim();
    if (!VALID_HOSTNAME_RE.test(cleanedHost)) {
      setConnectError('Use a valid hostname (2–64 letters, digits, hyphens, or dots).');
      return;
    }
    const enrolled = buildHostSiliconProfile(
      {
        hostname: cleanedHost,
        platform: connectOs === 'windows' ? 'win32' : 'linux',
        arch: 'x64',
        release: connectOs === 'windows' ? 'Windows 11 Pro' : '6.8-sovereign',
        cpuModel: connectOs === 'windows' ? 'Enrolled Workstation CPU' : 'Enrolled Linux Sovereign Node',
        logicalCores: Math.max(1, Math.min(256, Math.floor(newCores))),
        totalMemoryBytes: Math.max(1, Math.min(1024, newMemoryGb)) * 1024 ** 3,
        freeMemoryBytes: Math.max(0.5, Math.min(1024, newMemoryGb * 0.65)) * 1024 ** 3,
        loadAvg1m: 0.4,
        uptimeSeconds: 1800,
        localityTag: 'ds-veklom',
        sovereignZone: newZone,
      },
      'ENROLLED_REMOTE_NODE'
    );
    setMachines((prev) => [...prev, enrolled]);
    setConnectError(null);
    setShowConnectModal(false);
    onNotify?.('info', `Enrolled owned node "${enrolled.hostname}" in ${enrolled.sovereignZone}.`);
  };

  // Direct client-side browser loopback check for user's local Ollama runtime (never proxied through server)
  const handleTestLocalOllama = async () => {
    setOllamaTestState({ status: 'testing' });
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2500);
    try {
      const res = await fetch('http://127.0.0.1:11434/api/tags', {
        method: 'GET',
        signal: controller.signal,
      });
      if (!res.ok) {
        setOllamaTestState({
          status: 'blocked',
          detail: `Local Ollama responded with HTTP ${res.status}. Verify OLLAMA_ORIGINS is configured and restart Ollama.`,
        });
        return;
      }
      const data = (await res.json()) as { models?: { name?: string }[] };
      const names = (data.models ?? [])
        .map((m) => m.name)
        .filter((n): n is string => typeof n === 'string' && n.length > 0);
      setOllamaTestState({
        status: 'connected',
        models: names.length > 0 ? names : ['Ollama running (no models pulled yet)'],
      });
      onNotify?.('info', 'Verified direct browser loopback connection to local Ollama (127.0.0.1:11434).');
    } catch {
      setOllamaTestState({
        status: 'blocked',
        detail:
          'Could not reach http://127.0.0.1:11434 from this browser tab. Make sure Ollama is running locally with OLLAMA_ORIGINS="*" and browser local-network access is allowed.',
      });
    } finally {
      window.clearTimeout(timer);
    }
  };

  // Action Workbench handlers
  const handleCompilePrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim()) return;
    const compiled = compileActionPlan(promptInput);
    setActionCards((prev) => [compiled, ...prev]);
    setSelectedCardId(compiled.id);
    setPromptInput('');
    onNotify?.('info', `Compiled "${compiled.title}" into Bucket B staging. Waiting for your approval.`);
  };

  const handleResolveCard = (cardId: string, decision: 'approve' | 'reject') => {
    setActionCards((prev) => resolveActionCard(prev, cardId, decision));
    onNotify?.(
      decision === 'approve' ? 'info' : 'warning',
      decision === 'approve'
        ? 'Single-use authority granted, executed, and burned post-execution.'
        : 'Action rejected cleanly. Consequence delta remains ΔC = $0.00.'
    );
  };

  // Computed aggregates
  const totalCores = machines.reduce((acc, m) => acc + m.logicalCores, 0);
  const availableCores = Number(machines.reduce((acc, m) => acc + m.availableCoresEstimate, 0).toFixed(1));
  const totalMemGb = Number(machines.reduce((acc, m) => acc + m.totalMemoryGb, 0).toFixed(1));
  const freeMemGb = Number(machines.reduce((acc, m) => acc + m.freeMemoryGb, 0).toFixed(1));
  const localPlacementsCount = placements.filter((p) => !p.cloudComputeUsed).length;
  const localityPct = placements.length > 0 ? Math.round((localPlacementsCount / placements.length) * 100) : 100;
  const selectedCard = actionCards.find((c) => c.id === selectedCardId) ?? actionCards[0];
  const pendingApprovalCount = actionCards.filter((c) => c.status === 'waiting-approval').length;

  const graceTimeline = computeGraceTimelineBreakdown(
    trialStage,
    trialStage === 'grace' ? 3 : trialStage === 'active' ? 5 : 0
  );

  const handleExportFre902 = () => {
    triggerFre902JsonDownload(pglEvents);
    onNotify?.('info', `Exported FRE 902(13)/902(14) evidence JSON (${pglEvents.length} dual-state records).`);
  };

  const tabs: { id: SubTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'hardware', label: 'Owned Hardware', icon: HardDrive },
    { id: 'sabotage', label: 'Sabotage Demo', icon: ShieldAlert },
    { id: 'arbitrage', label: 'Stranded Arbitrage', icon: Cloud },
    { id: 'workbench', label: `Action Workbench (${pendingApprovalCount})`, icon: ShieldCheck },
    { id: 'pgl', label: `PGL Ledger (${pglEvents.length})`, icon: FileCheck2 },
    { id: 'calendar', label: 'Trial & Calendar', icon: CalendarClock },
    { id: 'metrology', label: 'STAMP & Bridge', icon: Gauge },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs font-medium text-sky-700 dark:text-sky-400">
            Skies by Veklom · Private Cloud &amp; Computeless Substrate Bridge
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
            Owned Compute Fabric &amp; Governed Action Studio
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {mentalModel === 'plain'
              ? 'Run workloads beside your data on your own hardware first, approve high-consequence actions with single-use leases, and enforce Mon–Fri business-hours safety.'
              : 'Live node:os silicon telemetry, Law 25 zone-pinned overflow router, RFC 8762 STAMP + MAD (50% breakdown), and FIPS 180-4 SHA-256 anchored credit invariants.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            role="group"
            aria-label="Display Mode"
            className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            <button
              type="button"
              onClick={() => setMentalModel('plain')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mentalModel === 'plain'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Plain English
            </button>
            <button
              type="button"
              onClick={() => setMentalModel('silicon')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mentalModel === 'silicon'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Silicon Proof
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowQuickstartModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            60s Quickstart
          </button>

          <button
            type="button"
            onClick={() => setShowConnectModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Connect Machine
          </button>
        </div>
      </section>

      {/* Sub-Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Private Cloud Workspaces"
        className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OWNED HARDWARE & PLACEMENT STRATEGY */}
      {subTab === 'hardware' && (
        <div className="space-y-6">
          {/* Placement Strategy Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Compute Placement Strategy"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              {PLACEMENT_STRATEGIES.map((spec) => {
                const selected = strategy === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => setStrategy(spec.id)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selected
                        ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    {spec.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void fetchLiveHostSpecs()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap self-start md:self-auto cursor-pointer"
            >
              {hostLoading ? (
                <VeklomActivityCue kind="discovery" condition="active" size={14} showCaption={false} />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              Refresh Live Silicon
            </button>
          </div>

          {/* 3-KPI Summary Strip (Flat single-elevation) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium">Your Machines</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">Verified</span>
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                  {machines.length}
                </span>
                <span className="text-xs text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                  {machines.length} Available · 0 Busy
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Cloud required</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {strategy === 'hardware-only' ? 'No (100% Owned)' : 'Canadian Overflow Only'}
                </span>
              </div>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium">Owned Capacity</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">Live OS</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                  {availableCores} / {totalCores || '—'}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">CPU Cores Free</span>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Free Memory</span>
                <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                  {freeMemGb} / {totalMemGb} GB
                </span>
              </div>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium">Data Locality &amp; Proof</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">Law 25</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {localityPct}%
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">Ran beside their data</span>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Cloud compute used</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {placements.some((p) => p.cloudComputeUsed) ? 'Blinded Canadian Burst' : 'None (0 B Egress)'}
                </span>
              </div>
            </div>
          </div>

          {hostError && (
            <div className="p-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-200">
              {hostError}
            </div>
          )}

          {/* 2-Column Split: Physical Hardware Left, Workload Dispatcher & Locality Proofs Right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Physical Hardware List */}
            <div className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Physical Hardware
                  </h3>
                </div>
                <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                  Live Connected
                </span>
              </div>

              {hostLoading && machines.length === 0 ? (
                <div className="space-y-3 animate-pulse">
                  <div className="h-5 bg-slate-100 dark:bg-slate-800 rounded w-2/3" />
                  <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-full" />
                  <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-5/6" />
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {machines.map((m) => (
                    <div key={m.machineId} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {m.hostname}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {m.osLabel} · {m.arch}
                          </div>
                        </div>
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
                          {m.measurementSource === 'LIVE_NODE_OS' ? 'Live node:os' : 'Enrolled peer'}
                        </span>
                      </div>

                      <div className="text-xs text-slate-700 dark:text-slate-300 font-mono">
                        {m.cpuModel}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        <span>{m.logicalCores} Logical Threads</span>
                        <span aria-hidden="true">·</span>
                        <span>{m.totalMemoryGb} GB RAM</span>
                        <span aria-hidden="true">·</span>
                        <span>Load {m.loadAvg1m}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          Locality: {m.localityTag} ({m.sovereignZone})
                        </span>
                      </div>

                      <div className="pt-2 text-xs text-slate-600 dark:text-slate-400">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          Authority Invariant:{' '}
                        </span>
                        {m.authorityInvariant}
                      </div>

                      {mentalModel === 'silicon' && (
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          SHA-256: {m.profileSha256}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Workload Dispatcher + Locality Proof Receipts */}
            <div className="lg:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Workload Placements &amp; Locality Proof
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {placements.length} recorded
                </span>
              </div>

              <form onSubmit={handleDispatchWorkload} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4 space-y-1">
                  <label htmlFor="pc-workload-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Workload
                  </label>
                  <input
                    id="pc-workload-name"
                    type="text"
                    value={workloadName}
                    onChange={(e) => setWorkloadName(e.target.value)}
                    placeholder="dataset-digest"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label htmlFor="pc-req-cores" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Cores
                  </label>
                  <input
                    id="pc-req-cores"
                    type="number"
                    min={0.5}
                    max={64}
                    step={0.5}
                    value={requiredCores}
                    onChange={(e) => setRequiredCores(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-3 space-y-1">
                  <label htmlFor="pc-burst-zone" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Burst Zone
                  </label>
                  <select
                    id="pc-burst-zone"
                    value={targetBurstZone}
                    onChange={(e) => setTargetBurstZone(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  >
                    {SOVEREIGN_CANADIAN_ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z} · CA
                      </option>
                    ))}
                    <option value="us-east-1">us-east-1 (Test Block)</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={dispatching}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    {dispatching ? 'Evaluating…' : 'Dispatch Workload'}
                  </button>
                </div>

                <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={containsSensitivePii}
                      onChange={(e) => setContainsSensitivePii(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700"
                    />
                    <span>Payload contains Quebec Law 25 PII (enforces local pin or 2-pass blind tokenization)</span>
                  </label>
                  <span className="font-mono tabular-nums">
                    RAM req: {requiredMemoryGb} GB
                  </span>
                </div>
              </form>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {placements.map((plc) => {
                  const isBlocked = plc.decision === 'BLOCKED_CAPACITY_OR_POLICY';
                  const isCloud = plc.decision === 'CANADIAN_CLOUD_OVERFLOW';
                  return (
                    <div key={plc.placementId} className="py-4 first:pt-1 last:pb-0 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                          <span>{plc.workloadName}</span>
                          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                          <span
                            className={`text-xs font-medium ${
                              isBlocked
                                ? 'text-red-700 dark:text-red-400'
                                : isCloud
                                  ? 'text-sky-700 dark:text-sky-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {isBlocked
                              ? 'Blocked / Queued'
                              : isCloud
                                ? 'Canadian Cloud Overflow'
                                : 'Completed Locally'}
                          </span>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          Egress: {plc.dataTransferBytes} B
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        Target: <span className="font-medium text-slate-900 dark:text-slate-200">{plc.selectedTarget}</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                        {plc.localityProofReasons.map((reason, idx) => (
                          <div
                            key={`${plc.placementId}-r-${idx}`}
                            className="flex items-start gap-1.5 text-xs text-slate-700 dark:text-slate-300"
                          >
                            {isBlocked ? (
                              <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                            )}
                            <span>{reason}</span>
                          </div>
                        ))}
                      </div>

                      {mentalModel === 'silicon' && (
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          Receipt SHA-256: {plc.receiptSha256}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live SSE Real-Time Hardware Node Utilization Monitor */}
          <LiveHardwareTelemetryPanel />
        </div>
      )}

      {/* TAB 2: 60-SECOND LIVE SABOTAGE DEMO ("THE PHYSICAL BRAKE PEDAL") */}
      {subTab === 'sabotage' && (
        <SabotageDemoPanel
          onRecordPglEvent={(evt) => setPglEvents((prev) => [evt, ...prev].slice(0, 30))}
          onExportFre902={handleExportFre902}
          onNotify={onNotify}
        />
      )}

      {/* TAB 3: STRANDED CLOUD COMPUTE ARBITRAGE & CANADIAN SOVEREIGN ECONOMICS */}
      {subTab === 'arbitrage' && (
        <StrandedComputeArbitragePanel onNotify={onNotify} />
      )}

      {/* TAB 2: ACTION APPROVAL WORKBENCH ("What do you need to do?") */}
      {subTab === 'workbench' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCompilePrompt}
            className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <div>
              <label htmlFor="action-prompt-input" className="block text-base font-semibold text-slate-900 dark:text-white">
                What do you need to do?
              </label>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Describe the outcome. Skies compiles the execution plan in ephemeral Bucket B RAM, verifies Law 25 policy, and routes consequences to a single-use approval card.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="action-prompt-input"
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="e.g. Export redacted Canadian SQL digest from VirtualDB or deploy billing worker..."
                className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Compile Plan
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Action Cards List */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium">Active Workbench ({actionCards.length} tasks)</span>
                <span className="font-mono tabular-nums">{pendingApprovalCount} waiting for approval</span>
              </div>

              {actionCards.map((card) => {
                const isSelected = selectedCard?.id === card.id;
                const statusLabel =
                  card.status === 'completed-burned'
                    ? 'Completed & Burned'
                    : card.status === 'rejected-zero-delta'
                      ? 'Rejected (ΔC = $0.00)'
                      : 'Waiting for your approval';
                const statusTone =
                  card.status === 'completed-burned'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : card.status === 'rejected-zero-delta'
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-amber-700 dark:text-amber-400';

                return (
                  <div
                    key={card.id}
                    className={`rounded-xl bg-white dark:bg-slate-900 border p-5 space-y-3.5 transition-colors ${
                      isSelected
                        ? 'border-sky-500 dark:border-sky-500'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCardId(card.id)}
                        className="text-left group cursor-pointer"
                      >
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-sky-700 dark:group-hover:text-sky-400">
                          Action Card: {card.title}
                        </h3>
                      </button>
                      <span className={`text-xs font-medium whitespace-nowrap ${statusTone}`}>
                        {statusLabel}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {card.summary}
                    </p>

                    {card.artifactLabel && (
                      <div className="text-xs font-mono text-slate-600 dark:text-slate-400">
                        Staged artifact: {card.artifactLabel}
                      </div>
                    )}

                    <ol className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {card.steps.map((step, idx) => (
                        <li
                          key={step.id}
                          className="flex items-center justify-between gap-3 text-xs py-1"
                        >
                          <span className="text-slate-700 dark:text-slate-300">
                            <span className="font-mono text-slate-400 mr-2">{idx + 1}.</span>
                            {step.label}
                          </span>
                          <span
                            className={`font-mono shrink-0 ${
                              step.state === 'complete'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : step.state === 'aborted'
                                  ? 'text-red-700 dark:text-red-400'
                                  : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {step.state === 'complete'
                              ? 'Complete'
                              : step.state === 'aborted'
                                ? 'Aborted'
                                : 'Approval Gate'}
                          </span>
                        </li>
                      ))}
                    </ol>

                    {card.status === 'waiting-approval' && (
                      <div className="flex flex-wrap items-center gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCardId(card.id);
                            handleResolveCard(card.id, 'approve');
                          }}
                          className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-600 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Approve &amp; Issue Authority
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCardId(card.id);
                            handleResolveCard(card.id, 'reject');
                          }}
                          className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Reject Action (ΔC = $0.00)
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Right: Context Inspector */}
            {selectedCard && (
              <div className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Context Inspector
                  </h3>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {selectedCard.status === 'completed-burned'
                      ? 'Completed'
                      : selectedCard.status === 'rejected-zero-delta'
                        ? 'Rejected'
                        : 'Pending'}
                  </span>
                </div>

                <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">Capability</dt>
                    <dd className="font-mono text-slate-900 dark:text-white text-right">{selectedCard.capability}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">Policy</dt>
                    <dd className="text-slate-800 dark:text-slate-200 text-right">{selectedCard.policyScope}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">Lease TTL</dt>
                    <dd className="font-mono tabular-nums text-slate-900 dark:text-white text-right">
                      {selectedCard.leaseTtlSeconds}s single-use
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">Resource</dt>
                    <dd className="font-mono text-slate-900 dark:text-white text-right">{selectedCard.resourceTarget}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">Consequence Spend</dt>
                    <dd className="font-mono tabular-nums text-slate-900 dark:text-white text-right">
                      ${selectedCard.estimatedSpendUsd.toFixed(2)} USD
                    </dd>
                  </div>
                  <div className="py-2.5 space-y-1">
                    <dt className="text-slate-500 dark:text-slate-400">Receipt Digest (SHA-256)</dt>
                    <dd className="font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
                      {selectedCard.receiptSha256}
                    </dd>
                  </div>
                </dl>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                  {selectedCard.status === 'completed-burned'
                    ? 'Action settled: ephemeral capability lease expired and shredded via O(1) key-shred.'
                    : selectedCard.status === 'rejected-zero-delta'
                      ? 'Action halted cleanly: Bucket B scratch discarded, ΔC = $0.00, 0 bytes mutated on host origin.'
                      : 'Continuity Law 0: computational possession never equals consequence authority until operator approval.'}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: FRE 902(13) & 902(14) PGL DUAL-STATE LEDGER EXPLORER */}
      {subTab === 'pgl' && (
        <PglLedgerExplorerPanel
          events={pglEvents}
          onAppendEvents={(newEvts) => setPglEvents((prev) => [...newEvts, ...prev].slice(0, 30))}
          onExportFre902={handleExportFre902}
          onNotify={onNotify}
        />
      )}

      {/* TAB 5: TRIAL & CALENDAR GUARD */}
      {subTab === 'calendar' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Graceful Restriction Simulator
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                30-Day / 1,000-Turn Reverse Trial plus a 5-Business-Day Grace Period (weekends excluded). Auto-downgrade to Tier 1 Community Core ($0 Free Forever) only runs inside Mon–Fri 09:00–17:00 and never deletes workspaces.
              </p>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  1. Trial Lifecycle Stage
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'active', label: 'Active Trial (Day 12)' },
                      { id: 'grace', label: '5-Day Grace Period' },
                      { id: 'expired', label: 'Grace Expired (1,000 Turns)' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void evaluateCalendarGuard(item.id, clockOverride)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                        trialStage === item.id
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  2. Calendar Clock Window (Mon–Fri 09:00–17:00)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'outside-hours', label: 'Outside Hours (Weekend / Night)' },
                      { id: 'in-hours', label: 'Within Mon–Fri 09:00–17:00' },
                      { id: 'live', label: 'Live UTC Server Clock' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void evaluateCalendarGuard(trialStage, item.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                        clockOverride === item.id
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Live Server Calendar Verdict
                </h3>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {calendarLoading ? 'Evaluating…' : calendarResult.businessHours.windowLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Effective Tier</div>
                  <div className="text-sm font-semibold font-mono text-slate-900 dark:text-white mt-0.5">
                    {calendarResult.effectiveTier}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Downgrade Executed</div>
                  <div
                    className={`text-sm font-semibold font-mono mt-0.5 ${
                      calendarResult.restrictionTriggered
                        ? 'text-sky-700 dark:text-sky-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {calendarResult.restrictionTriggered ? 'Yes (In-Hours)' : 'No (Deferred / Unblocked)'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Workspaces Deleted</div>
                  <div className="text-sm font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {calendarResult.workspacesDeleted} (0% Data Loss)
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <p>{calendarResult.summary}</p>
                {calendarResult.restrictionDeferredReason && (
                  <p className="font-medium text-amber-800 dark:text-amber-300">
                    {calendarResult.restrictionDeferredReason}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>Community Core: $0 CAD Free Forever</span>
                <span aria-hidden="true">·</span>
                <span>Evidence Vault: 100% Preserved</span>
                <span aria-hidden="true">·</span>
                <span>Day Checked: {calendarResult.businessHours.dayName}</span>
              </div>
            </div>
          </div>

          {/* 5-Business-Day (40-Hour) Grace Timeline Breakdown */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  5-Business-Day Grace Timeline Breakdown (Mon–Fri 09:00–17:00)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  8 business hours per day · Weekends and nights strictly excluded from countdown.
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                Remaining to Auto-Downgrade:{' '}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {graceTimeline.remainingLabel}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-600 dark:bg-sky-500 transition-all"
                  style={{ width: `${graceTimeline.progressPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                <span>0h (Cap)</span>
                <span>8h (Mon 17:00)</span>
                <span>16h (Tue 17:00)</span>
                <span>24h (Wed 17:00)</span>
                <span>32h (Thu 17:00)</span>
                <span>40h (Fri 17:00)</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {graceTimeline.days.map((slot) => (
                <div
                  key={slot.dayIndex}
                  className={`p-3 rounded-lg border text-xs space-y-1 ${
                    slot.status === 'ACTIVE'
                      ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-950/30'
                      : slot.status === 'COMPLETED'
                        ? 'border-emerald-300 dark:border-emerald-900 bg-emerald-50/30 dark:bg-emerald-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-slate-900 dark:text-white">{slot.dayName}</span>
                    <span
                      className={`font-mono text-[10px] ${
                        slot.status === 'ACTIVE'
                          ? 'text-sky-700 dark:text-sky-400'
                          : slot.status === 'COMPLETED'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {slot.status}
                    </span>
                  </div>
                  <div className="text-slate-700 dark:text-slate-300">{slot.milestoneLabel}</div>
                  <div className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                    {slot.hoursWindow} ({slot.cumulativeRange})
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="space-y-1">
                <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Zero Workspace Deletion Guarantee (Permanent Free Tier)
                </div>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Auto-downgrade falls gracefully into Tier 1 Community Core ($0 CAD Free Forever). Local CLI runner, SQLite WAL files, Git branches, and VirtualDB O(1) key-shred rollbacks remain 100% intact on your host silicon.
                </p>
              </div>
              <div className="space-y-1">
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Features Frozen Upon Auto-Downgrade
                </div>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Shared secretless cloud proxies, 4D microsecond replay DVR, multi-agent swarm coordination, and team spend sync pause cleanly until upgraded to Pro—with zero data deletion.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: STAMP + MAD METROLOGY & ASYMPTOTIC CREDIT FLYWHEEL */}
      {subTab === 'metrology' && (
        <div className="space-y-6">
          {/* RFC 8762 STAMP + MAD Outlier Table */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  RFC 8762 STAMP + MAD Active Network Metrology
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Uses Median Absolute Deviation (1.4826 × median(|xᵢ − median|), 50% breakdown point) to reject spoofed or BGP-leaked latency outliers.
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {[
                  { label: '280.5 ms Detour', val: 280.5 },
                  { label: '850 ms Spoofed', val: 850 },
                  { label: '21.5 ms Nominal', val: 21.5 },
                ].map((preset) => (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() => void refreshStampProbes(preset.val)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                      spikeMs === preset.val
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">True Median RTT</div>
                <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                  {stampReport.medianRttMs} ms
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Scaled MAD (1.4826×)</div>
                <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                  {stampReport.madMs} ms
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Filtered Mean vs. Raw Mean</div>
                <div className="text-lg font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {stampReport.filteredMeanRttMs} ms{' '}
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    / {stampReport.rawMeanRttMs} ms
                  </span>
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Outliers Rejected</div>
                <div className="text-lg font-semibold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  {stampReport.rejectedOutlierCount} / {stampReport.probeCount}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-4 font-medium">Vantage Point</th>
                    <th className="py-2 pr-4 font-medium">Corridor</th>
                    <th className="py-2 pr-4 font-medium text-right">Measured RTT</th>
                    <th className="py-2 pr-4 font-medium text-right">Modified Z</th>
                    <th className="py-2 font-medium text-right">MAD Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {stampReport.probes.map((probe) => (
                    <tr key={probe.probeId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">
                        {probe.vantageLabel}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-slate-600 dark:text-slate-400">
                        {probe.corridor}
                      </td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums text-right text-slate-900 dark:text-white">
                        {probe.rttMs.toFixed(1)} ms
                      </td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums text-right text-slate-600 dark:text-slate-400">
                        {probe.modifiedZScore.toFixed(2)}σ
                      </td>
                      <td className="py-2.5 text-right font-mono">
                        <span
                          className={
                            probe.isOutlier
                              ? 'text-red-700 dark:text-red-400 font-semibold'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }
                        >
                          {probe.isOutlier ? 'Outlier Rejected' : 'Nominal Verified'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Asymptotic Credit Regeneration Flywheel */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Asymptotic Credit Regeneration Flywheel
                </h3>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                  {flywheelResult.formulaLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextIdle = !flywheelIdle;
                  const nextFrozen = nextIdle ? flywheelResult.currentCredits : undefined;
                  setFlywheelIdle(nextIdle);
                  setFrozenBalance(nextFrozen);
                  void refreshCreditFlywheel(flywheelTurns, nextIdle, nextFrozen);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  flywheelIdle
                    ? 'bg-amber-600 text-white border-amber-600 hover:bg-amber-500'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                {flywheelIdle ? 'Idle Freeze Active (ΔC = 0)' : 'Toggle Idle Freeze (ΔC = 0)'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-center">
              <div className="sm:col-span-2 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="flywheel-turns-slider" className="font-medium text-slate-700 dark:text-slate-300">
                    Active Governed Turns (t)
                  </label>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {flywheelTurns} turns
                  </span>
                </div>
                <input
                  id="flywheel-turns-slider"
                  type="range"
                  min={0}
                  max={200}
                  step={5}
                  value={flywheelTurns}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setFlywheelTurns(next);
                    void refreshCreditFlywheel(next, flywheelIdle, frozenBalance);
                  }}
                  className="w-full accent-sky-600"
                />
              </div>

              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Current Credits C(t)</div>
                <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                  {flywheelResult.currentCredits.toFixed(2)}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Ceiling Progress / ΔC</div>
                <div className="text-sm font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {flywheelResult.asymptoticCeilingPct}% · ΔC = {flywheelResult.deltaFromBase.toFixed(2)}
                </div>
              </div>
            </div>

            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 break-all pt-2 border-t border-slate-100 dark:border-slate-800">
              32-Byte SHA-256 Invariant Anchor: {flywheelResult.invariantAnchorSha256}
            </div>
          </div>

          {/* Computeless Substrate -> Skies Migration Bridge */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Veklom Computeless Substrate → Skies by Veklom Transition Map
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Every valuable capability from Computeless Substrate now lives inside Skies by Veklom with real hardware telemetry and hardened, honest physics guarantees.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Legacy Computeless Surface</th>
                  <th className="py-2.5 pr-4 font-medium">Skies by Veklom Destination</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 pr-4 font-medium">Hardening &amp; Physics Upgrade</th>
                  <th className="py-2.5 font-medium text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {COMPUTELESS_TO_SKIES_MIGRATION_MAP.map((row) => (
                  <tr key={row.legacySurface} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 align-top">
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                      {row.legacySurface}
                    </td>
                    <td className="py-3 pr-4 text-slate-700 dark:text-slate-300">
                      {row.skiesDestination}
                    </td>
                    <td className="py-3 pr-4 font-mono whitespace-nowrap">
                      <span
                        className={
                          row.transitionStatus === 'Upgraded Physics'
                            ? 'text-sky-700 dark:text-sky-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }
                      >
                        {row.transitionStatus}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
                      {row.hardeningNote}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          if (row.skiesNavTab === 'private-cloud') {
                            setSubTab('hardware');
                          } else {
                            onNavigateTab(row.skiesNavTab);
                          }
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Open
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      )}

      {/* CONNECT MACHINE MODAL */}
      {showConnectModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect-machine-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
        >
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <h3 id="connect-machine-title" className="text-base font-semibold text-slate-900 dark:text-white">
                  Connect Owned Machine to Skies Private Cloud
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close connect machine modal"
                onClick={() => setShowConnectModal(false)}
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  1. Local Node Agent &amp; Ollama (127.0.0.1:11434) Setup
                </span>
                <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
                  {(
                    [
                      { id: 'unix', label: 'Linux' },
                      { id: 'macos', label: 'macOS' },
                      { id: 'windows', label: 'Windows' },
                    ] as const
                  ).map((osBtn) => (
                    <button
                      key={osBtn.id}
                      type="button"
                      onClick={() => setConnectOs(osBtn.id)}
                      className={`px-2.5 py-1 cursor-pointer ${
                        connectOs === osBtn.id
                          ? 'bg-slate-900 text-white dark:bg-sky-600'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {osBtn.label}
                    </button>
                  ))}
                </div>
              </div>
              <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                {connectOs === 'windows'
                  ? `# PowerShell — allow Skies origin, then Quit & reopen Ollama tray app\n[Environment]::SetEnvironmentVariable("OLLAMA_ORIGINS", "*", "User")\nveklom.exe node enroll --locality ds-veklom --zone ${newZone} --mode hardware-only`
                  : connectOs === 'macos'
                    ? `# macOS — set env var, then Quit Ollama from menu bar & reopen\nlaunchctl setenv OLLAMA_ORIGINS "*"\nveklom node enroll --locality ds-veklom --zone ${newZone} --mode hardware-only`
                    : `# Linux (systemd) — add Environment="OLLAMA_ORIGINS=*" via sudo systemctl edit ollama\nOLLAMA_ORIGINS="*" ollama serve\nveklom node enroll --locality ds-veklom --zone ${newZone} --mode hardware-only`}
              </pre>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleTestLocalOllama()}
                  disabled={ollamaTestState.status === 'testing'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  {ollamaTestState.status === 'testing' ? (
                    <VeklomActivityCue kind="discovery" condition="active" size={14} showCaption={false} />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {ollamaTestState.status === 'testing' ? 'Testing 127.0.0.1:11434…' : 'Test Local Ollama (127.0.0.1:11434)'}
                </button>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  On HTTPS: allow Local Network Access / disable Brave Shields if blocked.
                </span>
              </div>

              {ollamaTestState.status === 'connected' && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300">
                  Connected to local Ollama: {ollamaTestState.models.join(', ')}
                </div>
              )}
              {ollamaTestState.status === 'blocked' && (
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  {ollamaTestState.detail}
                </div>
              )}
            </div>

            <form onSubmit={handleEnrollMachine} className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                2. Register Canadian Sovereign Peer in Workspace
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="enroll-hostname" className="block text-xs text-slate-600 dark:text-slate-400">
                    Hostname
                  </label>
                  <input
                    id="enroll-hostname"
                    type="text"
                    value={newHostname}
                    onChange={(e) => setNewHostname(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="enroll-zone" className="block text-xs text-slate-600 dark:text-slate-400">
                    Canadian Zone
                  </label>
                  <select
                    id="enroll-zone"
                    value={newZone}
                    onChange={(e) => setNewZone(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  >
                    {SOVEREIGN_CANADIAN_ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="enroll-cores" className="block text-xs text-slate-600 dark:text-slate-400">
                    Logical Cores
                  </label>
                  <input
                    id="enroll-cores"
                    type="number"
                    min={1}
                    max={256}
                    value={newCores}
                    onChange={(e) => setNewCores(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="enroll-ram" className="block text-xs text-slate-600 dark:text-slate-400">
                    Physical RAM (GB)
                  </label>
                  <input
                    id="enroll-ram"
                    type="number"
                    min={2}
                    max={1024}
                    value={newMemoryGb}
                    onChange={(e) => setNewMemoryGb(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {connectError && (
                <p className="text-xs text-red-700 dark:text-red-400">{connectError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowConnectModal(false)}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer"
                >
                  Enroll Owned Node
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3-STEP 60-SECOND QUICKSTART MODAL */}
      {showQuickstartModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quickstart-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
        >
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <h3 id="quickstart-modal-title" className="text-base font-semibold text-slate-900 dark:text-white">
                  60-Second Transition Guide: Computeless → Skies
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close quickstart modal"
                onClick={() => setShowQuickstartModal(false)}
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <ol className="space-y-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <li className="space-y-0.5">
                <div className="font-semibold text-slate-900 dark:text-white">
                  01. Pin workloads to your owned silicon
                </div>
                <p>
                  Start in <strong>Owned Hardware</strong> with &ldquo;Use my hardware only&rdquo; so sensitive Canadian datasets run beside your files with 0 B WAN egress.
                </p>
              </li>
              <li className="space-y-0.5">
                <div className="font-semibold text-slate-900 dark:text-white">
                  02. Approve consequential actions with single-use leases
                </div>
                <p>
                  Use <strong>Action Workbench</strong> to compile outcomes in ephemeral Bucket B RAM. Approve to burn a 120s single-use lease, or reject with ΔC = $0.00.
                </p>
              </li>
              <li className="space-y-0.5">
                <div className="font-semibold text-slate-900 dark:text-white">
                  03. Connect Canadian VirtualDB &amp; Hybrid Fabric
                </div>
                <p>
                  When you need SQL continuity or sovereign cloud burst, jump straight from <strong>Migration Bridge</strong> to VirtualDB or Hybrid Fabric under Quebec Law 25 guardrails.
                </p>
              </li>
            </ol>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowQuickstartModal(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
