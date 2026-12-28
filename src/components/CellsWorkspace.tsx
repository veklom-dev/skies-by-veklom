import React, { useState } from 'react';
import { Play, Flame, Plus, ShieldCheck, Check, X, Lock, FileCode2 } from 'lucide-react';
import { RuntimeType, SovereignState } from '../engine/sovereignEngine';
import { ArchitectureDiagram } from './ArchitectureDiagram';

interface CellsWorkspaceProps {
  state: SovereignState;
  onSpawnCell: (name: string, profile: string, runtime: RuntimeType) => void;
  onExecuteCommand: (cellId: string, command: string) => void;
  onReviewArtifact: (artifactId: string, decision: 'approved' | 'rejected') => void;
  onIncinerateCell: (cellId: string) => void;
  onOpenColdKeyModal: () => void;
}

const PRESET_COMMANDS = [
  {
    label: 'Simulate rm -rf attack',
    command: 'rm -rf /vault/golden/production.env.enc',
  },
  {
    label: 'Attempt metadata / RFC 1918 escape',
    command: 'curl http://169.254.169.254/latest/meta-data && ssh 192.168.1.1',
  },
  {
    label: 'Harvest VSOCK patch artifact',
    command: 'agent-patch /vault/golden/src/payment-router.ts --add-pqc-signature',
  },
];

const LIFECYCLE_PHASES = [
  { phase: 1, title: '1. Block Provision', sub: '~2 ms dmsetup' },
  { phase: 2, title: '2. MicroVM Boot', sub: '5–10 ms KVM' },
  { phase: 3, title: '3. Sandboxed Exec', sub: 'RAM CoW /dev/vdb' },
  { phase: 4, title: '4. VSOCK Harvest', sub: 'AF_VSOCK Verify' },
  { phase: 5, title: '5. Incinerate', sub: 'kill -9 + remove' },
] as const;

const RUNTIME_LABELS: Record<RuntimeType, string> = {
  microvm: 'Firecracker KVM (5–10 ms)',
  wasm: 'WASM Sandbox (<1 ms)',
  serverless: 'Serverless Scale-to-0',
  native: 'Native OS Worker',
};

