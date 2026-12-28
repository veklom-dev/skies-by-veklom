import React, { useState } from 'react';
import { ShieldAlert, ShieldCheck, Search, CheckCircle2 } from 'lucide-react';
import { AlertSeverity, SovereignState, verifyAuditChain } from '../engine/sovereignEngine';
import { DiscoveryReceiptsSection } from './DiscoveryReceiptsSection';
import { OscalAssessmentSection } from './OscalAssessmentSection';

interface AuditAlertsViewProps {
  state: SovereignState;
  cloudCoupling?: 'intertwined' | 'separated';
  virtualDbQueries?: number;
  virtualDbSourceMutationsBytes?: number;
  virtualDbBaselineDigest?: string;
  latestVirtualDbDigest?: string | null;
  onSimulateTamper: () => void;
  onAcknowledgeAlert: (alertId: string) => void;
  onOpenDoor3Modal: () => void;
}

export function AuditAlertsView({
  state,
  cloudCoupling,
  virtualDbQueries,
  virtualDbSourceMutationsBytes,
  virtualDbBaselineDigest,
  latestVirtualDbDigest,
  onSimulateTamper,
  onAcknowledgeAlert,
  onOpenDoor3Modal,
}: AuditAlertsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | AlertSeverity>('all');

  const chainIntegrity = verifyAuditChain(state.auditLog);

  const filteredLogs = [...state.auditLog]
    .reverse()
    .filter((entry) => {
      if (severityFilter !== 'all' && entry.severity !== severityFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        entry.action.toLowerCase().includes(q) ||
        entry.actor.toLowerCase().includes(q) ||
        entry.domain.toLowerCase().includes(q) ||
        entry.entryHash.toLowerCase().includes(q)
      );
    });

  return (
    <div className="space-y-6">
      {/* OSCAL 1.1.2 Assessment Results (UUID 64daa339) & Locker Phycer Truth Boundary */}
      <OscalAssessmentSection
        cloudCoupling={cloudCoupling}
        virtualDbQueries={virtualDbQueries}
        virtualDbSourceMutationsBytes={virtualDbSourceMutationsBytes}
        virtualDbBaselineDigest={virtualDbBaselineDigest}
        latestVirtualDbDigest={latestVirtualDbDigest}
      />

      {/* Attached Poltergeist Discovery Receipts DAG (RCPT-1185 -> 1190) & Veklom Flight Briefing */}
      <DiscoveryReceiptsSection />

      {/* Integrity & Tamper-Lock Protocol Header */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {chainIntegrity.valid && !state.tamperLocked ? (
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Tamper-Evident Auto-Locking Audit Chain
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                Every agent command, memory state snapshot, Cold Key check, and Cloud Bridge event is hash-chained. Any physical breach or log alteration permanently locks the vault and zeroizes volatile keys.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {state.tamperLocked ? (
              <button
                type="button"
                onClick={onOpenDoor3Modal}
                className="px-4 py-2 text-xs font-medium rounded-md bg-red-600 text-white hover:bg-red-700 whitespace-nowrap cursor-pointer"
              >
                Recover via Door 3 Override
              </button>
            ) : (
              <button
                type="button"
                onClick={onSimulateTamper}
                className="px-4 py-2 text-xs font-medium rounded-md border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap cursor-pointer"
              >
                Simulate Tamper Breach &amp; Auto-Lock
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-6 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
          <span>
            Chain Integrity:{' '}
            <strong
              className={
                chainIntegrity.valid
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }
            >
              {chainIntegrity.valid
                ? 'VERIFIED (0 Breaks)'
                : `BROKEN AT SEQ #${chainIntegrity.brokenAtSequence}`}
            </strong>
          </span>
          <span>
            Volatile Key Buffer:{' '}
            <strong className="text-slate-900 dark:text-white">
              {state.ephemeralKeysZeroized ? 'ERASED (0x00 ZEROIZED)' : 'Active in vChip Enclave'}
            </strong>
          </span>
          <span>
            Recorded Events: <strong className="text-slate-900 dark:text-white">{state.auditLog.length}</strong>
          </span>
        </div>
      </section>

      {/* Real-Time Security Alerts */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Real-Time Security Alerts
          </h3>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {state.alerts.filter((a) => !a.acknowledged).length} Unacknowledged
          </span>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {state.alerts.map((alert) => {
            const sevColor =
              alert.severity === 'critical'
                ? 'text-red-700 dark:text-red-400'
                : alert.severity === 'warning'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-sky-700 dark:text-sky-400';

            return (
              <div
                key={alert.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className={`font-semibold uppercase ${sevColor}`}>
                      {alert.severity}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{alert.source}</span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {alert.timestamp}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                    {alert.title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {alert.detail}
                  </p>
                </div>

                {!alert.acknowledged ? (
                  <button
                    type="button"
                    onClick={() => onAcknowledgeAlert(alert.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Acknowledge
                  </button>
                ) : (
                  <span className="text-xs text-slate-400 font-mono shrink-0">Acknowledged</span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Filterable Cryptographic Audit Ledger */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="audit-search" className="sr-only">
              Search audit ledger
            </label>
            <input
              id="audit-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by actor, action, domain, or hash..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div
            role="group"
            aria-label="Filter audit entries by severity"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-md"
          >
            {(['all', 'info', 'warning', 'critical'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setSeverityFilter(level)}
                className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors cursor-pointer ${
                  severityFilter === level
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-6">Seq / Time</th>
                <th className="py-3 px-4">Domain &amp; Actor</th>
                <th className="py-3 px-4">Audit Event</th>
                <th className="py-3 px-6 text-right">Entry Digest</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No audit entries match the current filter.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((entry) => (
                  <tr
                    key={entry.id}
                    className={
                      entry.tampered
                        ? 'bg-red-50/80 dark:bg-red-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }
                  >
                    <td className="py-3 px-6 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-400">
                      #{entry.sequence.toString().padStart(3, '0')} · {entry.timestamp}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-900 dark:text-white">
                        {entry.domain}
                      </div>
                      <div className="font-mono text-slate-500 dark:text-slate-400">
                        {entry.actor}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-800 dark:text-slate-200 max-w-xl">
                      {entry.action}
                      {entry.tampered && (
                        <span className="ml-2 font-mono font-semibold text-red-600 dark:text-red-400">
                          [HASH MISMATCH DETECTED]
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {entry.entryHash}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
