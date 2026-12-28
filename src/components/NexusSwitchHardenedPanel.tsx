import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  QueuedPqAnchorEntry,
  SealedPqMerkleBatch,
  SwitchRemediationItem,
  SwitchTraceResult,
} from '../engine/nexusSwitchHardeningEngine';

interface SwitchPresetSummary {
  id: string;
  label: string;
  description: string;
}

interface SwitchStatusPayload {
  status: {
    cr4Epoch: number;
    lastRatchetHash: string;
    burnedSingleUseLeasesCount: number;
    pqBatchQueueCount: number;
    queuedPqItems?: QueuedPqAnchorEntry[];
    sealedBatchCount?: number;
    lastSealedBatch?: SealedPqMerkleBatch | null;
    hotPathSignatureAlg: string;
    postQuantumAnchorAlg: string;
  };
  remediations: SwitchRemediationItem[];
  presets: SwitchPresetSummary[];
}

export function NexusSwitchHardenedPanel() {
  const [statusData, setStatusData] = useState<SwitchStatusPayload | null>(null);
  const [activePresetId, setActivePresetId] = useState<string>('happy_confidential_gpu_x402');
  const [trace, setTrace] = useState<SwitchTraceResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [flushingQueue, setFlushingQueue] = useState<boolean>(false);
  const [showPqQueue, setShowPqQueue] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showRemediationMatrix, setShowRemediationMatrix] = useState<boolean>(false);

  const flushPqQueue = async () => {
    setFlushingQueue(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/v1/switch/flush-pq-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.message || 'Unable to seal PQ Merkle queue');
      }
      if (data.status) {
        setStatusData((prev) => (prev ? { ...prev, status: data.status } : prev));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to seal PQ Merkle queue.');
    } finally {
      setFlushingQueue(false);
    }
  };

  const runTrace = async (presetId: string, replayLeaseId?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/v1/switch/execute-trace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ presetId, leaseId: replayLeaseId }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.message || 'Switch trace execution failed');
      }
      setTrace(data.trace);
      if (data.status) {
        setStatusData((prev) => (prev ? { ...prev, status: data.status } : prev));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to execute switch trace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const resp = await fetch('/v1/switch/hardened-status');
        if (!resp.ok) throw new Error('Failed to load switch status');
        const payload = (await resp.json()) as SwitchStatusPayload;
        if (cancelled) return;
        setStatusData(payload);
        // Run initial authorized trace so the panel opens populated with real Ed25519 proof
        const execResp = await fetch('/v1/switch/execute-trace', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ presetId: 'happy_confidential_gpu_x402' }),
        });
        if (execResp.ok && !cancelled) {
          const execData = await execResp.json();
          setTrace(execData.trace);
          if (execData.status) {
            setStatusData((prev) => (prev ? { ...prev, status: execData.status } : prev));
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to reach switch engine.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const isCommitted = trace?.outcome === 'COMMITTED_ATOMIC';

  return (
    <section
      aria-labelledby="nexus-switch-hardened-heading"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs font-mono text-sky-700 dark:text-sky-400">
            Hardened 6-Tier Sovereign Switchboard · Live Node.js Ed25519 &amp; CAPPO Escrow Engine
          </div>
          <h3
            id="nexus-switch-hardened-heading"
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Audit-Remediated Veklom Nexus Switch: Single-Use Leases, Escrow Gates &amp; Dual-Tier Receipts
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Every agent action passes six fail-closed checks before touching storage or money: one-time CAPPO leases bound to target URI + payload hash, pre-spend escrow, hardware-attested Confidential GPUs for regulated data, volatile HugePages sandboxing, external rollback-proof epoch ratchets, and single-MTU Ed25519 receipts paired with async ML-DSA-65 anchoring.
          </p>
        </div>
        {statusData && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            <span>Epoch: <strong className="text-slate-900 dark:text-white">EP-{statusData.status.cr4Epoch}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Burned Leases: <strong className="text-slate-900 dark:text-white">{statusData.status.burnedSingleUseLeasesCount}</strong></span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setShowPqQueue((v) => !v)}
              aria-expanded={showPqQueue}
              data-testid="pq-queue-toggle"
              className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              PQ Merkle Queue: <strong data-testid="pq-queue-count">{statusData.status.pqBatchQueueCount}</strong>
              {showPqQueue ? <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />}
            </button>
            {statusData.status.pqBatchQueueCount > 0 && (
              <button
                type="button"
                disabled={flushingQueue}
                onClick={flushPqQueue}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-sans font-semibold rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Lock className="w-3 h-3" aria-hidden="true" />
                {flushingQueue ? 'Sealing…' : `Seal & Flush Queue (${statusData.status.pqBatchQueueCount})`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Live Inspectable Post-Quantum Merkle Batch Queue */}
      {showPqQueue && statusData && ((statusData.status.queuedPqItems?.length ?? 0) > 0 || statusData.status.lastSealedBatch) && (
        <div
          data-testid="pq-merkle-queue-drawer"
          className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-slate-900 dark:text-white">
                Pending Post-Quantum Merkle Anchor Queue ({statusData.status.pqBatchQueueCount})
              </span>
              <span className="ml-2 text-[11px] text-slate-600 dark:text-slate-400">
                Hot-path Ed25519 receipts wait here until sealed into one 3,309 B FIPS 204 ML-DSA-65 Merkle batch anchor.
              </span>
            </div>
            {statusData.status.pqBatchQueueCount > 0 && (
              <button
                type="button"
                disabled={flushingQueue}
                onClick={flushPqQueue}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                Seal &amp; Flush PQ Batch
              </button>
            )}
          </div>

          {(statusData.status.queuedPqItems?.length ?? 0) > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px] font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-1.5 pr-3">Trace ID</th>
                    <th className="py-1.5 px-3">Epoch</th>
                    <th className="py-1.5 px-3">Lease ID</th>
                    <th className="py-1.5 px-3">Ed25519 Receipt Hash</th>
                    <th className="py-1.5 pl-3 text-right">Hot-Path Bytes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {statusData.status.queuedPqItems!.map((item) => (
                    <tr key={item.traceId}>
                      <td className="py-1.5 pr-3 text-slate-900 dark:text-white">{item.traceId}</td>
                      <td className="py-1.5 px-3 text-sky-700 dark:text-sky-400">EP-{item.cr4Epoch}</td>
                      <td className="py-1.5 px-3 text-slate-700 dark:text-slate-300">{item.leaseId}</td>
                      <td className="py-1.5 px-3 text-slate-600 dark:text-slate-400">
                        {item.ed25519ReceiptSha256.slice(0, 28)}…
                      </td>
                      <td className="py-1.5 pl-3 text-right text-emerald-700 dark:text-emerald-400">
                        {item.hotPathReceiptBytes} B
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
              Queue clear (0 pending receipts) — all committed Ed25519 hot-path receipts are anchored.
            </div>
          )}

          {statusData.status.lastSealedBatch && (
            <div
              data-testid="pq-last-sealed-batch"
              className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300"
            >
              <span>
                Last Sealed Batch: <strong className="text-emerald-700 dark:text-emerald-400">{statusData.status.lastSealedBatch.batchId}</strong> · {statusData.status.lastSealedBatch.receiptCount} receipt(s) · Root {statusData.status.lastSealedBatch.merkleRootSha256.slice(0, 20)}…
              </span>
              <span>
                {statusData.status.lastSealedBatch.postQuantumAlg} ({statusData.status.lastSealedBatch.amortizedBytesPerReceipt} B/receipt amortized · Verified: {String(statusData.status.lastSealedBatch.anchorVerified)})
              </span>
            </div>
          )}
        </div>
      )}

      {/* Scenario Selector */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-900 dark:text-white">
            Run a Live Switch Execution Scenario
          </span>
          {trace && (
            <button
              type="button"
              disabled={loading}
              onClick={() => runTrace(activePresetId, trace.leaseId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Replay Same Lease ID
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-2">
          {(statusData?.presets ?? []).map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={loading}
                onClick={() => {
                  setActivePresetId(preset.id);
                  runTrace(preset.id);
                }}
                aria-pressed={active}
                className={`text-left p-3 rounded-md border transition-colors cursor-pointer disabled:opacity-60 ${
                  active
                    ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/35 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold leading-snug">{preset.label}</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                  {preset.description}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Live Trace Output */}
      {trace && (
        <div className="space-y-4">
          {/* Top Verdict Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              {isCommitted ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              )}
              <span
                data-testid="nexus-switch-outcome"
                className={`text-xs font-mono font-bold ${
                  isCommitted ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {trace.outcome}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                · Lease {trace.leaseId} ({trace.leaseSingleUseBurned ? 'Burned' : 'Unused'})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
              <span>CR0: <strong>{trace.cr0Mode}</strong></span>
              <span>CR1: <strong>{trace.cr1WriteFence}</strong></span>
              <span>Moved: <strong>${trace.fundsMovedUsd.toFixed(2)}</strong></span>
              <span>Unauthorized ΔC: <strong className="text-emerald-700 dark:text-emerald-400">${trace.consequenceDeltaUsd.toFixed(2)}</strong></span>
              <span>Disk Write: <strong>{trace.diskBytesWritten} B</strong></span>
            </div>
          </div>

          {/* 6-Tier Execution Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">Tier</th>
                  <th className="py-2 px-3">Gate / Subsystem</th>
                  <th className="py-2 px-3">Result</th>
                  <th className="py-2 px-3">Measured Evidence</th>
                  <th className="py-2 pl-3">Anchor / Metric</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {trace.tiers.map((t) => (
                  <tr key={t.tier} className="align-top">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap tabular-nums">
                      T{t.tier}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {t.name}
                    </td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      <span
                        className={
                          t.status === 'PASSED'
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : t.status === 'ABORTED_FAIL_CLOSED'
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 leading-snug">
                      {t.detail}
                    </td>
                    <td className="py-2.5 pl-3 font-mono text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                      {t.anchorOrMetric}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Dual-Tier VFRAC-1 Cryptographic Proof & Optical Spec */}
          {trace.vfracReceipt ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Live Dual-Tier VFRAC-1 Receipt (Real Node.js Ed25519 + Async ML-DSA-65)
                </div>
                <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums space-y-1">
                  <div>
                    Hot Path: <strong>{trace.vfracReceipt.hotPathSignatureAlg}</strong> ({trace.vfracReceipt.hotPathSignatureBytes} B sig) · Total Frame: <strong>{trace.vfracReceipt.hotPathReceiptBytes} B / 1,460 B MSS</strong> ({trace.vfracReceipt.mssHeadroomBytes} B headroom) · Verified: <strong className="text-emerald-700 dark:text-emerald-400">{String(trace.vfracReceipt.ed25519Verified)}</strong>
                  </div>
                  <div className="truncate text-slate-500 dark:text-slate-400">
                    Sig: {trace.vfracReceipt.ed25519SignatureHex.slice(0, 64)}…
                  </div>
                  <div>
                    Post-Quantum Anchor: <strong>{trace.vfracReceipt.postQuantumBatchAlg}</strong> ({trace.vfracReceipt.postQuantumSignatureBytes.toLocaleString()} B queued asynchronously over Merkle root)
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-900 dark:text-white">
                  Optical Air-Gap &amp; Memory Hardening Flags
                </div>
                <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 space-y-1">
                  <div>
                    Single-Frame QR: <strong>{trace.vfracReceipt.opticalQrSpec}</strong>
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">
                    {trace.vfracReceipt.microQrM4Note}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Bucket B: {trace.memoryIsolationFlags.join(' · ')}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 font-mono">
              Escrow State: <strong className="text-slate-900 dark:text-white">{trace.escrowState}</strong> · Bucket B Isolation: {trace.memoryIsolationFlags.join(' · ')}
            </div>
          )}
        </div>
      )}

      {/* Collapsible 7-Row Architectural Remediation Matrix */}
      <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
        <button
          type="button"
          onClick={() => setShowRemediationMatrix((v) => !v)}
          aria-expanded={showRemediationMatrix}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
        >
          {showRemediationMatrix ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {showRemediationMatrix ? 'Hide' : 'Inspect'} All 7 Hardened Switch Audit Remediations
        </button>

        {showRemediationMatrix && statusData && (
          <div className="overflow-x-auto mt-3">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">Broken Legacy Claim</th>
                  <th className="py-2 px-3">Root Physical / Security Failure</th>
                  <th className="py-2 pl-3">Hardened Switch Remediation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {statusData.remediations.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="py-2 pr-3 font-medium text-slate-900 dark:text-white">
                      {item.brokenSpec}
                    </td>
                    <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                      {item.rootFailure}
                    </td>
                    <td className="py-2 pl-3 text-slate-800 dark:text-slate-200">
                      {item.hardenedRemediation}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
