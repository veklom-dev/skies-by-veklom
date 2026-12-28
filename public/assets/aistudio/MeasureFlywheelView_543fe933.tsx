import React, { useState, useMemo } from 'react';
import {
  Activity,
  ShieldCheck,
  TrendingUp,
  Clock,
  Zap,
  Info,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { CreditCapsule } from '../types';
import {
  calculateAsymptoticCredits,
  computeInvariantDigest
} from '../utils/consequenceEngine';

interface MeasureFlywheelViewProps {
  creditCapsule: CreditCapsule;
  onUpdateCapsule: (updated: CreditCapsule) => void;
}

export const MeasureFlywheelView: React.FC<MeasureFlywheelViewProps> = ({
  creditCapsule,
  onUpdateCapsule
}) => {
  const [activeMinutesInput, setActiveMinutesInput] = useState<number>(creditCapsule.activeMinutes);
  const [isIdleToggle, setIsIdleToggle] = useState<boolean>(false);
  const [truthBadge, setTruthBadge] = useState<'VERIFIED_LIVE' | 'DEMO' | 'CONFIGURED'>(creditCapsule.truthLabel);

  const simulation = useMemo(() => {
    return calculateAsymptoticCredits(
      creditCapsule.baseCredits,
      creditCapsule.maxCapacity,
      creditCapsule.saturationRate,
      activeMinutesInput,
      isIdleToggle
    );
  }, [creditCapsule.baseCredits, creditCapsule.maxCapacity, creditCapsule.saturationRate, activeMinutesInput, isIdleToggle]);

  const activeInvariantDigest = useMemo(() => {
    return computeInvariantDigest(
      creditCapsule.accountId,
      creditCapsule.baseCredits,
      simulation.capacity,
      creditCapsule.sequenceCounter + 1,
      1729910000 + activeMinutesInput * 60
    );
  }, [creditCapsule.accountId, creditCapsule.baseCredits, simulation.capacity, creditCapsule.sequenceCounter, activeMinutesInput]);

  const handleCommitSimulation = () => {
    onUpdateCapsule({
      ...creditCapsule,
      activeCapacity: simulation.capacity,
      activeMinutes: activeMinutesInput,
      stateDigest: activeInvariantDigest,
      sequenceCounter: creditCapsule.sequenceCounter + 1,
      truthLabel: truthBadge
    });
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
          <Activity className="w-4 h-4" />
          <span>MATHEMATICAL VELOCITY · ASYMPTOTIC CREDIT REGENERATION</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white mt-1">
          Credit Regeneration Flywheel
        </h1>
        <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
          Static spending limits protect treasuries but halt autonomous operations when session budgets run out. The Asymptotic Regeneration Flywheel dynamically restores spending capacity as agents submit verified execution proofs, governed by a non-homogeneous saturation differential equation that prevents runaway token inflation.
        </p>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400">ACTIVE CAPACITY</span>
            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
              truthBadge === 'VERIFIED_LIVE'
                ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60'
                : 'bg-amber-950/80 text-amber-300 border border-amber-800/60'
            }`}>
              [{truthBadge}]
            </span>
          </div>
          <div className="text-3xl font-bold font-mono text-white tabular-nums">
            {simulation.capacity} <span className="text-xs text-slate-400 font-sans font-normal">Credits</span>
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            Baseline Reserve: {creditCapsule.baseCredits} | Cap: {creditCapsule.maxCapacity}
          </div>
        </div>

        <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-2">
          <div className="text-xs font-mono text-slate-400">VELOCITY MULTIPLIER</div>
          <div className="text-3xl font-bold font-mono text-amber-400 tabular-nums">
            {simulation.multiplier}×
          </div>
          <div className="text-[11px] text-slate-400">
            Current dynamic headroom
          </div>
        </div>

        <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-2">
          <div className="text-xs font-mono text-slate-400">SATURATION CEILING</div>
          <div className="text-3xl font-bold font-mono text-cyan-400 tabular-nums">
            {simulation.saturationPct}%
          </div>
          <div className="text-[11px] text-slate-400">
            Logarithmic factor (λ = 0.045)
          </div>
        </div>

        <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-2">
          <div className="text-xs font-mono text-slate-400">BOUNDED LOSS VELOCITY</div>
          <div className="text-3xl font-bold font-mono text-white tabular-nums">
            225 / min
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            Max drain rate = γ · C_max
          </div>
        </div>
      </div>

      {/* Interactive Flywheel Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Slider & Controls (7 cols) */}
        <div className="lg:col-span-7 p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              Operational Velocity & Active Window
            </h2>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400 font-mono flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isIdleToggle}
                  onChange={(e) => setIsIdleToggle(e.target.checked)}
                  className="rounded border-slate-700 text-amber-500 focus:ring-0"
                />
                <span>Simulate Idle State (ΔC = 0)</span>
              </label>
            </div>
          </div>

          {/* Active Work Minutes Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Active Operational Window (Minutes)</span>
              <span className="font-mono font-bold text-amber-300 text-sm tabular-nums">
                {activeMinutesInput} min
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="120"
              step="5"
              value={activeMinutesInput}
              disabled={isIdleToggle}
              onChange={(e) => setActiveMinutesInput(parseInt(e.target.value) || 0)}
              className="w-full accent-amber-500 bg-slate-800 h-2 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-500">
              <span>0m (Baseline 250)</span>
              <span>30m (~1,271)</span>
              <span>60m (~1,616)</span>
              <span>90m (~2,054)</span>
              <span>120m (Ceiling 5,000)</span>
            </div>
          </div>

          {/* Truth Label Selector */}
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400 font-mono">Truth-Labelling Protocol State</label>
            <div className="grid grid-cols-3 gap-2">
              {(['VERIFIED_LIVE', 'DEMO', 'CONFIGURED'] as const).map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setTruthBadge(label)}
                  className={`py-1.5 rounded-lg text-xs font-mono font-medium border cursor-pointer transition-colors ${
                    truthBadge === label
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  [{label}]
                </button>
              ))}
            </div>
          </div>

          {/* Commit State Button */}
          <button
            onClick={handleCommitSimulation}
            className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs font-mono cursor-pointer transition-colors shadow-md flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Commit Credit Capsule State (Update SHA-256 Root)</span>
          </button>
        </div>

        {/* Right Math & 32-Byte Invariant Anchor (5 cols) */}
        <div className="lg:col-span-5 p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <div className="text-xs font-mono text-amber-400 uppercase tracking-wider font-bold">
              32-BYTE INVARIANT ANCHOR (I)
            </div>
            <div className="text-[11px] text-slate-400 font-mono mt-0.5">
              I = SHA-256(account_id || C_base || C(t) || seq || tau)
            </div>
          </div>

          <div className="p-3 bg-black/60 border border-slate-800 rounded-lg space-y-2 font-mono text-xs">
            <div>
              <div className="text-slate-500 text-[10px]">CURRENT INVARIANT DIGEST:</div>
              <div className="text-cyan-400 text-[11px] break-all font-bold pt-0.5">
                0x{activeInvariantDigest}
              </div>
            </div>

            <div className="text-[11px] text-slate-400 border-t border-slate-800/80 pt-2 space-y-1">
              <div>Account ID: <span className="text-slate-200">{creditCapsule.accountId}</span></div>
              <div>Baseline Floor: <span className="text-slate-200">{creditCapsule.baseCredits}</span></div>
              <div>Active Saturation C(t): <span className="text-amber-300 font-bold">{simulation.capacity}</span></div>
              <div>Sequence Counter: <span className="text-slate-200">{creditCapsule.sequenceCounter + 1}</span></div>
            </div>
          </div>

          <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-xs space-y-1.5 font-sans">
            <div className="font-bold text-slate-200 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Anti-Inflation Guarantee</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              If client memory or browser storage is altered without canonical Merkle state transition, invariant <strong>I</strong> fails immediately, freezing credit restoration (&Delta;C = 0) and rejecting downstream Base EVM calls.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
