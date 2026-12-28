import React from 'react';
import { HeartHandshake, ShieldCheck, Sparkles, X } from 'lucide-react';

interface FirstLaunchWelcomeModalProps {
  open: boolean;
  onClose: () => void;
}

export const FirstLaunchWelcomeModal: React.FC<FirstLaunchWelcomeModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Skies by Veklom"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-sky-400/35 bg-slate-900/95 shadow-2xl shadow-sky-950/60 text-slate-100 overflow-hidden">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-sky-950/40 to-emerald-950/30 p-5">
          <div className="flex items-center gap-3">
            <img
              src="/skies-icon.png"
              alt="VEKLOM Skies"
              className="h-11 w-11 rounded-xl border border-sky-400/40 object-cover"
            />
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                From the VEKLOM Team
              </span>
              <h2 className="text-lg font-bold text-white mt-0.5">
                Thanks for Supporting Skies by Veklom
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
            aria-label="Close welcome message"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-200 leading-relaxed">
            Welcome to the family. You didn&apos;t just download another tool—you joined a team that
            actually has your back.
          </p>

          <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <HeartHandshake className="h-4 w-4 shrink-0" />
              Our Mantra: Never Profit Before the User
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              We are building a strong, profitable company—but we never put profit ahead of the people
              who trust us. Because we engineer efficiently and smart from the ground up, we keep it
              faster, safer, and fairer so you feel like you&apos;re winning every day.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-sky-400 shrink-0" />
            <span>Zero trackers · Local Ollama ready out of the box · ACSC ISM 2026-12 security</span>
          </div>

          <div className="flex justify-end pt-1">
            <button
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-sky-950/50 transition cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" /> Let&apos;s Build
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
