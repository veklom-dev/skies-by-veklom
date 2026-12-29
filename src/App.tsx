import React, { useCallback, useEffect, useState } from 'react';
import {
  Rocket,
  Box,
  Compass,
  Layers,
  Shield,
  Cpu,
  Scale,
  FileCheck2,
  BookOpen,
  Code2,
  ListChecks,
  ClipboardCheck,
  KeyRound,
  Moon,
  Sun,
  Menu,
  X,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Network,
  Database,
  Terminal,
  Webhook,
  Radar,
  Cloud,
  Globe,
  ShieldCheck,
} from 'lucide-react';
import {
  createInitialState,
  executeAgentCommand,
  executeDoor3Recovery,
  incinerateCell,
  lockToPeekMode,
  quarantineSwarmNode,
  restoreSwarmNode,
  reviewPendingArtifact,
  runReconciliationCycle,
  RuntimeType,
  SovereignState,
  spawnExecutionCell,
  toggleCloudBridgeRoute,
  toggleOfflineSovereignMode,
  triggerTamperLockdown,
  verifyColdKey,
} from './engine/sovereignEngine';
import { DeployStudioView } from './components/DeployStudioView';
import { VeklomFlywheelView } from './components/VeklomFlywheelView';
import { CellsWorkspace } from './components/CellsWorkspace';
import { VaultDoorsView } from './components/VaultDoorsView';
import { FabricMeshView } from './components/FabricMeshView';
import { SecAuditView } from './components/SecAuditView';
import { AuditAlertsView } from './components/AuditAlertsView';
import { BlueprintsStudioView } from './components/BlueprintsStudioView';
import { EcobeAdrView } from './components/EcobeAdrView';
import { WeekOnePlaybookView } from './components/WeekOnePlaybookView';
import { EvidenceAndOutreachView } from './components/EvidenceAndOutreachView';
import { SpatialFabricView } from './components/SpatialFabricView';
import { SovereignFabricBlueprintView } from './components/SovereignFabricBlueprintView';
import { VirtualDbCompanionView } from './components/VirtualDbCompanionView';
import { WslCliParserView } from './components/WslCliParserView';
import { ApiWebMcpCatalogView } from './components/ApiWebMcpCatalogView';
import { CorridorMeshShieldView } from './components/CorridorMeshShieldView';
import { DocsAndLegalView } from './components/DocsAndLegalView';
import { PrivateCloudTransitionView } from './components/PrivateCloudTransitionView';
import { NexusDiscoveryLockerView } from './components/NexusDiscoveryLockerView';
import { SkiesClientRuntimePanel } from './components/SkiesClientRuntimePanel';
import { TelemetryDropperView } from './components/TelemetryDropperView';
import { ProviderSettingsView } from './components/ProviderSettingsView';
import { CustomerOverviewView } from './components/CustomerOverviewView';
import { PrivateVaultShowcaseModal } from './components/PrivateVaultShowcaseModal';
import { ColdKeyModal } from './components/ColdKeyModal';
import { SkiesI18nProvider, useSkiesI18n } from './i18n/skiesI18n';
import { registerSkiesWebMcp, type SkiesWebMcpTab } from './lib/webmcp';
import { EDGE_API_BASE, isLocalSkiesBackend } from './lib/edgeBridge';
import { VeklomEcosystemHeader } from './kit/VeklomEcosystemKit';
import { OperatorGuidanceOverlay } from './components/OperatorGuidanceOverlay';
import {
  evaluateOperatorDiagnostics,
  LiveHttpIncident,
  LiveServerHealthSnapshot,
  RecoveryActionId,
} from './engine/operatorGuidanceEngine';
import {
  CloudConnectorId,
  commitStagedPatchWithColdKey,
  createInitialDeployStudioState,
  deployNewContainerCell,
  DeploySourceMode,
  DeployStudioState,
  IsolationTierId,
  resetContainerScratchRam,
  runPromptInjectionTest,
  stageCloudPatchProposal,
  toggleCloudConnector,
} from './engine/deployStudioEngine';

import {
  createInitialSpatialFabricState,
  processSpatialCommand,
  SpatialCloudId,
  SpatialFabricState,
  SpatialRuntime,
} from './engine/spatialFabricEngine';

import {
  createInitialVirtualDbState,
  VirtualDbState,
} from './engine/virtualDbEngine';

type NavTab =
  | 'overview'
  | 'deploy'
  | 'spatial'
  | 'settings'
  | 'skies-runtime'
  | 'telemetry-dropper'
  | 'private-cloud'
  | 'sovereign-fabric'
  | 'virtualdb'
  | 'ecobe'
  | 'docs-legal'
  | 'wsl-cli'
  | 'api-catalog'
  | 'corridor-mesh'
  | 'nexus-locker'
  | 'week-one'
  | 'evidence-outreach'
  | 'cells'
  | 'vault'
  | 'fabric'
  | 'audit'
  | 'sec-audit'
  | 'flywheel'
  | 'blueprints';

