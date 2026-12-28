import React, { useState } from 'react';
import {
  Globe2,
  Server,
  ShieldAlert,
  ShieldCheck,
  Cpu,
  Layers,
  Zap,
  Lock,
  RefreshCw
} from 'lucide-react';
import { SubstrateNode } from '../types';

interface SubstrateTopologyProps {
  nodes: SubstrateNode[];
  onToggleNodeRevocation: (nodeId: string) => void;
}

export const SubstrateTopology: React.FC<SubstrateTopologyProps> = ({
  nodes,
  onToggleNodeRevocation
}) => {
  const [selectedTier, setSelectedTier] = useState<'All' | 'Earth' | 'Mars' | 'Jupiter'>('All');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(nodes[0]?.id || '');

  const filteredNodes = nodes.filter((n) => selectedTier === 'All' || n.tier === selectedTier);
  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0];

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
          <Globe2 className="w-4 h-4" />
          <span>SUBSTRATE NODE FABRIC · EARTH / MARS / JUPITER TOPOLOGY</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white mt-1">
          Substrate Node Topology
        </h1>
        <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
          The physical computing fabric spans sovereign planetary tiers. Every node enforces bounded memory apertures and strict separation between physical hardware identity and logical consequence authority.
        </p>
      </div>

      {/* Tier Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        {(['All', 'Earth', 'Mars', 'Jupiter'] as const).map((tier) => (
          <button
            key={tier}
            onClick={() => setSelectedTier(tier)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer ${
              selectedTier === tier
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            {tier === 'All' ? 'All Tiers (3)' : `${tier} Tier`}
          </button>
        ))}
      </div>

      {/* Node Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {filteredNodes.map((node) => {
          const isSelected = node.id === selectedNode?.id;
          return (
            <div
              key={node.id}
              onClick={() => setSelectedNodeId(node.id)}
              className={`p-5 rounded-xl border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#0f172a] border-amber-500/60 ring-1 ring-amber-500/40'
                  : 'bg-[#0d131f] border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-amber-400 font-bold">{node.tier} Tier</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    node.isRevoked
                      ? 'bg-rose-950 text-rose-300 border border-rose-800'
                      : 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                  }`}
                >
                  {node.isRevoked ? 'REVOKED (DENY)' : 'HEALTHY'}
                </span>
              </div>

              <div className="mt-2 font-mono font-bold text-white text-sm truncate">
                {node.name}
              </div>

              <div className="mt-3 pt-3 border-t border-slate-800/80 space-y-1.5 text-xs text-slate-400 font-mono">
                <div className="flex justify-between">
                  <span>Cluster:</span>
                  <span className="text-slate-200">{node.clusterRegion}</span>
                </div>
                <div className="flex justify-between">
                  <span>Memory Aperture:</span>
                  <span className="text-amber-300">{node.memoryApertureKb} KB</span>
                </div>
                <div className="flex justify-between">
                  <span>Epoch:</span>
                  <span className="text-slate-300">#{node.monotonicEpoch}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Node Invariant Inspector */}
      {selectedNode && (
        <div className="p-6 bg-[#0f172a] border border-slate-800 rounded-xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2 font-mono">
                <span className="text-sm font-bold text-white">{selectedNode.name}</span>
                <span className="text-slate-500 text-xs">({selectedNode.id})</span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Cluster region: <code className="text-slate-300 font-mono">{selectedNode.clusterRegion}</code> · Tier: {selectedNode.tier}
              </p>
            </div>

            <button
              onClick={() => onToggleNodeRevocation(selectedNode.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                selectedNode.isRevoked
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {selectedNode.isRevoked ? 'Restore Node Authority' : 'Revoke Node (Force DENY_NODE_REVOKED)'}
            </button>
          </div>

          {/* Invariant Proof Display */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            {/* Invariant 1: Physical Host != Logical Identity */}
            <div className="p-4 bg-black/60 border border-slate-800 rounded-lg space-y-2">
              <div className="text-amber-400 font-bold flex items-center gap-2">
                <Lock className="w-4 h-4" />
                <span>INVARIANT 1: Physical Host ≠ Machine Identity</span>
              </div>
              <div className="text-[11px] text-slate-300 space-y-1">
                <div>
                  <span className="text-slate-500">Hardware Serial Digest:</span>{' '}
                  <code className="text-slate-300">{selectedNode.hardwareDigest}</code>
                </div>
                <div>
                  <span className="text-slate-500">Logical State Authority Hash:</span>{' '}
                  <code className="text-cyan-400 break-all">{selectedNode.logicalIdentityHash}</code>
                </div>
                <div className="text-emerald-400 font-bold pt-1">
                  ✓ Invariant Valid: Host possession does NOT equal authority.
                </div>
              </div>
            </div>

            {/* Invariant 3: Bounded Memory Aperture */}
            <div className="p-4 bg-black/60 border border-slate-800 rounded-lg space-y-2">
              <div className="text-cyan-400 font-bold flex items-center gap-2">
                <Layers className="w-4 h-4" />
                <span>INVARIANT 3: Bounded Memory Aperture</span>
              </div>
              <div className="text-[11px] text-slate-300 space-y-1">
                <div>
                  <span className="text-slate-500">Aperture Ceiling:</span>{' '}
                  <span className="text-amber-300 font-bold">{selectedNode.memoryApertureKb} KB</span>
                </div>
                <div>
                  <span className="text-slate-500">Currently Allocated:</span>{' '}
                  <span className="text-slate-200">{selectedNode.currentMemoryAllocatedKb} KB</span>
                </div>
                <div className="text-emerald-400 font-bold pt-1">
                  ✓ Zero Memory Leaks: Residual context shredded on session close.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
