import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Database,
  Download,
  KeyRound,
  Lock,
  Network,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  AccessDoorId,
  buildPqcFirecrackerSpecMarkdown,
  DECENTRALIZED_PQC_PRIMITIVES,
  evaluateThreeDoorAccessRequest,
  PQC_SPEC_VERSION,
  QUIC_FIRECRACKER_ORCHESTRATION_SPEC,
  RequestedOperation,
  THREE_DOOR_ACCESS_MODEL,
  VIRTUAL_HARDWARE_LAYERS,
} from '../engine/pqcControlPlaneSpecEngine';

const OPERATION_OPTIONS: { value: RequestedOperation; label: string }[] = [
  { value: 'read_bucket_a_snapshot', label: 'Read Bucket A Immutable Snapshot (vDB)' },
  { value: 'stage_bucket_b_delta', label: 'Stage Speculative Delta in Bucket B RAM (vDB)' },
  { value: 'invoke_vgpu_inference', label: 'Invoke Scoped vGPU Inference Burst (Mode A/B)' },
  { value: 'promote_bucket_b_to_c', label: 'Promote Bucket B -> Bucket C Persistent Commit' },
  { value: 'trigger_o1_key_shred_estop', label: 'Trigger O(1) Key-Slot Shred & Tetragon E-Stop' },
  { value: 'rotate_root_pqc_epoch', label: 'Rotate Root PQC Epoch Key (2-of-3 Quorum)' },
  { value: 'export_raw_container_files', label: 'Attempt Raw Host/Container File Export (Forbidden)' },
];