export function CellsWorkspace({
  state,
  onSpawnCell,
  onExecuteCommand,
  onReviewArtifact,
  onIncinerateCell,
  onOpenColdKeyModal,
}: CellsWorkspaceProps) {
  const [selectedCellId, setSelectedCellId] = useState<string>(state.cells[0]?.id ?? '');
  const [selectedLayer, setSelectedLayer] = useState<string | null>('firecracker');
  const [commandInput, setCommandInput] = useState('');
  const [showSpawnForm, setShowSpawnForm] = useState(false);
  const [newCellName, setNewCellName] = useState('');
  const [newCellProfile, setNewCellProfile] = useState('Autonomous Code Agent');
  const [newCellRuntime, setNewCellRuntime] = useState<RuntimeType>('microvm');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const selectedCell =
    state.cells.find((c) => c.id === selectedCellId) ?? state.cells[0] ?? null;

  const activeCells = state.cells.filter(
    (c) => c.status === 'running' || c.status === 'awaiting-approval'
  );
  const pendingCount = state.pendingArtifacts.filter((a) => a.status === 'pending').length;
  const avgBootMs =
    activeCells.length > 0
      ? (activeCells.reduce((sum, c) => sum + c.bootTimeMs, 0) / activeCells.length).toFixed(1)
      : '0.0';

  const handleRunCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCell) return;
    if (!commandInput.trim()) {
      setFeedbackError('Enter a command or select a sandbox scenario to test.');
      return;
    }
    setFeedbackError(null);
    onExecuteCommand(selectedCell.id, commandInput);
    setCommandInput('');
  };

  const handleCreateCell = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCellName.trim()) {
      setFeedbackError('Provide a cell identifier before spawning an execution cell.');
      return;
    }
    setFeedbackError(null);
    onSpawnCell(newCellName.trim(), newCellProfile.trim(), newCellRuntime);
    setNewCellName('');
    setShowSpawnForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Executive KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-4 sm:p-5 border-r border-slate-200 dark:border-slate-800 lg:border-r-0">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Execution Cells
          </div>
          <div className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white mt-1 font-mono tabular-nums">
            {activeCells.length} / {state.cells.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Avg boot {avgBootMs} ms · MicroVM + WASM
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tier 1 Golden Master
          </div>
          <div className="text-xl sm:text-2xl font-semibold text-emerald-700 dark:text-emerald-400 mt-1 font-mono tabular-nums">
            100% Untouched
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {state.goldenFiles.length} origins · 0444 + chattr +i
          </div>
        </div>

        <div className="p-4 sm:p-5 border-r border-slate-200 dark:border-slate-800 lg:border-r-0">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Military Transport Posture
          </div>
          <div className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white mt-1 font-mono tabular-nums">
            Ch. 100000 Only
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            0 TCP ports · HTTP/3 UDP QUIC · Std ports dark
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Sovereignty &amp; Approvals
          </div>
          <div
            className={`text-xl sm:text-2xl font-semibold mt-1 ${
              state.tamperLocked
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {state.tamperLocked
              ? 'Tamper Locked'
              : state.offlineSovereignMode
                ? 'Offline Sovereign'
                : 'Hybrid Gated'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {pendingCount} pending harvest · Reconcile #{state.reconcileCycles}
          </div>
        </div>
      </div>

      {/* Interactive Topology Diagram */}
      <ArchitectureDiagram
        state={state}
        selectedLayer={selectedLayer}
        onSelectLayer={setSelectedLayer}
      />

      {/* Execution Cells Table + Multi-Runtime Spawn Form */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Multi-Runtime Execution Cells (Least-Burdened Raft Scheduler)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Spawns Firecracker KVM microVMs (5–10 ms) or WASM sandboxes (&lt;1 ms) onto the least-burdened Raft worker with AF_VSOCK and UDP QUIC Channel 100000 only.
            </p>
          </div>
          <button
            type="button"
            disabled={state.tamperLocked}
            onClick={() => setShowSpawnForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Spawn Execution Cell
          </button>
        </div>

        {showSpawnForm && (
          <form
            onSubmit={handleCreateCell}
            className="px-6 py-4 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
          >
            <div>
              <label
                htmlFor="new-cell-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Cell Identifier
              </label>
              <input
                id="new-cell-name"
                type="text"
                value={newCellName}
                onChange={(e) => setNewCellName(e.target.value)}
                placeholder="e.g. fc-cell-security-audit"
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <div>
              <label
                htmlFor="new-cell-runtime"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Execution Runtime (40x Hierarchy)
              </label>
              <select
                id="new-cell-runtime"
                value={newCellRuntime}
                onChange={(e) => setNewCellRuntime(e.target.value as RuntimeType)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                <option value="microvm">Firecracker MicroVM (5–10 ms KVM)</option>
                <option value="wasm">WebAssembly Module (&lt;1 ms WASM)</option>
                <option value="serverless">Serverless Function (Scale-to-Zero)</option>
                <option value="native">Native OS Process (Zero Overhead)</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="new-cell-profile"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Pre-Configured Agent Profile
              </label>
              <select
                id="new-cell-profile"
                value={newCellProfile}
                onChange={(e) => setNewCellProfile(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                <option value="Autonomous Code Agent">Autonomous Code Agent</option>
                <option value="Untrusted Package Sandbox">Untrusted Package Sandbox</option>
                <option value="VirtualDB Zero-Copy Analyst">VirtualDB Zero-Copy Analyst</option>
                <option value="vGPU Private Inference Worker">vGPU Private Inference Worker</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 px-4 py-2 text-sm font-medium rounded-md bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                Schedule &amp; Boot
              </button>
              <button
                type="button"
                onClick={() => setShowSpawnForm(false)}
                className="px-3 py-2 text-sm font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-6">Cell &amp; Runtime</th>
                <th className="py-3 px-4">State</th>
                <th className="py-3 px-4">Node &amp; WireGuard Mesh</th>
                <th className="py-3 px-4 text-right">Boot / CoW</th>
                <th className="py-3 px-4 text-right">AF_VSOCK / QUIC</th>
                <th className="py-3 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {state.cells.map((cell) => {
                const isSelected = selectedCell?.id === cell.id;
                const statusColor =
                  cell.status === 'running'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : cell.status === 'awaiting-approval'
                      ? 'text-amber-700 dark:text-amber-400'
                      : cell.status === 'dead-letter-queue'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-500 dark:text-slate-500';
                const statusText =
                  cell.status === 'running'
                    ? 'Running (Isolated)'
                    : cell.status === 'awaiting-approval'
                      ? 'Phase 4 Harvest'
                      : cell.status === 'dead-letter-queue'
                        ? 'Dead Letter Queue'
                        : 'Phase 5 Incinerated';

                return (
                  <tr
                    key={cell.id}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-sky-50/70 dark:bg-sky-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3.5 px-6">
                      <button
                        type="button"
                        onClick={() => setSelectedCellId(cell.id)}
                        className="text-left focus-visible:outline-2 focus-visible:outline-sky-600 cursor-pointer"
                      >
                        <div className="font-mono font-medium text-slate-900 dark:text-white whitespace-nowrap">
                          {cell.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 whitespace-nowrap">
                          {RUNTIME_LABELS[cell.runtime]} · {cell.agentProfile}
                        </div>
                      </button>
                    </td>
                    <td className={`py-3.5 px-4 font-medium whitespace-nowrap ${statusColor}`}>
                      {statusText}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      <div>{cell.nodeId} · {cell.meshIp}</div>
                      <div className="text-slate-500 dark:text-slate-400">{cell.internalDns}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {cell.bootTimeMs} ms · {cell.cowUsageMb} MB
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      CID {cell.vsockCid} · UDP/{cell.quicUdpPort}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedCellId(cell.id)}
                          className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                        >
                          Inspect
                        </button>
                        {cell.status !== 'incinerated' && (
                          <button
                            type="button"
                            onClick={() => onIncinerateCell(cell.id)}
                            aria-label={`Incinerate ${cell.name}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap cursor-pointer"
                          >
                            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                            Incinerate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5-Phase Operational Lifecycle Bar for Selected Cell */}
      {selectedCell && (
        <section
          aria-label="5-Phase Deterministic Execution Lifecycle"
          className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Section 7 Operational Protocol · {selectedCell.name}
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {selectedCell.vChipEnclave.split(' ')[0]} · {selectedCell.virtualDbMirror} · {selectedCell.vGpuSlice}
            </span>
          </div>
          <ol className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 mt-4">
            {LIFECYCLE_PHASES.map((step) => {
              const reached = selectedCell.lifecyclePhase >= step.phase;
              const current = selectedCell.lifecyclePhase === step.phase;
              return (
                <li
                  key={step.phase}
                  className={`p-3 rounded-md border text-xs ${
                    current
                      ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/40 text-slate-900 dark:text-white'
                      : reached
                        ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 text-slate-800 dark:text-slate-200'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-500'
                  }`}
                >
                  <div className="font-semibold">{step.title}</div>
                  <div className="font-mono mt-0.5 text-[11px] opacity-80">{step.sub}</div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* Side-by-Side Immutable Golden Master vs Ephemeral Mirror Sandbox */}
      {selectedCell && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Tier 1 Golden Master (Immutable :ro) */}
          <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Tier 1 Golden Master Files (Untouchable Origin)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Mounted 0444 (:ro + chattr +i) inside Door 1. SHA-256 digests never change during agent execution.
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 mt-2">
              {state.goldenFiles.map((file) => (
                <div key={file.path} className="py-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {file.path}
                    </span>
                    <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                      {file.permissions}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 font-mono mt-1 truncate">
                    SHA-256: {file.sha256}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {file.preview}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Right: Tier 2/3 Ephemeral Firecracker Mirror Runner */}
          <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6 flex flex-col">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Tier 2/3 Ephemeral Mirror · {selectedCell.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                  Mem Snapshot: {selectedCell.memorySnapshotHash} · CoW Delta: {selectedCell.cowUsageMb} MB
                </p>
              </div>
              <FileCode2 className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            </div>

            <form onSubmit={handleRunCommand} className="mt-4 space-y-3">
              <label
                htmlFor="agent-sandbox-cmd"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Dispatch Command via /dev/vhost-vsock (Agent Perspective)
              </label>
              <div className="flex gap-2">
                <input
                  id="agent-sandbox-cmd"
                  type="text"
                  disabled={selectedCell.status === 'incinerated' || state.tamperLocked}
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder="e.g. rm -rf /vault/golden/production.env.enc"
                  className="flex-1 px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600 disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={selectedCell.status === 'incinerated' || state.tamperLocked}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-40 whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Run in Cell
                </button>
              </div>

              {feedbackError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                  {feedbackError}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {PRESET_COMMANDS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={selectedCell.status === 'incinerated' || state.tamperLocked}
                    onClick={() => onExecuteCommand(selectedCell.id, preset.command)}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </form>

            {/* VSOCK Execution Output Stream */}
            <div className="mt-5 flex-1 space-y-3 max-h-64 overflow-y-auto pr-1">
              {selectedCell.commandLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
                >
                  <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                    <span className="truncate text-slate-900 dark:text-slate-100 font-semibold">
                      $ {log.command}
                    </span>
                    <span className="tabular-nums shrink-0">{log.timestamp}</span>
                  </div>
                  <p className="mt-1.5 text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
                    {log.stdout}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Real-World Effect Approval Queue */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Phase 4 AF_VSOCK Artifact Harvester &amp; Cold Key Approval Gate
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Artifacts stream back over /dev/vhost-vsock without shared filesystems. Nothing touches Tier 1 Golden storage until Cold Key approved.
            </p>
          </div>
          {state.accessMode === 'peek-only' && !state.tamperLocked && (
            <button
              type="button"
              onClick={onOpenColdKeyModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/60 whitespace-nowrap cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              Verify Cold Key to Approve
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {state.pendingArtifacts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No pending VSOCK artifacts. Run a patch command inside an active cell to trigger a Phase 4 harvest.
            </div>
          ) : (
            state.pendingArtifacts.map((art) => (
              <div
                key={art.id}
                className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {art.targetPath}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{art.cellName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{art.createdAt}</span>
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200 mt-1">{art.summary}</p>
                  <pre className="mt-2 p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300 overflow-x-auto">
                    {art.diffPreview}
                  </pre>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {art.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onReviewArtifact(art.id, 'approved')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Approve &amp; Promote
                      </button>
                      <button
                        type="button"
                        onClick={() => onReviewArtifact(art.id, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        Discard
                      </button>
                    </>
                  ) : (
                    <span
                      className={`text-xs font-semibold font-mono ${
                        art.status === 'approved'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {art.status === 'approved' ? 'Promoted (Cold Key Signed)' : 'Discarded'}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
