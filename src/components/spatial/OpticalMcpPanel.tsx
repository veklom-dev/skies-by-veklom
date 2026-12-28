import React from 'react';
import { Database, QrCode, ShieldCheck, ShieldX, Terminal } from 'lucide-react';
import {
  McpOperationId,
  McpQueryExecutionResult,
  MicroQrCausalPointer,
  OpticalPacketFrame1460,
  VirtualDbOverlayStats,
} from '../../engine/switchboardCoordinationEngine';

interface OpticalMcpPanelProps {
  pointer: MicroQrCausalPointer;
  packet: OpticalPacketFrame1460;
  vdb: VirtualDbOverlayStats;
  activeOp: McpQueryExecutionResult;
  onRunMcpOp: (opId: McpOperationId) => void;
}

const MCP_BUTTONS: { id: McpOperationId; label: string; tone: 'safe' | 'attack' }[] = [
  { id: 'verify-airgap', label: 'Verify Air-Gap', tone: 'safe' },
  { id: 'audit-execution', label: 'Audit Agent', tone: 'safe' },
  { id: 'replay-attack', label: 'Replay Stale QR', tone: 'attack' },
  { id: 'cappo-overspend', label: 'CAPPO Cap', tone: 'attack' },
];

export function OpticalMcpPanel({
  pointer,
  packet,
  vdb,
  activeOp,
  onRunMcpOp,
}: OpticalMcpPanelProps) {
  const isDenied = activeOp.verdict !== 'VERIFIED';

  return (
    <div
      role="tabpanel"
      aria-label="Optical Air-Gap 17x17 Micro QR, 1460-Byte MSS Packetizer and GraphQL MCP Inspector"
      className="pointer-events-auto border border-slate-700/80 bg-slate-950/92 rounded-xl px-4 py-3 shadow-2xl space-y-2.5"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        {/* Left: 17x17 Micro QR M4 Causal Pointer + 1460B MSS Frame */}
        <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-slate-900/85 p-2.5 flex items-center gap-3">
          {/* Crisp 17x17 SVG Optical Matrix */}
          <div className="shrink-0 p-1.5 rounded-md bg-white border border-slate-700">
            <svg
              viewBox="0 0 17 17"
              width="88"
              height="88"
              shapeRendering="crispEdges"
              role="img"
              aria-label={`17 by 17 Micro QR M4 causal pointer for epoch ${pointer.epochIdHex}`}
              data-testid="skies-micro-qr-17x17"
            >
              <rect x="0" y="0" width="17" height="17" fill="#ffffff" />
              {pointer.cells.map((row, r) =>
                row.map((on, c) =>
                  on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0f172a" /> : null
                )
              )}
            </svg>
          </div>

          {/* 15B Pointer + 1460B Ethernet MSS Envelope + VirtualDB Overlay */}
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white">
                <QrCode className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                17×17 Micro QR (15 B) → 1460 B MSS
              </span>
              <span className="text-[10px] font-mono text-emerald-400">Optical Diode</span>
            </div>

            <div className="grid grid-cols-3 gap-1 text-[9px] font-mono">
              <div className="rounded border border-slate-800 bg-slate-950/90 px-1.5 py-1">
                <div className="text-slate-500">EPOCH (3B)</div>
                <div className="text-sky-300 font-semibold">0x{pointer.epochIdHex}</div>
              </div>
              <div className="rounded border border-slate-800 bg-slate-950/90 px-1.5 py-1">
                <div className="text-slate-500">SEQ (4B)</div>
                <div className="text-white font-semibold">0x{pointer.sequenceNoHex}</div>
              </div>
              <div className="rounded border border-slate-800 bg-slate-950/90 px-1.5 py-1">
                <div className="text-slate-500">ROOT (8B)</div>
                <div className="text-emerald-300 font-semibold truncate">{pointer.truncRootHashHex.slice(0, 10)}…</div>
              </div>
            </div>

            <div className="text-[10px] font-mono text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
              <span>
                Frame: <strong className="text-slate-200">{packet.magicHex}</strong> · {packet.payloadBytes}B + 10B hdr ={' '}
                <strong className="text-sky-300">{packet.totalBytes} B</strong>
              </span>
              <span>Blake3 {packet.checksumBlake3Hex}</span>
            </div>

            <div className="pt-1 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
              <span className="inline-flex items-center gap-1 text-slate-300">
                <Database className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                VirtualDB :{vdb.wirePort} RAM ({vdb.ramInserts}I / {vdb.ramUpdates}U / {vdb.ramTombstones}T)
              </span>
              <span className="text-emerald-400 font-semibold">Disk Diff: 0 B</span>
            </div>
          </div>
        </div>

        {/* Right: GraphQL MCP Indexer & Consequence Gate */}
        <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-slate-900/85 p-2.5 flex flex-col justify-between gap-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white">
              <Terminal className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              GraphQL MCP Indexer · TCP/IP BDS
            </span>
            <span
              data-testid="skies-mcp-verdict"
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-mono font-semibold ${
                isDenied
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                  : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {isDenied ? (
                <ShieldX className="w-2.5 h-2.5" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-2.5 h-2.5" aria-hidden="true" />
              )}
              {activeOp.verdict} · ΔC $0.00
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="GraphQL MCP Operations">
            {MCP_BUTTONS.map((btn) => {
              const active = activeOp.opId === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => onRunMcpOp(btn.id)}
                  aria-pressed={active}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                    active
                      ? btn.tone === 'attack'
                        ? 'bg-amber-600 text-white font-semibold'
                        : 'bg-sky-600 text-white font-semibold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>

          <pre className="rounded bg-slate-950 border border-slate-800/90 px-2.5 py-1.5 text-[9.5px] font-mono text-slate-200 whitespace-pre-wrap break-words max-h-24 overflow-y-auto leading-snug">
            {activeOp.responseJson}
          </pre>
        </div>
      </div>

      <div className="text-[10px] font-mono text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <span>
          17×17 Micro QR M4 = 15 B Pointer Only (ISO/IEC 18004) · Full 1,460 B Single-Frame: Standard QR V27-L (1,468 B) / V32-M (1,541 B)
        </span>
        <span className="text-slate-300">
          Dual-Tier VFRAC-1: Ed25519 Hot-Path (≤1,460 B MSS) + Async FIPS 204 ML-DSA-65 (3,309 B) Anchor
        </span>
      </div>
    </div>
  );
}
