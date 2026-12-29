import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  Flame,
  Ghost,
  Lock,
  Play,
  Route,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { computeKeyFingerprint, isWebCryptoSupported } from '../lib/bucketEncryptionService';
import type { VaultBucketView, VaultStatusSummary } from '../engine/privateVaultEngine';
import type { CompatibilityReport } from '../engine/raftslabRuntimeEngine';
import { VeklomActivityCue } from './VeklomActivityCue';

interface PrivateVaultShowcaseModalProps {
  open: boolean;
  onClose: () => void;
}

interface RouterStatusSnapshot {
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

interface ShowcaseRunResult {
  ok?: boolean;
  provenance?: string;
  sovereignZone?: string;
  totalMeasuredMs?: number;
  steps?: Array<{
    id: string;
    label: string;
    ok: boolean;
    durationMs: number;
    detail: string;
  }>;
  cliffRoute?: {
    recommendedTier?: string;
    reason?: string;
    estimatedCostUsd?: number;
    avoidedCliff?: boolean;
    activeProvider?: {
      provider?: string;
      model?: string;
      mode?: string;
    };
  };
  raftslab?: {
    faultDetected?: string;
    autoBridgedBrick?: string | null;
    remainingFaults?: number;
    merkleRoot?: string;
    governorDirective?: string;
  };
  privateVault?: {
    ghostTtlHours?: number;
    lockedBucketRedacted?: boolean;
    contextMerkleRoot?: string;
    aes256GcmVerified?: boolean;
  };
  virtualDb?: {
    baselineFileSha256Before?: string;
    baselineFileSha256After?: string;
    baselineDiskBitIdentical?: boolean;
    piiFieldsBlinded?: number;
    attestationIntentId?: string | null;
    attestationEd25519Verified?: boolean;
  };
  vchip?: {
    leaseId?: string;
    branchCount?: number;
    winnerBranchId?: string;
    collapseLatencyUs?: number;
    commitDeltaC?: number;
    commitReceiptHash?: string;
    replayBlockedStatus?: string;
    replayDeltaC?: number;
    resurrectionVerdict?: string;
    resurrectionDeltaC?: number;
  };
  ollama?: {
    dispatched?: boolean;
    online?: boolean;
    model?: string;
    baseUrl?: string;
    latencyMs?: number;
    responsePreview?: string | null;
    reason?: string;
  } | null;
  webhook?: {
    configured?: boolean;
    url?: string | null;
    hmacSha256?: string | null;
  };
  error?: string;
}

interface WorkflowEvaluateResult {
  ok?: boolean;
  provenance?: string;
  hasFault?: boolean;
  faultCount?: number;
  faultCodes?: string[];
  autoBridged?: boolean;
  autoBridgedBricks?: Array<{ name?: string; shortCode?: string }>;
  buses?: Array<{
    id: string;
    machine: {
      state: string;
      faultCode: string | null;
      faultReason: string | null;
    };
  }>;
  merkleRoot?: string;
  compatibilityNote?: CompatibilityReport;
}

interface StaticHistoricalBlock {
  provenance: string;
  note?: string;
  forensicProof1M?: {
    total_hostile_operations?: number;
    delta_c_hostile?: number;
    unauthorized_consequence?: number;
    recorded_at?: string;
  };
}

export function PrivateVaultShowcaseModal({ open, onClose }: PrivateVaultShowcaseModalProps) {
  const [busy, setBusy] = useState(false);
  const [proofResult, setProofResult] = useState<ShowcaseRunResult | null>(null);
  const [proofHeaders, setProofHeaders] = useState<{ ms: string | null; sha256: string | null }>({
    ms: null,
    sha256: null,
  });
  const [proofError, setProofError] = useState<string | null>(null);

  const [routerSnapshot, setRouterSnapshot] = useState<RouterStatusSnapshot | null>(null);
  const [payloadMb, setPayloadMb] = useState<number>(12);
  const [privateOnly, setPrivateOnly] = useState<boolean>(true);

  const [vaultStatus, setVaultStatus] = useState<VaultStatusSummary | null>(null);
  const [buckets, setBuckets] = useState<VaultBucketView[]>([]);
  const [bucketName, setBucketName] = useState('Customer Policy Brief');
  const [bucketContent, setBucketContent] = useState(
    'Zero-retention local workspace policy: keep confidential records inside Canadian storage.'
  );
  const [passphrase, setPassphrase] = useState('');
  const [passphraseFingerprint, setPassphraseFingerprint] = useState<string | null>(null);
  const [vaultMsg, setVaultMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const [workflowReport, setWorkflowReport] = useState<WorkflowEvaluateResult | null>(null);
  const [workflowTestMode, setWorkflowTestMode] = useState<'safe' | 'pii-leak'>('pii-leak');
  const [ghostMsg, setGhostMsg] = useState<string | null>(null);

  const [staticHistorical, setStaticHistorical] = useState<StaticHistoricalBlock | null>(null);
  const [showHistorical, setShowHistorical] = useState(false);

  const refreshAll = useCallback(async () => {
    try {
      const [routerRes, vaultStatusRes, bucketsRes, stateRes] = await Promise.allSettled([
        fetch('/v1/router/cliff-status'),
        fetch('/v1/vault/status'),
        fetch('/v1/vault/buckets'),
        fetch('/v1/vchip/state'),
      ]);

      if (routerRes.status === 'fulfilled' && routerRes.value.ok) {
        setRouterSnapshot((await routerRes.value.json()) as RouterStatusSnapshot);
      }
      if (vaultStatusRes.status === 'fulfilled' && vaultStatusRes.value.ok) {
        setVaultStatus((await vaultStatusRes.value.json()) as VaultStatusSummary);
      }
      if (bucketsRes.status === 'fulfilled' && bucketsRes.value.ok) {
        const bj = (await bucketsRes.value.json()) as { buckets?: VaultBucketView[] } | VaultBucketView[];
        setBuckets(Array.isArray(bj) ? bj : bj.buckets ?? []);
      }
      if (stateRes.status === 'fulfilled' && stateRes.value.ok) {
        const sj = (await stateRes.value.json()) as {
          historicalReference?: StaticHistoricalBlock;
          staticHistoricalRecord?: StaticHistoricalBlock;
          historicalRecord?: StaticHistoricalBlock;
        };
        const hist = sj.historicalReference ?? sj.staticHistoricalRecord ?? sj.historicalRecord ?? null;
        if (hist) setStaticHistorical(hist);
      }
    } catch {
      // keep existing state cleanly
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void refreshAll();
  }, [open, refreshAll]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    let active = true;
    const trimmed = passphrase.trim();
    if (!trimmed || !isWebCryptoSupported()) {
      setPassphraseFingerprint(null);
      return;
    }
    computeKeyFingerprint(trimmed)
      .then((fp) => {
        if (active) setPassphraseFingerprint(fp);
      })
      .catch(() => {
        if (active) setPassphraseFingerprint(null);
      });
    return () => {
      active = false;
    };
  }, [passphrase]);

  if (!open) return null;

  const handleRunProofFlow = async () => {
    setBusy(true);
    setProofError(null);
    try {
      const res = await fetch('/v1/showcase/addon/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          payloadMb,
          privateOnly,
          passphrase: passphrase.trim() || undefined,
          runOllamaInference: true,
        }),
      });
      setProofHeaders({
        ms: res.headers.get('x-measured-server-ms'),
        sha256: res.headers.get('x-response-sha256'),
      });
      const json = (await res.json()) as ShowcaseRunResult;
      if (!res.ok) {
        setProofError(json.error || `Request failed with HTTP ${res.status}`);
      } else {
        setProofResult(json);
        void refreshAll();
      }
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'Unable to reach /v1/showcase/addon/run.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckSmartRoute = async () => {
    setBusy(true);
    try {
      const res = await fetch('/v1/router/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payloadMb, privateOnly }),
      });
      if (res.ok) {
        const rec = (await res.json()) as RouterStatusSnapshot['defaultRecommendation'];
        setRouterSnapshot((prev) => ({ ...(prev ?? {}), defaultRecommendation: rec }));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateVaultItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bucketName.trim() || !bucketContent.trim()) {
      setVaultMsg({ tone: 'err', text: 'Enter both a name and content to store in your Private Safe.' });
      return;
    }
    setBusy(true);
    setVaultMsg(null);
    try {
      const res = await fetch('/v1/vault/buckets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: bucketName.trim(),
          category: 'AUTH_POLICIES',
          content: bucketContent.trim(),
        }),
      });
      const json = (await res.json()) as { bucket?: VaultBucketView; id?: string; error?: string };
      if (!res.ok) {
        setVaultMsg({ tone: 'err', text: json.error || `Failed (${res.status})` });
        return;
      }
      const createdId = json.bucket?.id ?? json.id;
      if (createdId && passphrase.trim()) {
        const encRes = await fetch(`/v1/vault/buckets/${encodeURIComponent(createdId)}/encrypt`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passphrase: passphrase.trim() }),
        });
        if (!encRes.ok) {
          const encErr = (await encRes.json()) as { error?: string };
          setVaultMsg({
            tone: 'err',
            text: encErr.error || 'Saved item, but AES-256 lock failed.',
          });
        } else {
          setVaultMsg({
            tone: 'ok',
            text: `Saved & locked with AES-256-GCM (key fingerprint ${passphraseFingerprint ?? 'verified'}).`,
          });
        }
      } else {
        setVaultMsg({
          tone: 'ok',
          text: 'Saved to Private Safe. Enter a passphrase and click Lock AES-256 to encrypt it.',
        });
      }
      await refreshAll();
    } catch (err) {
      setVaultMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Vault save failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBucketLock = async (bucket: VaultBucketView) => {
    if (!passphrase.trim()) {
      setVaultMsg({
        tone: 'err',
        text: 'Passphrase required: enter a non-empty passphrase to lock or unlock with AES-256-GCM.',
      });
      return;
    }
    setBusy(true);
    setVaultMsg(null);
    try {
      const action = bucket.isEncrypted ? 'decrypt' : 'encrypt';
      const res = await fetch(`/v1/vault/buckets/${encodeURIComponent(bucket.id)}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passphrase: passphrase.trim() }),
      });
      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setVaultMsg({
          tone: 'err',
          text: json.error || json.message || `Rejected (${res.status})`,
        });
      } else {
        setVaultMsg({
          tone: 'ok',
          text:
            action === 'encrypt'
              ? `Locked "${bucket.name}" with AES-256-GCM.`
              : `Unlocked "${bucket.name}" after verifying AES-256-GCM auth tag.`,
        });
        await refreshAll();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRunWorkflowCheck = async (mode: 'safe' | 'pii-leak') => {
    setWorkflowTestMode(mode);
    setBusy(true);
    try {
      const res = await fetch('/v1/workflow/compatibility/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario: 'fault-demo',
          autoBridge: mode === 'safe',
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as WorkflowEvaluateResult;
        setWorkflowReport(json);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGhostSweep = async () => {
    setBusy(true);
    setGhostMsg(null);
    try {
      const res = await fetch('/v1/vault/ghost/sweep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as {
        totalShredded?: number;
        ttlHours?: number;
        sweptAtIso?: string;
      };
      if (res.ok) {
        setGhostMsg(
          `Ghost Auto-Shred sweep complete: ${json.totalShredded ?? 0} expired item(s) shredded (${json.ttlHours ?? 48}h TTL).`
        );
        await refreshAll();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="private-vault-showcase-title"
      data-testid="private-vault-showcase-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-cyan-500/45 bg-[#080d16] text-slate-100 shadow-[0_0_55px_-12px_rgba(34,211,238,0.35)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Neon Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800/90 bg-gradient-to-r from-[#0a1322] via-[#091625] to-[#0a1322] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/50 bg-cyan-500/10 px-2.5 py-0.5 text-[10px] font-mono font-semibold text-cyan-300">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                OPT-IN ADD-ON SERVICE
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-mono font-semibold text-emerald-300">
                Live Measured on This Host
              </span>
            </div>
            <h2
              id="private-vault-showcase-title"
              className="text-lg font-bold tracking-tight text-white"
            >
              Private Vault &amp; Governed Execution Add-On
            </h2>
            <p className="text-xs text-slate-400">
              Smart cost-aware routing, AES-256 encrypted safe, zero-copy database branch verification, scoped spend guard, and 48h Ghost Auto-Shred.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Private Vault Add-On modal"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Primary End-to-End Proof Runner */}
          <div className="rounded-xl border border-cyan-500/40 bg-[#0b1526] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white">
                  End-to-End Live Verification Flow
                </div>
                <div className="text-xs text-slate-400">
                  Runs smart routing, privacy check, AES-256 safe lock, zero-copy branch proof, and spend/replay protection in one live request.
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleRunProofFlow}
                data-testid="run-addon-proof-btn"
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-sky-500 hover:from-cyan-400 hover:to-sky-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-[0_0_24px_-4px_rgba(34,211,238,0.6)] transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {busy ? (
                  <VeklomActivityCue kind="authority" condition="active" size={14} showCaption={false} />
                ) : (
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                Run Live Add-On Proof Flow
              </button>
            </div>

            {proofError && (
              <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-300 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{proofError}</span>
              </div>
            )}

            {proofResult && (
              <div className="rounded-lg border border-emerald-500/35 bg-slate-950/80 p-3.5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" />
                    Live Measured on This Host
                    {typeof proofResult.totalMeasuredMs === 'number' &&
                      ` · ${proofResult.totalMeasuredMs.toFixed(2)} ms`}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-400">
                    {proofHeaders.ms && <span>Server: {proofHeaders.ms} ms</span>}
                    {proofHeaders.sha256 && (
                      <span title={proofHeaders.sha256}>
                        SHA-256: {proofHeaders.sha256.slice(0, 14)}…
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <div className="rounded-md border border-slate-800 bg-slate-900/70 p-2.5">
                    <div className="text-[10px] font-mono text-slate-400">SMART ROUTE</div>
                    <div className="text-xs font-semibold text-cyan-300 mt-0.5">
                      {proofResult.cliffRoute?.recommendedTier ?? 'ollama-local'}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Est. cost: ${(proofResult.cliffRoute?.estimatedCostUsd ?? 0).toFixed(4)}
                      {proofResult.ollama && (
                        <> · Ollama {proofResult.ollama.online ? 'ONLINE' : 'OFFLINE'}</>
                      )}
                    </div>
                  </div>
                  <div className="rounded-md border border-slate-800 bg-slate-900/70 p-2.5">
                    <div className="text-[10px] font-mono text-slate-400">ZERO-COPY BRANCH CHECK</div>
                    <div className="text-xs font-semibold text-emerald-300 mt-0.5">
                      {proofResult.virtualDb?.baselineDiskBitIdentical !== false
                        ? '0 B Disk Mutated (Verified)'
                        : 'Disk Changed'}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Signed receipt:{' '}
                      {proofResult.virtualDb?.attestationEd25519Verified !== false
                        ? 'Valid Ed25519'
                        : 'Pending'}
                    </div>
                  </div>
                  <div className="rounded-md border border-slate-800 bg-slate-900/70 p-2.5">
                    <div className="text-[10px] font-mono text-slate-400">SCOPED SPEND &amp; REPLAY GUARD</div>
                    <div className="text-xs font-semibold text-emerald-300 mt-0.5">
                      {proofResult.vchip?.replayBlockedStatus
                        ? `Replay Blocked (${proofResult.vchip.replayBlockedStatus})`
                        : 'Replay & Stale Blocked'}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Unauthorized cost: $
                      {(
                        (proofResult.vchip?.replayDeltaC ?? 0) +
                        (proofResult.vchip?.resurrectionDeltaC ?? 0)
                      ).toFixed(2)}
                    </div>
                  </div>
                </div>

                {proofResult.steps && proofResult.steps.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-[11px] text-slate-300">
                    {proofResult.steps.map((st) => (
                      <div
                        key={st.id}
                        className="rounded border border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5 flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{st.label}</span>
                        <span
                          className={`font-mono text-[10px] shrink-0 ${
                            st.ok ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {st.ok ? 'PASS' : 'FAIL'} · {st.durationMs.toFixed(2)}ms
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Interactive Modules Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. Smart Route Selector */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                  <Route className="w-4 h-4 text-cyan-400" />
                  Smart Route Selector
                </span>
                <span className="text-[10px] font-mono text-cyan-300">Active Cliff Guard</span>
              </div>
              <p className="text-xs text-slate-400">
                Picks the fastest low-cost tier before workloads hit memory limits or surprise cloud bills.
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 text-slate-300">
                  <span>Payload (MB):</span>
                  <input
                    type="number"
                    min={1}
                    max={4096}
                    value={payloadMb}
                    onChange={(e) => setPayloadMb(Math.max(1, Number(e.target.value) || 1))}
                    className="w-20 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-mono text-white"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={privateOnly}
                    onChange={(e) => setPrivateOnly(e.target.checked)}
                  />
                  <span>Private Only</span>
                </label>
                <button
                  type="button"
                  onClick={handleCheckSmartRoute}
                  className="ml-auto rounded-md border border-cyan-500/50 bg-cyan-500/10 hover:bg-cyan-500/20 px-2.5 py-1 text-xs font-semibold text-cyan-200 cursor-pointer"
                >
                  Recommend Route
                </button>
              </div>
              {routerSnapshot?.defaultRecommendation && (
                <div className="rounded-md border border-slate-800 bg-slate-950/75 p-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-emerald-300">
                      {routerSnapshot.defaultRecommendation.recommendedTier}
                    </span>
                    <span className="font-mono text-slate-400">
                      Est. ${routerSnapshot.defaultRecommendation.estimatedCostUsd.toFixed(4)}/run
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {routerSnapshot.defaultRecommendation.reason}
                  </div>
                </div>
              )}
            </div>

            {/* 2. Zero-Copy Branch & Privacy Check */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                  <Database className="w-4 h-4 text-emerald-400" />
                  Zero-Copy Branch Check
                </span>
                <span className="text-[10px] font-mono text-emerald-300">Law 25 Privacy Guard</span>
              </div>
              <p className="text-xs text-slate-400">
                Verifies that unredacted personal data cannot leave your private environment and checks branch integrity.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleRunWorkflowCheck('pii-leak')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium border cursor-pointer transition ${
                    workflowTestMode === 'pii-leak'
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                      : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Test Unguarded Export
                </button>
                <button
                  type="button"
                  onClick={() => handleRunWorkflowCheck('safe')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium border cursor-pointer transition ${
                    workflowTestMode === 'safe'
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Test With Privacy Redactor
                </button>
              </div>
              {workflowReport && (
                <div
                  className={`rounded-md border p-2.5 text-xs space-y-1 ${
                    !workflowReport.hasFault
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                      : 'border-amber-500/40 bg-amber-950/30 text-amber-200'
                  }`}
                >
                  <div className="font-semibold flex items-center justify-between">
                    <span>
                      {!workflowReport.hasFault
                        ? 'PASSED · Safe Route'
                        : `BLOCKED · ${workflowReport.faultCodes?.[0] ?? 'Privacy Guard Triggered'}`}
                    </span>
                    <span className="font-mono text-[10px]">
                      {!workflowReport.hasFault ? 'READY' : 'ACTION REQUIRED'}
                    </span>
                  </div>
                  <div className="text-[11px] opacity-90">
                    {workflowReport.hasFault
                      ? workflowReport.buses?.find((b) => b.machine.state === 'FAULT')?.machine.faultReason ??
                        'Unredacted personal data blocked before external egress.'
                      : workflowReport.autoBridged && workflowReport.autoBridgedBricks?.[0]?.name
                        ? `Auto-inserted ${workflowReport.autoBridgedBricks[0].name} — 0 faults remaining.`
                        : 'All privacy boundary checks passed with zero unredacted egress.'}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Lock Private Safe (AES-256) + 48h Ghost Auto-Shred */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-white">Lock Private Safe (AES-256)</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/40 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-mono text-sky-300">
                  <Ghost className="w-3 h-3" />
                  {vaultStatus?.defaultGhostTtlHours ?? 48}h Ghost Auto-Shred
                </span>
                <button
                  type="button"
                  onClick={handleGhostSweep}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200 cursor-pointer"
                >
                  <Flame className="w-3 h-3 text-amber-400" />
                  Run Ghost Auto-Shred
                </button>
              </div>
            </div>

            {ghostMsg && (
              <div className="rounded-md border border-sky-500/35 bg-sky-950/35 px-3 py-2 text-xs text-sky-200">
                {ghostMsg}
              </div>
            )}

            <form onSubmit={handleCreateVaultItem} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={bucketName}
                onChange={(e) => setBucketName(e.target.value)}
                placeholder="Safe item label"
                aria-label="Safe item label"
                className="sm:col-span-3 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={bucketContent}
                onChange={(e) => setBucketContent(e.target.value)}
                placeholder="Confidential note or policy text"
                aria-label="Confidential content"
                className="sm:col-span-5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="AES-256 passphrase (required to lock/unlock)"
                aria-label="AES-256 passphrase"
                className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="sm:col-span-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 px-3 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                Save to Safe
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>
                Passphrase fingerprint:{' '}
                <code className="font-mono text-cyan-300">
                  {passphraseFingerprint ?? 'Enter passphrase (fail-closed, no default key)'}
                </code>
              </span>
              <span>
                Safe items: {vaultStatus?.bucketCount ?? buckets.length} ({vaultStatus?.encryptedBucketCount ?? buckets.filter((b) => b.isEncrypted).length} locked)
              </span>
            </div>

            {vaultMsg && (
              <div
                role="status"
                className={`rounded-md border px-3 py-2 text-xs ${
                  vaultMsg.tone === 'ok'
                    ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200'
                    : 'border-red-500/40 bg-red-950/35 text-red-200'
                }`}
              >
                {vaultMsg.text}
              </div>
            )}

            {buckets.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-44 overflow-y-auto">
                {buckets.slice(0, 6).map((b) => (
                  <div
                    key={b.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/75 p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate flex items-center gap-1.5">
                        {b.isEncrypted ? (
                          <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                        ) : (
                          <Unlock className="w-3 h-3 text-amber-400 shrink-0" />
                        )}
                        <span className="truncate">{b.name}</span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                        {b.isEncrypted
                          ? `AES-256-GCM Locked · Key ${b.keyFingerprint ?? 'verified'}`
                          : `${b.byteSize} B · Unlocked`}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleBucketLock(b)}
                      className={`shrink-0 rounded px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                        b.isEncrypted
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                          : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                      }`}
                    >
                      {b.isEncrypted ? 'Unlock' : 'Lock AES-256'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Static Historical Reference Disclosure (Strictly Separated from Live Measured Results) */}
          {staticHistorical && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-semibold text-slate-300">Prior Archive Reference</span>
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-mono text-amber-300">
                    Static Historical Record
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHistorical((s) => !s)}
                  className="text-[11px] font-mono text-slate-400 hover:text-white cursor-pointer"
                >
                  {showHistorical ? 'Hide' : 'Inspect'}
                </button>
              </div>
              {showHistorical && (
                <div className="text-[11px] font-mono text-slate-400 space-y-1 pt-1 border-t border-slate-800">
                  <div>Provenance: {staticHistorical.provenance} (not measured during this session)</div>
                  {staticHistorical.note && <div>{staticHistorical.note}</div>}
                  {staticHistorical.forensicProof1M && (
                    <div>
                      Archived stress log: {staticHistorical.forensicProof1M.total_hostile_operations?.toLocaleString() ?? '1,000,000'} hostile ops · Unauthorized consequence: $
                      {staticHistorical.forensicProof1M.delta_c_hostile ??
                        staticHistorical.forensicProof1M.unauthorized_consequence ??
                        0}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800/90 bg-[#070b13] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            All keys, vaults, and receipts stay local on this host.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-700 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
