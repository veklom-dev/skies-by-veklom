import React from 'react';
import {
  Lock,
  AlertTriangle,
  Zap,
  Terminal,
  Activity,
  Server,
  Bell,
  RotateCcw,
  Check
} from 'lucide-react';
import { CloudStrategy } from '../types';

interface TopNavProps {
  strategy: CloudStrategy;
  onStrategyChange: (strategy: CloudStrategy) => void;
  isLiveMode: boolean;
  onToggleLiveMode: () => void;
  isEstopActive: boolean;
  onToggleEstop: () => void;
  onConnectMachine: () => void;
  unreadAlertCount?: number;
  onOpenAlerts?: () => void;
  onPracticeSync?: () => void;
  isPracticeSyncing?: boolean;
  lastSyncLatencyUs?: number;
}

export const TopNav: React.FC<TopNavProps> = ({
  strategy,
  onStrategyChange,
  isLiveMode,
  onToggleLiveMode,
  isEstopActive,
  onToggleEstop,
  onConnectMachine,
  unreadAlertCount = 0,
  onOpenAlerts,
  onPracticeSync,
  isPracticeSyncing = false,
  lastSyncLatencyUs
}) => {
  return (
    <header className="border-b border-slate-800/80 bg-[#070b12] text-slate-200 shrink-0 sticky top-0 z-40">
      {/* Top Yellow Warning Scope Banner matching reference screenshot */}
      <div className={`px-4 py-1 text-xs font-mono tracking-wider flex items-center justify-between border-b ${
        isEstopActive
          ? 'bg-rose-950/80 text-rose-300 border-rose-800/60'
          : isLiveMode
          ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800/50'
          : 'bg-[#181308] text-amber-400 border-amber-900/40'
      }`}>
        <div className="flex items-center gap-2">
          {isEstopActive ? (
            <AlertTriangle className="w-3.5 h-3.5 animate-pulse text-rose-400" />
          ) : (
            <span className="text-amber-400">⚑</span>
          )}
          <span className="font-semibold">
            {isEstopActive
              ? 'EMERGENCY STOP (ESTOP) ACTIVE · 2-OF-3 QUORUM · ALL SUBSTRATE LEASES SUSPENDED'
              : isLiveMode
              ? 'LIVE COMPUTELESS SUBSTRATE · BASE L2 SINK ENFORCED (CHAIN ID: 8453) · REAL BARE METAL'
              : 'SANDBOX SCOPE · PROJECT=SANDBOX · MOUNTS, EXECUTIONS AND EVIDENCE ARE SANDBOX-SCOPED'}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-sans">
          <span className="text-slate-400">Locality Target: <code className="text-amber-300 font-mono">ds-veklom</code></span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-400">Base Sink: <code className="text-amber-300 font-mono">0x8335...02913</code></span>
        </div>
      </div>

      {/* Main Bar */}
      <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Breadcrumb & Substrate Title */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 font-mono font-bold tracking-tight text-white text-sm">
            <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded text-xs">
              VEKLOM
            </span>
            <span className="text-slate-500 font-normal">/</span>
            <span className="text-slate-300 font-sans font-medium text-xs">COMPUTELESS SUBSTRATE</span>
            <span className="hidden sm:flex items-center gap-1 px-2 py-0.5 bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 rounded text-[10px] font-mono font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping inline-block" />
              FIREWALL ACTIVE
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-2 pl-3 border-l border-slate-800 text-xs text-slate-400">
            <span>Cluster:</span>
            <div className="bg-slate-900 border border-slate-700/60 rounded px-2 py-0.5 text-slate-200 font-mono text-[11px] flex items-center gap-1.5">
              <span>ds-veklom (Earth)</span>
              <span className="text-slate-500 text-[9px]">⌄</span>
            </div>
          </div>
        </div>

        {/* Strategy Buttons matching screenshot */}
        <div className="hidden md:flex items-center gap-2">
          <div className="flex items-center p-1 bg-slate-900/90 border border-slate-800 rounded-lg">
            <button
              onClick={() => onStrategyChange('hardware-only')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                strategy === 'hardware-only'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Use my hardware only
            </button>
            <button
              onClick={() => onStrategyChange('overflow')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                strategy === 'overflow'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              My hardware first, cloud overflow
            </button>
            <button
              onClick={() => onStrategyChange('cloud-first')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                strategy === 'cloud-first'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Cloud first
            </button>
          </div>

          <button
            onClick={onConnectMachine}
            className="px-3 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span>Connect Machine</span>
          </button>
        </div>

        {/* Right Status Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {onPracticeSync && (
            <button
              onClick={onPracticeSync}
              disabled={isPracticeSyncing}
              title="Manual Practice Copy workspace sync (0.04 ms delta cleanup)"
              className="px-3 py-1 bg-emerald-950/70 text-emerald-300 border border-emerald-600/60 hover:bg-emerald-900/70 rounded-lg text-xs font-mono font-medium flex items-center gap-1.5 transition-all cursor-pointer shadow-sm disabled:opacity-50"
            >
              <RotateCcw className={`w-3.5 h-3.5 text-emerald-400 ${isPracticeSyncing ? 'animate-spin' : ''}`} />
              <span>{isPracticeSyncing ? 'Syncing...' : 'Sync Practice Copy'}</span>
              {typeof lastSyncLatencyUs === 'number' && !isPracticeSyncing && (
                <span className="hidden xl:inline px-1.5 py-0.2 rounded bg-emerald-900/90 text-[10px] text-emerald-300 font-bold border border-emerald-700/50">
                  {lastSyncLatencyUs.toFixed(1)} µs
                </span>
              )}
            </button>
          )}

          {onOpenAlerts && (
            <button
              onClick={onOpenAlerts}
              title="View Consequence Alerts"
              className={`px-2.5 py-1 text-xs font-mono font-medium rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer relative ${
                unreadAlertCount > 0
                  ? 'bg-rose-950/70 border-rose-700/80 text-rose-300 hover:bg-rose-900/80 shadow-sm shadow-rose-950/50'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Alerts</span>
              {unreadAlertCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white font-bold text-[10px] tabular-nums animate-pulse">
                  {unreadAlertCount}
                </span>
              )}
            </button>
          )}

          <button
            onClick={onToggleEstop}
            className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors flex items-center gap-1.5 cursor-pointer ${
              isEstopActive
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-rose-950/40 text-rose-300 border border-rose-800/50 hover:bg-rose-900/50'
            }`}
          >
            <Lock className="w-3 h-3" />
            <span className="hidden sm:inline">{isEstopActive ? 'RESUME RUNTIME' : 'ESTOP (KILLSWITCH)'}</span>
          </button>

          <button
            onClick={onToggleLiveMode}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors flex items-center gap-1.5 cursor-pointer ${
              isLiveMode
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'bg-slate-800/80 text-slate-300 border border-slate-700/60 hover:bg-slate-700/80'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${isLiveMode ? 'bg-emerald-300' : 'bg-amber-400'}`} />
            <span>{isLiveMode ? 'LIVE BASE' : 'SWITCH TO LIVE'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
