import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  StepForward,
  Target,
} from 'lucide-react';
import {
  COMMERCIAL_TICKETS,
  evaluateDemoRunState,
  MA_PLAYBOOK,
} from '../engine/flywheelEngine';
import { DueDiligencePlaybookSection } from './DueDiligencePlaybookSection';

export function MasterBlueprintSections() {
  const [selectedRun, setSelectedRun] = useState<'adversarial' | 'sovereign-commit'>('adversarial');
  const [completedSteps, setCompletedSteps] = useState<number>(5);

  const demoState = useMemo(
    () => evaluateDemoRunState(selectedRun, completedSteps),
    [selectedRun, completedSteps]
  );

  const handleSelectRun = (runId: 'adversarial' | 'sovereign-commit') => {
    setSelectedRun(runId);
    setCompletedSteps(5);
  };

  return (
    <div className="space-y-6">
      {/* The Three Unassailable Commercial Tickets */}
      <section
        aria-label="The Three Unassailable Commercial Tickets"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              The Three Unassailable Commercial Tickets
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Directly eliminates the three enterprise AI liabilities blocking hyperscaler regulated deals.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Due-Diligence Hardened · Zero Ambient Authority
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-5">
          {COMMERCIAL_TICKETS.map((ticket) => (
            <div
              key={ticket.number}
              className="border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 rounded-md p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-xs font-mono font-semibold text-sky-700 dark:text-sky-400">
                    TICKET {ticket.number}
                  </span>
                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                    {ticket.proofBadge}
                  </span>
                </div>

                <h4 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                  {ticket.title}
                </h4>

                <div>
                  <div className="text-xs font-medium text-amber-800 dark:text-amber-400">
                    The Industry Fear
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {ticket.industryFear}
                  </p>
                </div>

                <div>
                  <div className="text-xs font-medium text-slate-900 dark:text-white">
                    The Veklom Solution
                  </div>
                  <ul className="mt-1.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {ticket.veklomSolution.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <span className="text-sky-600 dark:text-sky-400 mt-0.5">•</span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive 5-Minute Live Proof Demo: "The Cloud's Private Side" */}
      <section
        aria-label="5-Minute Live Proof Demo"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              The 5-Minute Live Proof Demo: “The Cloud&apos;s Private Side”
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Interactive side-by-side proof sequence built for technical evaluators, CISOs, cloud architects, and Series Seed / IPO investors.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Demo Run Selector">
            <button
              type="button"
              role="tab"
              aria-selected={selectedRun === 'adversarial'}
              onClick={() => handleSelectRun('adversarial')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                selectedRun === 'adversarial'
                  ? 'border-red-700 bg-red-600 text-white'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Run 1: Adversarial Attack
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedRun === 'sovereign-commit'}
              onClick={() => handleSelectRun('sovereign-commit')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                selectedRun === 'sovereign-commit'
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Run 2: Verified Sovereign Commit
            </button>
          </div>
        </div>

        {/* Demo Toolbar & Live Verdict */}
        <div className="px-6 py-3.5 bg-slate-50/70 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-mono">
            {selectedRun === 'adversarial' ? (
              <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            )}
            <span className="font-semibold text-slate-900 dark:text-white">
              {demoState.statusLine}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCompletedSteps(0)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => setCompletedSteps((s) => Math.min(5, s + 1))}
              disabled={demoState.isComplete}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
            >
              <StepForward className="w-3.5 h-3.5" aria-hidden="true" />
              Step ({demoState.completedSteps}/5)
            </button>
            <button
              type="button"
              onClick={() => setCompletedSteps(5)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              Run All 5 Steps
            </button>
          </div>
        </div>

        {/* 5-Step Sequence */}
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {demoState.run.steps.map((st) => {
              const reached = st.step <= demoState.completedSteps;
              return (
                <div
                  key={st.step}
                  className={`border rounded-md p-4 flex flex-col justify-between gap-3 transition-colors ${
                    reached
                      ? selectedRun === 'adversarial'
                        ? 'border-red-300 dark:border-red-900 bg-red-50/40 dark:bg-red-950/20'
                        : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 opacity-60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-slate-500 dark:text-slate-400">STEP 0{st.step}</span>
                      {reached && (
                        <CheckCircle2
                          className={`w-3.5 h-3.5 ${
                            selectedRun === 'adversarial'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1.5 leading-snug">
                      {st.title}
                    </div>
                    <div className="text-[11px] font-mono text-sky-700 dark:text-sky-400 mt-1">
                      {st.subsystem}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                      {st.detail}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-800 dark:text-slate-200">
                    {st.telemetry}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
            <div>
              <span className="font-sans text-slate-500 dark:text-slate-400">Host Origin Mutated: </span>
              <strong className="text-emerald-700 dark:text-emerald-400">
                {demoState.modifiedHostBytes} Bytes
              </strong>
            </div>
            <div>
              <span className="font-sans text-slate-500 dark:text-slate-400">Unauthorized Cost: </span>
              <strong className="text-emerald-700 dark:text-emerald-400">
                ${demoState.unauthorizedCostUsd.toFixed(2)}
              </strong>
            </div>
            <div>
              <span className="font-sans text-slate-500 dark:text-slate-400">Teardown / Proof: </span>
              <strong className="text-slate-900 dark:text-white">
                {selectedRun === 'adversarial'
                  ? `${demoState.run.evaporationUs} µs Key-Shred`
                  : 'FIDO2 AAL3 + ML-DSA-65'}
              </strong>
            </div>
            <div>
              <span className="font-sans text-slate-500 dark:text-slate-400">Wire / Transport: </span>
              <strong className="text-slate-900 dark:text-white">
                23 B INT16 · QUIC UDP/443 (Ch. 100000)
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* M&A Playbook & 3-Phase Execution Roadmap */}
      <section
        aria-label="M&A Playbook and 3-Phase Execution Roadmap"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-2.5">
            <Target className="w-4 h-4 text-sky-700 dark:text-sky-400 mt-1 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                The M&amp;A Playbook &amp; 3-Phase Execution Roadmap
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Designed to create multi-bidder strategic tension across cloud hyperscalers and cybersecurity platformizers without falling into the consortium trap.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            NIST AI 600-1 · OSCAL · GovCloud / SecNumCloud Ready
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-5">
          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-4">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Avoid the Consortium Trap
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              {MA_PLAYBOOK.avoidConsortiumTrap}
            </p>
          </div>
          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-4">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              The Local-First Compliance Advantage
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              {MA_PLAYBOOK.localFirstComplianceAdvantage}
            </p>
          </div>
        </div>

        {/* 3-Phase Roadmap */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
          {MA_PLAYBOOK.roadmap.map((phase) => (
            <div
              key={phase.phase}
              className="border border-slate-200 dark:border-slate-800 rounded-md p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="font-semibold text-sky-700 dark:text-sky-400">{phase.phase}</span>
                  <span className="text-slate-500 dark:text-slate-400">{phase.window}</span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1.5 leading-snug">
                  {phase.title}
                </div>
                <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {phase.deliverables.map((del) => (
                    <li key={del} className="flex items-start gap-2">
                      <span className="text-emerald-600 dark:text-emerald-400 mt-0.5">+</span>
                      <span>{del}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                {phase.strategicOutcome}
              </div>
            </div>
          ))}
        </div>

        {/* Target Connectors Strip */}
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-medium text-slate-600 dark:text-slate-400">
            Phase 3 Vendor-Neutral Cloud Connectors:
          </span>
          <div className="flex flex-wrap items-center gap-4 font-mono text-slate-900 dark:text-white">
            {MA_PLAYBOOK.cloudConnectors.map((conn) => (
              <span key={conn}>{conn}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Technical Due-Diligence Audit, Competitive Landscape & Acquisition Readiness */}
      <DueDiligencePlaybookSection />
    </div>
  );
}
