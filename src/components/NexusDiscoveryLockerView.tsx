import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Coins,
  Cpu,
  ExternalLink,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Zap,
} from 'lucide-react';
import { VeklomActivityCue } from './VeklomActivityCue';
import {
  NEXUS_DEPLOYMENT_META,
  UNIFIED_VEKLOM_LOOP_STAGES,
  type DiscoveryMiniMarket,
  type LockerPhycerChainReport,
  type P0CellTraceEntry,
  type Vfrac1Receipt,
  type X402PrecheckVerdict,
} from '../engine/nexusDiscoveryLockerEngine';
import {
  evaluateClopperPearsonDetectionBound,
  evaluateMoneyWheelEconomics,
  GO_NOGO_PROMOTION_MATRIX,
  ONTARIO_TARIFF_WINDOWS,
  TEE_COLLAPSE_ATTACKS_2026,
  VERIFICATION_PARADIGMS_2026,
  WHEEL_GPU_SPECS,
  WHEEL_MODEL_SPECS,
  type CapexTreatmentId,
  type DataSovereigntyTierId,
  type OntarioTariffWindowId,
  type WheelGpuProfileId,
  type WheelModelId,
} from '../engine/verifiableMoneyWheelEngine';
import { SmartBridgeHubPanel } from './SmartBridgeHubPanel';

type NexusSectionTab = 'smartbridge' | 'money-wheel' | 'hardware-audit' | 'discovery-402' | 'locker-phycer';

interface NexusServerStatePayload {
  config: {
    maxAllowanceUsdc: number;
    vaultFrozen: boolean;
    network: 'Base' | 'Solana' | 'Polygon' | 'Algorand';
    authorityGranted: boolean;
    authorityRemainingSec: number;
  };
  identity: {
    trustScore: number;
    level: number;
    missionsCompleted: number;
    wins: number;
  };
  markets: DiscoveryMiniMarket[];
  traces: P0CellTraceEntry[];
  recentReceipts: Vfrac1Receipt[];
  ed25519PublicKeyHex: string;
  lockerChain: LockerPhycerChainReport;
  outboxCanary: {
    delivered: boolean;
    sequence: number;
    lastReceiptSha256: string | null;
    lastCanaryAtIso: string | null;
    agreementsAccepted: boolean;
    agreementsAcceptedAtIso: string | null;
  };
}

interface SpecProbeResult {
  path: string;
  status: number;
  latencyMs: number;
  ok: boolean;
}