export function PqcControlPlaneSpecPanel() {
  const [selectedDoor, setSelectedDoor] = useState<AccessDoorId>('door_3_agent');
  const [selectedOp, setSelectedOp] = useState<RequestedOperation>('invoke_vgpu_inference');
  const [coldKeyPresent, setColdKeyPresent] = useState<boolean>(false);
  const [quorumSigs, setQuorumSigs] = useState<number>(2);
  const [mcpToolCount, setMcpToolCount] = useState<number>(14);
  const [pqcVerified, setPqcVerified] = useState<boolean>(true);
  const [tcpBypassActive, setTcpBypassActive] = useState<boolean>(true);
  const [activeLayerId, setActiveLayerId] = useState<'vchip' | 'vgpu' | 'vdb'>('vchip');

  const evaluation = useMemo(
    () =>
      evaluateThreeDoorAccessRequest({
        door: selectedDoor,
        operation: selectedOp,
        coldKeyPresent,
        emergencyQuorumSignatures: quorumSigs,
        activeMcpTools: mcpToolCount,
        pqcHandshakeVerified: pqcVerified,
        tcpBypassActive,
      }),
    [selectedDoor, selectedOp, coldKeyPresent, quorumSigs, mcpToolCount, pqcVerified, tcpBypassActive]
  );

  const activeLayer = useMemo(
    () => VIRTUAL_HARDWARE_LAYERS.find((l) => l.id === activeLayerId) ?? VIRTUAL_HARDWARE_LAYERS[0],
    [activeLayerId]
  );

  const handleDownloadSpec = () => {
    const md = buildPqcFirecrackerSpecMarkdown();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'VEKLOM-PQC-3Door-Firecracker-vChip-vGPU-vDB-Spec.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section
        aria-label="Decentralized PQC 3-Door Control Plane Header"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              ARCHITECTURAL DESIGN &amp; TECHNICAL SPECIFICATION · {PQC_SPEC_VERSION}
            </div>
            <h2 className="text-lg font-semibold text-slate-950 dark:text-white mt-1">
              Decentralized PQC 3-Door Control Plane &amp; Firecracker vChip / vGPU / vDB Spec
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              Combines hybrid ML-KEM-768/1024 + ML-DSA-65/87 custody across a 3-Door Cold-Key model,
              QUIC/UDP-exclusive Firecracker orchestration (UDP/443 <code className="font-mono">vlink-qc-01</code> +{' '}
              <code className="font-mono">AF_VSOCK</code> dCBOR, 0 host TCP listeners), and cryptographically
              host-bound vChip, vGPU, and vDB abstractions that never expose underlying container files to cloud runtimes.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadSpec}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Technical Spec (.md)
          </button>
        </div>

        {/* 4-Column PQC Primitive Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-xs">
          {DECENTRALIZED_PQC_PRIMITIVES.map((p) => (
            <div key={p.layer} className="p-4 space-y-1">
              <div className="font-mono text-[10px] text-sky-700 dark:text-sky-400 font-semibold">
                {p.layer}
              </div>
              <div className="font-semibold text-slate-950 dark:text-white">{p.algorithm}</div>
              <div className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                {p.placement}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                {p.rationale}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Part 1A: 3-Door Cold-Key Access Model + Interactive Policy Evaluator */}
      <section
        aria-label="Three-Door Cold-Key Access Model and Interactive Evaluator"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              PART 1A · 3-DOOR COLD-KEY ACCESS ARCHITECTURE
            </div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
              Strict Privilege Partitioning Across User, Emergency, and Automated-Agent Doors
            </h3>
          </div>
          <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
            2-of-3 MPC Quorum · Zero Cold Keys in Agent Memory
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800">
          {THREE_DOOR_ACCESS_MODEL.map((d) => (
            <div key={d.id} className="p-5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-950 dark:text-white">{d.name}</span>
                <span className="font-mono text-[10px] text-sky-700 dark:text-sky-400">
                  {d.sessionTtl.split(' ')[0]}
                </span>
              </div>
              <div className="space-y-1.5 text-[11px] leading-relaxed">
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Cold-Key Custody: </span>
                  <span className="text-slate-600 dark:text-slate-400">{d.keyCustody}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">PQC Auth: </span>
                  <span className="font-mono text-sky-700 dark:text-sky-400">{d.pqcAuthStack}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Permitted: </span>
                  <span className="text-emerald-800 dark:text-emerald-300">{d.permittedScope}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Denied: </span>
                  <span className="text-amber-700 dark:text-amber-400">{d.explicitDenials}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Fail-Closed 3-Door Gate Simulator */}
        <div className="px-6 py-4 bg-slate-50/60 dark:bg-slate-950/50 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-950 dark:text-white">
              Interactive 3-Door Cold-Key &amp; Zero-TCP Policy Gate Evaluator
            </div>
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-xs font-bold ${
                evaluation.allowed
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {evaluation.allowed ? (
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {evaluation.verdict} · ΔC = $0.00
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Access Door
              </span>
              <select
                value={selectedDoor}
                onChange={(e) => setSelectedDoor(e.target.value as AccessDoorId)}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="door_1_user">Door 1 · User (Cold Key)</option>
                <option value="door_2_emergency">Door 2 · Emergency (2-of-3 Quorum)</option>
                <option value="door_3_agent">Door 3 · Automated-Agent</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Requested Operation
              </span>
              <select
                value={selectedOp}
                onChange={(e) => setSelectedOp(e.target.value as RequestedOperation)}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {OPERATION_OPTIONS.map((op) => (
                  <option key={op.value} value={op.value}>
                    {op.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Emergency Quorum Sigs (0–3) / MCP Tools
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={3}
                  value={quorumSigs}
                  onChange={(e) => setQuorumSigs(Math.max(0, Math.min(3, Number(e.target.value) || 0)))}
                  aria-label="Emergency Quorum Signatures"
                  className="w-1/2 px-2.5 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={mcpToolCount}
                  onChange={(e) => setMcpToolCount(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
                  aria-label="Active MCP Tools"
                  className="w-1/2 px-2.5 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
            </label>

            <div className="space-y-1.5 pt-1 text-[11px]">
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={coldKeyPresent}
                  onChange={(e) => setColdKeyPresent(e.target.checked)}
                />
                Hardware Cold Key Tapped (UV=req)
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={pqcVerified}
                  onChange={(e) => setPqcVerified(e.target.checked)}
                />
                ML-KEM-768 Handshake Verified
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={tcpBypassActive}
                  onChange={(e) => setTcpBypassActive(e.target.checked)}
                />
                QUIC/UDP Only (0 TCP Listeners)
              </label>
            </div>
          </div>

          <div
            className={`p-3 rounded border text-xs font-mono space-y-1 ${
              evaluation.allowed
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                : 'border-red-300 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200'
            }`}
          >
            <div className="text-[11px] opacity-85">Binding: {evaluation.enforcedBinding}</div>
            {evaluation.reasons.map((r) => (
              <div key={r} className="text-[11px]">
                • {r}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Part 1B: QUIC/UDP-Exclusive Firecracker Orchestrator */}
      <section
        aria-label="QUIC UDP Exclusive Firecracker Orchestrator Architecture"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              <Network className="w-3.5 h-3.5" aria-hidden="true" />
              PART 1B · QUIC/UDP-EXCLUSIVE FIRECRACKER ORCHESTRATION (ZERO TCP)
            </div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
              Eliminating TCP Handshake, Head-of-Line Blocking &amp; Exposed Host Sockets
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Host: QUIC UDP/443 (vlink-qc-01) -&gt; Guest: AF_VSOCK dCBOR
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pl-6 pr-3 w-[22%]">Multiplexed Stream Class</th>
                <th className="py-2.5 px-3 w-[22%]">QUIC/UDP Transport</th>
                <th className="py-2.5 px-3 w-[22%]">Wire Encoding</th>
                <th className="py-2.5 pl-3 pr-6 w-[34%]">Zero-TCP Performance &amp; Replay Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {QUIC_FIRECRACKER_ORCHESTRATION_SPEC.map((q) => (
                <tr key={q.streamClass} className="align-top">
                  <td className="py-3 pl-6 pr-3 font-semibold text-slate-950 dark:text-white">
                    {q.streamClass}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-sky-700 dark:text-sky-400">
                    {q.quicStreamType}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                    {q.payloadEncoding}
                  </td>
                  <td className="py-3 pl-3 pr-6 text-slate-700 dark:text-slate-300 leading-relaxed">
                    <div>{q.zeroTcpBenefit}</div>
                    <div className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-1">
                      Safety: {q.replayAndLossPolicy}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Part 2: vChip, vGPU & vDB Cryptographically Host-Bound Firecracker Integration */}
      <section
        aria-label="vChip vGPU and vDB Firecracker Sandbox Integration Specification"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
              PART 2 · vChip, vGPU &amp; vDB FIRECRACKER SANDBOX SPECIFICATION
            </div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
              Host-Bound Virtualized Hardware With Zero Cloud Access to Sensitive Container Files
            </h3>
          </div>

          <div
            role="tablist"
            aria-label="Virtualized Hardware Abstraction Layers"
            className="inline-flex items-center gap-1 p-1 rounded-md bg-slate-100 dark:bg-slate-800"
          >
            {(
              [
                { id: 'vchip', label: 'vChip (Crypto/Registers)', icon: Lock },
                { id: 'vgpu', label: 'vGPU (Burst/CC Broker)', icon: Cpu },
                { id: 'vdb', label: 'vDB (3-Bucket Overlay)', icon: Database },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeLayerId === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveLayerId(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-950 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-6 space-y-4 text-xs">
          <div>
            <h4 className="text-sm font-semibold text-slate-950 dark:text-white">
              {activeLayer.name}
            </h4>
            <p className="text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              {activeLayer.role}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-1">
              <div className="font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                1. FIRECRACKER GUEST EXPOSURE (AGENT SIDE)
              </div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeLayer.guestInterface}
              </p>
            </div>

            <div className="p-4 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-1">
              <div className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                2. HOST CRYPTOGRAPHIC BINDING
              </div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeLayer.hostCryptographicBinding}
              </p>
            </div>

            <div className="p-4 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-1">
              <div className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                3. CLOUD ISOLATION BOUNDARY (UNTRUSTED ARITHMETIC)
              </div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeLayer.cloudIsolationBoundary}
              </p>
            </div>

            <div className="p-4 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-1">
              <div className="font-mono text-[11px] font-semibold text-slate-900 dark:text-white">
                4. SENSITIVE CONTAINER FILE PROTECTION &amp; O(1) SHRED
              </div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeLayer.sensitiveFileProtection}
              </p>
              <p className="text-[11px] text-emerald-800 dark:text-emerald-300 pt-1">
                Teardown: {activeLayer.failureAndShredBehavior}
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              Honest Maturity Boundary: {activeLayer.maturityNote}
            </span>
            <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Live API: GET /v1/architecture/pqc-control-plane-spec
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
