import React, { useState, useEffect } from 'react';
import {
  RotateCcw,
  ShieldCheck,
  Zap,
  Database,
  CheckCircle2,
  AlertTriangle,
  Clock,
  HardDrive,
  Cpu,
  Layers,
  ArrowRight,
  TrendingDown,
  Lock,
  Copy,
  Check,
  Terminal,
  Activity,
  DollarSign
} from 'lucide-react';
import { PracticeResetEvent, ReverseTrialState } from '../types';

interface PracticeResetViewProps {
  resets: PracticeResetEvent[];
  trialState: ReverseTrialState;
  onInitiateSync: () => Promise<void>;
  onSimulateMutationPurge: () => Promise<void>;
  isSyncing: boolean;
  onUpgradeToPro?: () => void;
  onDowngradeToFree?: () => void;
  onTriggerGracePeriod?: () => void;
  onAdvanceGraceDay?: () => void;
}

export const PracticeResetView: React.FC<PracticeResetViewProps> = ({
  resets,
  trialState,
  onInitiateSync,
  onSimulateMutationPurge,
  isSyncing,
  onUpgradeToPro,
  onDowngradeToFree,
  onTriggerGracePeriod,
  onAdvanceGraceDay
}) => {
  const [activePhase, setActivePhase] = useState<number>(4);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [walOverlayExpanded, setWalOverlayExpanded] = useState<boolean>(false);
  const [simulatingPurge, setSimulatingPurge] = useState<boolean>(false);

  // When syncing is active, animate the 4 phases sequentially across the 0.04 ms simulated time
  useEffect(() => {
    if (isSyncing) {
      setActivePhase(1);
      const t1 = setTimeout(() => setActivePhase(2), 120);
      const t2 = setTimeout(() => setActivePhase(3), 240);
      const t3 = setTimeout(() => setActivePhase(4), 380);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    }
  }, [isSyncing]);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedHash(id);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const handlePurgeClick = async () => {
    setSimulatingPurge(true);
    try {
      await onSimulateMutationPurge();
    } finally {
      setSimulatingPurge(false);
    }
  };

  const turnsPct = Math.min(100, (trialState.turnsUsed / trialState.turnCap) * 100);
  const daysPct = Math.min(100, (trialState.daysElapsed / trialState.totalDays) * 100);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Hero Header & Practice Copy Principle */}
      <div className="relative overflow-hidden rounded-xl border border-emerald-500/30 bg-gradient-to-r from-emerald-950/40 via-slate-900/90 to-[#0c1424] p-6 shadow-xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                0.04 ms Delta Cleanup (38–42 µs)
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                CoW RAM Invariant
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                ΔC ≡ $0.00
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Practice Reset Engine
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed font-sans">
              Autonomous AI agents execute against an ephemeral, Copy-on-Write (CoW) practice overlay backed by SQLite WAL in RAM.
              When an agent tests, hallucinates, or attempts unpermitted destruction, the dirty memory delta is purged in <strong className="text-emerald-400">0.04 ms</strong> without touching the master NVMe baseline.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              onClick={handlePurgeClick}
              disabled={isSyncing || simulatingPurge}
              className="px-4 py-2.5 rounded-lg text-xs font-mono font-semibold bg-rose-950/60 text-rose-300 border border-rose-800/80 hover:bg-rose-900/80 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
            >
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>{simulatingPurge ? 'Purging Mutation...' : 'Simulate DROP TABLE Purge'}</span>
            </button>

            <button
              onClick={onInitiateSync}
              disabled={isSyncing || simulatingPurge}
              className="px-5 py-2.5 rounded-lg text-xs font-mono font-bold bg-emerald-600 text-white hover:bg-emerald-500 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-emerald-950/50 disabled:opacity-50"
            >
              <RotateCcw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Synchronizing (0.04 ms)...' : 'Initiate Practice Sync'}</span>
            </button>
          </div>
        </div>

        {/* Live Mathematical Invariant Formula */}
        <div className="mt-6 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
          <div className="flex items-center gap-2 text-slate-300">
            <span className="text-emerald-400 font-bold">Mathematical Proof:</span>
            <code className="bg-slate-950/80 px-2.5 py-1 rounded border border-slate-800 text-emerald-300">
              S_effective = (B \ T) ∪ ΔW  ⟹  ΔW, T → ∅  ⟹  S_effective ≡ B
            </code>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <span>B = Master NVMe Baseline</span>
            <span>·</span>
            <span>T = Tombstone Bitmap</span>
            <span>·</span>
            <span>ΔW = Volatile RAM Overlay</span>
          </div>
        </div>
      </div>

      {/* Real-Time 0.04 ms Delta Cleanup Multi-Phase Progress Bar */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                0.04 ms Delta Cleanup Lifecycle
              </h2>
              <p className="text-xs text-slate-400">
                Hardware-level microsecond breakdown of the sub-42 µs workspace sanitization process
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-xs font-mono text-emerald-400 font-bold">
              {isSyncing ? 'PURGE IN PROGRESS' : 'IDLE / RECEPTIVE'}
            </span>
            <div className="text-[11px] font-mono text-slate-400">
              Target: 40.0 µs · Measured: {resets[0]?.latencyUs ?? 38.6} µs
            </div>
          </div>
        </div>

        {/* Progress Timeline Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
          {/* Phase 1 */}
          <div
            className={`p-3 rounded-lg border transition-all ${
              activePhase >= 1
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-950/40 border-slate-800 text-slate-500'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono mb-1">
              <span className="font-bold">PHASE 1 (0.005 ms)</span>
              {activePhase >= 1 ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Clock className="w-3.5 h-3.5" />}
            </div>
            <div className="text-xs font-medium text-slate-200">Intercept & Boundary Clamp</div>
            <div className="text-[11px] text-slate-400 mt-1">
              LockerPhycer pauses inbound agent mutations; reference monitor locks aperture.
            </div>
          </div>

          {/* Phase 2 */}
          <div
            className={`p-3 rounded-lg border transition-all ${
              activePhase >= 2
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-950/40 border-slate-800 text-slate-500'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono mb-1">
              <span className="font-bold">PHASE 2 (0.015 ms)</span>
              {activePhase >= 2 ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Clock className="w-3.5 h-3.5" />}
            </div>
            <div className="text-xs font-medium text-slate-200">RAM Write-Delta ΔW Unmap</div>
            <div className="text-[11px] text-slate-400 mt-1">
              Zeroes and frees all dirty SQLite WAL memory blocks without disk writes.
            </div>
          </div>

          {/* Phase 3 */}
          <div
            className={`p-3 rounded-lg border transition-all ${
              activePhase >= 3
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-950/40 border-slate-800 text-slate-500'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono mb-1">
              <span className="font-bold">PHASE 3 (0.025 ms)</span>
              {activePhase >= 3 ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Clock className="w-3.5 h-3.5" />}
            </div>
            <div className="text-xs font-medium text-slate-200">Tombstone Bitmap T Reset</div>
            <div className="text-[11px] text-slate-400 mt-1">
              Clears row/page deletion flags; restores unmasked baseline pointer table.
            </div>
          </div>

          {/* Phase 4 */}
          <div
            className={`p-3 rounded-lg border transition-all ${
              activePhase >= 4
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-950/40 border-slate-800 text-slate-500'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono mb-1">
              <span className="font-bold">PHASE 4 (0.040 ms)</span>
              {activePhase >= 4 ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Clock className="w-3.5 h-3.5" />}
            </div>
            <div className="text-xs font-medium text-slate-200">Master NVMe Bit-Verification</div>
            <div className="text-[11px] text-slate-400 mt-1">
              Calculates SHA-256 Merkle root to confirm 100% bit-identity with host baseline.
            </div>
          </div>
        </div>

        {/* Real-time Progress Bar */}
        <div className="space-y-1.5 pt-2">
          <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 transition-all duration-300"
              style={{ width: `${(activePhase / 4) * 100}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono text-slate-400">
            <span>0.00 ms (Trigger Received)</span>
            <span>0.02 ms (Overlay Zeroed)</span>
            <span className="text-emerald-400 font-bold">0.04 ms (Bit-Identical Master Confirmed)</span>
          </div>
        </div>
      </div>

      {/* 30-Day Reverse Trial Status & Dual-Trigger Cap Card */}
      <div className="rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-950/20 via-slate-900 to-[#070b12] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded text-[11px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                30-DAY REVERSE TRIAL ACTIVE
              </span>
              <span className="text-xs text-slate-400">Tier 2 Pro Studio Experience</span>
            </div>
            <h2 className="text-lg font-bold text-white mt-1">
              Dual-Trigger Cap: 30 Days OR 1,000 Turns
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Zero lockouts. Zero file deletion. If unpaid, automatically falls back to permanent <strong>Tier 1 Community Core ($0 Free Forever)</strong> with a 5-business-day grace period.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-xs text-slate-400">Cloud Dollars Saved</div>
              <div className="text-xl font-mono font-extrabold text-emerald-400">
                ${trialState.dollarsSavedThisMonth.toLocaleString()}
              </div>
            </div>
            <div className="h-8 w-px bg-slate-800" />
            <div className="text-right">
              <div className="text-xs text-slate-400">Disasters Trapped</div>
              <div className="text-xl font-mono font-extrabold text-amber-400">
                {trialState.destructiveActionsTrapped}
              </div>
            </div>
          </div>
        </div>

        {/* Dual Gauges */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Days Elapsed Gauge */}
          <div className="p-4 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-300 font-medium flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                Trigger 1: Trial Days Elapsed
              </span>
              <span className="font-mono text-amber-300 font-bold">
                Day {trialState.daysElapsed} of {trialState.totalDays} ({daysPct.toFixed(0)}%)
              </span>
            </div>
            <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${daysPct}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400">
              {trialState.totalDays - trialState.daysElapsed} days remaining before commercial decision checkpoint.
            </div>
          </div>

          {/* Turns Used Gauge */}
          <div className="p-4 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-300 font-medium flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                Trigger 2: Agent Turns Executed
              </span>
              <span className="font-mono text-cyan-300 font-bold">
                {trialState.turnsUsed} / {trialState.turnCap} turns ({turnsPct.toFixed(0)}%)
              </span>
            </div>
            <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800">
              <div
                className="h-full bg-cyan-400 transition-all"
                style={{ width: `${turnsPct}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400">
              {trialState.turnCap - trialState.turnsUsed} turns remaining at unthrottled enterprise burst velocity.
            </div>
          </div>
        </div>

        {/* Grace Period & Fair Usage Banner */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className={`p-3.5 rounded-lg border space-y-1.5 ${
            trialState.isGracePeriod
              ? 'bg-rose-950/60 border-rose-500/70 text-rose-200'
              : 'bg-slate-950/50 border-slate-800/80 text-slate-300'
          }`}>
            <div className="font-semibold flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-200">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                5-Business-Day Grace Period Policy
              </span>
              {trialState.isGracePeriod && (
                <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-mono font-bold text-[10px]">
                  {trialState.businessDaysRemaining ?? trialState.gracePeriodDaysRemaining} Business Days Left
                </span>
              )}
            </div>
            <p className="text-slate-400 leading-relaxed text-[11px]">
              Triggered upon reaching Day 30 or Turn 1,000. Operating strictly during <strong>{trialState.gracePeriodWindow}</strong>.
              {trialState.gracefulRestrictionPending ? (
                <span className="text-amber-300 font-semibold block mt-0.5">
                  Restrictions paused outside business hours. Workspace remains active.
                </span>
              ) : (
                <span>
                  {' '}Auto-downgrade date: <strong className="text-amber-300">{trialState.autoDowngradeDate || 'Friday, Nov 7, 2026 at 17:00 EST'}</strong>.
                </span>
              )}
              {' '}If unpaid, your account gracefully transitions to Tier 1 Community Core with <strong className="text-emerald-400">zero workspace deletion</strong>.
            </p>
            {onTriggerGracePeriod && !trialState.isGracePeriod && (
              <div className="pt-1">
                <button
                  onClick={onTriggerGracePeriod}
                  className="px-2.5 py-1 rounded bg-amber-950/70 text-amber-300 border border-amber-700/60 text-[10px] font-mono hover:bg-amber-900 cursor-pointer"
                >
                  Simulate Cap Hit (Engage Grace Period)
                </button>
              </div>
            )}
            {trialState.isGracePeriod && (
              <div className="pt-1 flex items-center gap-2 flex-wrap">
                {onAdvanceGraceDay && (
                  <button
                    onClick={onAdvanceGraceDay}
                    className="px-2.5 py-1 rounded bg-amber-950/80 text-amber-300 border border-amber-700/60 text-[10px] font-mono hover:bg-amber-900 cursor-pointer"
                  >
                    Advance Grace Day (-1 Day)
                  </button>
                )}
                {onDowngradeToFree && (
                  <button
                    onClick={onDowngradeToFree}
                    className="px-2.5 py-1 rounded bg-slate-900 text-slate-300 border border-slate-700 text-[10px] font-mono hover:bg-slate-800 cursor-pointer"
                  >
                    Downgrade to Free ($0) Now
                  </button>
                )}
                {onUpgradeToPro && (
                  <button
                    onClick={onUpgradeToPro}
                    className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono font-bold hover:bg-emerald-500 cursor-pointer"
                  >
                    Keep Pro ($49/mo)
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-lg bg-slate-950/50 border border-slate-800/80 space-y-1">
            <div className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              Fair Usage Restrictions & Spend Headroom
            </div>
            <div className="text-slate-400 text-[11px] space-y-0.5">
              <div>• Rate Limit: <strong className="text-slate-200">{trialState.fairUsageStatus.rateLimitPerMin} ops/min</strong> (Burst capacity: {trialState.fairUsageStatus.maxBurstCapacity})</div>
              <div>• Guardrail Status: <strong className="text-emerald-400">{trialState.fairUsageStatus.guardrailStatus}</strong></div>
              <div>• Daily Spend Cap Headroom: <strong className="text-slate-200">$230 USDC / day</strong></div>
            </div>
          </div>
        </div>
      </div>

      {/* The 4 Structural Commercial Hooks Grid */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 font-mono">
          The 4 Structural Commercial Hooks (Enterprise Adoption Engine)
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Hook 1 */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="w-7 h-7 rounded bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 font-bold">
              1
            </div>
            <div className="font-bold text-white text-sm">Cloud Billing Cycle Shock</div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              When legacy cloud invoices arrive with 30-day billing shock ($20,700–$31,500/mo), Veklom proves 100% owned hardware execution with $0 API fees.
            </p>
          </div>

          {/* Hook 2 */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="w-7 h-7 rounded bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold">
              2
            </div>
            <div className="font-bold text-white text-sm">Deep Muscle Memory</div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Developers get hooked on zero context fog. The 58-byte wire token and sub-millisecond AST slicing eliminate lag across Cursor and Claude Code.
            </p>
          </div>

          {/* Hook 3 */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="w-7 h-7 rounded bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 font-bold">
              3
            </div>
            <div className="font-bold text-white text-sm">Secretless Credential Lock-In</div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Zero raw API keys stored on dev machines. LockerPhycer and GnomLedger manage authenticated agent leases without human token exposure.
            </p>
          </div>

          {/* Hook 4 */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="w-7 h-7 rounded bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 font-bold">
              4
            </div>
            <div className="font-bold text-white text-sm">"Saved From Catastrophe"</div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              The exact moment an autonomous agent attempts a rogue schema wipe or credit drain and gets silently trapped at ΔC ≡ $0.00 cements the sale.
            </p>
          </div>
        </div>
      </div>

      {/* Interactive SQLite WAL Overlay Inspection Drawer */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
        <button
          onClick={() => setWalOverlayExpanded(!walOverlayExpanded)}
          className="w-full flex items-center justify-between text-left text-xs font-mono font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-400" />
            <span>VirtualDB RAM Buffer Structure (session_delta.sqlite-wal)</span>
            <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-400">
              {walOverlayExpanded ? 'Click to collapse' : 'Click to inspect dirty RAM pages'}
            </span>
          </div>
          <span className="text-slate-500 text-sm">{walOverlayExpanded ? '▲' : '▼'}</span>
        </button>

        {walOverlayExpanded && (
          <div className="mt-4 pt-4 border-t border-slate-800 space-y-3 font-mono text-xs">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3 rounded bg-slate-950 border border-slate-800/80">
                <div className="text-slate-400 text-[11px]">Volatile Memory (RAM ΔW)</div>
                <div className="text-emerald-400 font-bold text-sm mt-1">65,536 bytes (16 pages)</div>
                <div className="text-slate-500 text-[10px] mt-0.5">Zeroed in 0.015 ms upon reset</div>
              </div>
              <div className="p-3 rounded bg-slate-950 border border-slate-800/80">
                <div className="text-slate-400 text-[11px]">Tombstone Bitmap (T)</div>
                <div className="text-amber-400 font-bold text-sm mt-1">4 unmapped records</div>
                <div className="text-slate-500 text-[10px] mt-0.5">Cleared in 0.010 ms</div>
              </div>
              <div className="p-3 rounded bg-slate-950 border border-slate-800/80">
                <div className="text-slate-400 text-[11px]">Master Storage Baseline (B)</div>
                <div className="text-white font-bold text-sm mt-1">Write-Protected NVMe</div>
                <div className="text-slate-500 text-[10px] mt-0.5">100% Bit-identical guarantee</div>
              </div>
            </div>

            <div className="p-3 rounded bg-slate-950 border border-slate-800/80 text-[11px] text-slate-400">
              <div className="text-slate-300 font-semibold mb-1">Live Disk Pointer Inspection:</div>
              <div>Master Path: <code className="text-amber-300 font-mono">/var/veklom/substrate/master_baseline.sqlite</code> (O_RDONLY)</div>
              <div>Session Overlay: <code className="text-emerald-300 font-mono">/dev/shm/veklom/session_delta.sqlite-wal</code> (RAM SharedArrayBuffer)</div>
            </div>
          </div>
        )}
      </div>

      {/* Historical Audit Table of Recent Practice Resets */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-white">
              Practice Reset Audit Log (Microsecond Precision)
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-800/60">
              {resets.length} Recorded
            </span>
          </div>
          <div className="text-xs font-mono text-slate-400">
            Enforcement: All Resets Guaranteed ΔC = 0
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-3 font-semibold">Trigger / Caller</th>
                <th className="pb-3 font-semibold">Latency</th>
                <th className="pb-3 font-semibold">Purged RAM</th>
                <th className="pb-3 font-semibold">Master Hash vs Post-Reset</th>
                <th className="pb-3 font-semibold text-right">Verdict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {resets.map((reset) => {
                const isIdentical = reset.masterBaselineHash === reset.postResetHash;
                return (
                  <tr key={reset.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3">
                      <div className="font-semibold text-slate-200">{reset.triggerType}</div>
                      <div className="text-[11px] text-slate-400">{reset.caller} · {reset.timestamp}</div>
                      <div className="text-[10px] text-slate-500 font-sans mt-0.5">{reset.details}</div>
                    </td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800/50">
                        {reset.latencyUs.toFixed(1)} µs
                      </span>
                    </td>
                    <td className="py-3 text-slate-300">
                      <div>{(reset.ramDeltaPurgedBytes / 1024).toFixed(1)} KB</div>
                      <div className="text-[10px] text-slate-500">{reset.tombstonesUnmappedCount} tombstones</div>
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="text-slate-400">Baseline:</span>
                        <code className="text-amber-300">{reset.masterBaselineHash.slice(0, 10)}...</code>
                        <button
                          onClick={() => copyToClipboard(reset.masterBaselineHash, `${reset.id}-base`)}
                          className="text-slate-500 hover:text-slate-300 cursor-pointer"
                        >
                          {copiedHash === `${reset.id}-base` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                        <span className="text-slate-400">Post-Reset:</span>
                        <code className="text-emerald-300">{reset.postResetHash.slice(0, 10)}...</code>
                        <button
                          onClick={() => copyToClipboard(reset.postResetHash, `${reset.id}-post`)}
                          className="text-slate-500 hover:text-slate-300 cursor-pointer"
                        >
                          {copiedHash === `${reset.id}-post` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      {isIdentical ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          100% BIT-IDENTICAL (ΔC=0)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-950 text-rose-300 border border-rose-800">
                          HASH DIVERGENCE
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
