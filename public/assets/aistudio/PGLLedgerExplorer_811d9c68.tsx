import React, { useState } from 'react';
import {
  FileCheck2,
  Scale,
  Copy,
  Check,
  Search,
  ExternalLink,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import { PGLEvent } from '../types';

interface PGLLedgerExplorerProps {
  events: PGLEvent[];
}

export const PGLLedgerExplorer: React.FC<PGLLedgerExplorerProps> = ({ events }) => {
  const [selectedEventId, setSelectedEventId] = useState<string>(events[0]?.eventId || '');
  const [copiedProof, setCopiedProof] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');

  const filteredEvents = events.filter((evt) => {
    if (!searchFilter.trim()) return true;
    return (
      evt.operationId.toLowerCase().includes(searchFilter.toLowerCase()) ||
      evt.nodeId.toLowerCase().includes(searchFilter.toLowerCase()) ||
      evt.gateResult.toLowerCase().includes(searchFilter.toLowerCase())
    );
  });

  const selectedEvent = events.find((e) => e.eventId === selectedEventId) || events[0];

  const handleCopyProof = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedProof(true);
    setTimeout(() => setCopiedProof(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
          <FileCheck2 className="w-4 h-4" />
          <span>PROOF OF GOVERNANCE LEDGER (PGL) · GNOMLEDGER</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white mt-1">
          PGL Ledger Event Explorer
        </h1>
        <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
          Every mutation across the Computeless Substrate generates an immutable dual-state event record (state_before, state_after, monotonic epoch, proof_hash) compliant with Federal Rules of Evidence (FRE 902(13) & 902(14)).
        </p>
      </div>

      {/* FRE Court Admissibility Callout */}
      <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-500/15 border border-amber-500/30 rounded-lg text-amber-400">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-white font-mono">FRE 902(13) & 902(14) Certified Invariant Ledger</div>
            <div className="text-slate-400 text-[11px]">
              Self-authenticating electronic records produced by certified cryptographic hash chains and physical sink verification.
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 bg-slate-900 text-slate-300 border border-slate-800 rounded font-mono text-[11px]">
            RFC 8785 Canonical JSON
          </span>
          <span className="px-2.5 py-1 bg-emerald-950/60 text-emerald-400 border border-emerald-800/60 rounded font-mono text-[11px]">
            Audited & Sealed
          </span>
        </div>
      </div>

      {/* 2-Column: Event List & Forensic Raw JSON */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Events List (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">
              LEDGER EVENTS ({filteredEvents.length})
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search operationId or node..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-amber-500 font-mono"
            />
          </div>

          <div className="space-y-2">
            {filteredEvents.map((evt, idx) => {
              const isSelected = evt.eventId === selectedEvent?.eventId;
              const isDenied = evt.gateResult.includes('DENY');
              return (
                <div
                  key={`${evt.eventId}_${idx}`}
                  onClick={() => setSelectedEventId(evt.eventId)}
                  className={`p-3.5 rounded-lg border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0f172a] border-amber-500/50 ring-1 ring-amber-500/30'
                      : 'bg-[#0b101b] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className="font-bold text-white truncate max-w-[170px]">{evt.operationId}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                        isDenied
                          ? 'bg-rose-950 text-rose-300 border border-rose-800'
                          : 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      }`}
                    >
                      {evt.gateResult}
                    </span>
                  </div>

                  <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between font-mono">
                    <span>{evt.nodeId}</span>
                    <span>Epoch #{evt.monotonicEpoch}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Forensic Event Inspector (7 cols) */}
        {selectedEvent && (
          <div className="lg:col-span-7 p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-amber-400" />
                FORENSIC EVENT: {selectedEvent.eventId}
              </h2>
              <button
                onClick={() => handleCopyProof(selectedEvent.proofHash)}
                className="px-2.5 py-1 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded text-[11px] font-mono text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                {copiedProof ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-slate-500" />}
                <span>Copy Proof Hash</span>
              </button>
            </div>

            <div className="p-3 bg-black/70 border border-slate-800 rounded-lg space-y-1.5 font-mono text-xs text-slate-300 text-[11px]">
              <div>
                <span className="text-slate-500">proof_hash:</span>{' '}
                <span className="text-amber-300 font-bold">{selectedEvent.proofHash}</span>
              </div>
              <div>
                <span className="text-slate-500">monotonic_epoch:</span>{' '}
                <span className="text-white">#{selectedEvent.monotonicEpoch}</span>
              </div>
              <div>
                <span className="text-slate-500">operation_id:</span>{' '}
                <span className="text-slate-200">{selectedEvent.operationId}</span>
              </div>
              <div>
                <span className="text-slate-500">node_id:</span>{' '}
                <span className="text-cyan-300">{selectedEvent.nodeId} ({selectedEvent.tier} Tier)</span>
              </div>
              <div>
                <span className="text-slate-500">state_before:</span>{' '}
                <span className="text-slate-400 break-all">{selectedEvent.stateBefore}</span>
              </div>
              <div>
                <span className="text-slate-500">state_after:</span>{' '}
                <span className="text-cyan-400 break-all">{selectedEvent.stateAfter}</span>
              </div>
              <div>
                <span className="text-slate-500">gate_result:</span>{' '}
                <span className={selectedEvent.gateResult.includes('DENY') ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                  {selectedEvent.gateResult}
                </span>
              </div>
              <div>
                <span className="text-slate-500">enforcement_sink:</span>{' '}
                <span className="text-slate-300">{selectedEvent.enforcementSink}</span>
              </div>
              <div>
                <span className="text-slate-500">timestamp:</span>{' '}
                <span className="text-slate-400">{selectedEvent.timestamp}</span>
              </div>
            </div>

            <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-xs space-y-1 font-sans text-slate-400">
              <div className="font-bold text-slate-200">Tamper Resistance Proof</div>
              <p className="text-[11px] leading-relaxed">
                If an adversary alters client memory or tries to execute without a scoped permit, the rolling Merkle accumulator root differs from the canonical state hash, triggering an instant revert with zero state mutation (&Delta;C = 0).
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
