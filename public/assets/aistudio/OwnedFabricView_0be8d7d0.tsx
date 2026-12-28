import React, { useState } from 'react';
import {
  Cpu,
  HardDrive,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  Zap,
  Activity,
  Plus
} from 'lucide-react';
import { HardwareNode, WorkloadPlacement, CloudStrategy } from '../types';
import { SubstrateRealtimeMonitor } from './SubstrateRealtimeMonitor';

interface OwnedFabricViewProps {
  hardwareNode: HardwareNode;
  workloads: WorkloadPlacement[];
  strategy: CloudStrategy;
  onStrategyChange: (strategy: CloudStrategy) => void;
  onDispatchWorkload: (name: string) => void;
  onOpenReceipt: (receiptId: string) => void;
  onOpenConnectModal: () => void;
}

export const OwnedFabricView: React.FC<OwnedFabricViewProps> = ({
  hardwareNode,
  workloads,
  strategy,
  onStrategyChange,
  onDispatchWorkload,
  onOpenReceipt,
  onOpenConnectModal
}) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [newWorkloadInput, setNewWorkloadInput] = useState('');

  const handleRefreshHeartbeat = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
    }, 450);
  };

  const handleCreateWorkload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkloadInput.trim()) return;
    onDispatchWorkload(newWorkloadInput.trim());
    setNewWorkloadInput('');
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header & Substrate Breadcrumb matching reference screenshot */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
            <span>⚏ VEKLOM</span>
            <span>·</span>
            <span>COMPUTELESS SUBSTRATE</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white mt-1">
            Owned Compute Fabric (Private Cloud)
          </h1>
        </div>

        {/* Strategy Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-slate-900 border border-slate-800 rounded-lg">
            <button
              onClick={() => onStrategyChange('hardware-only')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                strategy === 'hardware-only'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Use my hardware only
            </button>
            <button
              onClick={() => onStrategyChange('overflow')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                strategy === 'overflow'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              My hardware first, cloud overflow
            </button>
            <button
              onClick={() => onStrategyChange('cloud-first')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                strategy === 'cloud-first'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Cloud first
            </button>
          </div>

          <button
            onClick={onOpenConnectModal}
            className="px-3.5 py-1.5 bg-amber-500/15 text-amber-300 border border-amber-500/40 hover:bg-amber-500/25 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span>Connect Machine</span>
          </button>
        </div>
      </div>

      {/* 3 Top Metric Cards matching user screenshot */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Your Machines */}
        <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400">YOUR MACHINES</span>
            <span className="px-2 py-0.5 bg-emerald-950/60 text-emerald-400 border border-emerald-800/60 rounded text-[10px] font-semibold">
              VERIFIED
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white tabular-nums">1</span>
            <span className="text-xs text-emerald-400 font-medium">1 Available · 0 Busy</span>
          </div>
          <div className="text-xs text-slate-400 border-t border-slate-800/60 pt-2 flex items-center justify-between">
            <span>Cloud required:</span>
            <span className="text-slate-200 font-medium font-mono">No (100% Owned)</span>
          </div>
        </div>

        {/* Card 2: Owned Capacity */}
        <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400">OWNED CAPACITY</span>
            <span className="px-2 py-0.5 bg-emerald-950/60 text-emerald-400 border border-emerald-800/60 rounded text-[10px] font-semibold">
              VERIFIED
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white tabular-nums">
              {hardwareNode.availableCores.toFixed(1)} / {hardwareNode.totalCores}
            </span>
            <span className="text-xs text-slate-400">CPU Cores</span>
          </div>
          <div className="text-xs text-slate-400 border-t border-slate-800/60 pt-2 flex items-center justify-between">
            <span>Free Memory:</span>
            <span className="text-slate-200 font-medium font-mono">
              {hardwareNode.freeRamGb} / {hardwareNode.totalRamGb} GB
            </span>
          </div>
        </div>

        {/* Card 3: Data Locality & Proof */}
        <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400">DATA LOCALITY & PROOF</span>
            <span className="px-2 py-0.5 bg-emerald-950/60 text-emerald-400 border border-emerald-800/60 rounded text-[10px] font-semibold">
              VERIFIED
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-white tabular-nums">100%</span>
            <span className="text-xs text-emerald-400 font-medium">Ran beside their data</span>
          </div>
          <div className="text-xs text-slate-400 border-t border-slate-800/60 pt-2 flex items-center justify-between">
            <span>Cloud compute used:</span>
            <span className="text-slate-200 font-medium font-mono">None</span>
          </div>
        </div>
      </div>

      {/* Substrate Realtime Monitor (SSE Live Telemetry Stream) */}
      <SubstrateRealtimeMonitor onBurstTriggered={() => handleRefreshHeartbeat()} />

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left Column: Physical Hardware */}
        <div className="p-5 bg-[#0d131f] border border-slate-800 rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
              <Cpu className="w-4 h-4" />
              <span>PHYSICAL HARDWARE</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-emerald-950/70 text-emerald-300 border border-emerald-800/60 rounded text-[10px] font-mono font-medium">
                {hardwareNode.status}
              </span>
              <button
                onClick={handleRefreshHeartbeat}
                title="Ping local hardware daemon"
                className="p-1 text-slate-400 hover:text-slate-200 cursor-pointer transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-amber-400' : ''}`} />
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white font-mono">{hardwareNode.name}</h2>
              <span className="text-xs font-mono text-slate-400">Heartbeat &lt; 2s ago</span>
            </div>
            <p className="text-xs text-slate-400">{hardwareNode.os}</p>
            <p className="text-xs text-slate-300 font-mono pt-1">{hardwareNode.processor}</p>
          </div>

          {/* Hardware Specs Chips */}
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="px-2 py-1 bg-slate-900 border border-slate-800 text-slate-300 rounded text-xs font-mono">
              {hardwareNode.threads} Logical Threads
            </span>
            <span className="px-2 py-1 bg-slate-900 border border-slate-800 text-slate-300 rounded text-xs font-mono">
              {hardwareNode.totalRamGb} GB Physical RAM
            </span>
            <span className="px-2 py-1 bg-slate-900 border border-slate-800 text-slate-300 rounded text-xs font-mono">
              {hardwareNode.gpu}
            </span>
            <span className="px-2 py-1 bg-slate-900 border border-slate-800 text-amber-400/90 rounded text-xs font-mono">
              Locality: {hardwareNode.locality}
            </span>
          </div>

          {/* Authority Invariant Box */}
          <div className="p-3 bg-slate-900/80 border border-slate-800/80 rounded-lg space-y-1 text-xs">
            <div className="text-[10px] font-mono tracking-wider text-slate-400 uppercase">
              AUTHORITY INVARIANT
            </div>
            <p className="text-slate-300 font-medium">
              {hardwareNode.authorityInvariant}
            </p>
          </div>
        </div>

        {/* Right Column: Workload Placements & Locality Proof */}
        <div className="p-5 bg-[#0d131f] border border-slate-800 rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
              <HardDrive className="w-4 h-4" />
              <span>WORKLOAD PLACEMENTS & LOCALITY PROOF</span>
            </div>
            <span className="text-xs font-mono text-slate-400">{workloads.length} recorded</span>
          </div>

          {/* Workload list */}
          <div className="space-y-3">
            {workloads.map((workload) => (
              <div
                key={workload.id}
                className="p-3.5 bg-slate-900/60 border border-slate-800 rounded-lg space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="font-bold text-white text-sm">{workload.name}</span>
                    <span className="px-1.5 py-0.5 bg-emerald-950/70 text-emerald-400 border border-emerald-800/50 rounded text-[10px] font-medium">
                      {workload.status}
                    </span>
                  </div>
                  <button
                    onClick={() => onOpenReceipt(workload.receiptId)}
                    className="text-xs font-mono text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Receipt</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>

                <div className="text-xs text-slate-400">
                  Ran on <span className="text-slate-200 font-mono font-medium">{workload.targetMachine}</span> ({workload.executionTimeMs} ms)
                </div>

                <div className="pt-2 border-t border-slate-800/60 space-y-1.5">
                  <div className="text-[10px] font-mono tracking-wider text-slate-400 uppercase">
                    WHY VEKLOM CHOSE THIS MACHINE:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-300">
                    {workload.reasons.map((reason, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{reason}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Dispatch test workload */}
          <form onSubmit={handleCreateWorkload} className="pt-2 flex gap-2">
            <input
              type="text"
              value={newWorkloadInput}
              onChange={(e) => setNewWorkloadInput(e.target.value)}
              placeholder="Deploy new compute workload (e.g. state-matrix-audit)..."
              className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30 rounded-lg text-xs font-medium cursor-pointer"
            >
              Run On Hardware
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
