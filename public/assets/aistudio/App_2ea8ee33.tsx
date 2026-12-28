import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomDock, type DockFeedbackMessage } from './components/BottomDock';
import { getPendingDockFeedback, type DockControlKey } from './lib/dockControls';
import { GlanceStrip } from './components/GlanceStrip';
import {
  InspectorDrawer,
  type CompileResult,
  type FullProbeResponse,
  type SettleRunSummary,
} from './components/InspectorDrawer';
import { TopBar, type ActiveTab } from './components/TopBar';
import { VeklomScene3D, type ScenePulseSignal } from './components/VeklomScene3D';
import type {
  BucketBVerdict,
  StressTestReport,
  SwitchboardStateSnapshot,
} from './lib/switchboard';
import type {
  DiscoveryHubSnapshot,
  GovernancePolicy,
} from './lib/discoveryHub';
import type { LockerPhycerSnapshot } from './lib/lockerPhycer';
import type { InterconnectTierId } from './lib/paradigmAudit';
import type { ArbitrageEvaluationInput } from './lib/sovereignArbitrage';
import type {
  AttackClassId,
  CapexRegimeId,
  DataSensitivityTier,
  InferenceModelId,
  OntarioTariffWindow,
  ResidentialGpuId,
} from './lib/residentialVerifiable';
import {
  CAMERA_PRESETS,
  type CameraFocusId,
  type NginxAuditInput,
  type NginxAuditResult,
  type TransactionEvent,
  type VChipTelemetry,
} from './lib/veklomEngine';
import {
  DEFAULT_VEKLOM_CONFIG,
  NETWORK_SPECS,
  type MarketplaceListingRecord,
  type SupportedNetwork,
  type SwitchTopologyMode,
  type VeklomX402Config,
} from './lib/x402';

