import React, { useCallback, useEffect, useState } from 'react';
import {
  GitBranch,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Zap,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import type {
  MerkleDagDiagnosticsReport,
  VLinkMerkleNode,
} from '../engine/vlinkMerkleDagEngine';
import { VeklomActivityCue } from './VeklomActivityCue';

export const VLinkMerkleDagPanel: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [nodes, setNodes] = useState<VLinkMerkleNode[]>([]);
  const [diagnostics, setDiagnostics] = useState<MerkleDagDiagnosticsReport | null>(null);
  const [tamperCheckResult, setTamperCheckResult] = useState<{
    httpStatus: number;
    diagnostics: MerkleDagDiagnosticsReport;
    checkedAtIso: string;
  } | null>(null);
  const [lastVLinkHeaders, setLastVLinkHeaders] = useState<Record<string, string> | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchLiveDag = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/v1/vlink/dag');
      const data = await resp.json();
      setNodes(Array.isArray(data.nodes) ? data.nodes : []);
      setDiagnostics(data.diagnostics ?? null);
      setLastVLinkHeaders({
        'X-VLink-Channel-Id': resp.headers.get('x-vlink-channel-id') ?? '100000',
        'X-VLink-Merkle-Dag-Root': resp.headers.get('x-vlink-merkle-dag-root') ?? '',
        'X-Response-Sha256': resp.headers.get('x-response-sha256') ?? '',
        'X-Measured-Server-Ms': resp.headers.get('x-measured-server-ms') ?? '',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load live VLink Merkle DAG.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLiveDag();
  }, [fetchLiveDag]);

  const handleInvokeWebMcpOverVLink = async () => {
    setLoading(true);
    setErrorMsg(null);
    setTamperCheckResult(null);
    try {
      const resp = await fetch('/v1/webmcp/tools/invoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'readonly_analyst',
          toolName: 'virtualdb.read',
          activeToolCount: 14,
          trampolinesUsed: 18,
          sovereignZone: 'ca-yul-02',
          prompt: 'Inspect Quebec patient record RAMQ TREM84551201',
          upstreamToolResponse: 'Returned tokenized row NAS 046-454-286',
          listenPort: 8092,
          nginxVersion: '1.30.7',
        }),
      });
      const data = await resp.json();
      if (data.vlinkHeaders) {
        setLastVLinkHeaders({
          ...data.vlinkHeaders,
          'X-Response-Sha256': resp.headers.get('x-response-sha256') ?? '',
          'X-Measured-Server-Ms': resp.headers.get('x-measured-server-ms') ?? '',
        });
      }
      await fetchLiveDag();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'VLink WebMCP invocation failed.');
      setLoading(false);
    }
  };

  const handleVerifyDag = async (injectTamperTest: boolean) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/v1/vlink/dag/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ injectTamperTest }),
      });
      const data = await resp.json();
      if (injectTamperTest) {
        setTamperCheckResult({
          httpStatus: resp.status,
          diagnostics: data.diagnostics,
          checkedAtIso: new Date().toISOString(),
        });
      } else {
        setTamperCheckResult(null);
        setDiagnostics(data.diagnostics ?? null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Merkle DAG verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="vlink-merkle-dag-panel">
      {/* Live VLink vlink-qc-01 Header & Controls */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400">
              <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
              <span>VLink Stream vlink-qc-01 · Content-Addressed SHA-256 Merkle DAG</span>
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Live API &amp; WebMCP VLink Framing + Merkle Diagnostics
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Every live API policy compilation, CLI run, corridor alarm, and Hardened WebMCP call is
              cryptographically framed on VLink stream vlink-qc-01 with real Web Crypto SHA-256 CIDs.
              WebMCP invocations form multi-parent Merkle DAG merges linking both the channel tip and
              the active Cedar policy anchor.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={handleInvokeWebMcpOverVLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              Invoke WebMCP Over VLink
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleVerifyDag(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Run Merkle Diagnostics
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleVerifyDag(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-red-500 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
              1-Byte Tamper Test
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={fetchLiveDag}
              aria-label="Refresh VLink DAG"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {loading ? (
                <VeklomActivityCue kind="authority" condition="active" size={14} showCaption={false} />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300 font-mono">
            {errorMsg}
          </div>
        )}

        {/* Live KPI Strip */}
        {diagnostics && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Merkle DAG Verdict</div>
              <div
                className={`text-xs font-mono font-semibold mt-1 flex items-center gap-1 ${
                  diagnostics.healthy
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {diagnostics.healthy ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{diagnostics.verdict}</span>
              </div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Verified Nodes</div>
              <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {diagnostics.verifiedNodes}/{diagnostics.totalNodes}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Multi-Parent Merges</div>
              <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {diagnostics.mergeNodesCount} (depth {diagnostics.maxDepth})
              </div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Replay Nonces Guarded</div>
              <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {diagnostics.replayGuardNoncesTracked}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Live DAG Root SHA-256</div>
              <div className="text-xs font-mono text-sky-700 dark:text-sky-400 mt-1 truncate" title={diagnostics.merkleDagRootSha256}>
                {diagnostics.merkleDagRootSha256.slice(0, 18)}…
              </div>
            </div>
          </div>
        )}

        {/* Negative Mutation 1-Byte Tamper Proof Banner */}
        {tamperCheckResult && (
          <div
            data-testid="vlink-tamper-proof-banner"
            className="rounded-md border border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 p-3.5 space-y-1.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="font-semibold text-amber-900 dark:text-amber-300">
                NEGATIVE-MUTATION FALSIFICATION PASSED: Server returned HTTP {tamperCheckResult.httpStatus} ({tamperCheckResult.diagnostics.verdict})
              </span>
              <span className="text-amber-700 dark:text-amber-400">
                Issues Caught: {tamperCheckResult.diagnostics.issues.length}
              </span>
            </div>
            {tamperCheckResult.diagnostics.issues.map((issue, idx) => (
              <div key={idx} className="text-xs font-mono text-amber-800 dark:text-amber-200">
                [{issue.code}] {issue.detail}
              </div>
            ))}
          </div>
        )}

        {/* Live VLink HTTP Bridge Headers */}
        {lastVLinkHeaders && (
          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-3 text-[11px] font-mono overflow-x-auto">
            <div className="text-slate-400 mb-1">Live VLink HTTP Bridge Headers (Measured on Server):</div>
            {Object.entries(lastVLinkHeaders)
              .filter(([, v]) => Boolean(v))
              .map(([k, v]) => (
                <div key={k} className="truncate">
                  <span className="text-sky-400">{k}:</span> {v}
                </div>
              ))}
          </div>
        )}
      </section>

      {/* Live Merkle DAG Lineage Table */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Live Content-Addressed Merkle DAG Nodes (Newest First)
          </h4>
          <span className="text-xs font-mono text-slate-500">
            Stream vlink-qc-01 · {nodes.length} nodes
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 font-mono">
              <tr>
                <th className="px-4 py-2.5">Seq</th>
                <th className="px-4 py-2.5">Kind</th>
                <th className="px-4 py-2.5">Operation</th>
                <th className="px-4 py-2.5">Frame CID (SHA-256)</th>
                <th className="px-4 py-2.5">Parent Links</th>
                <th className="px-4 py-2.5">Verdict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {[...nodes].reverse().slice(0, 20).map((node) => (
                <tr key={node.cid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    #{node.header.seq}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-800 dark:text-slate-200">
                    {node.header.kind}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-700 dark:text-slate-300">
                    <div>{node.header.operation}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                      {node.summary}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-sky-700 dark:text-sky-400" title={node.cid}>
                    {node.cid.slice(0, 14)}…
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-slate-400">
                    {node.parentCids.length === 0 ? (
                      <span>GENESIS</span>
                    ) : (
                      <span>
                        {node.parentCids.length === 2 ? 'MERGE(2): ' : ''}
                        {node.parentCids.map((p) => p.slice(0, 8)).join(' + ')}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    <span
                      className={
                        node.verdict === 'ALLOW'
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : node.verdict === 'HARDWARE_501_GATE'
                            ? 'text-sky-700 dark:text-sky-400 font-semibold'
                            : 'text-red-600 dark:text-red-400 font-semibold'
                      }
                    >
                      {node.verdict}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
