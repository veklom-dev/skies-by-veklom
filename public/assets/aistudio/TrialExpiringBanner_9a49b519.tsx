import React from 'react';
import {
  AlertTriangle,
  Clock,
  ShieldAlert,
  ShieldCheck,
  ArrowRight,
  RotateCcw,
  X,
  Zap,
  Lock,
  ChevronRight
} from 'lucide-react';
import { ReverseTrialState } from '../types';

interface TrialExpiringBannerProps {
  trialState: ReverseTrialState;
  onUpgradeToPro: () => void;
  onDowngradeToFree: () => void;
  onAdvanceGraceDay: () => void;
  onDismiss: () => void;
  onNavigateToPracticeReset?: () => void;
}

export const TrialExpiringBanner: React.FC<TrialExpiringBannerProps> = ({
  trialState,
  onUpgradeToPro,
  onDowngradeToFree,
  onAdvanceGraceDay,
  onDismiss,
  onNavigateToPracticeReset
}) => {
  if (!trialState.isGracePeriodActive || !trialState.isExpiringBannerVisible) {
    return null;
  }

  const triggerLabel =
    trialState.gracePeriodTriggerReason === 'TURNS_EXCEEDED'
      ? '1,000 Agent Turns Cap Reached'
      : trialState.gracePeriodTriggerReason === 'DAYS_EXCEEDED'
      ? '30-Day Calendar Trial Completed'
      : '30 Days OR 1,000 Turns Cap Hit';

  return (
    <aside
      aria-label="Trial Expiring Notice"
      className="bg-gradient-to-r from-amber-950/90 via-[#1a1208] to-rose-950/80 border-b border-amber-500/50 text-slate-100 px-4 py-3 relative z-30 shadow-xl animate-in slide-in-from-top-2 duration-300"
    >
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left Warning & Reason Description */}
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4 text-amber-300 animate-pulse" />
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/40">
                TRIAL EXPIRING · 5-BUSINESS-DAY GRACE PERIOD
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                {trialState.businessDaysRemaining ?? trialState.gracePeriodDaysRemaining} of 5 Business Days Remaining
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono border flex items-center gap-1.5 ${
                trialState.isWithinBusinessHours
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                  : 'bg-amber-950/80 text-amber-300 border-amber-800/80'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${trialState.isWithinBusinessHours ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
                <span>{trialState.isWithinBusinessHours ? 'In Hours (Mon-Fri 09:00–17:00)' : 'Outside Hours · Restrictions Paused'}</span>
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Trigger: <strong className="text-amber-200">{triggerLabel}</strong>
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed max-w-3xl font-sans">
              <strong className="text-white">Zero Workspace Deletion Guarantee:</strong> Operating under business hours window (<strong>{trialState.gracePeriodWindow}</strong>).
              {trialState.gracefulRestrictionPending ? (
                <span className="text-amber-300 font-semibold ml-1">
                  [Restrictions Paused]: Grace period elapsed outside business hours. Downgrades are strictly restricted to Mon-Fri 09:00-17:00.
                </span>
              ) : (
                <span>
                  {' '}If unpaid, your account will automatically downgrade to <strong className="text-amber-300">Tier 1 Community Core ($0 Free Forever)</strong> on {trialState.downgradeScheduledDate || 'Friday 17:00'}.
                </span>
              )}
              {' '}All your local code, SQLite databases, and VirtualDB rollbacks remain 100% intact on host silicon.
            </p>

            <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono pt-0.5">
              <span className="text-amber-300 flex items-center gap-1">
                <Lock className="w-3 h-3 text-amber-400" />
                Features entering freeze upon downgrade: Shared cloud compaction proxies, 4D Replay debugger, team spend sync.
              </span>
            </div>
          </div>
        </div>

        {/* Right CTA Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-end lg:self-center">
          {/* Upgrade to Pro */}
          <button
            onClick={onUpgradeToPro}
            className="px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-md shadow-emerald-950/60 flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Keep Pro ($49/mo)</span>
          </button>

          {/* Downgrade to Free */}
          <button
            onClick={onDowngradeToFree}
            className="px-3 py-1.5 rounded-lg text-xs font-mono font-medium bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-700/80 transition-all flex items-center gap-1.5 cursor-pointer"
            title="Immediately downgrade to Tier 1 Community Core without waiting for grace period end"
          >
            <span>Downgrade to Free ($0)</span>
          </button>

          {/* Simulate Next Day (Testing Tool) */}
          <button
            onClick={onAdvanceGraceDay}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-mono text-amber-300/90 bg-amber-950/50 hover:bg-amber-900/60 border border-amber-800/60 transition-all flex items-center gap-1 cursor-pointer"
            title="Advance grace period by 1 business day to test countdown and auto-downgrade"
          >
            <Clock className="w-3 h-3 text-amber-400" />
            <span>-1 Day</span>
          </button>

          {onNavigateToPracticeReset && (
            <button
              onClick={onNavigateToPracticeReset}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-mono text-slate-400 hover:text-slate-200 bg-slate-900 border border-slate-800 transition-all flex items-center gap-1 cursor-pointer"
              title="Inspect 0.04 ms Practice Reset & Trial Telemetry"
            >
              <span>Audit</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          )}

          {/* Dismiss Banner */}
          <button
            onClick={onDismiss}
            aria-label="Dismiss banner"
            className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors cursor-pointer"
            title="Hide banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
