import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Link2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Zap,
} from 'lucide-react';
import {
  buildClientConnectSnippets,
  type ConnectSnippetTabId,
  type SmartBridgePortKey,
  type SmartBridgeStatePayload,
  type SmartBridgeTestCheck,
} from '../engine/smartBridgeSnippets';
import { VeklomActivityCue } from './VeklomActivityCue';

interface SmartBridgeHubPanelProps {
  vaultFrozen: boolean;
  onToggleVaultFreeze: () => Promise<void>;
}

const PORT_METADATA: {
  key: SmartBridgePortKey;
  label: string;
  endpoint: string;
}[] = [
  { key: 'openai', label: 'OpenAI Router', endpoint: '/v1/chat/completions · /responses · /embeddings · /models' },
  { key: 'vlink', label: 'Veklom V-Link Bus', endpoint: '/api/bridge/vlink/invoke' },
  { key: 'mcp', label: 'MCP JSON-RPC 2.0', endpoint: '/mcp · /.well-known/smartbridge.json' },
  { key: 'x402', label: 'x402 Settlement Gate', endpoint: '/v1/nexus/x402-precheck' },
  { key: 'uplinkSync', label: 'Nexus Auto-Sync (30s)', endpoint: 'Outbound Veklom Nexus Heartbeat' },
];

const SNIPPET_TABS: { id: ConnectSnippetTabId; label: string }[] = [
  { id: 'env', label: '.env' },
  { id: 'typescript', label: 'TypeScript SDK' },
  { id: 'python', label: 'Python SDK' },
  { id: 'vlinkDirect', label: 'Veklom V-Link' },
  { id: 'curl', label: 'cURL' },
  { id: 'aiPrompt', label: 'AI Auto-Prompt' },
];

