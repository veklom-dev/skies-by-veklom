import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  fetchOverlayState,
  verifyOverlayAttestation,
  type VirtualDbState,
} from '../engine/virtualDbEngine';
import type {
  ConsequenceAttestationVerification,
  OverlayStateSnapshot,
} from '../engine/virtualDbOverlayEngine';
import type {
  ReadOnlyDiskProofResult,
  RealSqliteGatewayStatus,
  RealSqliteOverlayStats,
  RealSqliteQueryResult,
  SqliteGatewayLane,
} from '../engine/realSqliteGatewayEngine';
import { VeklomActivityCue } from './VeklomActivityCue';

interface VirtualDbCompanionViewProps {
  dbState: VirtualDbState;
  cloudCoupling: 'intertwined' | 'separated';
  onDbStateChange: React.Dispatch<React.SetStateAction<VirtualDbState>>;
  onToggleCloudCoupling: () => void;
  onOpenReceipts: () => void;
  onOpenShowcaseModal?: () => void;
}

const DEFAULT_SQL =
  'SELECT customer_id, full_name, province, ramq_or_sin, credit_limit, tier FROM customers WHERE credit_limit >= 25000 ORDER BY credit_limit DESC;';

const REAL_SQL_PRESETS: { label: string; sql: string; note: string }[] = [
  {
    label: 'SELECT Core Directory (Law 25 Blinded)',
    sql: DEFAULT_SQL,
    note: 'Real SQLite3 SELECT with Law 25 RAMQ/SIN redaction on untrusted lane',
  },
  {
    label: 'JOIN Customers + Orders',
    sql: 'SELECT c.customer_id, c.province, o.order_id, o.region_zone, o.amount_cad, o.status FROM customers c JOIN orders o ON c.customer_id = o.customer_id ORDER BY o.amount_cad DESC;',
    note: 'Real relational SQLite3 JOIN across baseline tables',
  },
  {
    label: 'INSERT into RAM Overlay (0 B Disk Write)',
    sql: "INSERT INTO customers (customer_id, full_name, province, ramq_or_sin, credit_limit, tier) VALUES ('CUST-909', 'Agent Sandbox Lead', 'QC', 'RAMQ AGNT90010101', 75000, 'sovereign');",
    note: 'Executes in volatile :memory: SQLite3 while disk baseline SHA-256 stays bit-identical',
  },
  {
    label: 'UPDATE Credit Limit in RAM',
    sql: "UPDATE customers SET credit_limit = 99000 WHERE customer_id = 'CUST-101';",
    note: 'Mutates volatile :memory: SQLite3 overlay only',
  },
  {
    label: 'DELETE Row in RAM (Source Safe)',
    sql: "DELETE FROM customers WHERE customer_id = 'CUST-104';",
    note: 'Removes row in RAM overlay; read-only disk SQLite baseline keeps all 5 rows',
  },
  {
    label: 'Test PRAGMA Escape Block',
    sql: 'PRAGMA writable_schema = ON;',
    note: 'Verifies fail-closed SQL policy guard rejects PRAGMA directives',
  },
];

