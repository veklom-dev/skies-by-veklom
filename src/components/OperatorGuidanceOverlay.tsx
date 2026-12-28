import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Info,
  LifeBuoy,
  RefreshCw,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import {
  CueSeverity,
  OPERATOR_CUE_REFERENCE_MATRIX,
  OperatorDiagnostic,
  RecoveryActionId,
} from '../engine/operatorGuidanceEngine';
import { copyTextReliably } from '../utils/exportFile';

interface OperatorGuidanceOverlayProps {
  overallSeverity: CueSeverity;
  diagnostics: OperatorDiagnostic[];
  primaryCue: OperatorDiagnostic | null;
  serverStatus: 'online' | 'degraded' | 'offline' | 'checking';
  measuredServerMs: number | null;
  rateLimitRemaining: number | null;
  rateLimitLimit: number | null;
  onExecuteRecovery: (action: RecoveryActionId) => void;
  onTriggerDrill: (drillId: 'quarantine-node' | 'air-gap' | 'live-403-zone' | 'tamper-lockdown') => void;
}

const SEVERITY_SURFACE: Record<CueSeverity, string> = {
  critical:
    'border-red-300 dark:border-red-900 bg-red-50/90 dark:bg-red-950/50 text-red-950 dark:text-red-100',
  warning:
    'border-amber-300 dark:border-amber-900 bg-amber-50/90 dark:bg-amber-950/45 text-amber-950 dark:text-amber-100',
  inspect:
    'border-sky-300 dark:border-sky-900 bg-sky-50/80 dark:bg-sky-950/35 text-slate-900 dark:text-sky-100',
  nominal:
    'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200',
};

function SeverityIcon({ severity, className }: { severity: CueSeverity; className?: string }) {
  if (severity === 'critical') {
    return <AlertTriangle className={className ?? 'w-4 h-4 text-red-600 dark:text-red-400 shrink-0'} aria-hidden="true" />;
  }
  if (severity === 'warning') {
    return <ShieldAlert className={className ?? 'w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0'} aria-hidden="true" />;
  }
  if (severity === 'inspect') {
    return <Info className={className ?? 'w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0'} aria-hidden="true" />;
  }
  return <CheckCircle2 className={className ?? 'w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0'} aria-hidden="true" />;
}