const INTERNAL_NAV_IDS: NavTab[] = [
  'week-one',
  'evidence-outreach',
  'cells',
  'vault',
  'fabric',
  'audit',
  'sec-audit',
  'flywheel',
  'blueprints',
  'ecobe',
  'corridor-mesh',
  'nexus-locker',
  'sovereign-fabric',
  'telemetry-dropper',
  'skies-runtime',
];

const VAULT_NAV_ITEMS: { id: NavTab; label: string; breadcrumb: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'evidence-outreach', label: 'Proof & Buyers', breadcrumb: '9-Assertion Evidence Workspace & Partner Plan', icon: ClipboardCheck },
  { id: 'week-one', label: '$0 Week-One', breadcrumb: 'Zero-Dollar Week-One Playbook & Credits', icon: ListChecks },
  { id: 'cells', label: 'Execution Cells', breadcrumb: 'Vek-ASD & Firecracker Cells', icon: Layers },
  { id: 'vault', label: '3-Door Vault', breadcrumb: 'VekCode · Cold Key & Hybrid Cloud', icon: Shield },
  { id: 'fabric', label: 'RewindAI Fabric', breadcrumb: 'vChip · VirtualDB · vGPU & VLink QUIC', icon: Cpu },
  { id: 'audit', label: 'Audit & Lineage', breadcrumb: 'RewindAI-Dev Cryptographic Lineage', icon: FileCheck2 },
  { id: 'sec-audit', label: 'Physics Audit', breadcrumb: 'First-Principles Physics Audit & Diligence', icon: Scale },
  { id: 'flywheel', label: 'Strategy & M&A', breadcrumb: 'Cloud Flywheel, 2026 Comps & Roadmap', icon: Compass },
  { id: 'blueprints', label: 'Blueprints', breadcrumb: 'Implementation Blueprints', icon: BookOpen },
];

const CONNECTOR_TO_SPATIAL_CLOUD: Record<CloudConnectorId, SpatialCloudId> = {
  'aws-bedrock': 'aws',
  'azure-foundry': 'azure',
  'google-sovereign': 'gcp',
  'cloudflare-agent': 'cloudflare',
};

function resolveInitialNavTab(allowInternal: boolean): NavTab {
  if (typeof window === 'undefined') return 'overview';
  const rawTab = new URLSearchParams(window.location.search).get('tab') as NavTab | null;
  if (!rawTab) return 'overview';
  if (!allowInternal && INTERNAL_NAV_IDS.includes(rawTab)) return 'overview';
  return rawTab;
}

