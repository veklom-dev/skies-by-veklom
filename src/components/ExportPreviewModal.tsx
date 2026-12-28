import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FileText, X } from 'lucide-react';
import { copyTextReliably, ExportPayload, triggerReliableExport } from '../utils/exportFile';

interface ExportPreviewModalProps {
  payload: ExportPayload | null;
  onClose: () => void;
}

export function ExportPreviewModal({ payload, onClose }: ExportPreviewModalProps) {
  const [copied, setCopied] = useState(false);
  const [redownloaded, setRedownloaded] = useState(false);

  useEffect(() => {
    setCopied(false);
    setRedownloaded(false);
  }, [payload]);

  useEffect(() => {
    if (!payload) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [payload, onClose]);

  if (!payload) return null;

  const sizeKb = (payload.byteLength / 1024).toFixed(1);

  const handleCopy = async () => {
    const ok = await copyTextReliably(payload.content);
    setCopied(ok);
    if (ok) {
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadAgain = () => {
    triggerReliableExport(payload.filename, payload.content, payload.mimeType);
    setRedownloaded(true);
    window.setTimeout(() => setRedownloaded(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
    >
      <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-lg border border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
              <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Export Ready · {sizeKb} KB</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500 dark:text-slate-400 truncate">
                digest {payload.sha256Preview.slice(0, 14)}…
              </span>
            </div>
            <h3
              id="export-modal-title"
              className="text-sm font-semibold text-slate-950 dark:text-white font-mono mt-1 truncate"
            >
              {payload.filename}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Browser download was initiated. If your preview frame blocks file downloads, copy the complete artifact below or click Download Again.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export preview"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {payload.mimeType} · {payload.byteLength.toLocaleString()} bytes
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                  Copied Full Content
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy Full Content
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadAgain}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {redownloaded ? 'Download Re-Sent' : 'Download Again'}
            </button>
          </div>
        </div>

        <pre className="p-4 text-[11px] font-mono leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50/70 dark:bg-slate-950 overflow-auto flex-1 select-all">
          <code>{payload.content}</code>
        </pre>
      </div>
    </div>
  );
}
