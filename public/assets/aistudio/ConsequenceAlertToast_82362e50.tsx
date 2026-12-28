import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  AlertOctagon,
  AlertTriangle,
  X,
  ExternalLink,
  Lock,
  Volume2,
  VolumeX,
  CheckCircle2,
  Cpu
} from 'lucide-react';
import { ConsequenceAlert } from '../types';

interface ConsequenceAlertToastProps {
  toasts: ConsequenceAlert[];
  onDismiss: (id: string) => void;
  onInspect: (alert: ConsequenceAlert) => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
}

/**
 * Synthesizes a clean, high-tech security warning ping using the native Web Audio API.
 * Does not require external audio assets.
 */
export const playSecurityChirp = (severity: 'CRITICAL' | 'WARNING' | 'INFO' = 'CRITICAL') => {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = severity === 'CRITICAL' ? 'triangle' : 'sine';

    const now = ctx.currentTime;
    if (severity === 'CRITICAL') {
      // Urgent, crisp descending double-chirp (880Hz -> 440Hz -> 660Hz)
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.08);
      osc.frequency.setValueAtTime(660, now + 0.10);
      osc.frequency.exponentialRampToValueAtTime(330, now + 0.22);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } else {
      // Gentle status chime (520Hz -> 660Hz)
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.12);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    }
  } catch {
    // Audio context may be restricted by autoplay policy before user gesture
  }
};

export const ConsequenceAlertToast: React.FC<ConsequenceAlertToastProps> = ({
  toasts,
  onDismiss,
  onInspect,
  soundEnabled = true,
  onToggleSound
}) => {
  if (toasts.length === 0) return null;

  return (
    <aside aria-label="Consequence Alerts" className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-md w-full pointer-events-none">
      {toasts.map((toast) => (
        <SingleToastItem
          key={toast.id}
          alert={toast}
          onDismiss={() => onDismiss(toast.id)}
          onInspect={() => onInspect(toast)}
          soundEnabled={soundEnabled}
          onToggleSound={onToggleSound}
        />
      ))}
    </aside>
  );
};

interface SingleToastItemProps {
  alert: ConsequenceAlert;
  onDismiss: () => void;
  onInspect: () => void;
  soundEnabled: boolean;
  onToggleSound?: () => void;
}

const SingleToastItem: React.FC<SingleToastItemProps> = ({
  alert,
  onDismiss,
  onInspect,
  soundEnabled,
  onToggleSound
}) => {
  const [progress, setProgress] = useState(100);
  const [isPaused, setIsPaused] = useState(false);

  const durationMs = 7000;

  useEffect(() => {
    if (isPaused) return;

    const interval = 50; // update every 50ms
    const step = (interval / durationMs) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev <= step) {
          clearInterval(timer);
          setTimeout(() => onDismiss(), 0);
          return 0;
        }
        return prev - step;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [isPaused, onDismiss]);

  const isCritical = alert.severity === 'CRITICAL';
  const isWarning = alert.severity === 'WARNING';

  const borderColor = isCritical
    ? 'border-rose-500/80 shadow-rose-950/60'
    : isWarning
    ? 'border-amber-500/80 shadow-amber-950/60'
    : 'border-cyan-500/80 shadow-cyan-950/60';

  const glowBg = isCritical
    ? 'bg-rose-950/30'
    : isWarning
    ? 'bg-amber-950/30'
    : 'bg-cyan-950/30';

  const badgeColor = isCritical
    ? 'bg-rose-900/80 text-rose-200 border-rose-700'
    : isWarning
    ? 'bg-amber-900/80 text-amber-200 border-amber-700'
    : 'bg-cyan-900/80 text-cyan-200 border-cyan-700';

  return (
    <div
      role="alert"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className={`pointer-events-auto bg-[#0a0f1d]/95 backdrop-blur-md border ${borderColor} rounded-2xl p-4 shadow-2xl relative overflow-hidden transition-all duration-300 hover:scale-[1.01] animate-in slide-in-from-right-8`}
    >
      {/* Top Banner & Law 0 Indicator */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2 mb-2.5">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                isCritical ? 'bg-rose-400' : isWarning ? 'bg-amber-400' : 'bg-cyan-400'
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                isCritical ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-cyan-500'
              }`}
            />
          </span>

          <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-slate-300 flex items-center gap-1.5">
            {isCritical ? (
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            ) : isWarning ? (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Cpu className="w-3.5 h-3.5 text-cyan-400" />
            )}
            <span>CONSEQUENCE ALERT</span>
          </span>

          <span className={`text-[10px] font-mono px-2 py-0.2 rounded border font-extrabold ${badgeColor}`}>
            {alert.type === 'node_revoked'
              ? 'NODE REVOKED'
              : alert.type === 'invariant_violation'
              ? 'INVARIANT HALT'
              : alert.type.toUpperCase().replace(/_/g, ' ')}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {onToggleSound && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleSound();
              }}
              title={soundEnabled ? 'Mute alert sounds' : 'Enable alert sounds'}
              className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800/80 transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          )}

          <button
            onClick={(e) => {
              e.stopPropagation();
              onDismiss();
            }}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Alert Content */}
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-sm font-bold text-white leading-snug font-sans">
            {alert.title}
          </h4>
          <span className="shrink-0 px-2 py-0.5 bg-emerald-950/90 text-emerald-300 border border-emerald-800/70 rounded text-[10px] font-mono font-bold">
            ΔC ≡ $0.00
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed font-sans line-clamp-2">
          {alert.message}
        </p>

        {alert.nodeName && (
          <div className="pt-1 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span className="truncate max-w-[240px]">
              Target: <code className="text-amber-300">{alert.nodeName}</code>
            </span>
            {alert.verdict && (
              <span className="text-[10px] text-rose-400 font-bold">
                {alert.verdict}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-xs">
        <span className="text-[10px] text-slate-500 font-mono">
          {alert.timestamp || 'Just now'} · {alert.latencyUs ? `${alert.latencyUs} µs latency` : '0.04 ms discard'}
        </span>

        <button
          onClick={onInspect}
          className="flex items-center gap-1.5 px-3 py-1 bg-rose-600/20 hover:bg-rose-600/30 text-rose-200 border border-rose-500/40 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer"
        >
          <span>Inspect in Alerts</span>
          <ExternalLink className="w-3 h-3" />
        </button>
      </div>

      {/* Auto-Dismiss Progress Bar */}
      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-800">
        <div
          className={`h-full transition-all ease-linear ${
            isCritical ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-cyan-500'
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
};