export function VirtualDbCompanionView({
  onOpenReceipts,
  onOpenShowcaseModal,
}: VirtualDbCompanionViewProps) {
  const [lane, setLane] = useState<SqliteGatewayLane>('ai_agent_untrusted');
  const [sqlText, setSqlText] = useState<string>(DEFAULT_SQL);
  const [status, setStatus] = useState<RealSqliteGatewayStatus | null>(null);
  const [overlaySnapshot, setOverlaySnapshot] = useState<OverlayStateSnapshot | null>(null);
  const [overlayStats, setOverlayStats] = useState<RealSqliteOverlayStats | null>(null);
  const [attestationVerify, setAttestationVerify] = useState<{
    intentId: string;
    result: ConsequenceAttestationVerification;
    measuredMs: number | null;
  } | null>(null);
  const [lastResult, setLastResult] = useState<
    (RealSqliteQueryResult & { vlinkFrameCid?: string; responseSha256?: string }) | null
  >(null);
  const [readOnlyProof, setReadOnlyProof] = useState<ReadOnlyDiskProofResult | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const [statusResp, overlayResp] = await Promise.all([
        fetch('/v1/virtualdb/real/status'),
        fetchOverlayState(),
      ]);
      if (statusResp.ok) {
        const data = await statusResp.json();
        setStatus(data);
      }
      if (overlayResp.ok && overlayResp.snapshot) {
        setOverlaySnapshot(overlayResp.snapshot);
        setOverlayStats(overlayResp.overlayStats);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to query SQLite3 gateway status.');
    }
  }, []);

  const executeLiveSql = useCallback(
    async (sqlToRun?: string, laneOverride?: SqliteGatewayLane) => {
      const sql = (sqlToRun ?? sqlText).trim();
      if (!sql) return;
      if (sqlToRun) setSqlText(sqlToRun);
      const activeLane = laneOverride ?? lane;

      setBusy(true);
      setErrorMsg(null);
      try {
        const resp = await fetch('/v1/virtualdb/deltas/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sql, lane: activeLane }),
        });
        const data = await resp.json();
        setLastResult({
          ...data,
          vlinkFrameCid: resp.headers.get('x-vlink-frame-cid') ?? data.vlinkFrame?.cid,
          responseSha256: resp.headers.get('x-response-sha256') ?? undefined,
        });
        await fetchStatus();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to execute live SQLite3 query.');
      } finally {
        setBusy(false);
      }
    },
    [sqlText, lane, fetchStatus]
  );

  useEffect(() => {
    void fetchStatus();
    void executeLiveSql(DEFAULT_SQL, 'ai_agent_untrusted');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFlushMemoryOverlay = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/v1/virtualdb/real/flush', { method: 'POST' });
      const data = await resp.json();
      setStatus(data);
      await executeLiveSql(DEFAULT_SQL, lane);
    } finally {
      setBusy(false);
    }
  };

  const handleProveReadOnlyLock = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/v1/virtualdb/real/prove-readonly', { method: 'POST' });
      const data = (await resp.json()) as ReadOnlyDiskProofResult;
      setReadOnlyProof(data);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyLatestAttestation = async () => {
    const latest = overlaySnapshot?.recentAttestations?.[0];
    if (!latest) return;
    setBusy(true);
    try {
      const res = await verifyOverlayAttestation(latest);
      if (res.verification) {
        setAttestationVerify({
          intentId: latest.intentId,
          result: res.verification,
          measuredMs: res.measuredServerMs,
        });
      } else if (res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="real-sqlite-gateway-view">
      {/* Header & Real Disk File Telemetry */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-emerald-700 dark:text-emerald-400">
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Real Native C-Level SQLite3 (`node:sqlite`)</span>
              <span aria-hidden="true">·</span>
              <span>On-Disk Baseline Locked `readOnly: true`</span>
              <span aria-hidden="true">·</span>
              <span>Volatile `:memory:` Delta Overlay</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
              VirtualDB Non-Destructive SQLite3 Continuity Gateway
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Every query executes inside a real Node.js C-level SQLite3 engine. Your source database
              file on disk (<code className="font-mono text-xs">{status?.baselineFilePath ?? 'data/sovereign-baseline.sqlite'}</code>)
              is opened strictly read-only and SHA-256 hashed byte-for-byte before and after every query,
              while writes are trapped in volatile RAM and Quebec Law 25 RAMQ/SIN fields are redacted for untrusted lanes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={handleProveReadOnlyLock}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              Prove Disk Read-Only Lock
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleFlushMemoryOverlay}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Flush RAM Overlay
            </button>
            <button
              type="button"
              onClick={onOpenReceipts}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Audit Proofs
            </button>
            {onOpenShowcaseModal && (
              <button
                type="button"
                onClick={onOpenShowcaseModal}
                data-testid="open-addon-showcase-virtualdb"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-cyan-500/60 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/25 shadow-[0_0_16px_-4px_rgba(34,211,238,0.4)] cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Private Vault Add-On
              </button>
            )}
          </div>
        </div>

        {/* Real Disk Baseline Telemetry Strip */}
        {status && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
              <div className="text-[11px] text-slate-500">Real SQLite3 Baseline File</div>
              <div className="text-xs font-mono font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                {status.baselineFilePath}
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                {status.baselineFileSizeBytes.toLocaleString()} bytes on disk · readOnly=true
              </div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
              <div className="text-[11px] text-slate-500">Live Disk File SHA-256</div>
              <div
                className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5 truncate"
                title={status.baselineFileSha256}
              >
                {status.baselineFileSha256.slice(0, 20)}…
              </div>
              <div className="text-[11px] font-mono text-slate-500">0 B mutated on source disk</div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
              <div className="text-[11px] text-slate-500">Volatile :memory: Deltas</div>
              <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {status.ramDeltaOperations} write op(s) trapped
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                Tx open: {status.inTransaction ? 'YES' : 'NO'}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
              <div className="text-[11px] text-slate-500">Baseline vs RAM Row Counts</div>
              <div className="text-[11px] font-mono text-slate-800 dark:text-slate-200 mt-0.5 space-y-0.5">
                {status.tables.slice(0, 2).map((t) => (
                  <div key={t.name}>
                    {t.name}: disk {t.baselineRows} / ram {t.overlayRows}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Native SQLITE_READONLY Rejection Proof Banner */}
        {readOnlyProof && (
          <div
            data-testid="sqlite-readonly-proof-banner"
            className="rounded-md border border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 p-4 space-y-1.5 text-xs font-mono"
          >
            <div className="flex items-center gap-2 font-semibold text-emerald-900 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                NATIVE SQLITE_READONLY PROVEN ({readOnlyProof.measuredMs} ms) — Direct write against disk file rejected by C SQLite3 engine
              </span>
            </div>
            <div className="text-emerald-800 dark:text-emerald-200">
              SQLite Engine Error: &quot;{readOnlyProof.sqliteNativeError}&quot;
            </div>
            <div className="text-emerald-700 dark:text-emerald-400">
              Disk File SHA-256 Before === After: {readOnlyProof.baselineFileSha256Before.slice(0, 24)}… (bitIdentical={String(readOnlyProof.baselineDiskBitIdentical)})
            </div>
          </div>
        )}

        {/* Live Overlay & Ed25519 Attestation Verification Strip */}
        {overlaySnapshot && (
          <div
            data-testid="virtualdb-overlay-attestation-card"
            className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-900 dark:text-white">
                  Live Branch Overlay &amp; Ed25519 Receipt Verification
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-mono text-emerald-700 dark:text-emerald-300">
                  Live Measured on This Host
                </span>
              </div>
              {overlaySnapshot.recentAttestations.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleVerifyLatestAttestation}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verify Latest Ed25519 Receipt
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
              <div className="rounded border border-slate-200 dark:border-slate-800 px-2.5 py-1.5">
                <div className="text-slate-500">Generation</div>
                <div className="text-slate-900 dark:text-white font-semibold">
                  #{overlaySnapshot.generation}
                </div>
              </div>
              <div className="rounded border border-slate-200 dark:border-slate-800 px-2.5 py-1.5">
                <div className="text-slate-500">RAM Deltas (I/U/T)</div>
                <div className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  {overlayStats?.ramInserts ?? overlaySnapshot.deltaCounts?.inserts ?? 0} /{' '}
                  {overlayStats?.ramUpdates ?? overlaySnapshot.deltaCounts?.updates ?? 0} /{' '}
                  {overlayStats?.ramTombstones ?? overlaySnapshot.deltaCounts?.tombstones ?? 0}
                </div>
              </div>
              <div className="rounded border border-slate-200 dark:border-slate-800 px-2.5 py-1.5">
                <div className="text-slate-500">Signer Fingerprint</div>
                <div className="text-sky-600 dark:text-sky-400 font-semibold truncate">
                  {overlaySnapshot.signerFingerprint}
                </div>
              </div>
              <div className="rounded border border-slate-200 dark:border-slate-800 px-2.5 py-1.5">
                <div className="text-slate-500">Attestations</div>
                <div className="text-slate-900 dark:text-white font-semibold">
                  {overlaySnapshot.recentAttestations.length} signed
                </div>
              </div>
            </div>

            {attestationVerify && (
              <div
                className={`rounded border px-3 py-2 font-mono text-[11px] flex flex-wrap items-center justify-between gap-2 ${
                  attestationVerify.result.valid
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                }`}
              >
                <span>
                  Ed25519 Receipt ({attestationVerify.intentId}):{' '}
                  {attestationVerify.result.valid ? 'CRYPTOGRAPHICALLY VERIFIED' : 'VERIFICATION FAILED'} · sigValid=
                  {String(attestationVerify.result.signatureValid)} · rootValid=
                  {String(attestationVerify.result.postStateRootValid)}
                </span>
                {attestationVerify.measuredMs !== null && (
                  <span>Server: {attestationVerify.measuredMs} ms</span>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Live SQLite3 Query Executor */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Terminal className="w-4 h-4 text-sky-600" />
            <span>Real SQLite3 Query Console (POST /v1/virtualdb/deltas/query)</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="sqlite-lane-select" className="text-slate-500 font-mono">
              Caller Lane:
            </label>
            <select
              id="sqlite-lane-select"
              value={lane}
              onChange={(e) => setLane(e.target.value as SqliteGatewayLane)}
              className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
            >
              <option value="ai_agent_untrusted">ai_agent_untrusted (Law 25 PII Blinded)</option>
              <option value="cloud_plugin_blinded">cloud_plugin_blinded (Law 25 PII Blinded)</option>
              <option value="sovereign_operator">sovereign_operator (Authorized Local)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {REAL_SQL_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => executeLiveSql(preset.sql)}
              title={preset.note}
              className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:border-sky-500 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executeLiveSql();
          }}
          className="space-y-3"
        >
          <textarea
            rows={3}
            value={sqlText}
            onChange={(e) => setSqlText(e.target.value)}
            aria-label="SQLite3 query input"
            className="w-full p-3 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-slate-950 text-emerald-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-slate-500">
              Tables: customers, orders, financial_transactions, api_tokens · Supports real JOIN, WHERE, ORDER BY, GROUP BY, INSERT, UPDATE, DELETE, BEGIN, COMMIT, ROLLBACK
            </span>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
            >
              {busy ? (
                <VeklomActivityCue kind="execution" condition="active" size={14} showCaption={false} />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              Execute on Real SQLite3
            </button>
          </div>
        </form>

        {errorMsg && (
          <div className="rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs font-mono text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        {/* Real SQLite3 Result Table & Disk Immutability Proof */}
        {lastResult && (
          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-2">
                {lastResult.ok ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {lastResult.engine} · {lastResult.statementKind} ({lastResult.measuredSqliteMs} ms)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400">
                    <XCircle className="w-3.5 h-3.5" />
                    FAIL_CLOSED BLOCKED ({lastResult.measuredSqliteMs} ms)
                  </span>
                )}
                <span className="text-slate-400">·</span>
                <span className="text-slate-600 dark:text-slate-300">
                  Disk SHA-256 Bit-Identical: {lastResult.baselineDiskBitIdentical ? 'YES (0 B mutated)' : 'NO'}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-sky-700 dark:text-sky-400">
                  PII Blinded: {lastResult.piiFieldsBlinded}
                </span>
              </div>
              {lastResult.vlinkFrameCid && (
                <span className="text-slate-500" title={lastResult.vlinkFrameCid}>
                  VLink CID: {lastResult.vlinkFrameCid.slice(0, 14)}…
                </span>
              )}
            </div>

            {!lastResult.ok && lastResult.error && (
              <div className="rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs font-mono text-red-700 dark:text-red-300 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{lastResult.error}</span>
              </div>
            )}

            {lastResult.ok && lastResult.rows.length > 0 && (
              <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-50 dark:bg-slate-950/70 text-slate-600 dark:text-slate-400">
                    <tr>
                      {lastResult.columns.map((col) => (
                        <th key={col} className="px-3 py-2 font-medium">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {lastResult.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        {lastResult.columns.map((col) => (
                          <td key={col} className="px-3 py-2 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {String(row[col] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
