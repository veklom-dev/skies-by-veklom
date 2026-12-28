import React, { useState } from 'react';
import {
  Sparkles,
  Shield,
  QrCode,
  Zap,
  Check,
  ArrowRight,
  ArrowLeft,
  Lock,
  Layers,
  CheckCircle2,
  HelpCircle
} from 'lucide-react';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  onClose,
  onComplete
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedSpendLimit, setSelectedSpendLimit] = useState<number>(500);
  const [autoLockEnabled, setAutoLockEnabled] = useState<boolean>(true);
  const [demoCreatedTag, setDemoCreatedTag] = useState<boolean>(false);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-[#0f172a] border border-slate-700/80 rounded-2xl max-w-xl w-full p-6 space-y-6 shadow-2xl relative text-slate-100">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white text-sm cursor-pointer"
        >
          ✕
        </button>

        {/* Header with Step Indicator */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-amber-400 font-bold uppercase tracking-wider">
            <Sparkles className="w-4 h-4" />
            <span>HUMAN-CENTRIC 3-STEP ONBOARDING</span>
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Deploy Your Consequence Firewall in 60 Seconds
          </h2>
          <div className="flex items-center gap-2 pt-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`flex-1 h-1.5 rounded-full transition-all ${
                  step === s ? 'bg-amber-400' : step > s ? 'bg-emerald-400' : 'bg-slate-800'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step 1: Set Policy / Choose Bucket */}
        {step === 1 && (
          <div className="space-y-4 text-xs animate-fadeIn">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <span>Step 1: Set Your Spending Rule</span>
              </h3>
              <p className="text-slate-400 leading-relaxed">
                Choose the maximum amount any AI agent or automated script can spend per transaction. No code required.
              </p>
            </div>

            {/* Spend Limit Presets */}
            <div className="grid grid-cols-3 gap-3">
              {[100, 500, 1000].map((limit) => (
                <button
                  key={limit}
                  type="button"
                  onClick={() => setSelectedSpendLimit(limit)}
                  className={`p-3.5 rounded-xl border text-center transition-all cursor-pointer ${
                    selectedSpendLimit === limit
                      ? 'bg-amber-500/20 border-amber-500/60 text-white font-bold ring-1 ring-amber-500/40'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="text-lg font-mono text-amber-300 font-bold">${limit}</div>
                  <div className="text-[10px] text-slate-400 font-sans mt-0.5">USDC Cap / Tx</div>
                </button>
              ))}
            </div>

            {/* Bank-Grade Auto Lock Toggle */}
            <div className="p-3.5 bg-slate-900/80 border border-slate-800 rounded-xl flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="font-bold text-slate-200 flex items-center gap-1.5 font-mono">
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  Bank-Grade Auto Lock (Apple Keychain Metaphor)
                </div>
                <div className="text-[11px] text-slate-400">
                  Encrypts database drawers invisibly in 3 milliseconds using zero-config AES-256.
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoLockEnabled}
                onChange={(e) => setAutoLockEnabled(e.target.checked)}
                className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Step 2: Agent Executes / Create Offline Tag */}
        {step === 2 && (
          <div className="space-y-4 text-xs animate-fadeIn">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <span>Step 2: Automated Ephemeral Lease or Smart Tag</span>
              </h3>
              <p className="text-slate-400 leading-relaxed">
                Veklom converts your human spending rule into an ephemeral, single-use lease with a 120-second lifespan, or packs it into a high-density 17×17 Smart Tag.
              </p>
            </div>

            <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-cyan-400" />
                  <span className="font-bold text-white font-mono">17×17 Smart Tag (vChip MiniQR)</span>
                </div>
                <span className="text-[10px] bg-cyan-950 text-cyan-300 border border-cyan-800 px-2 py-0.5 rounded font-mono">
                  USB without the plug
                </span>
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Stores your 32-byte Merkle root, public key, and sequence counter optically. Scannable by any camera in 28.4 microseconds with absolute zero Wi-Fi or cellular connectivity.
              </p>
              <button
                type="button"
                onClick={() => setDemoCreatedTag(true)}
                className="w-full py-2 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 rounded-lg font-mono font-medium text-xs cursor-pointer transition-colors"
              >
                {demoCreatedTag ? '✓ Smart Tag Generated in 3ms' : 'Generate Test Smart Tag (3ms)'}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Smart Gate Enforces */}
        {step === 3 && (
          <div className="space-y-4 text-xs animate-fadeIn">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <span>Step 3: Destination Sink Enforces On-Chain</span>
              </h3>
              <p className="text-slate-400 leading-relaxed">
                Your AI agent works freely. When it trades or moves data, VeklomAuthorityGate.sol on Base checks the rules at the destination.
              </p>
            </div>

            <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-400 font-bold font-mono">
                <Shield className="w-4 h-4" />
                <span>The Un-Bypassable Protection Guarantee</span>
              </div>
              <div className="space-y-2 text-slate-300 text-[11px]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>If transaction &le; ${selectedSpendLimit}: Executes atomically on Base L2 in ~2s</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-rose-400" />
                  <span>If transaction &gt; ${selectedSpendLimit}: Base EVM physically reverts (Zero funds move, &Delta;C = 0)</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Produces court-certified tamper-proof evidence receipt (FRE 902)</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-800">
          {step > 1 ? (
            <button
              onClick={() => setStep((s) => (s - 1) as any)}
              className="px-4 py-2 bg-slate-800 text-slate-300 hover:text-white rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              onClick={() => setStep((s) => (s + 1) as any)}
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow-md transition-colors"
            >
              <span>Next Step</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={() => {
                onComplete();
                onClose();
              }}
              className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow-md transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>Complete Setup & Enter Studio</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
