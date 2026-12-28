import React, { useState } from 'react';
import { KeyRound, ShieldAlert, X } from 'lucide-react';
import { DEMO_COLD_KEY, DEMO_DOOR3_OVERRIDE } from '../engine/sovereignEngine';

interface ColdKeyModalProps {
  mode: 'cold-key' | 'door3-recovery';
  onClose: () => void;
  onSubmitColdKey: (key: string) => { ok: boolean; error?: string };
  onSubmitDoor3: (code: string) => { ok: boolean; error?: string };
}

export function ColdKeyModal({
  mode,
  onClose,
  onSubmitColdKey,
  onSubmitDoor3,
}: ColdKeyModalProps) {
  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);

  const isDoor3 = mode === 'door3-recovery';
  const expectedDemo = isDoor3 ? DEMO_DOOR3_OVERRIDE : DEMO_COLD_KEY;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) {
      setError('Enter the hardware cryptographic token to continue.');
      return;
    }
    const res = isDoor3 ? onSubmitDoor3(token) : onSubmitColdKey(token);
    if (!res.ok) {
      setError(res.error ?? 'Verification failed.');
      return;
    }
    setError(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
    >
      <div className="w-full max-w-md rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {isDoor3 ? (
              <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
            ) : (
              <KeyRound className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            )}
            <h2
              id="vault-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              {isDoor3 ? 'Door 3 Emergency Override Recovery' : 'Verify Hardware Cold Key'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification dialog"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
          {isDoor3
            ? 'Door 3 is the single air-gapped recovery compartment. Presenting the offline override fuse re-keys vChip PQC enclaves, clears tamper lockdown, and verifies Golden Master digests.'
            : 'Without a verified Cold Key, the console stays in Peek-Only mode. Present your hardware-signed ML-DSA-87 Cold Key to authorize artifact promotions and Hybrid Cloud route controls.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="pqc-token-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {isDoor3 ? 'Offline Door 3 Override Code' : 'Hardware Cold Key Token'}
            </label>
            <input
              id="pqc-token-input"
              type="text"
              autoFocus
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={expectedDemo}
              className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                Local test key: <code className="font-mono text-slate-800 dark:text-slate-200">{expectedDemo}</code>
              </span>
              <button
                type="button"
                onClick={() => setToken(expectedDemo)}
                className="text-sky-700 dark:text-sky-400 hover:underline font-medium cursor-pointer"
              >
                Autofill key
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`px-4 py-2 text-sm font-medium rounded-md text-white transition-colors cursor-pointer ${
                isDoor3
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500'
              }`}
            >
              {isDoor3 ? 'Execute Door 3 Recovery' : 'Authorize Session'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
