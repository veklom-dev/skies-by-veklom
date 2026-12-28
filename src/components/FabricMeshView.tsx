import React from 'react';
import { Cpu, Database, Zap, Network, RefreshCw } from 'lucide-react';
import { SovereignState, getLeastBurdenedNode } from '../engine/sovereignEngine';
import { COMPARATIVE_ARCHITECTURE_MATRIX } from '../data/blueprintsData';
import { QuicTelemetryPanel } from './QuicTelemetryPanel';

interface FabricMeshViewProps {
  state: SovereignState;
  onQuarantineNode: (nodeId: string) => void;
  onRestoreNode: (nodeId: string) => void;
  onRunReconcile: () => void;
}

export function FabricMeshView({
  state,
  onQuarantineNode,
  onRestoreNode,
  onRunReconcile,
}: FabricMeshViewProps) {
  const activeCells = state.cells.filter(
    (c) => c.status === 'running' || c.status === 'awaiting-approval'
  ).length;
  const nextScheduledNode = getLeastBurdenedNode(state.swarmNodes);

  return (
    <div className="space-y-6">
      {/* RewindAI-Dev Core Silicon & Data Fabric */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              RewindAI-Dev Hardware Layer
            </span>
            <Cpu className="w-4 h-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-2">
            vChip Cryptographic Enclave
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            Virtualized silicon root-of-trust enforcing hardware-level AES-256-XTS memory encryption, ML-KEM-1024 key custody, and instant physical tamper zeroization across every microVM.
          </p>
          <dl className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-sans">Attestation</dt>
              <dd className="text-slate-900 dark:text-white font-semibold mt-0.5">
                {state.tamperLocked ? 'ZEROIZED' : 'Verified (500ms)'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-sans">Active Enclaves</dt>
              <dd className="text-slate-900 dark:text-white font-semibold mt-0.5">
                {activeCells} Bound
              </dd>
            </div>
          </dl>
        </section>

        <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              RewindAI-Dev Data Layer
            </span>
            <Database className="w-4 h-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-2">
            VirtualDB Zero-Copy Mirrors
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            Projects instant read-only block snapshots of production datasets directly into agent cells via Tier 2 dm-snapshot and /dev/vdb. Agents test mutations in volatile RAM with zero origin writes.
          </p>
          <dl className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-sans">Mirror Provisioning</dt>
              <dd className="text-slate-900 dark:text-white font-semibold mt-0.5">~2 ms dmsetup</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-sans">Origin Writes</dt>
              <dd className="text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
                0 Bytes (Immutable)
              </dd>
            </div>
          </dl>
        </section>

        <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              RewindAI-Dev Compute Layer
            </span>
            <Zap className="w-4 h-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-2">
            vGPU Isolated Inference Slices
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            Allocates hardware-partitioned GPU inference slices per Firecracker execution cell with deterministic VRAM scrubbing on Phase 5 incineration, enabling 100% offline sovereign AI execution.
          </p>
          <dl className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-sans">VRAM Scrubbing</dt>
              <dd className="text-slate-900 dark:text-white font-semibold mt-0.5">Phase 5 Scrub</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-sans">Allocated Slice</dt>
              <dd className="text-slate-900 dark:text-white font-semibold mt-0.5">
                {activeCells * 12}% Total Pool
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Real-Time QUIC Telemetry Panel (Zero-TCP · HTTP/3 UDP Channel 100000) */}
      <QuicTelemetryPanel state={state} />

      {/* Military HTTP/3 UDP QUIC Channel 100000 & Least-Burdened Swarm Scheduler */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <Network className="w-5 h-5 text-slate-700 dark:text-slate-300 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Military HTTP/3 UDP QUIC (Ch. 100000 Only) &amp; Least-Burdened Raft Scheduler
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                Zero TCP sockets anywhere; all standard ports dark. Embedded BoltDB + Raft binary schedules onto the lowest (CPU, MEM) node and quarantines failed workers every 10s.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={state.tamperLocked}
            onClick={onRunReconcile}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Run 30s Reconcile Tick (#{state.reconcileCycles})
          </button>
        </div>

        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-6 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
          <span>
            TCP Sockets: <strong className="text-emerald-700 dark:text-emerald-400">0</strong>
          </span>
          <span>
            Allowed Channel: <strong className="text-slate-900 dark:text-white">UDP/QUIC 100000 (Std Ports DARK)</strong>
          </span>
          <span>
            Next Least-Burdened Target:{' '}
            <strong className="text-sky-700 dark:text-sky-400">
              {nextScheduledNode ? `${nextScheduledNode.id} (${nextScheduledNode.cpuPercent}% CPU)` : 'None'}
            </strong>
          </span>
          <span>
            Dead Letter Queue: <strong className="text-slate-900 dark:text-white">{state.deadLetterCount}</strong>
          </span>
          <span>
            Last Reconcile: <strong className="text-slate-900 dark:text-white">{state.lastReconcileAt}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 pl-5 pr-3">Swarm Node &amp; Subnet</th>
                <th className="py-3 px-3">Transport</th>
                <th className="py-3 px-3 text-right">CPU / MEM</th>
                <th className="py-3 px-3 text-right">Cells</th>
                <th className="py-3 px-3 text-right">TCP / RTT</th>
                <th className="py-3 px-3">Consensus</th>
                <th className="py-3 pl-3 pr-5 text-right">Failover</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {state.swarmNodes.map((node) => {
                const isBest = nextScheduledNode?.id === node.id;
                return (
                  <tr key={node.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                        {node.id} {isBest && <span className="text-sky-700 dark:text-sky-400 font-normal">· Next</span>}
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {node.wireguardSubnet} · {node.region}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      UDP/QUIC · Ch. 100000
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {node.cpuPercent}% / {node.memPercent}%
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-slate-900 dark:text-white font-semibold whitespace-nowrap">
                      {node.activeCells}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">0 TCP</span>
                      <span className="text-slate-400"> · </span>
                      <span className="text-slate-600 dark:text-slate-300">{node.latencyMs.toFixed(2)} ms</span>
                    </td>
                    <td className="py-3.5 px-3 font-mono text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          node.consensusState === 'quorum-verified'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : node.consensusState === 'quarantined'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-red-600 dark:text-red-400'
                        }
                      >
                        {node.consensusState === 'quorum-verified'
                          ? 'Quorum Verified'
                          : node.consensusState === 'quarantined'
                            ? 'Quarantined'
                            : 'Halted'}
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      {node.consensusState === 'quorum-verified' ? (
                        <button
                          type="button"
                          disabled={state.tamperLocked}
                          onClick={() => onQuarantineNode(node.id)}
                          className="px-3 py-1.5 text-xs font-medium rounded-md border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer disabled:opacity-40"
                        >
                          Quarantine
                        </button>
                      ) : node.consensusState === 'quarantined' ? (
                        <button
                          type="button"
                          disabled={state.tamperLocked}
                          onClick={() => onRestoreNode(node.id)}
                          className="px-3 py-1.5 text-xs font-medium rounded-md border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer disabled:opacity-40"
                        >
                          Restore
                        </button>
                      ) : (
                        <span className="text-xs font-mono text-slate-400">Locked</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 8: Complete 8-Row Comparative Technical Architecture Matrix */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Section 8: Comparative Technical Architecture Matrix
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Direct structural comparison across isolation, cold-start latency, Rule of Seven complexity, storage safety, and zero-TCP ingress posture.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-6">Architectural Metric</th>
                <th className="py-3 px-4">Kubernetes (k3s / Full k8s)</th>
                <th className="py-3 px-4">Coolify / Legacy PaaS</th>
                <th className="py-3 px-6 text-slate-900 dark:text-white">Next-Gen RewindAI-Dev Cell</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {COMPARATIVE_ARCHITECTURE_MATRIX.map((row) => (
                <tr key={row.metric} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-6 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {row.metric}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">
                    {row.kubernetes}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">
                    {row.coolify}
                  </td>
                  <td className="py-3.5 px-6 font-medium text-emerald-800 dark:text-emerald-300">
                    {row.nextGen}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