const INITIAL_TELEMETRY: VChipTelemetry = {
  lab1Utilization: 34,
  lab2Utilization: 28,
  lab1LatencyMs: 2.1,
  lab2LatencyMs: 1.9,
  reqPerSec: 142,
  usdcPerMin: 214.8,
  totalChallenges402: 1284,
  totalSettled200: 1269,
  lockMonitorVerifiedRate: 99.94,
  vaultFrozen: false,
  maxAllowanceUsdc: 50,
  opticalVerifyUs: 32,
  ecobePipelineStatus: 'verified',
  lastCompiledAt: new Date().toISOString(),
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [focusId, setFocusId] = useState<CameraFocusId>('overview');
  const [exploded, setExploded] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const [origin, setOrigin] = useState('http://localhost:3000');
  const [config, setConfig] = useState<VeklomX402Config>(DEFAULT_VEKLOM_CONFIG);
  const [telemetry, setTelemetry] = useState<VChipTelemetry>(INITIAL_TELEMETRY);
  const [recentEvents, setRecentEvents] = useState<TransactionEvent[]>([]);
  const [listings, setListings] = useState<MarketplaceListingRecord[]>([]);

  const [probeResult, setProbeResult] = useState<FullProbeResponse | null>(null);
  const [lastSettle, setLastSettle] = useState<SettleRunSummary | null>(null);
  const [compileResult, setCompileResult] = useState<CompileResult | null>(null);
  const [nginxAudit, setNginxAudit] = useState<{
    input: NginxAuditInput;
    result: NginxAuditResult;
  } | null>(null);
  const [switchboard, setSwitchboard] = useState<SwitchboardStateSnapshot | null>(null);
  const [discovery, setDiscovery] = useState<DiscoveryHubSnapshot | null>(null);
  const [discoveryWallet, setDiscoveryWallet] = useState<string>('');
  const [discoveryMessage, setDiscoveryMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [lockerPhycer, setLockerPhycer] = useState<LockerPhycerSnapshot | null>(null);
  const [lockerMessage, setLockerMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [virtualDbMessage, setVirtualDbMessage] = useState<string | null>(null);
  const [paradigmMessage, setParadigmMessage] = useState<string | null>(null);
  const [sovereignArbitrageMessage, setSovereignArbitrageMessage] = useState<string | null>(null);
  const [residentialFlywheelMessage, setResidentialFlywheelMessage] = useState<string | null>(null);
  const [dockFeedback, setDockFeedback] = useState<DockFeedbackMessage | null>(null);
  const [latestBucketBVerdict, setLatestBucketBVerdict] = useState<BucketBVerdict | null>(null);
  const [latestBucketBVerified, setLatestBucketBVerified] = useState<boolean | null>(null);
  const [stressReport, setStressReport] = useState<StressTestReport | null>(null);
  const [probing, setProbing] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [pendingDockControl, setPendingDockControl] = useState<DockControlKey | null>(null);

  const feedbackSeq = useRef(0);
  const pushDockFeedback = useCallback(
    (tone: DockFeedbackMessage['tone'], text: string) => {
      feedbackSeq.current += 1;
      setDockFeedback({ id: feedbackSeq.current, tone, text });
    },
    [],
  );

  const pulseSeq = useRef(0);
  const [pulseSignal, setPulseSignal] = useState<ScenePulseSignal | null>(null);

  const emitPulse = useCallback(
    (kind: ScenePulseSignal['kind'], network: SupportedNetwork, cluster?: 'v-chip-lab-1' | 'v-chip-lab-2') => {
      pulseSeq.current += 1;
      setPulseSignal({ id: pulseSeq.current, kind, network, cluster });
    },
    [],
  );

  // Initial load + SSE real-time stream
  useEffect(() => {
    let active = true;
    fetch('/api/telemetry/state')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data.origin) setOrigin(data.origin);
        if (data.config) setConfig(data.config);
        if (data.telemetry) setTelemetry(data.telemetry);
        if (Array.isArray(data.recentEvents)) setRecentEvents(data.recentEvents);
        if (Array.isArray(data.listings)) setListings(data.listings);
        if (data.nginxAudit) setNginxAudit(data.nginxAudit);
        if (data.discovery) setDiscovery(data.discovery);
        if (data.lockerPhycer) setLockerPhycer(data.lockerPhycer);
        if (data.switchboard) {
          setSwitchboard(data.switchboard);
          if (data.switchboard.latestBucketBVerdict) {
            setLatestBucketBVerdict(data.switchboard.latestBucketBVerdict);
          }
          if (data.switchboard.lastStressReport) {
            setStressReport(data.switchboard.lastStressReport);
          }
        }
      })
      .catch(() => {});

    const sse = new EventSource('/api/telemetry/stream');
    sse.addEventListener('init', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data);
        if (data.telemetry) setTelemetry(data.telemetry);
        if (Array.isArray(data.recentEvents)) setRecentEvents(data.recentEvents);
        if (Array.isArray(data.listings)) setListings(data.listings);
        if (data.switchboard) setSwitchboard(data.switchboard);
        if (data.discovery) setDiscovery(data.discovery);
        if (data.lockerPhycer) setLockerPhycer(data.lockerPhycer);
      } catch {
        // ignore parse errors
      }
    });

    sse.addEventListener('discovery', (ev) => {
      try {
        const nextDisc = JSON.parse((ev as MessageEvent).data) as DiscoveryHubSnapshot;
        setDiscovery((prev) => ({
          ...nextDisc,
          identity: nextDisc.identity ?? prev?.identity ?? null,
        }));
      } catch {
        // ignore
      }
    });

    sse.addEventListener('locker', (ev) => {
      try {
        const nextLocker = JSON.parse((ev as MessageEvent).data) as LockerPhycerSnapshot;
        setLockerPhycer((prev) => ({
          ...nextLocker,
          walletAgreement: nextLocker.walletAgreement ?? prev?.walletAgreement ?? null,
        }));
      } catch {
        // ignore
      }
    });

    sse.addEventListener('switchboard', (ev) => {
      try {
        const nextSwitch = JSON.parse((ev as MessageEvent).data) as SwitchboardStateSnapshot;
        setSwitchboard(nextSwitch);
        if (nextSwitch.latestBucketBVerdict) {
          setLatestBucketBVerdict(nextSwitch.latestBucketBVerdict);
        }
        if (nextSwitch.lastStressReport) {
          setStressReport(nextSwitch.lastStressReport);
        }
      } catch {
        // ignore
      }
    });

    sse.addEventListener('listings', (ev) => {
      try {
        const nextListings = JSON.parse((ev as MessageEvent).data) as MarketplaceListingRecord[];
        setListings(nextListings);
      } catch {
        // ignore
      }
    });

    sse.addEventListener('telemetry', (ev) => {
      try {
        const nextTel = JSON.parse((ev as MessageEvent).data) as VChipTelemetry;
        setTelemetry(nextTel);
      } catch {
        // ignore
      }
    });

    sse.addEventListener('config', (ev) => {
      try {
        const nextCfg = JSON.parse((ev as MessageEvent).data) as VeklomX402Config;
        setConfig(nextCfg);
        if (typeof nextCfg.maxAllowanceUsdc === 'number') {
          setTelemetry((prev) => ({ ...prev, maxAllowanceUsdc: nextCfg.maxAllowanceUsdc }));
        }
      } catch {
        // ignore
      }
    });

    sse.addEventListener('nginx', (ev) => {
      try {
        const nextNginx = JSON.parse((ev as MessageEvent).data) as {
          input: NginxAuditInput;
          result: NginxAuditResult;
        };
        setNginxAudit(nextNginx);
      } catch {
        // ignore
      }
    });

    sse.addEventListener('tx', (ev) => {
      try {
        const payload = JSON.parse((ev as MessageEvent).data) as {
          event: TransactionEvent;
          telemetry: VChipTelemetry;
        };
        if (payload.telemetry) setTelemetry(payload.telemetry);
        if (payload.event) {
          setRecentEvents((prev) => [payload.event, ...prev].slice(0, 40));
          emitPulse(
            payload.event.status === 200 ? '200' : '402',
            payload.event.network,
            payload.event.cluster,
          );
        }
      } catch {
        // ignore
      }
    });

    return () => {
      active = false;
      sse.close();
    };
  }, [emitPulse]);

  // Keyboard shortcuts: H toggles dock, Escape closes drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setActiveTab('overview');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectTab = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === 'overview') {
      setFocusId('overview');
    } else if (tab === 'precheck') {
      setFocusId('lockmonitor');
    } else if (tab === 'discovery') {
      setFocusId('nexus');
    } else if (tab === 'locker') {
      setFocusId('lockmonitor');
    } else if (tab === 'cluster') {
      setFocusId('vchip1');
    }
  }, []);

  const handleRunProbe = useCallback(async () => {
    setProbing(true);
    setActiveTab('precheck');
    setFocusId('nexus');
    try {
      const resp = await fetch('/api/system/probe', { method: 'POST' });
      const data = (await resp.json()) as FullProbeResponse;
      setProbeResult(data);
      emitPulse('402', config.primaryNetwork);
    } finally {
      setProbing(false);
    }
  }, [config.primaryNetwork, emitPulse]);

  const handleSettle = useCallback(
    async (route: '/' | '/api/v1' = '/api/v1', count = 1) => {
      const controlKey: DockControlKey = count > 1 ? 'burst-10x' : 'settle-call';
      const netLabel = NETWORK_SPECS[config.primaryNetwork].label;
      setBusyAction(true);
      setPendingDockControl(controlKey);
      pushDockFeedback(
        'cyan',
        getPendingDockFeedback(controlKey, {
          networkLabel: netLabel,
          vaultFrozen: telemetry.vaultFrozen,
        }),
      );
      try {
        const resp = await fetch('/api/system/settle-demo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ route, network: config.primaryNetwork, count }),
        });
        const data = await resp.json();
        if (Array.isArray(data.runs) && data.runs.length > 0) {
          const lastRun = data.runs[data.runs.length - 1];
          const settledCount = data.runs.filter((r: { settledStatus: number }) => r.settledStatus === 200).length;
          if (settledCount > 0 && lastRun.settled?.receipt) {
            setLastSettle(lastRun);
            emitPulse(count > 1 ? 'burst' : '200', config.primaryNetwork);
            const totalPaid = (settledCount * Number(lastRun.settled.receipt.amountUsdc || 0.05)).toFixed(2);
            pushDockFeedback(
              'emerald',
              count > 1
                ? `Burst ${settledCount}/${count} settled -> HTTP 200 ($${totalPaid} ${netLabel} USDC)`
                : `Settled ${route} -> HTTP 200 ($${Number(lastRun.settled.receipt.amountUsdc).toFixed(2)} ${netLabel} · ${lastRun.settled.cluster})`,
            );
          } else {
            emitPulse('evaporate', config.primaryNetwork);
            const reason = lastRun.settled?.error || 'Blocked by Lock-Monitor VNP';
            pushDockFeedback(
              lastRun.settledStatus === 403 ? 'rose' : 'amber',
              `BLOCKED (${lastRun.settledStatus}) -> ${reason}`,
            );
          }
        }
      } finally {
        setBusyAction(false);
        setPendingDockControl(null);
      }
    },
    [config.primaryNetwork, emitPulse, pushDockFeedback, telemetry.vaultFrozen],
  );

  const handleCompile = useCallback(async () => {
    setBusyAction(true);
    setFocusId('ecobe');
    try {
      const resp = await fetch('/api/system/compile', { method: 'POST' });
      const data = (await resp.json()) as CompileResult;
      setCompileResult(data);
      emitPulse('compile', config.primaryNetwork);
    } finally {
      setBusyAction(false);
    }
  }, [config.primaryNetwork, emitPulse]);

  const handleRunNginxAudit = useCallback(async (input: NginxAuditInput) => {
    const resp = await fetch('/api/system/nginx-audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await resp.json();
    if (data.input && data.result) {
      setNginxAudit(data);
    }
  }, []);

  const handleToggleKillSwitch = useCallback(async () => {
    setBusyAction(true);
    setPendingDockControl('kill-switch');
    pushDockFeedback(
      telemetry.vaultFrozen ? 'amber' : 'rose',
      getPendingDockFeedback('kill-switch', {
        networkLabel: NETWORK_SPECS[config.primaryNetwork].label,
        vaultFrozen: telemetry.vaultFrozen,
      }),
    );
    try {
      const resp = await fetch('/api/system/kill-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ frozen: !telemetry.vaultFrozen }),
      });
      const data = await resp.json();
      if (typeof data.vaultFrozen === 'boolean') {
        setTelemetry((prev) => ({ ...prev, vaultFrozen: data.vaultFrozen }));
        setFocusId('lockmonitor');
        emitPulse(data.vaultFrozen ? 'evaporate' : '200', config.primaryNetwork);
        pushDockFeedback(
          data.vaultFrozen ? 'rose' : 'emerald',
          data.vaultFrozen
            ? 'VAULT FROZEN -> Kill Switch active ($0.00 outbound spend allowed)'
            : `VAULT ARMED -> Autonomous spend active up to $${telemetry.maxAllowanceUsdc.toFixed(2)} USDC`,
        );
      }
    } finally {
      setBusyAction(false);
      setPendingDockControl(null);
    }
  }, [config.primaryNetwork, emitPulse, pushDockFeedback, telemetry.maxAllowanceUsdc, telemetry.vaultFrozen]);

  const handleSaveConfig = useCallback(
    async (
      patch: Partial<VeklomX402Config> & { maxAllowanceUsdc?: number },
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const resp = await fetch('/api/system/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const data = await resp.json();
        if (!resp.ok) {
          return { ok: false, error: data.error || 'Configuration rejected' };
        }
        if (data.config) setConfig(data.config);
        if (data.telemetry) setTelemetry(data.telemetry);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: String(err) };
      }
    },
    [],
  );

  const handleSelectNetwork = useCallback(
    async (net: SupportedNetwork) => {
      const controlKey: DockControlKey = `net:${net}`;
      setBusyAction(true);
      setPendingDockControl(controlKey);
      pushDockFeedback(
        'cyan',
        getPendingDockFeedback(controlKey, {
          networkLabel: NETWORK_SPECS[net].label,
          vaultFrozen: telemetry.vaultFrozen,
        }),
      );
      try {
        const res = await handleSaveConfig({ primaryNetwork: net });
        if (res.ok) {
          emitPulse('compile', net);
          pushDockFeedback(
            'cyan',
            `Settlement Rail -> ${NETWORK_SPECS[net].label} (${NETWORK_SPECS[net].caip2})`,
          );
        } else if (res.error) {
          pushDockFeedback('rose', res.error);
        }
      } finally {
        setBusyAction(false);
        setPendingDockControl(null);
      }
    },
    [emitPulse, handleSaveConfig, pushDockFeedback, telemetry.vaultFrozen],
  );

  const handleUpdateSwitchboard = useCallback(
    async (params: {
      mode?: SwitchTopologyMode;
      skysPerimeterEnabled?: boolean;
      autoSwitchboard?: boolean;
    }) => {
      setBusyAction(true);
      try {
        const resp = await fetch('/api/system/switchboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        const data = await resp.json();
        if (data.config) setConfig(data.config);
        if (data.switchboard) setSwitchboard(data.switchboard);
        emitPulse('compile', config.primaryNetwork);
      } finally {
        setBusyAction(false);
      }
    },
    [config.primaryNetwork, emitPulse],
  );

  const handleAutoDispatch = useCallback(
    async (preset: 'payroll_signing' | 'vector_burst' | 'hybrid_audit') => {
      setBusyAction(true);
      try {
        const resp = await fetch('/api/system/auto-dispatch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ preset }),
        });
        const data = await resp.json();
        if (data.config) setConfig(data.config);
        if (data.switchboard) setSwitchboard(data.switchboard);
        if (data.verdict) setLatestBucketBVerdict(data.verdict);
        if (typeof data.verifiedSignature === 'boolean') {
          setLatestBucketBVerified(data.verifiedSignature);
        }
        emitPulse(
          data.verdict?.committed ? 'commit' : 'evaporate',
          config.primaryNetwork,
          data.plan?.targetCluster,
        );
      } finally {
        setBusyAction(false);
      }
    },
    [config.primaryNetwork, emitPulse],
  );

  const handleRunBucketB = useCallback(
    async (scenario: 'valid' | 'rogue') => {
      setBusyAction(true);
      try {
        const resp = await fetch('/api/system/bucket-b', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scenario }),
        });
        const data = await resp.json();
        if (data.switchboard) setSwitchboard(data.switchboard);
        if (data.verdict) setLatestBucketBVerdict(data.verdict);
        if (typeof data.verifiedSignature === 'boolean') {
          setLatestBucketBVerified(data.verifiedSignature);
        }
        emitPulse(scenario === 'valid' ? 'commit' : 'evaporate', config.primaryNetwork);
      } finally {
        setBusyAction(false);
      }
    },
    [config.primaryNetwork, emitPulse],
  );

  const handleRunStressTest = useCallback(async () => {
    setBusyAction(true);
    try {
      const resp = await fetch('/api/system/stress-test', { method: 'POST' });
      const data = await resp.json();
      if (data.report) setStressReport(data.report);
      if (data.switchboard) setSwitchboard(data.switchboard);
      emitPulse('stress', config.primaryNetwork);
    } finally {
      setBusyAction(false);
    }
  }, [config.primaryNetwork, emitPulse]);

  const handleVirtualDbAction = useCallback(
    async (action: 'tx_delta' | 'guard_probe' | 'mmr_prune') => {
      setBusyAction(true);
      try {
        const resp = await fetch('/api/system/virtualdb/tx', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, laneId: 'agent_sandbox_1' }),
        });
        const data = await resp.json();
        if (data.switchboard) setSwitchboard(data.switchboard);
        if (data.detail) setVirtualDbMessage(data.detail);
        emitPulse(action === 'guard_probe' ? 'evaporate' : 'commit', config.primaryNetwork);
      } finally {
        setBusyAction(false);
      }
    },
    [config.primaryNetwork, emitPulse],
  );

  const handleParadigmAction = useCallback(
    async (params: {
      action: 'switch_interconnect' | 'run_simd_simt' | 'dispatch_active_memory' | 'run_audit' | 'run_hybrid_stress';
      tier?: InterconnectTierId;
    }) => {
      setBusyAction(true);
      try {
        const resp = await fetch('/api/system/paradigm/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        const data = await resp.json();
        if (data.switchboard) setSwitchboard(data.switchboard);
        if (data.detail) setParadigmMessage(data.detail);
        emitPulse('commit', config.primaryNetwork);
      } finally {
        setBusyAction(false);
      }
    },
    [config.primaryNetwork, emitPulse],
  );

  const handleSovereignArbitrageAction = useCallback(
    async (params: {
      action: 'dispatch_route' | 'update_economy' | 'run_arbitrage_stress';
      routeInput?: ArbitrageEvaluationInput;
      economyInput?: {
        managedGpuCount?: number;
        utilizationPct?: number;
        gridFlexMw?: number;
        enableIciPeakShaving?: boolean;
        settlementCurrency?: 'CAD' | 'USD' | 'USDC';
      };
    }) => {
      setBusyAction(true);
      try {
        const resp = await fetch('/api/system/sovereign-arbitrage', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        const data = await resp.json();
        if (data.switchboard) setSwitchboard(data.switchboard);
        if (data.detail) setSovereignArbitrageMessage(data.detail);
        emitPulse(
          params.action === 'dispatch_route' && data.decision?.allowed === false
            ? 'evaporate'
            : 'commit',
          config.primaryNetwork,
        );
      } finally {
        setBusyAction(false);
      }
    },
    [config.primaryNetwork, emitPulse],
  );

  const handleResidentialFlywheelAction = useCallback(
    async (params: {
      action: 'simulate_flywheel' | 'run_blueprint_audit';
      gpuModel?: ResidentialGpuId;
      model?: InferenceModelId;
      capexRegime?: CapexRegimeId;
      tariffWindow?: OntarioTariffWindow;
      sensitivityTier?: DataSensitivityTier;
      monthlyOutputTokensM?: number;
      controlPlaneMonthlyUsd?: number;
      attackClass?: AttackClassId;
      pageSizeMode?: '4KiB_standard' | '2MiB_MAP_HUGETLB' | 'THP_dangerous';
    }) => {
      setBusyAction(true);
      try {
        const resp = await fetch('/api/system/residential-flywheel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        const data = await resp.json();
        if (data.switchboard) setSwitchboard(data.switchboard);
        if (data.detail) setResidentialFlywheelMessage(data.detail);
        const blocked =
          data.switchboard?.residentialFlywheel?.lastMoneyWheel?.flywheelVerdict !==
            'MONEY_WHEEL_SPINNING' && params.action === 'simulate_flywheel';
        emitPulse(blocked ? 'evaporate' : 'commit', config.primaryNetwork);
      } finally {
        setBusyAction(false);
      }
    },
    [config.primaryNetwork, emitPulse],
  );

  const handleConnectDiscoveryWallet = useCallback(async (walletAddress: string) => {
    setDiscoveryMessage(null);
    setBusyAction(true);
    try {
      const resp = await fetch('/api/discovery/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ walletAddress }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setDiscoveryMessage({ type: 'err', text: data.error || 'Unable to connect wallet.' });
        return;
      }
      setDiscoveryWallet(data.identity.walletAddress);
      if (data.discovery) setDiscovery(data.discovery);
      try {
        const lRes = await fetch(
          `/api/locker/state?wallet=${encodeURIComponent(data.identity.walletAddress)}`,
        );
        if (lRes.ok) {
          const lSnap = (await lRes.json()) as LockerPhycerSnapshot;
          setLockerPhycer(lSnap);
        }
      } catch {
        // ignore secondary sync failure
      }
      setDiscoveryMessage({
        type: 'ok',
        text: `Connected ${data.identity.walletAddress.slice(0, 8)}...${data.identity.walletAddress.slice(-6)} · Trust ${data.identity.trust}`,
      });
    } finally {
      setBusyAction(false);
    }
  }, []);

  const handleIssueAuthorityGrant = useCallback(
    async (marketSlug: string, policy: GovernancePolicy) => {
      if (!discoveryWallet) {
        setDiscoveryMessage({ type: 'err', text: 'Connect a Base wallet first.' });
        return;
      }
      setDiscoveryMessage(null);
      setBusyAction(true);
      try {
        const resp = await fetch('/api/discovery/authority', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ walletAddress: discoveryWallet, marketSlug, policy }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setDiscoveryMessage({ type: 'err', text: data.error || 'Authority signing failed.' });
          return;
        }
        if (data.discovery) setDiscovery(data.discovery);
        setDiscoveryMessage({
          type: 'ok',
          text: `Signed 5m Authority Grant (${data.grant.grantId.slice(0, 12)}...) under ${policy} policy.`,
        });
      } finally {
        setBusyAction(false);
      }
    },
    [discoveryWallet],
  );

  const handleExecuteDiscoveryAction = useCallback(
    async (params: {
      marketSlug: string;
      policy?: GovernancePolicy;
      grantId?: string;
      txHash?: string;
    }) => {
      if (!discoveryWallet) {
        setDiscoveryMessage({ type: 'err', text: 'Connect a Base wallet first.' });
        return;
      }
      setDiscoveryMessage(null);
      setBusyAction(true);
      try {
        const resp = await fetch('/api/discovery/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            walletAddress: discoveryWallet,
            marketSlug: params.marketSlug,
            policy: params.policy,
            grantId: params.grantId,
            txHash: params.txHash,
            simulateDemo: true,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setDiscoveryMessage({ type: 'err', text: data.error || 'Execution rejected.' });
          return;
        }
        if (data.discovery) setDiscovery(data.discovery);
        emitPulse('commit', config.primaryNetwork);
        setDiscoveryMessage({
          type: 'ok',
          text: `Verified ${data.market.title} (+${data.proof.trustDelta} Trust · ${data.proof.cr0Flag} · ${data.proof.evidenceLabel}).`,
        });
      } finally {
        setBusyAction(false);
      }
    },
    [config.primaryNetwork, discoveryWallet, emitPulse],
  );

  const handleCreateMiniMarket = useCallback(
    async (input: {
      title: string;
      slug: string;
      summary: string;
      priceUsdc: number;
      policy: GovernancePolicy;
      trustReward: number;
      requiresAuthorityGrant: boolean;
    }): Promise<{ ok: boolean; error?: string }> => {
      setBusyAction(true);
      try {
        const resp = await fetch('/api/markets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await resp.json();
        if (!resp.ok) {
          return { ok: false, error: data.error || 'Could not create mini-market.' };
        }
        if (data.discovery) {
          setDiscovery((prev) => ({
            ...data.discovery,
            identity: prev?.identity ?? data.discovery.identity,
          }));
        }
        emitPulse('compile', config.primaryNetwork);
        return { ok: true };
      } finally {
        setBusyAction(false);
      }
    },
    [config.primaryNetwork, emitPulse],
  );

  const handleAcceptLockerAgreements = useCallback(
    async (walletAddress?: string) => {
      const targetWallet = (walletAddress || discoveryWallet || '').trim();
      if (!targetWallet) {
        setLockerMessage({ type: 'err', text: 'Connect or enter a Base wallet address first.' });
        return;
      }
      setLockerMessage(null);
      setBusyAction(true);
      try {
        const resp = await fetch('/api/locker/agreements/accept', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ walletAddress: targetWallet }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setLockerMessage({ type: 'err', text: data.error || 'Agreement recording rejected.' });
          return;
        }
        if (data.lockerPhycer) setLockerPhycer(data.lockerPhycer);
        setLockerMessage({
          type: 'ok',
          text: `Recorded Locker Phycer agreements (v${data.record.acceptedVersion}) for ${data.record.walletAddress.slice(0, 8)}...`,
        });
      } finally {
        setBusyAction(false);
      }
    },
    [discoveryWallet],
  );

  const handleVerifyLockerChain = useCallback(async () => {
    setLockerMessage(null);
    setBusyAction(true);
    try {
      const resp = await fetch('/api/locker/verify-chain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ walletAddress: discoveryWallet || undefined }),
      });
      const data = await resp.json();
      if (data.lockerPhycer) setLockerPhycer(data.lockerPhycer);
      setLockerMessage({
        type: data.runtimeReport?.verifiedRuntimeState === 'VERIFIED' ? 'ok' : 'err',
        text: data.runtimeReport?.summary || 'Runtime verification chain evaluated.',
      });
    } finally {
      setBusyAction(false);
    }
  }, [discoveryWallet]);

  const handleTriggerOutboxCanary = useCallback(
    async (recipientLabel?: string) => {
      setLockerMessage(null);
      setBusyAction(true);
      try {
        const resp = await fetch('/api/locker/outbox/canary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipientLabel: recipientLabel || discoveryWallet || 'operator-canary',
            walletAddress: discoveryWallet || undefined,
          }),
        });
        const data = await resp.json();
        if (data.lockerPhycer) setLockerPhycer(data.lockerPhycer);
        setLockerMessage({
          type: data.canary?.status === 'QUEUED_LOCAL' ? 'ok' : 'err',
          text: data.canary?.providerNote || 'Outbox canary evaluated.',
        });
      } finally {
        setBusyAction(false);
      }
    },
    [discoveryWallet],
  );

  const precheckReady = probeResult
    ? probeResult.hub.validation.ready && probeResult.execution.validation.ready
    : null;

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#05070c] text-slate-100 select-none"
      data-tab={activeTab}
      data-focus={focusId}
      data-network={config.primaryNetwork}
      data-switch-mode={switchboard?.registers.cr0Mode || config.switchMode}
    >
      {/* Full-viewport Three.js 3D Spatial Stage */}
      <VeklomScene3D
        focusId={focusId}
        exploded={exploded}
        vaultFrozen={telemetry.vaultFrozen}
        activeNetwork={config.primaryNetwork}
        switchMode={switchboard?.registers.cr0Mode || config.switchMode}
        skysPerimeterEnabled={
          switchboard?.registers.skysPerimeterEnabled ?? config.skysPerimeterEnabled
        }
        throughputRps={telemetry.reqPerSec}
        pulseSignal={pulseSignal}
        onSelectFocus={setFocusId}
      />

      {/* Minimalist Top Bar */}
      <TopBar
        activeTab={activeTab}
        probing={probing}
        onSelectTab={handleSelectTab}
        onRunProbe={handleRunProbe}
      />

      {/* First-glance Non-Fatiguing Telemetry Strip */}
      <GlanceStrip
        telemetry={telemetry}
        activeNetwork={config.primaryNetwork}
        precheckReady={precheckReady}
        latestEvent={recentEvents[0] || null}
        registers={switchboard?.registers || null}
        autoSwitchboard={switchboard?.autoSwitchboard ?? config.autoSwitchboard}
      />

      {/* Collapsible Unified Bottom Control Dock */}
      <BottomDock
        collapsed={dockCollapsed}
        drawerOpen={activeTab !== 'overview'}
        focusId={focusId}
        activeNetwork={config.primaryNetwork}
        maxAllowanceUsdc={telemetry.maxAllowanceUsdc}
        exploded={exploded}
        vaultFrozen={telemetry.vaultFrozen}
        busyAction={busyAction}
        pendingControl={pendingDockControl}
        dockFeedback={dockFeedback}
        onToggleCollapse={() => setDockCollapsed((p) => !p)}
        onSelectFocus={(nextFocus) => {
          setFocusId(nextFocus);
          pushDockFeedback(
            'cyan',
            `Camera -> ${CAMERA_PRESETS[nextFocus].label} (${CAMERA_PRESETS[nextFocus].subtitle})`,
          );
        }}
        onSelectNetwork={handleSelectNetwork}
        onUpdateMaxAllowance={async (nextCapUsdc) => {
          setBusyAction(true);
          setPendingDockControl('set-cap');
          pushDockFeedback(
            'cyan',
            getPendingDockFeedback('set-cap', {
              networkLabel: NETWORK_SPECS[config.primaryNetwork].label,
              vaultFrozen: telemetry.vaultFrozen,
              capUsdc: nextCapUsdc,
            }),
          );
          try {
            const res = await handleSaveConfig({ maxAllowanceUsdc: nextCapUsdc });
            if (res.ok) {
              pushDockFeedback(
                'emerald',
                `Spend Cap saved -> $${nextCapUsdc.toFixed(2)} USDC enforced by Lock-Monitor VNP`,
              );
            } else {
              pushDockFeedback('rose', res.error || 'Invalid spend cap');
            }
          } finally {
            setBusyAction(false);
            setPendingDockControl(null);
          }
        }}
        onNotifyUnchangedCap={(currentCap) => {
          pushDockFeedback(
            'amber',
            `Cap is already $${currentCap.toFixed(2)} USDC — type a different amount then click Set Cap`,
          );
        }}
        onToggleExploded={() => {
          const next = !exploded;
          setExploded(next);
          pushDockFeedback(
            'cyan',
            next
              ? 'Exploded View ON -> 3D hardware modules & heatsinks separated'
              : 'Assembled View ON -> 3D hardware modules docked',
          );
        }}
        onToggleKillSwitch={handleToggleKillSwitch}
        onSettleCall={() => handleSettle('/api/v1', 1)}
        onBurstLoad={() => handleSettle('/api/v1', 10)}
      />

      {/* Contextual Right Inspector Drawer (only open when inspecting non-overview tabs) */}
      <InspectorDrawer
        activeTab={activeTab}
        origin={origin}
        config={config}
        telemetry={telemetry}
        recentEvents={recentEvents}
        listings={listings}
        probeResult={probeResult}
        lastSettle={lastSettle}
        compileResult={compileResult}
        nginxAudit={nginxAudit}
        switchboard={switchboard}
        discovery={discovery}
        discoveryMessage={discoveryMessage}
        lockerPhycer={lockerPhycer}
        lockerMessage={lockerMessage}
        virtualDbMessage={virtualDbMessage}
        paradigmMessage={paradigmMessage}
        sovereignArbitrageMessage={sovereignArbitrageMessage}
        residentialFlywheelMessage={residentialFlywheelMessage}
        latestBucketBVerdict={latestBucketBVerdict}
        latestBucketBVerified={latestBucketBVerified}
        stressReport={stressReport}
        probing={probing}
        busyAction={busyAction}
        onClose={() => setActiveTab('overview')}
        onSelectTab={handleSelectTab}
        onRunProbe={handleRunProbe}
        onRunSettle={(route) => handleSettle(route, 1)}
        onRunCompile={handleCompile}
        onRunNginxAudit={handleRunNginxAudit}
        onUpdateSwitchboard={handleUpdateSwitchboard}
        onAutoDispatch={handleAutoDispatch}
        onConnectDiscoveryWallet={handleConnectDiscoveryWallet}
        onIssueAuthorityGrant={handleIssueAuthorityGrant}
        onExecuteDiscoveryAction={handleExecuteDiscoveryAction}
        onCreateMiniMarket={handleCreateMiniMarket}
        onAcceptLockerAgreements={handleAcceptLockerAgreements}
        onVerifyLockerChain={handleVerifyLockerChain}
        onTriggerOutboxCanary={handleTriggerOutboxCanary}
        onVirtualDbAction={handleVirtualDbAction}
        onParadigmAction={handleParadigmAction}
        onSovereignArbitrageAction={handleSovereignArbitrageAction}
        onResidentialFlywheelAction={handleResidentialFlywheelAction}
        onRunBucketB={handleRunBucketB}
        onRunStressTest={handleRunStressTest}
        onSaveConfig={handleSaveConfig}
      />
    </main>
  );
}
