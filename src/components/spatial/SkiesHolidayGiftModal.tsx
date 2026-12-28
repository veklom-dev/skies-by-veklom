import React, { useState } from 'react';
import { Gift, ShieldCheck, Download, CheckCircle2, X, HeartHandshake } from 'lucide-react';
import {
  SKIES_COMMUNITY_PLEDGE,
  SKIES_HOLIDAY_BLUEPRINTS,
  SkiesHolidayBlueprint,
  getHolidayClaimRecord,
  saveHolidayClaimRecord,
} from '../../engine/skiesHolidayGiftPack';

interface SkiesHolidayGiftModalProps {
  open: boolean;
  onClose: () => void;
}

export const SkiesHolidayGiftModal: React.FC<SkiesHolidayGiftModalProps> = ({ open, onClose }) => {
  const [claim, setClaim] = useState(() => getHolidayClaimRecord());
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  if (!open) return null;

  const handleClaim = () => {
    setClaim(saveHolidayClaimRecord());
  };

  const handleDownload = (bp: SkiesHolidayBlueprint) => {
    const blob = new Blob([bp.content], { type: bp.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = bp.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setDownloadedId(bp.id);
    setTimeout(() => setDownloadedId((prev) => (prev === bp.id ? null : prev)), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Skies by Veklom Christmas Community Gift"
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-sky-400/30 bg-slate-900/95 shadow-2xl shadow-sky-950/60 text-slate-100">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-sky-950/40 to-emerald-950/30 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-300">
              <Gift className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  December 25 · Community Appreciation
                </span>
                {claim.claimed && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> {claim.badge}
                  </span>
                )}
              </div>
              <h2 className="text-lg font-bold text-white mt-0.5">
                {SKIES_COMMUNITY_PLEDGE.headline}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
            aria-label="Close holiday gift modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <p className="text-sm text-slate-300 leading-relaxed">
            {SKIES_COMMUNITY_PLEDGE.subheadline}
          </p>

          {/* VEKLOM Community Pledge */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SKIES_COMMUNITY_PLEDGE.pledges.map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  {item.title}
                </div>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>

          {/* 3 Pre-Verified Sovereign Starter Blueprints */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Your Holiday Sovereign Blueprint Pack (Keep Forever)
              </h3>
              <span className="text-[11px] text-emerald-400">Free &amp; Paid · Zero Strings</span>
            </div>
            <div className="space-y-2.5">
              {SKIES_HOLIDAY_BLUEPRINTS.map((bp) => (
                <div
                  key={bp.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 hover:border-sky-500/40 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white truncate">{bp.title}</span>
                      <span className="rounded bg-sky-500/15 border border-sky-400/30 px-1.5 py-0.5 text-[10px] font-medium text-sky-300 shrink-0">
                        {bp.badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{bp.subtitle}</p>
                  </div>
                  <button
                    onClick={() => handleDownload(bp)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 px-3 py-1.5 text-xs font-semibold text-sky-200 shrink-0 transition"
                  >
                    {downloadedId === bp.id ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> Saved
                      </>
                    ) : (
                      <>
                        <Download className="h-3.5 w-3.5" /> Download
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Footer Pledge + Claim Button */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-4">
            <div className="flex items-start gap-2.5 text-xs text-slate-300">
              <HeartHandshake className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{SKIES_COMMUNITY_PLEDGE.closingNote}</span>
            </div>
            {claim.claimed ? (
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-4 py-2 text-xs font-semibold text-emerald-200 shrink-0">
                <CheckCircle2 className="h-4 w-4" /> Gift Claimed
              </div>
            ) : (
              <button
                onClick={handleClaim}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-rose-950/50 shrink-0 transition"
              >
                <Gift className="h-4 w-4" /> Claim Gift On Us
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
