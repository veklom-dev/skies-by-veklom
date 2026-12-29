import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Ghost,
  KeyRound,
  RefreshCw,
  Route,
  ShieldCheck,
  Sparkles,
  Trash2,
  Webhook,
} from 'lucide-react';
import type { ProviderCatalogEntry, ProviderId } from '../engine/providerSettingsEngine';
import type { VaultStatusSummary } from '../engine/privateVaultEngine';
import { VeklomActivityCue } from './VeklomActivityCue';

interface ProviderSettingsViewProps {
  onOpenShowcaseModal?: () => void;
}

interface RouterCliffStatus {
  profiles?: Array<{
    tier: string;
    runs: number;
    failures: number;
    avgLatencyMs: number;
    avgCostUsd: number;
    learnedCliffMb: number | null;
  }>;
  defaultRecommendation?: {
    recommendedTier: string;
    reason: string;
    avoidedCliff: boolean;
    estimatedCostUsd: number;
  };
}

function normalizeModelTag(name: string): string {
  const clean = name.trim().toLowerCase();
  return clean.endsWith(':latest') ? clean.slice(0, -':latest'.length) : clean;
}

function resolveMatchingInstalledModel(configuredModel: string, installed: string[]): string {
  if (installed.includes(configuredModel)) return configuredModel;
  const targetBase = normalizeModelTag(configuredModel);
  const found = installed.find((m) => normalizeModelTag(m) === targetBase);
  return found ?? configuredModel;
}

interface SettingsSnapshot {
  active: {
    provider: ProviderId;
    mode: 'local-ollama-zero-config' | 'byok';
    baseUrl: string;
    model: string;
    fallbackReason?: string;
  };
  preferredProvider: ProviderId;
  ghostTtlHours?: number;
  ollama: {
    baseUrl: string;
    model: string;
    online: boolean;
    installedModels: string[];
  };
  catalog: ProviderCatalogEntry[];
  configuredKeys: Record<string, string | null>;
  webhook: {
    enabled: boolean;
    url: string;
    hasSigningSecret: boolean;
    events: string[];
  };
}

