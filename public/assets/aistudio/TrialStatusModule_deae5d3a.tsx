import React, { useState } from 'react';
import {
  Clock,
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  Calendar,
  Lock,
  ArrowRight,
  TrendingUp,
  Zap,
  Info,
  ChevronRight
} from 'lucide-react';
import { ReverseTrialState } from '../types';
import { getBusinessHoursDiagnostics } from '../utils/calendarCheck';

interface TrialStatusModuleProps {
  trialState?: ReverseTrialState;
  onUpgradeToPro?: () => void;
  onDowngradeToFree?: () => void;
  onTriggerGracePeriod?: () => void;
  onAdvanceGraceDay?: () => void;
  onToggleBusinessHoursSimulation?: () => void;
  onNavigateToPracticeReset?: () => void;
}

export const TrialStatusModule: React.FC<TrialStatusModuleProps> = ({
  trialState,
  onUpgradeToPro,
  onDowngradeToFree,
  onTriggerGracePeriod,
  onAdvanceGraceDay,
  onToggleBusinessHoursSimulation,
  onNavigateToPracticeReset
}) => {
  const isGraceActive = trialState?.isGracePeriod ?? false;
  const businessDaysRemaining = trialState?.businessDaysRemaining ?? trialState?.gracePeriodDaysRemaining ?? 5;
  const daysRemaining = businessDaysRemaining;
  const isWithinBusinessHours = trialState?.isWithinBusinessHours ?? true;
  const isRestrictionPending = trialState?.gracefulRestrictionPending ?? false;
  const autoDowngradeDate = trialState?.autoDowngradeDate || 'Friday, Nov 7, 2026 at 17:00 EST';
  const turnsUsed = trialState?.turnsUsed ?? 244;
  const turnCap = trialState?.turnCap ?? 1000;
  const daysElapsed = trialState?.daysElapsed ?? 7;
  const totalDays = trialState?.totalDays ?? 30;

  const diagnostics = getBusinessHoursDiagnostics(
    new Date(),
    trialState?.simulatedBusinessHoursOverride
  );

  // Local state for interactive business-hour granular testing
  const [hourOffset, setHourOffset] = useState<number>(0);

  // Total standard business hours in 5 business days: 5 days * 8 hours/day (09:00 - 17:00) = 40 hours
  const totalBusinessHours = 40;
  const remainingHoursRaw = isGraceActive
    ? Math.max(0, businessDaysRemaining * 8 - hourOffset)
    : 40;
  const remainingBusinessHours = Math.min(totalBusinessHours, Math.max(0, remainingHoursRaw));
  const elapsedBusinessHours = totalBusinessHours - remainingBusinessHours;
  const progressPercent = Math.min(100, Math.round((elapsedBusinessHours / totalBusinessHours) * 100));

  // 5 Business Days Timeline Configuration
  const businessDays = [
    { dayNumber: 1, name: 'Monday', hours: '09:00 - 17:00', label: 'Day 1: Cap Engaged', hoursRange: '0 - 8h' },
    { dayNumber: 2, name: 'Tuesday', hours: '09:00 - 17:00', label: 'Day 2: Early Review', hoursRange: '8 - 16h' },
    { dayNumber: 3, name: 'Wednesday', hours: '09:00 - 17:00', label: 'Day 3: Mid-Grace Check', hoursRange: '16 - 24h' },
    { dayNumber: 4, name: 'Thursday', hours: '09:00 - 17:00', label: 'Day 4: Final 24h Alert', hoursRange: '24 - 32h' },
    { dayNumber: 5, name: 'Friday', hours: '09:00 - 17:00', label: 'Day 5: Auto-Downgrade', hoursRange: '32 - 40h' }
  ];

  const handleAdvanceHours = (hours: number) => {
    if (remainingBusinessHours - hours <= 0) {
      if (onAdvanceGraceDay) {
        onAdvanceGraceDay();
      } else if (onDowngradeToFree) {
        onDowngradeToFree();
      }
    } else {
      setHourOffset((prev) => prev + hours);
    }
  };

  return (
    <div className={`rounded-2xl border transition-all p-5 shadow-xl relative overflow-hidden ${
      isGraceActive
        ? 'bg-gradient-to-br from-rose-950/40 via-slate-900/90 to-amber-950/30 border-rose-500/50'
        : 'bg-gradient-to-br from-slate-900/80 via-[#0d1424] to-slate-900/80 border-slate-800'
    }`}>
      {/* Background glow accent */}
      <div className={`absolute top-0 right-0 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
        isGraceActive ? 'bg-rose-500/10' : 'bg-emerald-500/5'
      }`} />

      {/* Header Bar */}
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
            isGraceActive
              ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
              : 'bg-amber-500/20 border-amber-500/40 text-amber-400'
          }`}>
            <Clock className={`w-5 h-5 ${isGraceActive ? 'animate-pulse text-rose-400' : 'text-amber-400'}`} />
          </div>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`px-2.5 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider ${
                isGraceActive
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}>
                {isGraceActive ? '5-BUSINESS-DAY GRACE PERIOD ACTIVE' : '30-DAY REVERSE TRIAL STANDBY'}
              </span>

              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-900 text-slate-300 border border-slate-700">
                {isGraceActive
                  ? `${remainingBusinessHours} Business Hours Left (${businessDaysRemaining} Business Days)`
                  : `Day ${daysElapsed} of ${totalDays} · ${turnsUsed} / ${turnCap} Turns`}
              </span>

              <span className={`px-2 py-0.5 rounded text-[10px] font-mono border flex items-center gap-1.5 ${
                isWithinBusinessHours
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                  : 'bg-amber-950/80 text-amber-300 border-amber-800/80'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isWithinBusinessHours ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
                <span>{isWithinBusinessHours ? 'Mon-Fri 09:00–17:00 (In Hours)' : 'Outside Business Hours · Restrictions Paused'}</span>
              </span>
            </div>

            <h3 className="text-lg font-bold text-white tracking-tight mt-1 flex items-center gap-2">
              <span>Trial Status & Auto-Downgrade Timeline</span>
              {isGraceActive && (
                <span className="text-xs font-mono font-normal text-rose-300">
                  (Auto-Downgrade: {autoDowngradeDate})
                </span>
              )}
            </h3>
          </div>
        </div>

        {/* Action Controls Cluster */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onToggleBusinessHoursSimulation && (
            <button
              onClick={onToggleBusinessHoursSimulation}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono border transition-all cursor-pointer ${
                trialState?.simulatedBusinessHoursOverride === true
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/80'
                  : trialState?.simulatedBusinessHoursOverride === false
                  ? 'bg-amber-950/80 text-amber-300 border-amber-700/80'
                  : 'bg-slate-900 text-slate-400 border-slate-700'
              }`}
              title="Click to toggle: Live Clock -> Force In-Hours -> Force Outside-Hours"
            >
              Clock: {trialState?.simulatedBusinessHoursOverride === true
                ? 'Sim: In-Hours (Mon-Fri)'
                : trialState?.simulatedBusinessHoursOverride === false
                ? 'Sim: Outside Hours (Paused)'
                : 'Live System Clock'}
            </button>
          )}

          {isGraceActive ? (
            <>
              {onUpgradeToPro && (
                <button
                  onClick={onUpgradeToPro}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-md shadow-emerald-950/60 flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Keep Pro ($49/mo)</span>
                </button>
              )}
              {onDowngradeToFree && (
                <button
                  onClick={onDowngradeToFree}
                  className="px-3 py-1.5 rounded-lg text-xs font-mono font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition-all cursor-pointer"
                >
                  <span>Downgrade to Free ($0) Now</span>
                </button>
              )}
              <button
                onClick={() => handleAdvanceHours(4)}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-mono text-amber-300 bg-amber-950/60 hover:bg-amber-900/60 border border-amber-800/60 transition-all cursor-pointer"
                title="Advance simulation by 4 business hours"
              >
                -4 Hours
              </button>
              {onAdvanceGraceDay && (
                <button
                  onClick={onAdvanceGraceDay}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-mono text-amber-300 bg-amber-950/60 hover:bg-amber-900/60 border border-amber-800/60 transition-all cursor-pointer"
                  title="Advance simulation by 1 business day (8 hours)"
                >
                  -1 Day
                </button>
              )}
            </>
          ) : (
            <>
              {onTriggerGracePeriod && (
                <button
                  onClick={onTriggerGracePeriod}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-950/70 hover:bg-amber-900 text-amber-300 border border-amber-700/60 text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Simulate hitting 1,000-turn cap to activate grace period"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  <span>Simulate 1,000 Turns Cap</span>
                </button>
              )}
              {onNavigateToPracticeReset && (
                <button
                  onClick={onNavigateToPracticeReset}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-mono flex items-center gap-1 transition-all cursor-pointer"
                >
                  <span>Practice Reset</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Outside Business Hours Grace Restriction Deferral Banner */}
      {isRestrictionPending && (
        <div className="relative z-10 p-3.5 my-3 bg-gradient-to-r from-amber-950/80 via-slate-900 to-amber-950/60 border border-amber-500/60 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono animate-in fade-in duration-300">
          <div className="flex items-center gap-2.5 text-amber-300">
            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <strong className="text-white block font-sans text-xs">Grace Period Elapsed · Restriction Suspended (Zero Downtime)</strong>
              <span className="text-[11px] text-amber-200/90 font-sans">
                Sovereign rule enforced: Workspaces can ONLY be restricted between Mon-Fri 09:00-17:00. Your Tier 2 Pro features remain 100% active.
              </span>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded bg-amber-900/60 text-amber-200 border border-amber-700/80 text-[10px] shrink-0 font-bold self-start sm:self-auto">
            NEXT WINDOW: {diagnostics.nextWindowText}
          </span>
        </div>
      )}

      {/* Remaining Business Hours Progress Bar Section */}
      <div className="pt-4 space-y-2">
        <div className="flex items-center justify-between text-xs font-mono">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Timeline Progress:</span>
            <span className="text-white font-bold">
              {isGraceActive
                ? `${elapsedBusinessHours} of ${totalBusinessHours} Business Hours Elapsed (${progressPercent}%)`
                : 'Standby: Full 40 Business Hours Available Upon Cap Trigger'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-slate-400">Remaining to Auto-Downgrade:</span>
            <span className={`font-bold tabular-nums text-sm ${
              remainingBusinessHours <= 8
                ? 'text-rose-400 animate-pulse'
                : remainingBusinessHours <= 20
                ? 'text-amber-400'
                : 'text-emerald-400'
            }`}>
              {remainingBusinessHours}h 00m
            </span>
          </div>
        </div>

        {/* Dual-Color High-Resolution Progress Bar */}
        <div className="h-3 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800 relative">
          <div
            className={`h-full transition-all duration-500 rounded-full ${
              isGraceActive
                ? 'bg-gradient-to-r from-amber-500 via-rose-500 to-rose-600'
                : 'bg-emerald-500/40'
            }`}
            style={{ width: isGraceActive ? `${progressPercent}%` : '15%' }}
          />
        </div>

        <div className="flex justify-between text-[10px] font-mono text-slate-400">
          <span>0h (Cap Triggered)</span>
          <span>16h (Tuesday 17:00)</span>
          <span>24h (Wednesday 17:00)</span>
          <span>32h (Thursday 17:00)</span>
          <span className="text-amber-300 font-bold">40h (Auto-Downgrade: Friday 17:00)</span>
        </div>
      </div>

      {/* Visual Timeline of the 5 Business Days */}
      <div className="pt-5 space-y-2.5">
        <div className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-cyan-400" />
            <span>5-Business-Day Grace Timeline Breakdown (Mon–Fri 09:00–17:00)</span>
          </span>
          <span className="text-[11px] text-slate-400 font-normal">8 hours / business day</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {businessDays.map((bDay) => {
            // Determine if day has elapsed based on remaining days
            const dayThresholdHours = bDay.dayNumber * 8;
            const isCompleted = isGraceActive && elapsedBusinessHours >= dayThresholdHours;
            const isCurrent =
              isGraceActive &&
              elapsedBusinessHours < dayThresholdHours &&
              elapsedBusinessHours >= (bDay.dayNumber - 1) * 8;
            const isPending = !isGraceActive || elapsedBusinessHours < (bDay.dayNumber - 1) * 8;

            return (
              <div
                key={bDay.dayNumber}
                className={`p-3 rounded-xl border text-xs transition-all relative ${
                  isCurrent
                    ? 'bg-amber-950/40 border-amber-500 text-amber-200 shadow-lg shadow-amber-500/10'
                    : isCompleted
                    ? 'bg-slate-950/70 border-slate-800 text-slate-400'
                    : 'bg-slate-900/50 border-slate-800/80 text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                  <span className="font-bold text-white">{bDay.name}</span>
                  {isCompleted ? (
                    <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 text-[9px]">ELAPSED</span>
                  ) : isCurrent ? (
                    <span className="px-1.5 py-0.2 rounded bg-amber-500/30 text-amber-300 border border-amber-500/50 font-bold text-[9px] animate-pulse">
                      ACTIVE NOW
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.2 rounded bg-slate-900 text-slate-400 text-[9px]">PENDING</span>
                  )}
                </div>

                <div className="font-semibold text-slate-200 text-xs">{bDay.label}</div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">{bDay.hours} ({bDay.hoursRange})</div>

                {bDay.dayNumber === 5 && (
                  <div className="mt-2 pt-1.5 border-t border-slate-800/80 text-[10px] text-emerald-400 font-mono flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span>Auto-Downgrade Checkpoint</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Feature Freeze vs. Zero Data Deletion Policy Reassurance */}
      <div className="mt-5 pt-4 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-sans">
        <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1">
          <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Zero Workspace Deletion Guarantee (Permanent Free Tier)</span>
          </div>
          <p className="text-slate-400 leading-relaxed text-[11px]">
            When auto-downgrade occurs, you fall gracefully into <strong>Tier 1 Community Core ($0 Free Forever)</strong>.
            Your local CLI runner, SQLite database files, Git branches, and VirtualDB 0.04 ms rollbacks remain <strong>100% intact on your host silicon</strong>.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1">
          <div className="font-semibold text-amber-300 flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-amber-400" />
            <span>Features Frozen Upon Auto-Downgrade</span>
          </div>
          <p className="text-slate-400 leading-relaxed text-[11px]">
            Shared secretless cloud proxies (Claude Code, OpenAI, Cursor), 4D microsecond replay DVR, multi-agent swarm coordination, and team spend sync will enter freeze until upgraded to Pro ($49/mo).
          </p>
        </div>
      </div>
    </div>
  );
};