function generateRandomTxHash(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export const NexusDiscoveryLockerView: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState<NexusSectionTab>('smartbridge');
  const [nexusState, setNexusState] = useState<NexusServerStatePayload | null>(null);
  const [loadingState, setLoadingState] = useState<boolean>(false);
  const [capInput, setCapInput] = useState<string>('50');
  const [statusMessage, setStatusMessage] = useState<{ tone: 'info' | 'success' | 'warn' | 'error'; text: string } | null>(null);

  // Money Wheel (OEB x x402) interactive state
  const [gpuId, setGpuId] = useState<WheelGpuProfileId>('rtx-5090');
  const [modelId, setModelId] = useState<WheelModelId>('qwen-32b-int4');
  const [capexMode, setCapexMode] = useState<CapexTreatmentId>('sunk-capex');
  const [tariffWindowId, setTariffWindowId] = useState<OntarioTariffWindowId>('ulo-overnight');
  const [sovereigntyTier, setSovereigntyTier] = useState<DataSovereigntyTierId>('tier-0-public');
  const [monthlyOutputMillions, setMonthlyOutputMillions] = useState<number>(1500);
  const [controlPlaneMonthlyUsd, setControlPlaneMonthlyUsd] = useState<number>(150);
  const [x402SellPricePer1MUsd, setX402SellPricePer1MUsd] = useState<number>(0.22);

  // TOPLOC Clopper-Pearson interactive statistical power state
  const [cpTrialsN, setCpTrialsN] = useState<number>(598);
  const [cpMisses, setCpMisses] = useState<number>(0);

  // Discovery & x402 Precheck live state
  const [specProbes, setSpecProbes] = useState<SpecProbeResult[]>([]);
  const [probingSpecs, setProbingSpecs] = useState<boolean>(false);
  const [lastVerdict, setLastVerdict] = useState<X402PrecheckVerdict | null>(null);
  const [lastReceipt, setLastReceipt] = useState<Vfrac1Receipt | null>(null);
  const [lastSettledTxHash, setLastSettledTxHash] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Mini-Market Factory form
  const [marketName, setMarketName] = useState<string>('');
  const [marketSlug, setMarketSlug] = useState<string>('');
  const [marketPrice, setMarketPrice] = useState<string>('0.05');
  const [marketZone, setMarketZone] = useState<string>('ca-yul-02');

  const wheel = useMemo(
    () =>
      evaluateMoneyWheelEconomics({
        gpuId,
        modelId,
        capexMode,
        tariffWindowId,
        sovereigntyTier,
        monthlyOutputMillions,
        controlPlaneMonthlyUsd,
        x402SellPricePer1MUsd,
      }),
    [
      gpuId,
      modelId,
      capexMode,
      tariffWindowId,
      sovereigntyTier,
      monthlyOutputMillions,
      controlPlaneMonthlyUsd,
      x402SellPricePer1MUsd,
    ]
  );

  const clopperPearson = useMemo(
    () => evaluateClopperPearsonDetectionBound(cpTrialsN, cpMisses),
    [cpTrialsN, cpMisses]
  );

  const fetchNexusState = useCallback(async () => {
    setLoadingState(true);
    try {
      const res = await fetch('/v1/nexus/state');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as NexusServerStatePayload;
      setNexusState(json);
      setCapInput(String(json.config.maxAllowanceUsdc));
      if (!lastReceipt && json.recentReceipts.length > 0) {
        setLastReceipt(json.recentReceipts[0]);
      }
    } catch (err) {
      setStatusMessage({
        tone: 'error',
        text: err instanceof Error ? `Failed to load Nexus state: ${err.message}` : 'Unable to reach /v1/nexus/state.',
      });
    } finally {
      setLoadingState(false);
    }
  }, [lastReceipt]);

  useEffect(() => {
    void fetchNexusState();
  }, [fetchNexusState]);

  const handleModelSwitch = (nextModel: WheelModelId) => {
    setModelId(nextModel);
    setX402SellPricePer1MUsd(WHEEL_MODEL_SPECS[nextModel].defaultX402SaleUsdPer1M);
  };

  const handleUpdateConfig = async (payload: Record<string, unknown>, label: string) => {
    setBusyAction(label);
    try {
      const res = await fetch('/v1/nexus/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok) {
        setStatusMessage({ tone: 'error', text: json.message ?? `Config update failed (HTTP ${res.status}).` });
      } else {
        setStatusMessage({ tone: 'success', text: `${label} applied on live control plane.` });
        await fetchNexusState();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleProbeMachineSpecs = async () => {
    setProbingSpecs(true);
    const paths = ['/llms.txt', '/.well-known/mcp.json', '/status', '/openapi.json'];
    const results: SpecProbeResult[] = [];
    for (const p of paths) {
      const t0 = performance.now();
      try {
        const res = await fetch(p, { cache: 'no-store' });
        results.push({
          path: p,
          status: res.status,
          latencyMs: Number((performance.now() - t0).toFixed(1)),
          ok: res.ok,
        });
      } catch {
        results.push({
          path: p,
          status: 0,
          latencyMs: Number((performance.now() - t0).toFixed(1)),
          ok: false,
        });
      }
    }
    setSpecProbes(results);
    setProbingSpecs(false);
    const okCount = results.filter((r) => r.ok).length;
    setStatusMessage({
      tone: okCount === paths.length ? 'success' : 'warn',
      text: `Machine Discovery Probe complete: ${okCount}/${paths.length} endpoints returned live HTTP 200.`,
    });
  };

  const executeX402Call = async (opts: {
    routePath: string;
    amountUsdc: number;
    txHash?: string;
    actionLabel: string;
    autoGrantFirst?: boolean;
  }) => {
    setBusyAction(opts.actionLabel);
    try {
      if (opts.autoGrantFirst && !nexusState?.config.authorityGranted) {
        await fetch('/v1/nexus/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ grantAuthority: true }),
        });
      }

      const res = await fetch('/v1/nexus/x402-precheck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          routePath: opts.routePath,
          amountUsdc: opts.amountUsdc,
          txHash: opts.txHash,
          actionLabel: opts.actionLabel,
        }),
      });
      const json = (await res.json()) as {
        verdict: X402PrecheckVerdict;
        receipt: Vfrac1Receipt | null;
      };
      setLastVerdict(json.verdict);
      if (json.receipt) {
        setLastReceipt(json.receipt);
      }
      if (res.status === 200 && json.verdict.txHash) {
        setLastSettledTxHash(json.verdict.txHash);
        setStatusMessage({
          tone: 'success',
          text: `HTTP 200 Settled: ${json.verdict.message} (Ed25519 VFRAC-1 ${json.receipt?.receiptId ?? ''})`,
        });
      } else if (res.status === 402) {
        setStatusMessage({ tone: 'warn', text: `HTTP 402 Payment Required: ${json.verdict.message}` });
      } else if (res.status === 409) {
        setStatusMessage({ tone: 'error', text: `HTTP 409 Replay Blocked: ${json.verdict.message}` });
      } else {
        setStatusMessage({ tone: 'error', text: `HTTP ${res.status} Denied: ${json.verdict.message}` });
      }
      await fetchNexusState();
    } finally {
      setBusyAction(null);
    }
  };

  const handleLockerCanaryAction = async (action: 'accept-agreements' | 'run-canary') => {
    setBusyAction(action);
    try {
      const res = await fetch('/v1/nexus/locker-canary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        outboxCanary?: { sequence: number; lastReceiptSha256: string };
        lockerChain?: LockerPhycerChainReport;
      };
      if (res.ok) {
        setStatusMessage({
          tone: 'success',
          text:
            action === 'accept-agreements'
              ? `Operator agreements recorded. Chain: ${json.lockerChain?.passedLinks}/${json.lockerChain?.totalLinks} (${json.lockerChain?.verifiedRuntimeState}).`
              : `Durable Outbox Canary #${json.outboxCanary?.sequence ?? 1} delivered (${json.outboxCanary?.lastReceiptSha256?.slice(0, 14) ?? ''}…). External :8092 held honestly at NOT_VERIFIED.`,
        });
        await fetchNexusState();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateMiniMarket = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleUpdateConfig(
      {
        newMarket: {
          name: marketName,
          routeSlug: marketSlug,
          priceUsdc: Number(marketPrice),
          category: 'inference',
          sovereignZone: marketZone,
          description: 'Governed x402 inference mini-market settled via Lock VNP & VFRAC-1.',
        },
      },
      'Create Mini-Market'
    );
    setMarketName('');
    setMarketSlug('');
  };

  const vaultFrozen = nexusState?.config.vaultFrozen ?? false;
  const spendCapUsdc = nexusState?.config.maxAllowanceUsdc ?? 50;

  return (
    <div className="space-y-6" data-testid="nexus-discovery-locker-view">
      {/* Top Nexus Sovereign Hub & Lock VNP Control Header */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
              <span>Veklom Nexus · {NEXUS_DEPLOYMENT_META.branch}@{NEXUS_DEPLOYMENT_META.commitSha}</span>
              <span aria-hidden="true">·</span>
              <span>{NEXUS_DEPLOYMENT_META.runtimeContract}</span>
              <span aria-hidden="true">·</span>
              <a
                href={NEXUS_DEPLOYMENT_META.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 hover:underline"
              >
                anthony-millwater-property.vercel.app
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
              Sovereign Inference Money Wheel, x402 Discovery &amp; Locker Phycer (:8092)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Combines Ontario OEB tariff-aware residential GPU arbitrage (RTX 5090/4090 + TOPLOC/INTELLECT-2 verification) with live HTTP 402 payment rails, Ed25519 VFRAC-1 receipts, and Locker Phycer&apos;s strict 6-link &quot;No False Claims&quot; boundary.
            </p>
          </div>

          {/* Lock VNP Cap + Vault Frozen Kill Switch */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950">
              <label htmlFor="lock-vnp-cap-input" className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Cap $
              </label>
              <input
                id="lock-vnp-cap-input"
                type="number"
                min={1}
                max={5000}
                step={1}
                value={capInput}
                onChange={(e) => setCapInput(e.target.value)}
                className="w-16 bg-transparent text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleUpdateConfig({ maxAllowanceUsdc: Number(capInput) }, 'Set Spend Cap')}
                disabled={busyAction !== null}
                className="px-2 py-0.5 text-[11px] font-medium rounded bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 whitespace-nowrap cursor-pointer"
              >
                Set Cap
              </button>
            </div>

            <button
              type="button"
              data-testid="nexus-vault-freeze-toggle"
              onClick={() => void handleUpdateConfig({ vaultFrozen: !vaultFrozen }, vaultFrozen ? 'Unfreeze Vault' : 'Freeze Vault')}
              disabled={busyAction !== null}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                vaultFrozen
                  ? 'border-red-500 bg-red-600 text-white hover:bg-red-700'
                  : 'border-red-300 dark:border-red-900 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40'
              }`}
            >
              {vaultFrozen ? (
                <>
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  Vault Frozen (403 Active)
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                  Vault Frozen Kill Switch
                </>
              )}
            </button>
          </div>
        </div>

        {/* 4-Step Unified Veklom Loop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
          {UNIFIED_VEKLOM_LOOP_STAGES.map((stage) => (
            <div key={stage.step} className="space-y-0.5 text-xs">
              <div className="font-mono text-[11px] text-sky-700 dark:text-sky-400">
                {stage.step}. {stage.title}
              </div>
              <div className="font-mono text-[11px] font-semibold text-slate-900 dark:text-white">
                {stage.endpoint}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                {stage.detail}
              </p>
            </div>
          ))}
        </div>

        {statusMessage && (
          <div
            role="status"
            data-testid="nexus-status-banner"
            className={`rounded-md border px-3.5 py-2.5 text-xs flex items-center justify-between gap-3 ${
              statusMessage.tone === 'error'
                ? 'border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200'
                : statusMessage.tone === 'warn'
                  ? 'border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                  : statusMessage.tone === 'success'
                    ? 'border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
            }`}
          >
            <span className="font-mono">{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-[11px] underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* Primary Sub-Workspace Navigation */}
      <div
        role="tablist"
        aria-label="SmartBridge, Nexus & Money Wheel Sections"
        className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2"
      >
        {(
          [
            { id: 'smartbridge', label: 'SmartBridge Hub (Veklom V-Link)' },
            { id: 'money-wheel', label: 'Money Wheel (OEB × x402)' },
            { id: 'hardware-audit', label: 'TOPLOC & Hardware Audit' },
            { id: 'discovery-402', label: 'Agent Discovery & 402' },
            { id: 'locker-phycer', label: 'Locker Phycer (:8092)' },
          ] as { id: NexusSectionTab; label: string }[]
        ).map((tab) => {
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setActiveSubTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 0: VEKLOM SMARTBRIDGE HUB (OPENAI + VEKLOM V-LINK BIDIRECTIONAL SYNC) */}
      {activeSubTab === 'smartbridge' && (
        <SmartBridgeHubPanel
          vaultFrozen={vaultFrozen}
          onToggleVaultFreeze={() =>
            handleUpdateConfig({ vaultFrozen: !vaultFrozen }, vaultFrozen ? 'Unfreeze Vault' : 'Freeze Vault')
          }
        />
      )}

      {/* TAB 1: MONEY WHEEL (ONTARIO OEB TARIFF × TOPLOC × x402 SETTLEMENT) */}
      {activeSubTab === 'money-wheel' && (
        <div className="space-y-6" data-testid="money-wheel-panel">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Controls */}
            <section className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Coins className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Tariff-Aware Residential Inference Money Wheel
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tests the exact Nov 2026 Ontario OEB window where sunk-capex GPUs beat H100 PCIe Spot by &ge;40% and undercut DeepInfra.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-medium text-slate-700 dark:text-slate-300 mb-1">Residential GPU Node</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(['rtx-5090', 'rtx-4090'] as WheelGpuProfileId[]).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setGpuId(id)}
                        className={`p-2.5 rounded-md border text-left cursor-pointer ${
                          gpuId === id
                            ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/30'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                        }`}
                      >
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {WHEEL_GPU_SPECS[id].name.split(' ')[0]} {WHEEL_GPU_SPECS[id].name.split(' ')[1]}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {WHEEL_GPU_SPECS[id].vramGb} GB · {WHEEL_GPU_SPECS[id].vramBandwidthGbs} GB/s
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="font-medium text-slate-700 dark:text-slate-300 mb-1">Public-Weight Model Workload</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(['qwen-32b-int4', 'llama-3.1-8b'] as WheelModelId[]).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleModelSwitch(id)}
                        className={`p-2.5 rounded-md border text-left cursor-pointer ${
                          modelId === id
                            ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/30'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                        }`}
                      >
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {WHEEL_MODEL_SPECS[id].label}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          DeepInfra ${WHEEL_MODEL_SPECS[id].deepInfraUsdPer1M.toFixed(2)}/1M
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Ontario OEB Tariff Window (Nov 1, 2026)</span>
                  <select
                    value={tariffWindowId}
                    onChange={(e) => setTariffWindowId(e.target.value as OntarioTariffWindowId)}
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {Object.values(ONTARIO_TARIFF_WINDOWS).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label} · {t.marginalVolumetricCentsCad}¢ CAD/kWh ({t.hoursLabel})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Hardware Capex &amp; Payout Treatment</span>
                  <select
                    value={capexMode}
                    onChange={(e) => setCapexMode(e.target.value as CapexTreatmentId)}
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="sunk-capex">Sunk Capex Idle Harvesting (Owner paid 2× electricity)</option>
                    <option value="msrp-amortized">MSRP Amortized (3-yr @ 10h/day + electricity)</option>
                    <option value="market-parity">Market Parity Rental ($0.30/hr 4090 · $0.45/hr 5090)</option>
                    <option value="street-amortized">2026 Street-Price Amortized ($2.5k–$3.5k)</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Canadian Sovereign Admission Tier</span>
                  <select
                    value={sovereigntyTier}
                    onChange={(e) => setSovereigntyTier(e.target.value as DataSovereigntyTierId)}
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="tier-0-public">Tier 0 — Zero-PII Public/Synthetic Weights (Residential Eligible)</option>
                    <option value="tier-1-proprietary">Tier 1 — Internal Proprietary (Canadian CMEK Cloud Only)</option>
                    <option value="tier-2-regulated-pii">Tier 2 — Quebec Law 25 / PHIPA / Protected B (Zero Residential)</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="text-slate-600 dark:text-slate-400">Monthly Volume (Output Tokens)</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{monthlyOutputMillions.toLocaleString()}M / mo</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Monthly Output Token Volume in Millions"
                    min={100}
                    max={4000}
                    step={50}
                    value={monthlyOutputMillions}
                    onChange={(e) => setMonthlyOutputMillions(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </label>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-slate-600 dark:text-slate-400">Control-Plane Fixed Cost</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setControlPlaneMonthlyUsd(0)}
                      className={`px-2.5 py-1 rounded border text-[11px] font-mono cursor-pointer ${
                        controlPlaneMonthlyUsd === 0
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      $0 Co-Located
                    </button>
                    <button
                      type="button"
                      onClick={() => setControlPlaneMonthlyUsd(150)}
                      className={`px-2.5 py-1 rounded border text-[11px] font-mono cursor-pointer ${
                        controlPlaneMonthlyUsd === 150
                          ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      $150/mo CA VPS
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Right Money Wheel Verdict & Live x402 Settlement */}
            <section className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
              {/* Routing Gate Verdict Banner */}
              <div
                data-testid="money-wheel-verdict"
                className={`rounded-md border p-4 space-y-1.5 ${
                  wheel.routeDecision === 'SPIN_MONEY_WHEEL_TIER0'
                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-100'
                    : wheel.routeDecision === 'PAUSE_ULO_PEAK_ROUTE_CLOUD'
                      ? 'border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/35 text-amber-950 dark:text-amber-100'
                      : 'border-red-300 dark:border-red-900 bg-red-50/70 dark:bg-red-950/35 text-red-950 dark:text-red-100'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-xs font-semibold flex items-center gap-1.5">
                    {wheel.routeDecision === 'SPIN_MONEY_WHEEL_TIER0' ? (
                      <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{wheel.routeDecision}</span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums">
                    1.18× Res. Tax Included · {wheel.sustainedTokPerSec.toLocaleString()} tok/s
                  </span>
                </div>
                <p className="text-xs leading-relaxed">{wheel.routeReason}</p>
              </div>

              {/* 4-Column Money Wheel Financial Telemetry */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Residential Cost / 1M</div>
                  <div className="text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
                    ${wheel.residentialCostPer1MUsd.toFixed(4)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    ${wheel.effectiveHourlyCostUsd.toFixed(3)}/hr eff.
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">vs H100 Spot (50%)</div>
                  <div
                    className={`text-lg font-semibold mt-0.5 ${
                      wheel.clears40PctH100Gate
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {wheel.savingsVsH100Spot50Pct >= 0 ? '+' : ''}
                    {wheel.savingsVsH100Spot50Pct}%
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {wheel.clears40PctH100Gate ? 'PASS (>=40%)' : 'FAIL (<40%)'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">vs DeepInfra API</div>
                  <div
                    className={`text-lg font-semibold mt-0.5 ${
                      wheel.beatsDeepInfra
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {wheel.savingsVsDeepInfraPct >= 0 ? '+' : ''}
                    {wheel.savingsVsDeepInfraPct}%
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Ref ${wheel.model.deepInfraUsdPer1M.toFixed(2)}/1M
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Monthly Net Profit</div>
                  <div
                    className={`text-lg font-semibold mt-0.5 ${
                      wheel.monthlyNetProfitUsd >= 0
                        ? 'text-sky-700 dark:text-sky-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {wheel.monthlyNetProfitUsd >= 0 ? '+' : '-'}${Math.abs(wheel.monthlyNetProfitUsd).toFixed(0)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    x402 @ ${x402SellPricePer1MUsd.toFixed(3)}/1M
                  </div>
                </div>
              </div>

              {/* Pilot 20% Gate & Break-Even Reality */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    30-Day Hybrid Pilot Gate (75% Res / 25% H100 Secure)
                  </div>
                  <div className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                    Net Savings: {wheel.pilotNetSavingsVsH100SecurePct}%{' '}
                    <span className={wheel.clears20PctPilotGate ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                      ({wheel.clears20PctPilotGate ? 'PASS >=20%' : 'FAIL <20%'})
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Break-even volume for ${controlPlaneMonthlyUsd}/mo control plane:{' '}
                    <strong className="font-mono text-slate-800 dark:text-slate-200">
                      {wheel.breakEvenMillionsTokens === null
                        ? 'Negative spread (unviable)'
                        : `${wheel.breakEvenMillionsTokens.toLocaleString()}M tok/mo`}
                    </strong>
                    .
                  </p>
                </div>

                <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    GPU Memory &amp; Scrubbing Envelope ({wheel.gpu.architecture})
                  </div>
                  <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    VRAM: {wheel.gpu.vramGb} GB ({wheel.gpu.usableVramGb} GB vLLM usable) · L2: {wheel.gpu.onDieL2Mb} MB
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Free KV on 32B-INT4: <strong className="font-mono">{wheel.gpu.freeKvGb32bInt4} GiB</strong> · Post-job{' '}
                    <code className="font-mono">cudaMemsetAsync</code> scrub: ~{wheel.gpu.vramScrubMs} ms.
                  </p>
                </div>
              </div>

              {/* Direct Action: Spin & Settle 1M Batch via Live x402 Rail */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md">
                  {wheel.model.accuracyDeltaNote}
                </div>
                <button
                  type="button"
                  data-testid="money-wheel-settle-x402-btn"
                  disabled={busyAction !== null || wheel.routeDecision !== 'SPIN_MONEY_WHEEL_TIER0'}
                  onClick={() =>
                    void executeX402Call({
                      routePath: '/v1/nexus/markets/spot-arbitrage-quote',
                      amountUsdc: Number(Math.max(0.01, x402SellPricePer1MUsd).toFixed(2)),
                      txHash: generateRandomTxHash(),
                      actionLabel: `Money Wheel 1M Batch (${wheel.gpu.id} · ${wheel.model.id})`,
                      autoGrantFirst: true,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                  Settle Verified 1M Batch via x402 (${Math.max(0.01, x402SellPricePer1MUsd).toFixed(2)} USDC)
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: TOPLOC VERIFICATION, EPOCH 1186 HARDWARE AUDIT & CLOPPER-PEARSON GATE */}
      {activeSubTab === 'hardware-audit' && (
        <div className="space-y-6" data-testid="hardware-audit-panel">
          {/* Epoch 1186 Hardware Physics Corrections + Clopper-Pearson Statistical Gate */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  Verifiable Inference Paradigms (2024–2026 Empirical Audit)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  GPU VRAM (1,008–1,792 GB/s) and on-die L2 (72–96 MB) beat PCIe host CPU L3 by 32.6×–38.8×; TOPLOC+INTELLECT-2 stays inside the &le;3% overhead ceiling while zkLLM takes ~23 days per 2K tokens.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 font-medium">Paradigm</th>
                      <th className="py-2 px-3 font-medium">Commit Latency</th>
                      <th className="py-2 px-3 font-medium">Proof / RAM</th>
                      <th className="py-2 pl-3 font-medium">Audit Verdict</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {VERIFICATION_PARADIGMS_2026.map((row) => (
                      <tr key={row.name}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white align-top">
                          {row.name}
                          <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                            {row.caveat}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300 align-top">
                          {row.commitLatency}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300 align-top">
                          {row.proofOverhead}
                        </td>
                        <td className="py-2.5 pl-3 font-mono align-top">
                          <span
                            className={
                              row.status === 'RECOMMENDED_WITH_PATCHES'
                                ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                : row.status === 'UNVIABLE_FOR_SERVING'
                                  ? 'text-red-700 dark:text-red-400 font-semibold'
                                  : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {row.status.replaceAll('_', ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Right: Clopper-Pearson 95% Statistical Power Gate + 32 MB L3 / DTLB Cliff */}
            <section className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Experiment 2: Clopper-Pearson 95% Detection Gate
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Proving &ge;99.5% adversarial detection across 5 attack classes (model swap, prompt tamper, INT4 downgrade, speculative decoding, Hush-Up) requires N &ge; 598 at 0 misses.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="text-slate-600 dark:text-slate-400">Independent Adversarial Trials (N)</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{cpTrialsN.toLocaleString()}</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Adversarial Trials N"
                    min={100}
                    max={2000}
                    step={10}
                    value={cpTrialsN}
                    onChange={(e) => setCpTrialsN(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="text-slate-600 dark:text-slate-400">Missed Fraud Detections</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{cpMisses}</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Missed Fraud Detections"
                    min={0}
                    max={5}
                    step={1}
                    value={cpMisses}
                    onChange={(e) => setCpMisses(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">95% One-Sided LCB</div>
                  <div
                    className={`text-lg font-semibold mt-0.5 ${
                      clopperPearson.clears995Gate
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {clopperPearson.lcb95Pct.toFixed(2)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Promotion Status</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                    {clopperPearson.clears995Gate ? 'PASS (>=99.50%)' : 'UNDER-POWERED'}
                  </div>
                </div>
              </div>

              {/* Host 32 MB L3 / DTLB Cliff Summary */}
              <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5 text-xs">
                <div className="font-semibold text-slate-900 dark:text-white">
                  Experiment 3: Host 32 MB L3 Wall &amp; Hidden L2 DTLB Cliff
                </div>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  A 32 MB host mmap index (524,288 × 64 B slots) spans <strong>8,192 4 KB pages</strong> vs. ~2,048 L2 DTLB entries (&gt;75% TLB misses). Fix: <strong>16 × 2 MB static MAP_HUGETLB</strong> (no THP), compiled Rust/C BLAKE3 (3–13.2 GB/s) + FIPS SHA-NI, 4-step POSIX <code className="font-mono">fsync(tmp)→rename→fsync(dir)</code>, and 3-epoch EBR.
                </p>
              </div>
            </section>
          </div>

          {/* Physical TEE Collapse Matrix + Go/No-Go Promotion Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Why Residential &amp; Server TEEs Fail Physical Host Access
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {TEE_COLLAPSE_ATTACKS_2026.map((atk) => (
                  <div key={atk.name} className="py-2.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 font-mono">
                      <span className="font-semibold text-slate-900 dark:text-white">{atk.name}</span>
                      <span className="text-red-700 dark:text-red-400">{atk.cost}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{atk.targets}</div>
                    <div className="text-slate-600 dark:text-slate-300">{atk.impact}</div>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Integrated Go/No-Go Promotion Matrix (VCS 0.031 → Verified)
                </h3>
                <span className="font-mono text-[11px] text-amber-700 dark:text-amber-400">
                  CANDIDATE_UNVERIFIED
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 font-medium">Subsystem Gate</th>
                      <th className="py-2 px-3 font-medium">Audited Physical Reality</th>
                      <th className="py-2 pl-3 font-medium">Mandatory Promotion Threshold</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {GO_NOGO_PROMOTION_MATRIX.map((row) => (
                      <tr key={row.gate}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white align-top">
                          {row.gate}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 align-top">
                          {row.auditedReality}
                        </td>
                        <td className="py-2.5 pl-3 font-mono text-sky-700 dark:text-sky-400 align-top">
                          {row.promotionRule}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: AGENT DISCOVERY & x402 PRECHECK + ED25519 VFRAC-1 */}
      {activeSubTab === 'discovery-402' && (
        <div className="space-y-6" data-testid="discovery-402-panel">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Machine Spec Prober + Identity + Mini-Markets */}
            <section className="lg:col-span-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Agent Discovery &amp; Machine Specs
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Live HTTP 200 endpoints served directly by Skies Express control plane.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="nexus-probe-specs-btn"
                    onClick={() => void handleProbeMachineSpecs()}
                    disabled={probingSpecs}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 whitespace-nowrap cursor-pointer"
                  >
                    {probingSpecs ? (
                      <VeklomActivityCue kind="discovery" condition="active" size={14} showCaption={false} />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    Probe Machine Specs
                  </button>
                  <button
                    type="button"
                    data-testid="nexus-authorize-5m-btn"
                    onClick={() => void handleUpdateConfig({ grantAuthority: true }, 'Authorize 5m Grant')}
                    disabled={busyAction !== null}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    {nexusState?.config.authorityGranted
                      ? `Grant Active (${nexusState.config.authorityRemainingSec}s)`
                      : 'Authorize 5m Grant'}
                  </button>
                </div>
              </div>

              {specProbes.length > 0 && (
                <div
                  data-testid="nexus-spec-probe-results"
                  className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums"
                >
                  {specProbes.map((sp) => (
                    <div
                      key={sp.path}
                      className="flex items-center justify-between gap-2 rounded border border-slate-200 dark:border-slate-800 px-3 py-2"
                    >
                      <span className="truncate text-slate-800 dark:text-slate-200">{sp.path}</span>
                      <span className={sp.ok ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-red-600'}>
                        HTTP {sp.status} · {sp.latencyMs}ms
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Persisted Zero-Start Discovery Identity */}
              <div className="grid grid-cols-4 gap-3 py-3 border-y border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Trust</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                    {nexusState?.identity.trustScore ?? 0}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Level</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                    {nexusState?.identity.level ?? 1}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Missions</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                    {nexusState?.identity.missionsCompleted ?? 0}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Wins</div>
                  <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {nexusState?.identity.wins ?? 0}
                  </div>
                </div>
              </div>

              {/* Mini-Market List */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Governed x402 Mini-Markets ($0.01+ USDC)
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
                  {(nexusState?.markets ?? []).map((m) => (
                    <div key={m.id} className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold text-slate-900 dark:text-white">{m.name}</div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {m.routePath} · ${m.priceUsdc.toFixed(2)} USDC · {m.sovereignZone} · {m.settlementCount} settled
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void executeX402Call({
                            routePath: m.routePath,
                            amountUsdc: m.priceUsdc,
                            txHash: generateRandomTxHash(),
                            actionLabel: `Pay Market: ${m.name}`,
                            autoGrantFirst: true,
                          })
                        }
                        className="px-2.5 py-1.5 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Pay &amp; Execute
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Mini-Market Factory Form */}
              <form onSubmit={handleCreateMiniMarket} className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                <div className="font-semibold text-slate-900 dark:text-white">Mini-Market Factory</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Market name (e.g. Ontario ULO Batch)"
                    value={marketName}
                    onChange={(e) => setMarketName(e.target.value)}
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="route-slug (e.g. ontario-ulo-batch)"
                    value={marketSlug}
                    onChange={(e) => setMarketSlug(e.target.value)}
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                  />
                  <input
                    type="number"
                    min={0.01}
                    max={50}
                    step={0.01}
                    value={marketPrice}
                    onChange={(e) => setMarketPrice(e.target.value)}
                    aria-label="Mini-market price in USDC"
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                  />
                  <select
                    value={marketZone}
                    onChange={(e) => setMarketZone(e.target.value)}
                    aria-label="Canadian Sovereign Zone"
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                  >
                    <option value="ca-yul-02">ca-yul-02 (Montreal)</option>
                    <option value="ca-yyz-01">ca-yyz-01 (Toronto)</option>
                    <option value="ca-yvr-03">ca-yvr-03 (Vancouver)</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Create Mini-Market
                </button>
              </form>
            </section>

            {/* Right: Live x402 Precheck Harness & Ed25519 VFRAC-1 Receipt Inspector */}
            <section className="lg:col-span-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  x402 Precheck Gate &amp; Live Ed25519 VFRAC-1 Receipts
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Exercises real HTTP 402 Payment Required challenges, Lock VNP ${spendCapUsdc} cap enforcement, HTTP 409 txHash replay blocking, and Node.js Ed25519 receipt signing.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="nexus-unpaid-402-btn"
                  disabled={busyAction !== null}
                  onClick={() =>
                    void executeX402Call({
                      routePath: '/v1/nexus/markets/law25-blind-eval',
                      amountUsdc: 0.01,
                      actionLabel: 'Unpaid 402 Probe',
                    })
                  }
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 whitespace-nowrap cursor-pointer"
                >
                  Run Unpaid 402 Probe
                </button>

                <button
                  type="button"
                  data-testid="nexus-settle-paid-btn"
                  disabled={busyAction !== null}
                  onClick={() =>
                    void executeX402Call({
                      routePath: '/v1/nexus/markets/law25-blind-eval',
                      amountUsdc: 0.01,
                      txHash: generateRandomTxHash(),
                      actionLabel: 'Paid x402 Call',
                      autoGrantFirst: true,
                    })
                  }
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 whitespace-nowrap cursor-pointer"
                >
                  Settle Paid Call
                </button>

                <button
                  type="button"
                  data-testid="nexus-replay-409-btn"
                  disabled={busyAction !== null || !lastSettledTxHash}
                  onClick={() =>
                    void executeX402Call({
                      routePath: '/v1/nexus/markets/law25-blind-eval',
                      amountUsdc: 0.01,
                      txHash: lastSettledTxHash ?? undefined,
                      actionLabel: 'Replay Last txHash',
                    })
                  }
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-red-300 dark:border-red-900 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  Test txHash Replay (409)
                </button>
              </div>

              {lastVerdict && (
                <div
                  data-testid="nexus-last-verdict"
                  className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1 text-xs font-mono"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      HTTP {lastVerdict.httpStatus} · {lastVerdict.code}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      ΔC = ${lastVerdict.consequenceDeltaUsdc.toFixed(2)} USDC
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 font-sans">{lastVerdict.message}</div>
                </div>
              )}

              {/* Live Ed25519 VFRAC-1 Receipt Inspector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Live Ed25519-Signed VFRAC-1 Receipt
                  </span>
                  <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                    {lastReceipt ? `${lastReceipt.receiptId} · 0 source mutations` : 'Settle a call to mint'}
                  </span>
                </div>
                <pre
                  data-testid="nexus-vfrac1-receipt"
                  className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-3.5 text-[11px] font-mono overflow-x-auto max-h-72 leading-relaxed"
                >
                  {lastReceipt
                    ? JSON.stringify(lastReceipt, null, 2)
                    : '// Click "Settle Paid Call" to generate a real Node.js Ed25519 VFRAC-1 receipt.'}
                </pre>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: LOCKER PHYCER (:8092) 6-LINK RUNTIME CHAIN & P0 CELL TRACES */}
      {activeSubTab === 'locker-phycer' && (
        <div className="space-y-6" data-testid="locker-phycer-panel">
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-3xl">
                <div className="flex items-center gap-2 text-xs font-mono">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                  <span data-testid="locker-runtime-state" className="font-semibold text-amber-700 dark:text-amber-400">
                    verified_runtime_state: {nexusState?.lockerChain.verifiedRuntimeState ?? 'NOT_VERIFIED'} (
                    {nexusState?.lockerChain.passedLinks ?? 0}/{nexusState?.lockerChain.totalLinks ?? 6} Links)
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Locker Phycer (:8092) 6-Link Runtime Verification Chain
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {nexusState?.lockerChain.truthBoundaryNotice ??
                    'No False Claims: All 6 links must agree before verified_runtime_state leaves NOT_VERIFIED. Ports 3000 and 8000 are forbidden for Locker Phycer listeners.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="locker-accept-agreements-btn"
                  disabled={busyAction !== null}
                  onClick={() => void handleLockerCanaryAction('accept-agreements')}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  Accept Agreements
                </button>
                <button
                  type="button"
                  data-testid="locker-run-canary-btn"
                  disabled={busyAction !== null}
                  onClick={() => void handleLockerCanaryAction('run-canary')}
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 whitespace-nowrap cursor-pointer"
                >
                  Test Outbox Canary
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
              {(nexusState?.lockerChain.links ?? []).map((link) => (
                <div key={link.id} className="p-3.5 flex flex-wrap items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5 max-w-2xl">
                    <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      {link.verified ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        Link {link.index}: {link.label}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 pl-6">
                      {link.target}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 pl-6">{link.detail}</div>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-semibold shrink-0 ${
                      link.verified
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {link.verified ? 'AGREED' : 'NOT_VERIFIED'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* P0 Governed Execution Cell Trace Log */}
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                P0 Governed Execution Cell Traces (cell_executor · microvm_guest)
              </h3>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {NEXUS_DEPLOYMENT_META.p0CellPipeline}
              </span>
            </div>

            {loadingState && !nexusState ? (
              <div className="text-xs text-slate-500">Loading P0 Cell traces…</div>
            ) : (nexusState?.traces.length ?? 0) === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 py-3">
                No P0 Cell traces recorded yet. Execute a Money Wheel batch settlement or x402 precheck to log governed execution traces.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-sans">
                      <th className="py-2 pr-3 font-medium">Action</th>
                      <th className="py-2 px-3 font-medium">Route</th>
                      <th className="py-2 px-3 font-medium">Amount</th>
                      <th className="py-2 px-3 font-medium">Status</th>
                      <th className="py-2 pl-3 font-medium">Receipt / txHash</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {(nexusState?.traces ?? []).slice(0, 10).map((tr) => (
                      <tr key={tr.traceId}>
                        <td className="py-2 pr-3 font-sans text-slate-900 dark:text-white">{tr.actionLabel}</td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{tr.routePath}</td>
                        <td className="py-2 px-3 tabular-nums text-slate-900 dark:text-white">
                          ${tr.amountUsdc.toFixed(2)}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={
                              tr.status === 'COMMITTED'
                                ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                : tr.status === 'CHALLENGE_402'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-red-700 dark:text-red-400 font-semibold'
                            }
                          >
                            {tr.status}
                          </span>
                        </td>
                        <td className="py-2 pl-3 text-slate-500 dark:text-slate-400">
                          {tr.receiptId ?? tr.txHash.slice(0, 18)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