export function OperatorGuidanceOverlay({
  overallSeverity,
  diagnostics,
  primaryCue,
  serverStatus,
  measuredServerMs,
  rateLimitRemaining,
  rateLimitLimit,
  onExecuteRecovery,
  onTriggerDrill,
}: OperatorGuidanceOverlayProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyCmd = async (id: string, cmd: string) => {
    await copyTextReliably(cmd);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const isUrgent = overallSeverity === 'critical' || overallSeverity === 'warning';

  return (
    <>
      {/* Real-Time Visual Cue & Instant Way-Out Bar */}
      <section
        aria-label="Real-Time Operator Status and Guided Recovery"
        role={isUrgent ? 'alert' : 'status'}
        className={`rounded-lg border px-4 py-2.5 transition-colors ${SEVERITY_SURFACE[overallSeverity]}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
            <SeverityIcon severity={overallSeverity} />
            <div className="min-w-0 text-xs leading-snug">
              {primaryCue ? (
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-mono font-bold tracking-tight">
                    {primaryCue.cueLabel}
                  </span>
                  <span className="font-semibold">{primaryCue.title}</span>
                  <span className="opacity-85 hidden md:inline">
                    — {primaryCue.whatIsSafe}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    NOMINAL · ALL CLEAR
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    Live Express API ({serverStatus === 'online' && measuredServerMs !== null ? `${measuredServerMs} ms` : serverStatus})
                    {rateLimitRemaining !== null && rateLimitLimit !== null
                      ? ` · Rate Quota ${rateLimitRemaining}/${rateLimitLimit} RPM`
                      : ''}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {primaryCue && (
              <button
                type="button"
                onClick={() => onExecuteRecovery(primaryCue.quickFixAction)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  overallSeverity === 'critical'
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : overallSeverity === 'warning'
                      ? 'bg-amber-600 text-white hover:bg-amber-700'
                      : 'bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                {primaryCue.quickFixLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              data-testid="open-operator-guide-btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LifeBuoy className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              {diagnostics.length > 0
                ? `What's Happening & Fix Guide (${diagnostics.length})`
                : 'Operator Recovery Guide'}
            </button>
          </div>
        </div>
      </section>

      {/* Slide-Over "Never-Stuck" Operator Recovery & Visual Cues Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Real-Time Operator Recovery Guide and Visual Cues"
            className="relative z-10 w-full max-w-2xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col text-slate-900 dark:text-slate-100"
          >
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-mono font-semibold text-sky-700 dark:text-sky-400">
                  REAL-TIME OPERATOR COMPANION · NEVER-STUCK RECOVERY GUIDE
                </div>
                <h2 className="text-base font-bold text-slate-950 dark:text-white mt-0.5">
                  What&apos;s Happening Right Now &amp; How to Fix It
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Every alert explains what triggered it, confirms what stayed safe, and gives you a direct 1-click way out plus manual steps.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close operator recovery guide"
                className="p-2 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* 1. Active Diagnostics & Instant Fixes */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                    1. Active Live Diagnostics ({diagnostics.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onExecuteRecovery('retry-server-probe')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    Re-Probe Live Server
                  </button>
                </div>

                {diagnostics.length === 0 ? (
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/25 p-4 flex items-start gap-3 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                        All Systems Nominal — Zero Active Incidents
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                        Live Express API is online, all swarm nodes are healthy, and zero policy violations or lockdowns are active. Use the Live Recovery Drills below if you want to preview how visual cues react and recover.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {diagnostics.map((diag) => (
                      <div
                        key={diag.id}
                        className={`rounded-lg border p-4 space-y-3 ${SEVERITY_SURFACE[diag.severity]}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <SeverityIcon severity={diag.severity} className="w-4 h-4 mt-0.5 shrink-0" />
                            <div>
                              <div className="text-[11px] font-mono font-bold">
                                {diag.cueLabel}
                              </div>
                              <h4 className="text-sm font-semibold mt-0.5">{diag.title}</h4>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onExecuteRecovery(diag.quickFixAction);
                                if (
                                  diag.quickFixAction === 'open-door3-recovery' ||
                                  diag.quickFixAction === 'open-cold-key' ||
                                  diag.quickFixAction === 'open-cells' ||
                                  diag.quickFixAction === 'open-corridor-mesh' ||
                                  diag.quickFixAction === 'open-deal-room-limits'
                                ) {
                                  setDrawerOpen(false);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer whitespace-nowrap"
                            >
                              <Wrench className="w-3 h-3" aria-hidden="true" />
                              {diag.quickFixLabel}
                            </button>
                            {diag.secondaryAction && diag.secondaryActionLabel && (
                              <button
                                type="button"
                                onClick={() => {
                                  onExecuteRecovery(diag.secondaryAction!);
                                  setDrawerOpen(false);
                                }}
                                className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                              >
                                {diag.secondaryActionLabel}
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-current/15">
                          <div>
                            <div className="font-semibold opacity-90">What&apos;s Happening</div>
                            <p className="mt-0.5 opacity-85 leading-relaxed">
                              {diag.whatIsHappening}
                            </p>
                          </div>
                          <div>
                            <div className="font-semibold opacity-90">What Is Still Safe</div>
                            <p className="mt-0.5 opacity-85 leading-relaxed">{diag.whatIsSafe}</p>
                          </div>
                        </div>

                        <div className="text-xs space-y-1.5 pt-2 border-t border-current/15">
                          <div className="font-semibold opacity-90">
                            How to Fix &amp; Keep Moving Forward
                          </div>
                          <ol className="list-decimal list-inside space-y-1 opacity-90">
                            {diag.recoverySteps.map((step) => (
                              <li key={step}>{step}</li>
                            ))}
                          </ol>
                        </div>

                        {diag.cliCommand && (
                          <div className="flex items-center justify-between gap-2 rounded bg-slate-950 text-sky-200 px-3 py-2 text-[11px] font-mono">
                            <code className="truncate">{diag.cliCommand}</code>
                            <button
                              type="button"
                              onClick={() => handleCopyCmd(diag.id, diag.cliCommand!)}
                              className="inline-flex items-center gap-1 text-slate-300 hover:text-white shrink-0 cursor-pointer"
                            >
                              {copiedId === diag.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" aria-hidden="true" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* 2. Interactive Real-Time Cue & Way-Out Drill Tester */}
              <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                    2. Test Real-Time Visual Cues &amp; Instant Recovery Drills
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Trigger any real failure state safely to see the visual cue appear immediately and verify its 1-click escape route.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onTriggerDrill('live-403-zone')}
                    className="text-left p-3 rounded-md border border-amber-300 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/25 hover:bg-amber-100/70 dark:hover:bg-amber-950/45 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-amber-950 dark:text-amber-200">
                      Test Live HTTP 403 Residency Block
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      Sends real `us-east-1` request to Express server and shows exact Canadian zone fix.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerDrill('quarantine-node')}
                    className="text-left p-3 rounded-md border border-amber-300 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/25 hover:bg-amber-100/70 dark:hover:bg-amber-950/45 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-amber-950 dark:text-amber-200">
                      Test Worker Node Quarantine (Warning)
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      Isolates a Fabric node, auto-migrates cells, and unlocks 1-click Restore.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerDrill('air-gap')}
                    className="text-left p-3 rounded-md border border-sky-300 dark:border-sky-900 bg-sky-50/60 dark:bg-sky-950/25 hover:bg-sky-100/70 dark:hover:bg-sky-950/45 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-sky-200">
                      Test Air-Gap Cut Switch (Warning)
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      Severs cloud plug-ins and shows 1-click Re-Intertwine Canadian Cloud exit.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerDrill('tamper-lockdown')}
                    className="text-left p-3 rounded-md border border-red-300 dark:border-red-900 bg-red-50/60 dark:bg-red-950/25 hover:bg-red-100/70 dark:hover:bg-red-950/45 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-red-900 dark:text-red-200">
                      Test Tamper Lockdown (Critical)
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      Engages crimson lockdown banner with Door 3 Emergency Recovery way out.
                    </div>
                  </button>
                </div>
              </section>

              {/* 3. Real-Time Visual Cue Legend */}
              <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                  3. Real-Time Visual Cue Legend (Color + Icon + Plain-English Exit)
                </h3>
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {OPERATOR_CUE_REFERENCE_MATRIX.map((row) => (
                    <div key={row.severity} className="p-3.5 space-y-1">
                      <div className="flex items-center gap-2 font-semibold text-slate-950 dark:text-white">
                        <SeverityIcon severity={row.severity} className="w-3.5 h-3.5 shrink-0" />
                        <span>{row.label}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Visual Cue:
                        </span>{' '}
                        {row.visualCue}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Triggers When:
                        </span>{' '}
                        {row.whenItFires}
                      </div>
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        <span className="font-semibold">Never-Stuck Guarantee:</span>{' '}
                        {row.operatorGuarantee}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