export const SmartBridgeHubPanel: React.FC<SmartBridgeHubPanelProps> = ({
  vaultFrozen,
  onToggleVaultFreeze,
}) => {
  const [bridgeState, setBridgeState] = useState<SmartBridgeStatePayload | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'warn' | 'error'; text: string } | null>(null);

  // Pair external app form state
  const [appNameInput, setAppNameInput] = useState<string>('Veklom Nexus');
  const [originInput, setOriginInput] = useState<string>(
    'https://ais-dev-vby3nl5zmvudwdl3norqd6-660497169011.us-east1.run.app'
  );
  const [mintedKeyOnce, setMintedKeyOnce] = useState<{ appName: string; rawKey: string } | null>(null);

  // Connect snippets state
  const [snippetTab, setSnippetTab] = useState<ConnectSnippetTabId>('env');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Live Test Bridge diagnostic results
  const [testChecks, setTestChecks] = useState<SmartBridgeTestCheck[]>([]);

  const fetchBridgeState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/v1/smartbridge/state', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as SmartBridgeStatePayload;
      setBridgeState(json);
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? `Could not load SmartBridge state: ${err.message}` : 'Failed to load SmartBridge state.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBridgeState();
    const timer = window.setInterval(() => {
      void fetchBridgeState();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [fetchBridgeState, vaultFrozen]);

  const activeOrigin = useMemo(() => {
    if (bridgeState?.selfOrigin) return bridgeState.selfOrigin;
    if (typeof window !== 'undefined' && window.location.origin) return window.location.origin;
    return 'http://localhost:3000';
  }, [bridgeState?.selfOrigin]);

  const snippets = useMemo(
    () =>
      buildClientConnectSnippets({
        hubOrigin: activeOrigin,
        appName: mintedKeyOnce?.appName || appNameInput || 'Veklom Nexus',
        keyPlaceholder: mintedKeyOnce?.rawKey || '<YOUR_PAIRED_SMARTBRIDGE_KEY>',
      }),
    [activeOrigin, appNameInput, mintedKeyOnce]
  );

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      setFeedback({ tone: 'warn', text: 'Clipboard permission unavailable — select and copy text manually.' });
    }
  };

  const handlePairApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (appNameInput.trim().length < 2) {
      setFeedback({ tone: 'error', text: 'Enter an app name of at least 2 characters.' });
      return;
    }
    setBusyAction('pair');
    try {
      const res = await fetch('/v1/smartbridge/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: appNameInput.trim(),
          origin: originInput.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        mintedKeyOnce?: string;
        pairedApp?: { name: string };
      };
      if (!res.ok || !json.ok) {
        setFeedback({ tone: 'error', text: json.message || `Pairing failed (HTTP ${res.status}).` });
        return;
      }
      if (json.mintedKeyOnce) {
        setMintedKeyOnce({
          appName: json.pairedApp?.name || appNameInput.trim(),
          rawKey: json.mintedKeyOnce,
        });
      }
      setFeedback({
        tone: 'success',
        text: `Paired "${json.pairedApp?.name || appNameInput.trim()}" — SHA-256 hash stored server-side. Copy the minted key once below.`,
      });
      await fetchBridgeState();
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevokeApp = async (appId: string, name: string) => {
    setBusyAction(`revoke-${appId}`);
    try {
      const res = await fetch('/v1/smartbridge/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId }),
      });
      if (res.ok) {
        setFeedback({ tone: 'warn', text: `Revoked pairing key for "${name}". Future bearer calls are denied.` });
        await fetchBridgeState();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleTogglePort = async (port: SmartBridgePortKey, enabled: boolean) => {
    setBusyAction(`port-${port}`);
    try {
      const res = await fetch('/v1/smartbridge/ports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ port, enabled }),
      });
      if (res.ok) {
        setFeedback({
          tone: enabled ? 'success' : 'warn',
          text: `SmartBridge port "${port}" ${enabled ? 'enabled' : 'disabled'} across connected apps.`,
        });
        await fetchBridgeState();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleAutoSync = async (nextEnabled: boolean) => {
    setBusyAction('autosync');
    try {
      const res = await fetch('/v1/smartbridge/ports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoSyncEnabled: nextEnabled }),
      });
      if (res.ok) {
        setFeedback({
          tone: nextEnabled ? 'success' : 'warn',
          text: nextEnabled
            ? 'Automatic 30s Veklom Nexus bidirectional heartbeat enabled.'
            : 'Automatic Veklom Nexus heartbeat paused.',
        });
        await fetchBridgeState();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncPeerNow = async () => {
    setBusyAction('sync');
    try {
      const res = await fetch('/v1/smartbridge/sync', { method: 'POST' });
      const json = (await res.json()) as { ok?: boolean; uplink?: SmartBridgeStatePayload['uplink'] };
      setFeedback({
        tone: json.ok ? 'success' : 'warn',
        text: json.uplink?.lastMessage || 'Peer sync probe completed.',
      });
      await fetchBridgeState();
    } finally {
      setBusyAction(null);
    }
  };

  const handleTestBridge = async () => {
    setBusyAction('test');
    try {
      const res = await fetch('/v1/smartbridge/test', { method: 'POST' });
      const json = (await res.json()) as {
        ok?: boolean;
        checks?: SmartBridgeTestCheck[];
        vaultFrozen?: boolean;
      };
      setTestChecks(json.checks || []);
      const localChecks = (json.checks || []).slice(0, 4);
      const passedCount = localChecks.filter((c) => c.passed).length;
      setFeedback({
        tone: json.ok ? 'success' : 'warn',
        text: json.vaultFrozen
          ? `Test Bridge verified ${passedCount}/${localChecks.length} checks — Vault Kill Switch actively blocking external traffic.`
          : `Test Bridge verified ${passedCount}/${localChecks.length} live SmartBridge Hub routes (OpenAI + Veklom V-Link + PII Blinding + MCP).`,
      });
      await fetchBridgeState();
    } finally {
      setBusyAction(null);
    }
  };

  const uplink = bridgeState?.uplink;
  const effectiveVaultFrozen = bridgeState?.vaultFrozen ?? vaultFrozen;

  const uplinkStatusLabel =
    uplink?.status === 'CONNECTED'
      ? 'CONNECTED (2-Way Live)'
      : uplink?.status === 'DISCOVERY_ONLY'
        ? 'DISCOVERY LIVE (Awaiting Secrets Key)'
        : uplink?.status === 'AUTH_REQUIRED'
          ? 'PEER AUTH REQUIRED'
          : uplink?.status === 'PAUSED'
            ? 'SYNC PAUSED'
            : 'RETRYING PEER';

  const uplinkStatusTone =
    uplink?.status === 'CONNECTED'
      ? 'text-emerald-600 dark:text-emerald-400'
      : uplink?.status === 'DISCOVERY_ONLY'
        ? 'text-sky-600 dark:text-sky-400'
        : uplink?.status === 'PAUSED'
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-rose-600 dark:text-rose-400';

  return (
    <div className="space-y-6">
      {/* Top Action Bar & Bidirectional Veklom Nexus Link Summary */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Veklom SmartBridge Hub · OpenAI Router &amp; Veklom V-Link Bidirectional Bus
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Continuously bridges Skies by Veklom and Veklom Nexus across OpenAI-compatible endpoints
              (<code className="font-mono text-xs">/v1/chat/completions</code>,{' '}
              <code className="font-mono text-xs">/v1/responses</code>,{' '}
              <code className="font-mono text-xs">/v1/embeddings</code>,{' '}
              <code className="font-mono text-xs">/v1/models</code>) and the{' '}
              <strong className="font-medium text-slate-800 dark:text-slate-200">Veklom V-Link</strong> bus (
              <code className="font-mono text-xs">/api/bridge/vlink/invoke</code>,{' '}
              <code className="font-mono text-xs">/.well-known/smartbridge.json</code>,{' '}
              <code className="font-mono text-xs">/mcp</code>).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTestBridge}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Zap className="w-3.5 h-3.5" />
              {busyAction === 'test' ? 'Testing Bridge…' : 'Test Bridge'}
            </button>
            <button
              type="button"
              onClick={handleSyncPeerNow}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {busyAction === 'sync' ? (
                <VeklomActivityCue kind="transport" condition="active" size={14} showCaption={false} />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              Sync Nexus Now
            </button>
            <button
              type="button"
              onClick={onToggleVaultFreeze}
              disabled={busyAction !== null}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap disabled:opacity-50 ${
                effectiveVaultFrozen
                  ? 'border-rose-500/60 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {effectiveVaultFrozen ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {effectiveVaultFrozen ? 'Unfreeze Vault Kill Switch' : 'Freeze Vault (Kill Switch)'}
            </button>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between gap-3 ${
              feedback.tone === 'success'
                ? 'border-emerald-500/30 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                : feedback.tone === 'warn'
                  ? 'border-amber-500/30 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                  : 'border-rose-500/30 bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-300'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-[11px] underline opacity-80 hover:opacity-100 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* 4-Column Live Bidirectional Heartbeat Telemetry Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Veklom Nexus Peer Link</div>
            <div className={`mt-1 text-sm font-semibold ${uplinkStatusTone}`}>
              {loading && !uplink ? 'Checking…' : uplinkStatusLabel}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
              {uplink?.peerOrigin.replace(/^https?:\/\//, '') || 'ais-dev-vby3nl5z…run.app'}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Heartbeat Latency &amp; Attempts</div>
            <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {uplink?.lastLatencyMs !== null && uplink?.lastLatencyMs !== undefined
                ? `${uplink.lastLatencyMs.toFixed(1)} ms`
                : 'Pending'}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {' '}· {uplink?.totalSyncAttempts ?? 0} syncs
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Auto-Heartbeat {uplink?.autoSyncEnabled ? '30s ON' : 'PAUSED'}</span>
              <span>·</span>
              <button
                type="button"
                onClick={() => handleToggleAutoSync(!(uplink?.autoSyncEnabled ?? true))}
                className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
              >
                {uplink?.autoSyncEnabled ? 'Pause' : 'Resume'}
              </button>
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Server Uplink Secret</div>
            <div
              className={`mt-1 text-sm font-semibold ${
                uplink?.apiKeyConfigured
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {uplink?.apiKeyConfigured ? 'OPENAI_API_KEY Loaded' : 'Awaiting Secrets Env'}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Server-only <code className="font-mono">process.env</code> · Never in browser
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Unified Kill Switch &amp; Blinding</div>
            <div
              className={`mt-1 text-sm font-semibold ${
                effectiveVaultFrozen
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {effectiveVaultFrozen ? 'FROZEN (HTTP 403 Active)' : 'ARMED · PII/Secret Sieve ON'}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Epoch #{bridgeState?.merkleEpoch ?? 142} · Cap ${(bridgeState?.maxAllowanceUsdc ?? 50).toFixed(2)} USDC
            </div>
          </div>
        </div>

        {uplink?.lastMessage && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span>{uplink.lastMessage}</span>
            </span>
            <span className="font-mono tabular-nums text-[11px] text-slate-500">
              x402 Network: {uplink.x402Network} · Discovery HTTP {uplink.lastDiscoveryHttpStatus ?? '—'}
              {uplink.lastVlinkHttpStatus !== null ? ` · V-Link HTTP ${uplink.lastVlinkHttpStatus}` : ''}
            </span>
          </div>
        )}
      </section>

      {/* Live Test Bridge Verification Matrix (shown immediately after clicking Test Bridge) */}
      {testChecks.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Live Test Bridge Verification Results
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {testChecks.filter((c) => c.passed).length}/{testChecks.length} verified
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Check</th>
                  <th className="py-2.5 px-4 font-medium">Endpoint</th>
                  <th className="py-2.5 px-4 font-medium text-right">HTTP</th>
                  <th className="py-2.5 px-4 font-medium text-right">Latency</th>
                  <th className="py-2.5 px-4 font-medium">Observed Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {testChecks.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {row.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        ) : (
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        )}
                        {row.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400 max-w-xs truncate">
                      {row.route}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                      {row.httpStatus || 'ERR'}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {row.latencyMs.toFixed(1)} ms
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{row.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 01. Pair External App & Hub Port Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                01. Pair External App &amp; Mint Hashed Key
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Mints a scoped Veklom SmartBridge Bearer key hashed with SHA-256 on the server
                (<code className="font-mono">timingSafeEqual</code>) and allowlists the app&apos;s{' '}
                <code className="font-mono">http:/https:</code> origin for cross-origin Veklom V-Link calls.
              </p>
            </div>

            <form onSubmit={handlePairApp} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4">
                <label
                  htmlFor="sb-app-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  App Name
                </label>
                <input
                  id="sb-app-name"
                  type="text"
                  value={appNameInput}
                  onChange={(e) => setAppNameInput(e.target.value)}
                  placeholder="Veklom Nexus"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>
              <div className="sm:col-span-5">
                <label
                  htmlFor="sb-app-origin"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Allowed Origin URL
                </label>
                <input
                  id="sb-app-origin"
                  type="text"
                  value={originInput}
                  onChange={(e) => setOriginInput(e.target.value)}
                  placeholder="https://your-app.run.app"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>
              <div className="sm:col-span-3 flex items-end">
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {busyAction === 'pair' ? 'Minting…' : 'Pair App & Mint Key'}
                </button>
              </div>
            </form>

            {mintedKeyOnce && (
              <div className="p-3.5 rounded-lg border border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    One-Time Key Minted for {mintedKeyOnce.appName} (raw key is never saved to disk)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('minted-key', mintedKeyOnce.rawKey)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 dark:text-emerald-300 hover:underline whitespace-nowrap"
                  >
                    {copiedId === 'minted-key' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === 'minted-key' ? 'Copied' : 'Copy Key'}
                  </button>
                </div>
                <code className="block font-mono text-xs break-all text-slate-900 dark:text-slate-100 bg-white/80 dark:bg-slate-950/80 px-3 py-2 rounded border border-emerald-500/20">
                  {mintedKeyOnce.rawKey}
                </code>
              </div>
            )}

            {/* Paired Apps Allowlist Table */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Paired External Applications ({bridgeState?.pairedApps.filter((a) => !a.revoked).length ?? 0} active)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2 pr-3 font-medium">App</th>
                      <th className="py-2 pr-3 font-medium">Allowed Origin</th>
                      <th className="py-2 pr-3 font-medium">Key Prefix</th>
                      <th className="py-2 pr-3 font-medium text-right">Calls</th>
                      <th className="py-2 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {(bridgeState?.pairedApps || []).map((app) => (
                      <tr key={app.id} className={app.revoked ? 'opacity-50' : ''}>
                        <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {app.name}
                        </td>
                        <td className="py-2 pr-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 max-w-[200px] truncate">
                          {app.origin}
                        </td>
                        <td className="py-2 pr-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {app.revoked ? 'REVOKED' : app.keyPrefix}
                        </td>
                        <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                          {app.callCount}
                        </td>
                        <td className="py-2 text-right whitespace-nowrap">
                          {!app.revoked ? (
                            <button
                              type="button"
                              onClick={() => handleRevokeApp(app.id, app.name)}
                              disabled={busyAction !== null}
                              className="inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              Revoke
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Revoked</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Hub Port Switches & Verified Safeguards */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Hub Port Controls &amp; Security Safeguards
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Toggling any port OFF immediately denies inbound &amp; outbound traffic with HTTP 403.
              </p>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
              {PORT_METADATA.map((port) => {
                const enabled = bridgeState?.ports[port.key] ?? true;
                const activeNow = enabled && !effectiveVaultFrozen;
                return (
                  <div key={port.key} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                        {port.label}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {port.endpoint}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={`Toggle ${port.label}`}
                      onClick={() => handleTogglePort(port.key, !enabled)}
                      disabled={busyAction !== null}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                        activeNow
                          ? 'border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {effectiveVaultFrozen ? 'Frozen' : enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-800 dark:text-slate-200">Hashed Hub Credentials:</strong> SHA-256
                digests checked with <code className="font-mono">timingSafeEqual</code>; raw keys never written to disk.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Link2 className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-800 dark:text-slate-200">Scoped Origin &amp; SSRF Checks:</strong>{' '}
                Cross-origin access limited strictly to paired <code className="font-mono">http:/https:</code> origins;
                outbound sync pinned to allowlisted Veklom Nexus HTTPS hosts.
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* 02. Directions to Connect Your Other App (Bidirectional Zero-Rewrite Snippets) */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              02. Directions to Connect Your Other App (Bidirectional Zero-Rewrite Setup)
            </h3>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Skies by Veklom is already wired outbound to{' '}
              <code className="font-mono">{uplink?.peerOrigin || 'https://ais-dev-vby3nl5zmvudwdl3norqd6-660497169011.us-east1.run.app'}</code>.
              Paste a snippet below into Veklom Nexus (or any external app) so both apps stay connected automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(`snippet-${snippetTab}`, snippets[snippetTab])}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {copiedId === `snippet-${snippetTab}` ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedId === `snippet-${snippetTab}` ? 'Copied Snippet' : 'Copy Snippet'}
          </button>
        </div>

        <div
          role="tablist"
          aria-label="SmartBridge connection snippets"
          className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 w-fit"
        >
          {SNIPPET_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={snippetTab === tab.id}
              onClick={() => setSnippetTab(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                snippetTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <pre className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto leading-relaxed">
          <code>{snippets[snippetTab]}</code>
        </pre>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600 dark:text-slate-400">
          <div>
            <span className="font-medium text-slate-800 dark:text-slate-200">Outbound OpenAI Base:</span>{' '}
            <code className="font-mono text-[11px] break-all">{uplink?.openaiBaseUrl}</code>
          </div>
          <div>
            <span className="font-medium text-slate-800 dark:text-slate-200">Outbound Veklom V-Link:</span>{' '}
            <code className="font-mono text-[11px] break-all">{uplink?.vlinkEndpoint}</code>
          </div>
          <div>
            <span className="font-medium text-slate-800 dark:text-slate-200">Inbound Discovery:</span>{' '}
            <code className="font-mono text-[11px] break-all">{activeOrigin}/.well-known/smartbridge.json</code>
          </div>
        </div>
      </section>

      {/* 03. Live Veklom V-Link & OpenAI Traffic Ledger */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              03. Live Veklom V-Link &amp; OpenAI Traffic Ledger
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time server-recorded inbound calls, outbound Veklom Nexus heartbeats, and scrubbed token counts.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {bridgeState?.recentTraffic.length ?? 0} recent events
          </span>
        </div>

        {!bridgeState || bridgeState.recentTraffic.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
            <p>No SmartBridge traffic recorded yet. Click Test Bridge or Sync Nexus Now to run live Veklom V-Link routing.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Time</th>
                  <th className="py-2.5 px-4 font-medium">Direction</th>
                  <th className="py-2.5 px-4 font-medium">Route</th>
                  <th className="py-2.5 px-4 font-medium">Peer</th>
                  <th className="py-2.5 px-4 font-medium text-right">Scrubbed</th>
                  <th className="py-2.5 px-4 font-medium text-right">HTTP</th>
                  <th className="py-2.5 px-4 font-medium text-right">Latency</th>
                  <th className="py-2.5 px-4 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {bridgeState.recentTraffic.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-4 font-mono tabular-nums text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(ev.timestampIso).toLocaleTimeString()}
                    </td>
                    <td className="py-2 px-4 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {ev.direction === 'outbound' ? 'Outbound -> Nexus' : 'Inbound -> Skies'}
                    </td>
                    <td className="py-2 px-4 font-mono text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {ev.route}
                    </td>
                    <td className="py-2 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {ev.peerName}
                    </td>
                    <td className="py-2 px-4 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                      {ev.scrubbedCount}
                    </td>
                    <td
                      className={`py-2 px-4 font-mono tabular-nums text-right font-semibold ${
                        ev.httpStatus >= 200 && ev.httpStatus < 300
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : ev.httpStatus === 403 || ev.httpStatus === 401
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {ev.httpStatus || 'NET'}
                    </td>
                    <td className="py-2 px-4 font-mono tabular-nums text-right text-slate-500">
                      {ev.latencyMs.toFixed(1)} ms
                    </td>
                    <td className="py-2 px-4 text-slate-600 dark:text-slate-400 max-w-md truncate">
                      {ev.summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