export const ProviderSettingsView: React.FC<ProviderSettingsViewProps> = ({
  onOpenShowcaseModal,
}) => {
  const [data, setData] = useState<SettingsSnapshot | null>(null);
  const [cliffStatus, setCliffStatus] = useState<RouterCliffStatus | null>(null);
  const [vaultStatus, setVaultStatus] = useState<VaultStatusSummary | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<ProviderId>('anthropic');
  const [selectedOllamaModel, setSelectedOllamaModel] = useState('llama3.2');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookEnabled, setWebhookEnabled] = useState(false);
  const [ghostTtlHours, setGhostTtlHours] = useState(48);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const [provRes, cliffRes, vaultRes] = await Promise.allSettled([
        fetch('/v1/settings/providers'),
        fetch('/v1/router/cliff-status'),
        fetch('/v1/vault/status'),
      ]);

      if (provRes.status === 'fulfilled' && provRes.value.ok) {
        const j = (await provRes.value.json()) as SettingsSnapshot;
        setData(j);
        setWebhookUrl(j.webhook.url || '');
        setWebhookEnabled(j.webhook.enabled);
        if (typeof j.ghostTtlHours === 'number') setGhostTtlHours(j.ghostTtlHours);
        const matched = resolveMatchingInstalledModel(
          j.ollama.model || 'llama3.2',
          j.ollama.installedModels ?? []
        );
        setSelectedOllamaModel(matched);
      }
      if (cliffRes.status === 'fulfilled' && cliffRes.value.ok) {
        setCliffStatus((await cliffRes.value.json()) as RouterCliffStatus);
      }
      if (vaultRes.status === 'fulfilled' && vaultRes.value.ok) {
        setVaultStatus((await vaultRes.value.json()) as VaultStatusSummary);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const saveByokKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    const r = await fetch('/v1/settings/providers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: selectedProvider, apiKey: apiKeyInput.trim() }),
    });
    if (r.ok) {
      setApiKeyInput('');
      setStatusMsg(`Saved ${selectedProvider} key and switched active provider.`);
      await loadSettings();
    }
  };

  const clearByokKey = async (provider: ProviderId) => {
    const r = await fetch('/v1/settings/providers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, apiKey: '' }),
    });
    if (r.ok) {
      setStatusMsg(`Cleared ${provider} key — automatically using local Ollama.`);
      await loadSettings();
    }
  };

  const saveOllamaModel = async (model: string) => {
    setSelectedOllamaModel(model);
    const r = await fetch('/v1/settings/providers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preferredProvider: 'ollama', ollamaModel: model }),
    });
    if (r.ok) {
      setStatusMsg(`Active local Ollama model set to ${model}.`);
      await loadSettings();
    }
  };

  const saveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch('/v1/settings/webhooks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: webhookEnabled, url: webhookUrl.trim() }),
    });
    const j = await r.json();
    if (r.ok) {
      setStatusMsg('Webhook saved with HMAC-SHA256 signing secret.');
      await loadSettings();
    } else {
      setStatusMsg(j.error || 'Failed to save webhook.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Settings, BYOK &amp; Ghost Mode</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Local Ollama works out of the box with zero setup. Only add a key when you want a cloud provider.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onOpenShowcaseModal && (
            <button
              type="button"
              onClick={onOpenShowcaseModal}
              data-testid="open-addon-showcase-settings"
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/10 hover:bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300 shadow-[0_0_16px_-4px_rgba(34,211,238,0.4)] transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> Private Vault Add-On
            </button>
          )}
          <button
            type="button"
            onClick={loadSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            {loading ? (
              <VeklomActivityCue kind="transport" condition="active" size={14} showCaption={false} />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            )}{' '}
            Refresh
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {statusMsg}
        </div>
      )}

      {/* Active Provider + Ollama Live Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active AI Runtime</span>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              {data?.active.mode === 'byok' ? `BYOK · ${data.active.provider}` : 'Zero-Config Ollama'}
            </span>
          </div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            {data ? `${data.active.provider} (${resolveMatchingInstalledModel(data.active.model, data.ollama.installedModels ?? [])})` : 'Loading...'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Ollama local status:{' '}
            <span className={data?.ollama.online ? 'text-emerald-500 font-semibold' : 'text-amber-500 font-semibold'}>
              {data?.ollama.online ? `ONLINE (${data.ollama.installedModels.length} models)` : 'Standby (start Ollama anytime)'}
            </span>
          </div>

          {data?.ollama.installedModels && data.ollama.installedModels.length > 0 && (
            <div className="pt-1 flex items-center gap-2">
              <label htmlFor="ollama-installed-model-select" className="text-[11px] text-slate-500 shrink-0">
                Local model:
              </label>
              <select
                id="ollama-installed-model-select"
                value={selectedOllamaModel}
                onChange={(e) => {
                  void saveOllamaModel(e.target.value);
                }}
                className="flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs font-mono text-slate-900 dark:text-white"
              >
                {Array.from(
                  new Set([
                    selectedOllamaModel,
                    ...data.ollama.installedModels,
                  ])
                ).map((modelName) => (
                  <option key={modelName} value={modelName}>
                    {modelName}
                    {normalizeModelTag(modelName) === normalizeModelTag(data.ollama.model) ? ' (active)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* 48h Ghost Auto-Shred */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Ghost className="w-3.5 h-3.5 text-sky-400" /> Ephemeral Ghost TTL
            </span>
            <span className="font-mono text-xs text-sky-500 font-semibold">{ghostTtlHours}h Auto-Shred</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Run, evaluate fast, and automatically shred scratch branches &amp; sandboxes after {ghostTtlHours} hours—zero clutter left behind.
          </p>
          {vaultStatus && (
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Vault: {vaultStatus.bucketCount} safe item(s) · {vaultStatus.encryptedBucketCount} AES-256 locked
            </div>
          )}
          <div className="flex gap-2 pt-1">
            {[12, 24, 48, 72].map((h) => (
              <button
                key={h}
                type="button"
                onClick={async () => {
                  setGhostTtlHours(h);
                  const r = await fetch('/v1/settings/providers', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ghostTtlHours: h }),
                  });
                  if (r.ok) {
                    setStatusMsg(`Ghost Auto-Shred TTL saved to ${h} hours.`);
                    await loadSettings();
                  }
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition ${
                  ghostTtlHours === h
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {h}h
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active Cliff-Hunting Router Status */}
      {cliffStatus && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Route className="w-4 h-4 text-cyan-500" /> Active Cliff-Hunting Router
            </div>
            {cliffStatus.defaultRecommendation && (
              <span className="rounded-full bg-cyan-500/10 border border-cyan-500/30 px-2.5 py-0.5 text-[11px] font-mono text-cyan-600 dark:text-cyan-300">
                Default route: {cliffStatus.defaultRecommendation.recommendedTier} ($
                {cliffStatus.defaultRecommendation.estimatedCostUsd.toFixed(4)}/run)
              </span>
            )}
          </div>
          {cliffStatus.defaultRecommendation && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {cliffStatus.defaultRecommendation.reason}
            </p>
          )}
          {cliffStatus.profiles && cliffStatus.profiles.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {cliffStatus.profiles.map((p) => (
                <div
                  key={p.tier}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3 text-xs"
                >
                  <div className="font-mono font-semibold text-slate-900 dark:text-white">{p.tier}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Runs: {p.runs} · Failures: {p.failures} · Avg ${p.avgCostUsd.toFixed(4)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* BYOK Form */}
      <form
        onSubmit={saveByokKey}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <KeyRound className="w-4 h-4 text-sky-500" /> Bring Your Own Key (BYOK)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value as ProviderId)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
          >
            {(data?.catalog ?? [])
              .filter((p) => p.requiresKey)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
          </select>
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder="Paste API key (stored locally only)"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
          >
            Save &amp; Activate Key
          </button>
        </div>

        {/* Configured keys list */}
        <div className="flex flex-wrap gap-2 pt-1">
          {Object.entries(data?.configuredKeys ?? {})
            .filter(([, v]) => Boolean(v))
            .map(([prov, masked]) => (
              <div
                key={prov}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1 text-xs"
              >
                <span className="font-semibold capitalize">{prov}:</span>
                <span className="font-mono text-slate-500">{masked}</span>
                <button
                  type="button"
                  onClick={() => clearByokKey(prov as ProviderId)}
                  className="text-rose-500 hover:text-rose-400 cursor-pointer"
                  title="Remove key & fall back to Ollama"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
        </div>
      </form>

      {/* Signed Webhooks */}
      <form
        onSubmit={saveWebhook}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Webhook className="w-4 h-4 text-emerald-500" /> Event Webhooks (HMAC-SHA256)
          </div>
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={webhookEnabled}
              onChange={(e) => setWebhookEnabled(e.target.checked)}
              className="rounded"
            />
            Enabled
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="url"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://your-app.com/webhooks/skies"
            className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
          >
            Save Webhook
          </button>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          Signing secret: {data?.webhook.hasSigningSecret ? 'Configured (auto-generated skies_whsec_...)' : 'Generated automatically on save'}
        </div>
      </form>
    </div>
  );
};