function SkiesAppShell() {
  const { locale, setLocale, t } = useSkiesI18n();
  const [showInternalTools] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('internal') === '1';
  });

  const primaryNavItems: { id: NavTab; label: string; breadcrumb: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: t.nav.overview, breadcrumb: t.nav.overviewBreadcrumb, icon: ShieldCheck },
    { id: 'virtualdb', label: t.nav.virtualdb, breadcrumb: t.nav.virtualdbBreadcrumb, icon: Database },
    { id: 'private-cloud', label: t.nav.privateCloud, breadcrumb: t.nav.privateCloudBreadcrumb, icon: Cloud },
    { id: 'spatial', label: t.nav.spatial, breadcrumb: t.nav.spatialBreadcrumb, icon: Box },
    { id: 'deploy', label: t.nav.deploy, breadcrumb: t.nav.deployBreadcrumb, icon: Rocket },
    { id: 'settings', label: t.nav.settings, breadcrumb: t.nav.settingsBreadcrumb, icon: KeyRound },
  ];

  const publicDevItems: { id: NavTab; label: string; breadcrumb: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'api-catalog', label: t.nav.apiCatalog, breadcrumb: t.nav.apiCatalogBreadcrumb, icon: Webhook },
    { id: 'wsl-cli', label: t.nav.wslCli, breadcrumb: t.nav.wslCliBreadcrumb, icon: Terminal },
    { id: 'docs-legal', label: t.nav.docsLegal, breadcrumb: t.nav.docsLegalBreadcrumb, icon: BookOpen },
  ];

  const allNavItems = [...primaryNavItems, ...publicDevItems, ...(showInternalTools ? VAULT_NAV_ITEMS : [])];

  const [state, setState] = useState<SovereignState>(() => createInitialState());
  const [studio, setStudio] = useState<DeployStudioState>(() => createInitialDeployStudioState());
  const [spatialFabric, setSpatialFabric] = useState<SpatialFabricState>(() =>
    createInitialSpatialFabricState()
  );
  const [virtualDb, setVirtualDb] = useState<VirtualDbState>(() =>
    createInitialVirtualDbState()
  );
  const [activeTab, setActiveTab] = useState<NavTab>(() => resolveInitialNavTab(showInternalTools));
  const [evidenceSection, setEvidenceSection] = useState<'evidence' | 'deal-room'>('evidence');
  const [vaultExpanded, setVaultExpanded] = useState(false);
  const [darkMode, setDarkMode] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'cold-key' | 'door3-recovery' | null>(null);
  const [showcaseModalOpen, setShowcaseModalOpen] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'info' | 'warning' | 'error'; text: string } | null>(null);
  const [serverHealth, setServerHealth] = useState<LiveServerHealthSnapshot>({
    status: 'checking',
    measuredServerMs: null,
    rateLimitRemaining: null,
    rateLimitLimit: null,
    devKvmAvailable: false,
    checkedAtIso: null,
  });
  const [lastHttpIncident, setLastHttpIncident] = useState<LiveHttpIncident | null>(null);

  const probeLiveServerHealth = useCallback(async (): Promise<{
    snapshot: LiveServerHealthSnapshot;
    clientRttMs: number;
  }> => {
    const t0 = performance.now();
    if (!isLocalSkiesBackend()) {
      try {
        const res = await fetch(`${EDGE_API_BASE}/api/telemetry`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        const clientRttMs = Number((performance.now() - t0).toFixed(2));
        const json = (await res.json()) as {
          baseSepolia?: { rpcLatencyMs?: number };
          metering?: { totalFreeUsed?: number };
        };
        const snapshot: LiveServerHealthSnapshot = {
          status: res.ok ? 'online' : 'degraded',
          measuredServerMs: json.baseSepolia?.rpcLatencyMs ?? clientRttMs,
          rateLimitRemaining: 10000,
          rateLimitLimit: 10000,
          devKvmAvailable: false,
          checkedAtIso: new Date().toISOString(),
        };
        setServerHealth(snapshot);
        return { snapshot, clientRttMs };
      } catch (err) {
        const clientRttMs = Number((performance.now() - t0).toFixed(2));
        const snapshot: LiveServerHealthSnapshot = {
          status: 'offline',
          measuredServerMs: null,
          rateLimitRemaining: null,
          rateLimitLimit: null,
          devKvmAvailable: false,
          checkedAtIso: new Date().toISOString(),
          errorMessage: err instanceof Error ? err.message : 'Unable to reach Edge API.',
        };
        setServerHealth(snapshot);
        return { snapshot, clientRttMs };
      }
    }
    try {
      const res = await fetch('/v1/enterprise/audit-status', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      const clientRttMs = Number((performance.now() - t0).toFixed(2));
      const limitHeader = res.headers.get('x-ratelimit-limit');
      const remHeader = res.headers.get('x-ratelimit-remaining');
      const msHeader = res.headers.get('x-measured-server-ms');
      const json = (await res.json()) as {
        error?: string;
        retryAfterSec?: number;
        hostProbe?: { devKvmAvailable?: boolean };
      };
      if (res.status === 429) {
        setLastHttpIncident({
          status: 429,
          endpoint: 'GET /v1/enterprise/audit-status',
          errorCode: 'RATE_LIMIT_EXCEEDED',
          message: 'Sliding-window rate limit reached.',
          retryAfterSec: json.retryAfterSec ?? 60,
          occurredAtIso: new Date().toISOString(),
        });
      }
      const snapshot: LiveServerHealthSnapshot = {
        status: res.ok ? 'online' : 'degraded',
        measuredServerMs: msHeader ? Number(msHeader) : null,
        rateLimitRemaining: remHeader ? Number(remHeader) : null,
        rateLimitLimit: limitHeader ? Number(limitHeader) : null,
        devKvmAvailable: Boolean(json.hostProbe?.devKvmAvailable),
        checkedAtIso: new Date().toISOString(),
      };
      setServerHealth(snapshot);
      return { snapshot, clientRttMs };
    } catch (err) {
      const clientRttMs = Number((performance.now() - t0).toFixed(2));
      const snapshot: LiveServerHealthSnapshot = {
        status: 'offline',
        measuredServerMs: null,
        rateLimitRemaining: null,
        rateLimitLimit: null,
        devKvmAvailable: false,
        checkedAtIso: new Date().toISOString(),
        errorMessage:
          err instanceof Error ? err.message : 'Unable to reach /v1/enterprise/audit-status.',
      };
      setServerHealth(snapshot);
      return { snapshot, clientRttMs };
    }
  }, []);

  useEffect(() => {
    void probeLiveServerHealth();
  }, [probeLiveServerHealth]);

  useEffect(() => {
    registerSkiesWebMcp({
      onSelectTab: (tab: SkiesWebMcpTab) => setActiveTab(tab as NavTab),
      onOpenShowcaseModal: () => setShowcaseModalOpen(true),
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeTab]);

  const showNotice = (tone: 'info' | 'warning' | 'error', text: string) => {
    setNotice({ tone, text });
  };

  const handleSpawnCell = (name: string, profile: string, runtime: RuntimeType) => {
    const res = spawnExecutionCell(state, name, profile, runtime);
    if (!res.ok) {
      showNotice('error', res.error ?? 'Failed to spawn cell.');
      return;
    }
    setState(res.state);
    const created = res.state.cells[0];
    showNotice(
      'info',
      `Scheduled ${runtime.toUpperCase()} cell "${created.name}" on least-burdened node ${created.nodeId} (${created.meshIp} · UDP QUIC Ch. 100000).`
    );
  };

  const handleQuarantineNode = (nodeId: string) => {
    const res = quarantineSwarmNode(state, nodeId);
    if (!res.ok) {
      showNotice('error', res.error ?? 'Failed to quarantine node.');
      return;
    }
    setState(res.state);
    showNotice('warning', `Node ${nodeId} quarantined. Active cells rescheduled onto least-burdened healthy Raft worker.`);
  };

  const handleRestoreNode = (nodeId: string) => {
    const res = restoreSwarmNode(state, nodeId);
    if (!res.ok) {
      showNotice('error', res.error ?? 'Failed to restore node.');
      return;
    }
    setState(res.state);
    showNotice('info', `Node ${nodeId} re-attested via vChip and restored to Raft quorum.`);
  };

  const handleRunReconcile = () => {
    setState((prev) => runReconciliationCycle(prev));
    showNotice('info', '30s autonomous reconciliation tick converged: Raft quorum & Tier 1 Golden origins verified.');
  };

  const handleExecuteCommand = (cellId: string, command: string) => {
    const res = executeAgentCommand(state, cellId, command);
    if (!res.ok) {
      showNotice('error', res.error ?? 'Command failed.');
      return;
    }
    setState(res.state);
    showNotice('info', 'Command isolated in ephemeral CoW scratch layer. Golden Master remains byte-identical.');
  };

  const handleReviewArtifact = (artifactId: string, decision: 'approved' | 'rejected') => {
    const res = reviewPendingArtifact(state, artifactId, decision);
    if (!res.ok) {
      showNotice('warning', res.error ?? 'Authorization required.');
      if (state.accessMode === 'peek-only' && !state.tamperLocked) {
        setModalMode('cold-key');
      }
      return;
    }
    setState(res.state);
    showNotice(
      'info',
      decision === 'approved'
        ? 'Artifact signed with Cold Key and promoted cleanly.'
        : 'Artifact discarded. Ephemeral scratch isolated.'
    );
  };

  const handleIncinerateCell = (cellId: string) => {
    const res = incinerateCell(state, cellId);
    if (!res.ok) {
      showNotice('error', res.error ?? 'Could not incinerate cell.');
      return;
    }
    setState(res.state);
    showNotice('info', 'Firecracker PID terminated and dm-snapshot destroyed. Golden Master untouched.');
  };

  const handleToggleOffline = () => {
    const res = toggleOfflineSovereignMode(state);
    if (!res.ok) {
      showNotice('warning', res.error ?? 'Cold Key required.');
      if (state.accessMode === 'peek-only' && !state.tamperLocked) {
        setModalMode('cold-key');
      }
      return;
    }
    setState(res.state);
    showNotice(
      'info',
      res.state.offlineSovereignMode
        ? 'Switched to 100% Offline Sovereign Mode. All Cloud Bridge routes severed.'
        : 'Hybrid Sovereign-Cloud Mode active. Master Containers remain strictly inaccessible to Cloud.'
    );
  };

  const handleToggleCloudRoute = (routeId: string) => {
    const res = toggleCloudBridgeRoute(state, routeId);
    if (!res.ok) {
      showNotice('warning', res.error ?? 'Action blocked.');
      if (state.accessMode === 'peek-only' && !state.tamperLocked) {
        setModalMode('cold-key');
      }
      return;
    }
    setState(res.state);
    showNotice('info', 'Updated Hybrid Cloud HTTP/3 QUIC route permission.');
  };

  const handleSimulateTamper = () => {
    const locked = triggerTamperLockdown(
      state,
      'Unauthorized audit record mutation & physical enclosure tamper signal'
    );
    setState(locked);
    setNotice(null);
  };

  const handleAcknowledgeAlert = (alertId: string) => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a)),
    }));
  };

  const handleSubmitColdKey = (key: string) => {
    const res = verifyColdKey(state, key);
    setState(res.state);
    if (res.ok) {
      showNotice('info', 'Hardware Cold Key verified. Session elevated from Peek-Only to Authorized Control.');
    }
    return { ok: res.ok, error: res.error };
  };

  const handleSubmitDoor3 = (code: string) => {
    const res = executeDoor3Recovery(state, code);
    if (res.ok) {
      setState(res.state);
      showNotice('info', 'Door 3 Emergency Recovery complete. PQC enclaves re-keyed and Golden Master verified.');
    }
    return { ok: res.ok, error: res.error };
  };

  const handleLockToPeek = () => {
    setState((prev) => lockToPeekMode(prev));
    showNotice('info', 'Cold Key ejected. Console returned to Peek-Only inspection mode.');
  };

  const handleSpatialFabricChange = (next: SpatialFabricState) => {
    setSpatialFabric(next);
    // Sync 3D cloud beacons & Air-Gap Cut Switch live into Deploy Studio + Vault
    setStudio((prev) => ({
      ...prev,
      connectors: prev.connectors.map((conn) => {
        const sc = CONNECTOR_TO_SPATIAL_CLOUD[conn.id];
        const match = next.clouds.find((c) => c.id === sc);
        if (!match) return conn;
        const linkedNow = next.cloudCoupling === 'intertwined' && match.linked;
        return { ...conn, connected: linkedNow };
      }),
    }));
    setState((prev) => ({
      ...prev,
      offlineSovereignMode: next.cloudCoupling === 'separated',
    }));
  };

  const handleToggleStudioConnector = (connectorId: CloudConnectorId) => {
    setStudio((prev) => toggleCloudConnector(prev, connectorId));
    const spatialId = CONNECTOR_TO_SPATIAL_CLOUD[connectorId];
    setSpatialFabric((prev) => {
      const res = processSpatialCommand(prev, { type: 'TOGGLE_CLOUD', cloudId: spatialId });
      return res.ok ? res.state : prev;
    });
  };

  const handleDeployStudioCell = (params: {
    name: string;
    sourceMode: DeploySourceMode;
    sourceRef: string;
    ociImage: string;
    isolationTier: IsolationTierId;
    connectorId: CloudConnectorId;
  }) => {
    const res = deployNewContainerCell(studio, params);
    if (!res.ok) {
      showNotice('error', res.error ?? 'Deployment failed.');
      return;
    }
    setStudio(res.state);
    // Materialize the deployed container live into the 3D Spatial OS pool
    const runtimeMap: Record<IsolationTierId, SpatialRuntime> = {
      firecracker: 'Firecracker KVM',
      'kata-ebpf': 'Kata + Tetragon',
      'wasi-wit': 'WASI 0.2 WIT',
      'sev-snp': 'SEV-SNP Enclave',
    };
    setSpatialFabric((prev) => {
      const sp = processSpatialCommand(prev, {
        type: 'SPIN_UP_CELL',
        name: params.name,
        runtime: runtimeMap[params.isolationTier] ?? 'Firecracker KVM',
        cloudId: CONNECTOR_TO_SPATIAL_CLOUD[params.connectorId],
      });
      return sp.ok ? sp.state : prev;
    });
    showNotice(
      'info',
      `Deployed ${res.created?.name} (${params.isolationTier}) in ${res.created?.bootMs} ms and materialized live into Spatial OS.`
    );
  };

  const handleStudioAttack = (containerId: string) => {
    setStudio((prev) => runPromptInjectionTest(prev, containerId));
    showNotice(
      'warning',
      'Prompt injection intercepted by Cilium Tetragon eBPF + AWS Cedar. Bucket B RAM evaporated (15.1 µs); 0 B mutated on host origin.'
    );
  };

  const handleStudioStagePatch = (containerId: string) => {
    setStudio((prev) => stageCloudPatchProposal(prev, containerId));
    showNotice(
      'info',
      'Cloud AI patch staged in Bucket B RAM and passed deterministic tests + Cedar check. Tap FIDO2 Cold Key to commit.'
    );
  };

  const handleStudioCommit = (containerId: string) => {
    const res = commitStagedPatchWithColdKey(
      studio,
      containerId,
      state.accessMode === 'cold-key-authorized'
    );
    if (!res.ok) {
      showNotice('warning', res.error ?? 'Cold Key required.');
      setModalMode('cold-key');
      return;
    }
    setStudio(res.state);
    showNotice(
      'info',
      `Verified commit sealed with FIPS 204 ML-DSA-65 (${res.receiptHash?.slice(0, 24)}…) and RFC 8949 Deterministic CBOR Merkle receipt.`
    );
  };

  const handleStudioResetScratch = (containerId: string) => {
    setStudio((prev) => resetContainerScratchRam(prev, containerId));
    showNotice('info', 'Bucket B scratch RAM revoked cleanly. Cell restored to untouched :ro origin.');
  };

  const activeNavMeta = allNavItems.find((n) => n.id === activeTab) ?? primaryNavItems[0];
  const unackAlertCount = state.alerts.filter((a) => !a.acknowledged).length;
  const quarantinedNodeIds = state.swarmNodes
    .filter((n) => n.consensusState === 'quarantined')
    .map((n) => n.id);
  const pendingArtifactsCount = state.pendingArtifacts.filter(
    (a) => a.status === 'pending'
  ).length;
  const isVaultTabActive = showInternalTools && VAULT_NAV_ITEMS.some((v) => v.id === activeTab);

  const operatorDiagnostics = evaluateOperatorDiagnostics({
    tamperLocked: state.tamperLocked,
    quarantinedNodeIds,
    cloudCoupling: spatialFabric.cloudCoupling,
    accessMode: state.accessMode,
    unackAlertCount,
    pendingArtifactsCount,
    serverHealth,
    lastHttpIncident,
  });

  const handleExecuteOperatorRecovery = (action: RecoveryActionId) => {
    if (action === 'open-door3-recovery') {
      setModalMode('door3-recovery');
      return;
    }
    if (action === 'open-cold-key') {
      setModalMode('cold-key');
      return;
    }
    if (action === 'restore-quarantined-nodes') {
      let nextState = state;
      for (const nodeId of quarantinedNodeIds) {
        const res = restoreSwarmNode(nextState, nodeId);
        if (res.ok) nextState = res.state;
      }
      setState(nextState);
      showNotice(
        'info',
        `Restored ${quarantinedNodeIds.length} quarantined worker node(s) back into healthy Raft quorum.`
      );
      return;
    }
    if (action === 'reintertwine-cloud') {
      const res = processSpatialCommand(spatialFabric, {
        type: 'SET_CLOUD_COUPLING',
        mode: 'intertwined',
      });
      if (res.ok) {
        handleSpatialFabricChange(res.state);
        showNotice(
          'info',
          'Re-intertwined Canadian sovereign cloud plug-ins in blinded Law 25 token mode.'
        );
      }
      return;
    }
    if (action === 'acknowledge-alerts') {
      setState((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) => ({ ...a, acknowledged: true })),
      }));
      showNotice('info', 'All recorded audit alerts acknowledged cleanly.');
      return;
    }
    if (action === 'open-cells') {
      setVaultExpanded(true);
      setActiveTab('cells');
      return;
    }
    if (action === 'open-corridor-mesh') {
      setActiveTab('corridor-mesh');
      return;
    }
    if (action === 'open-deal-room-limits') {
      setEvidenceSection('deal-room');
      setActiveTab('evidence-outreach');
      return;
    }
    if (action === 'retry-server-probe') {
      void probeLiveServerHealth();
      return;
    }
    if (action === 'clear-http-incident') {
      setLastHttpIncident(null);
      showNotice('info', 'Cleared resolved HTTP incident notice.');
    }
  };

  const handleTriggerOperatorDrill = async (
    drillId: 'quarantine-node' | 'air-gap' | 'live-403-zone' | 'tamper-lockdown'
  ) => {
    if (drillId === 'tamper-lockdown') {
      handleSimulateTamper();
      return;
    }
    if (drillId === 'quarantine-node') {
      const healthyNode = state.swarmNodes.find((n) => n.consensusState === 'quorum-verified');
      if (healthyNode) {
        handleQuarantineNode(healthyNode.id);
      }
      return;
    }
    if (drillId === 'air-gap') {
      const res = processSpatialCommand(spatialFabric, {
        type: 'SET_CLOUD_COUPLING',
        mode: 'separated',
      });
      if (res.ok) {
        handleSpatialFabricChange(res.state);
      }
      return;
    }
    // Live real HTTP 403 call against Express server (/v1/governance/pia/validate)
    try {
      const res = await fetch('/v1/governance/pia/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sovereignZone: 'us-east-1', payloadText: 'RAMQ TREM84551201' }),
      });
      const json = (await res.json()) as { verdict?: string; message?: string; error?: string };
      setLastHttpIncident({
        status: res.status,
        endpoint: 'POST /v1/governance/pia/validate',
        errorCode: json.verdict || json.error || `HTTP_${res.status}`,
        message: json.message || 'Blocked non-Canadian region.',
        occurredAtIso: new Date().toISOString(),
      });
    } catch (err) {
      setLastHttpIncident({
        status: 0,
        endpoint: 'POST /v1/governance/pia/validate',
        errorCode: 'NETWORK_OFFLINE',
        message: err instanceof Error ? err.message : 'Unable to reach Express server.',
        occurredAtIso: new Date().toISOString(),
      });
    }
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav aria-label="Primary Workspace Navigation" className="px-3 py-4 space-y-5">
      <div className="space-y-1">
        {primaryNavItems.map((item) => {
          const Icon = item.icon;
          const isCurrent = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                onNavigate?.();
              }}
              aria-current={isCurrent ? 'page' : undefined}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                isCurrent
                  ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Public Developers & Trust Links */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800/90 space-y-1">
        <div className="px-3 py-1 text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t.nav.devSectionTitle}
        </div>
        <div className="space-y-0.5">
          {publicDevItems.map((item) => {
            const Icon = item.icon;
            const isCurrent = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  onNavigate?.();
                }}
                aria-current={isCurrent ? 'page' : undefined}
                className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  isCurrent
                    ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Internal Founder/R&D Tools (Hidden from Public Visitors; Opt-In via ?internal=1) */}
      {showInternalTools && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800/90 space-y-1">
          <button
            type="button"
            onClick={() => setVaultExpanded((v) => !v)}
            aria-expanded={vaultExpanded || isVaultTabActive}
            className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <span>{t.nav.internalSectionTitle}</span>
            {vaultExpanded || isVaultTabActive ? (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          {(vaultExpanded || isVaultTabActive) && (
            <div className="space-y-0.5 pt-1">
              {VAULT_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isCurrent = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      onNavigate?.();
                    }}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      isCurrent
                        ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'audit' && unackAlertCount > 0 && (
                      <span
                        className={`text-[10px] font-mono tabular-nums ${
                          isCurrent ? 'text-slate-200' : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {unackAlertCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <VeklomEcosystemHeader
        activeProduct="skies"
        productLabel="Skies"
        primaryCtaHref="#skies-live-tryit"
        primaryCtaLabel={locale === 'fr-CA' ? 'Essayer la démo' : 'Try Live Demo'}
      />
      <div className="flex-1 flex min-w-0">
      {/* Slim Minimalist Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-56 lg:shrink-0 lg:sticky lg:top-[104px] lg:h-[calc(100vh-104px)] border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="h-16 px-4 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800">
          <img
            src="/skies-icon.png"
            alt="VEKLOM Skies"
            className="w-8 h-8 rounded-lg border border-sky-400/40 object-cover shrink-0"
          />
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap leading-none">
              {t.brandName}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap mt-1 leading-none">
              {t.tagline}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {t.sidebarFooter.residencyBoundary}
            </span>
            <span
              className={`font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                spatialFabric.cloudCoupling === 'separated'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-400'
              }`}
            >
              {spatialFabric.cloudCoupling === 'separated'
                ? t.sidebarFooter.airGap
                : t.sidebarFooter.hybridBlinded}
            </span>
          </div>
          <div className="font-mono text-[11px]">{t.sidebarFooter.routeLabel}</div>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[80vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-col">
                <span className="text-base font-bold text-slate-900 dark:text-white leading-none">
                  SKIES
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-none">
                  Where the cloud meets its private side.
                </span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb Left, Max 2 Single-Line Actions Right */}
        <header className="relative z-20 h-14 lg:h-16 px-4 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                SKIES
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 dark:text-white truncate">
                {activeNavMeta.breadcrumb}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLocale(locale === 'en-CA' ? 'fr-CA' : 'en-CA')}
              aria-label={locale === 'en-CA' ? t.header.switchToFrench : t.header.switchToEnglish}
              data-testid="locale-toggle"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-mono font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-sky-500" aria-hidden="true" />
              <span>{locale === 'en-CA' ? t.header.switchToFrench : t.header.switchToEnglish}</span>
            </button>

            {state.tamperLocked ? (
              <button
                type="button"
                onClick={() => setModalMode('door3-recovery')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                {t.header.emergencyRecovery}
              </button>
            ) : state.accessMode === 'cold-key-authorized' ? (
              <button
                type="button"
                onClick={handleLockToPeek}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                {t.header.vaultActive}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setModalMode('cold-key')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                {t.header.vaultAuth}
              </button>
            )}

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? t.header.toggleLight : t.header.toggleDark}
              className="p-2 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            >
              {darkMode ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        <main
          className={
            activeTab === 'spatial'
              ? 'flex-1 w-full max-w-[1560px] mx-auto px-3 py-2.5 lg:px-5 lg:py-3 h-[calc(100vh-3.5rem)] lg:h-[calc(100vh-4rem)] flex flex-col overflow-hidden gap-2'
              : 'flex-1 p-4 lg:p-8 max-w-[1320px] w-full mx-auto space-y-6'
          }
        >
          {/* Operational Guidance Bar (Shown inside Workspace Views or Active Outages, keeping Customer Overview clean) */}
          {(activeTab !== 'overview' ||
            serverHealth.status === 'offline' ||
            serverHealth.status === 'degraded' ||
            lastHttpIncident !== null ||
            state.tamperLocked) && (
            <OperatorGuidanceOverlay
              overallSeverity={operatorDiagnostics.overallSeverity}
              diagnostics={operatorDiagnostics.diagnostics}
              primaryCue={operatorDiagnostics.primaryCue}
              serverStatus={serverHealth.status}
              measuredServerMs={serverHealth.measuredServerMs}
              rateLimitRemaining={serverHealth.rateLimitRemaining}
              rateLimitLimit={serverHealth.rateLimitLimit}
              onExecuteRecovery={handleExecuteOperatorRecovery}
              onTriggerDrill={(drill) => {
                void handleTriggerOperatorDrill(drill);
              }}
            />
          )}

          {/* Action Feedback Notice */}
          {notice && !state.tamperLocked && (
            <div
              role="status"
              className={`border rounded-lg px-4 py-3 flex items-center justify-between gap-4 text-xs ${
                notice.tone === 'error'
                  ? 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
                  : notice.tone === 'warning'
                    ? 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss notification"
                className="p-1 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <CustomerOverviewView
              serverHealth={serverHealth}
              onRefreshHealth={probeLiveServerHealth}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenShowcaseModal={() => setShowcaseModalOpen(true)}
            />
          )}

          {activeTab === 'deploy' && (
            <DeployStudioView
              studio={studio}
              accessMode={state.accessMode}
              onToggleConnector={handleToggleStudioConnector}
              onSelectContainer={(id) => setStudio((prev) => ({ ...prev, selectedContainerId: id }))}
              onDeployCell={handleDeployStudioCell}
              onSimulateAttack={handleStudioAttack}
              onStageCloudPatch={handleStudioStagePatch}
              onCommitWithColdKey={handleStudioCommit}
              onResetScratch={handleStudioResetScratch}
              onOpenColdKeyModal={() => setModalMode('cold-key')}
              onOpenBlueprints={() => setActiveTab('blueprints')}
              onOpenEcobe={() => setActiveTab('ecobe')}
            />
          )}

          {activeTab === 'spatial' && (
            <SpatialFabricView
              fabric={spatialFabric}
              onFabricChange={handleSpatialFabricChange}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenShowcaseModal={() => setShowcaseModalOpen(true)}
            />
          )}

          {activeTab === 'skies-runtime' && <SkiesClientRuntimePanel />}

          {activeTab === 'telemetry-dropper' && <TelemetryDropperView />}

          {activeTab === 'private-cloud' && (
            <PrivateCloudTransitionView
              onNavigateTab={(tab) => setActiveTab(tab)}
              onNotify={showNotice}
            />
          )}

          {activeTab === 'sovereign-fabric' && (
            <SovereignFabricBlueprintView
              onOpenSpatialOs={() => setActiveTab('spatial')}
            />
          )}

          {activeTab === 'virtualdb' && (
            <VirtualDbCompanionView
              dbState={virtualDb}
              cloudCoupling={spatialFabric.cloudCoupling}
              onDbStateChange={setVirtualDb}
              onToggleCloudCoupling={() => {
                const nextMode =
                  spatialFabric.cloudCoupling === 'separated' ? 'intertwined' : 'separated';
                const res = processSpatialCommand(spatialFabric, {
                  type: 'SET_CLOUD_COUPLING',
                  mode: nextMode,
                });
                if (res.ok) {
                  handleSpatialFabricChange(res.state);
                  showNotice(
                    nextMode === 'separated' ? 'warning' : 'info',
                    nextMode === 'separated'
                      ? 'SKIES Air-Gap Cut Switch engaged: all VirtualDB cloud plug-in routes severed instantaneously.'
                      : 'SKIES Re-Intertwined: VirtualDB Canadian cloud plug-ins restored in Law 25 blinded-token mode.'
                  );
                }
              }}
              onOpenReceipts={() => {
                if (showInternalTools) {
                  setVaultExpanded(true);
                  setActiveTab('audit');
                } else {
                  setActiveTab('docs-legal');
                }
              }}
              onOpenShowcaseModal={() => setShowcaseModalOpen(true)}
            />
          )}

          {activeTab === 'ecobe' && <EcobeAdrView />}

          {activeTab === 'docs-legal' && <DocsAndLegalView />}

          {activeTab === 'wsl-cli' && (
            <WslCliParserView
              onOpenApiCatalog={() => setActiveTab('api-catalog')}
              onOpenCorridorMesh={() => setActiveTab('corridor-mesh')}
            />
          )}

          {activeTab === 'api-catalog' && (
            <ApiWebMcpCatalogView
              onOpenWslCli={() => setActiveTab('wsl-cli')}
              onOpenCorridorMesh={() => setActiveTab('corridor-mesh')}
            />
          )}

          {activeTab === 'corridor-mesh' && (
            <CorridorMeshShieldView
              serverHealth={serverHealth}
              onProbeServerHealth={probeLiveServerHealth}
            />
          )}

          {activeTab === 'nexus-locker' && <NexusDiscoveryLockerView />}

          {activeTab === 'week-one' && <WeekOnePlaybookView />}

          {activeTab === 'evidence-outreach' && (
            <EvidenceAndOutreachView initialSection={evidenceSection} />
          )}

          {activeTab === 'flywheel' && (
            <VeklomFlywheelView
              state={state}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'cells' && (
            <CellsWorkspace
              state={state}
              onSpawnCell={handleSpawnCell}
              onExecuteCommand={handleExecuteCommand}
              onReviewArtifact={handleReviewArtifact}
              onIncinerateCell={handleIncinerateCell}
              onOpenColdKeyModal={() => setModalMode('cold-key')}
            />
          )}

          {activeTab === 'vault' && (
            <VaultDoorsView
              state={state}
              onToggleOffline={handleToggleOffline}
              onToggleCloudRoute={handleToggleCloudRoute}
              onOpenColdKeyModal={() => setModalMode('cold-key')}
              onLockToPeek={handleLockToPeek}
              onOpenDoor3Modal={() => setModalMode('door3-recovery')}
            />
          )}

          {activeTab === 'fabric' && (
            <FabricMeshView
              state={state}
              onQuarantineNode={handleQuarantineNode}
              onRestoreNode={handleRestoreNode}
              onRunReconcile={handleRunReconcile}
            />
          )}

          {activeTab === 'settings' && (
            <ProviderSettingsView onOpenShowcaseModal={() => setShowcaseModalOpen(true)} />
          )}

          {activeTab === 'sec-audit' && <SecAuditView />}

          {activeTab === 'audit' && (
            <AuditAlertsView
              state={state}
              cloudCoupling={spatialFabric.cloudCoupling}
              virtualDbQueries={virtualDb.queryCount}
              virtualDbSourceMutationsBytes={virtualDb.sourceDiskMutationsBytes}
              virtualDbBaselineDigest={virtualDb.baselineDigest}
              latestVirtualDbDigest={virtualDb.lastResult?.receiptDigest ?? null}
              onSimulateTamper={handleSimulateTamper}
              onAcknowledgeAlert={handleAcknowledgeAlert}
              onOpenDoor3Modal={() => setModalMode('door3-recovery')}
            />
          )}

          {activeTab === 'blueprints' && <BlueprintsStudioView />}
        </main>
      </div>

      {modalMode && (
        <ColdKeyModal
          mode={modalMode}
          onClose={() => setModalMode(null)}
          onSubmitColdKey={handleSubmitColdKey}
          onSubmitDoor3={handleSubmitDoor3}
        />
      )}

      <PrivateVaultShowcaseModal
        open={showcaseModalOpen}
        onClose={() => setShowcaseModalOpen(false)}
      />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <SkiesI18nProvider>
      <SkiesAppShell />
    </SkiesI18nProvider>
  );
}
