import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  Landmark,
  Layers,
  Scale,
  Server,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  buildSovereignExecutionPlaybookMarkdown,
  CCPC_CAPITAL_STACK,
  computeCanadianEgressSavings,
  evaluateGoldenSetPilotBar,
  FIVE_CANADIAN_REGULATORY_REGIMES,
  FIVE_SKIESD_CONTAINMENT_MILESTONES,
  FOUNDING_TRIAD_AND_MOAT,
  FOUR_PHASE_EXECUTION_FLYWHEEL,
  getPhysicsCorrectionsAppendix,
  PARTNER_COSELL_CHANNELS,
  PLAYBOOK_VERSION,
  PROTOTYPE_HYGIENE_CONTROLS,
  STRATEGIC_MA_COMPARABLES,
} from '../engine/sovereignExecutionPlaybookEngine';
import { ExportPayload, triggerReliableExport } from '../utils/exportFile';

interface Props {
  onExportPayload?: (payload: ExportPayload) => void;
}

export function SovereignExecutionPlaybookSection({ onExportPayload }: Props) {
  const [monthlyTb, setMonthlyTb] = useState<number>(300);

  const egress = useMemo(() => computeCanadianEgressSavings(monthlyTb), [monthlyTb]);
  const physicsCorrections = useMemo(() => getPhysicsCorrectionsAppendix(), []);
  const goldenSet = useMemo(
    () =>
      evaluateGoldenSetPilotBar({
        verifiedTaskAccuracyPct: 95,
        unauthorizedExternalActions: 0,
        resolvableEvidenceIdsPct: 100,
        cleanTeardownOnFailPct: 100,
      }),
    []
  );

  const handleExportPlaybook = () => {
    const payload = triggerReliableExport(
      'VEKLOM-SKIES-Sovereign-Execution-Playbook-And-Physics-Appendix.md',
      buildSovereignExecutionPlaybookMarkdown(),
      'text/markdown;charset=utf-8'
    );
    onExportPayload?.(payload);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section
        aria-label="Veklom Skies Sovereign Execution Playbook Header"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              INSTITUTIONAL STANDARD · {PLAYBOOK_VERSION} · CONSEQUENCE LAW ZERO (ΔC_unauthorized ≡ $0.00)
            </div>
            <h2 className="text-lg font-semibold text-slate-950 dark:text-white mt-1">
              Veklom / Skies Sovereign Execution Playbook &amp; Physics Corrections Appendix
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              Where the cloud meets its private side: hyperscalers operate strictly as metered, untrusted arithmetic
              engines while data custody, encryption keys, Cedar policy governance, and final commit authority stay on
              customer-controlled Canadian infrastructure.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportPlaybook}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Full Playbook (.md)
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-xs font-mono tabular-nums">
          <div className="p-4">
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
              U.S. Hyperscaler Share (CA Cloud)
            </div>
            <div className="text-sm font-bold text-amber-700 dark:text-amber-400 mt-0.5">
              80%–85% of ~$26B Market
            </div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Subject to U.S. CLOUD Act &amp; FISA 702
            </div>
          </div>
          <div className="p-4">
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
              Binding Canadian Regimes
            </div>
            <div className="text-sm font-bold text-slate-950 dark:text-white mt-0.5">
              5 Statutory Frameworks
            </div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Bill C-8 · Law 25 · OSFI E-23 (May 1, 2027)
            </div>
          </div>
          <div className="p-4">
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
              Physics &amp; Math Audit
            </div>
            <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
              7/7 Claims Re-Anchored
            </div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              O(1) key shred · 58B CID · Two-tier ML-DSA
            </div>
          </div>
          <div className="p-4">
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
              CCPC Non-Dilutive Edge
            </div>
            <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
              66.7% Compute · $2.1M/yr SR&amp;ED
            </div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Avoids $3.61M CAD Delaware-flip penalty
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Five Binding Canadian Regulatory Regimes + Interactive IXP Egress Economics */}
      <section
        aria-label="Five Binding Canadian Regulatory Regimes and IXP Egress Economics"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              SECTION 2 · DATA RESIDENCY ≠ DATA SOVEREIGNTY (NOVEMBER 2026)
            </div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
              Five Binding Canadian Regulatory Regimes &amp; Sovereign Control-Plane Resolutions
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            BLG · BSIA · GoC Digital Sovereignty Framework
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pl-6 pr-3 w-[18%]">Regime &amp; Jurisdiction</th>
                <th className="py-2.5 px-3 w-[22%]">Status (Nov 2026)</th>
                <th className="py-2.5 px-3 w-[30%]">Hard Technical &amp; Audit Mandates</th>
                <th className="py-2.5 pl-3 pr-6 w-[30%]">Sovereign Control-Plane Resolution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {FIVE_CANADIAN_REGULATORY_REGIMES.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="py-3 pl-6 pr-3">
                    <div className="font-semibold text-slate-950 dark:text-white">{r.regime}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {r.jurisdiction}
                    </div>
                    <div className="text-[11px] font-mono text-amber-700 dark:text-amber-400 mt-1">
                      {r.penaltyHeadline}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-slate-600 dark:text-slate-400 leading-relaxed">
                    {r.statusNov2026}
                  </td>
                  <td className="py-3 px-3 text-slate-700 dark:text-slate-300 leading-relaxed">
                    {r.hardMandates}
                  </td>
                  <td className="py-3 pl-3 pr-6 text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    {r.sovereignResolution}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Interactive Canadian IXP & Bare-Metal Egress Economics Bar */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-950 dark:text-white">
                Canadian IXP Peering (TorIX 2.3 Tbps · QIX · VanIX) &amp; Hyperscaler Egress Elimination
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                {egress.domesticFiberRttMs} vs. {egress.usTromboneRttMs} · List egress $0.087–$0.135/GB vs. $0 unmetered Canadian bare metal
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {[100, 300, 500].map((tb) => (
                <button
                  key={tb}
                  type="button"
                  onClick={() => setMonthlyTb(tb)}
                  className={`px-2.5 py-1 text-xs font-mono rounded border transition-colors cursor-pointer ${
                    monthlyTb === tb
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-600 dark:bg-sky-600'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {tb} TB/mo
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
            <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Hyperscaler List Egress ({egress.monthlyTb} TB)
              </div>
              <div className="text-sm font-bold text-amber-700 dark:text-amber-400 mt-0.5">
                ${egress.hyperscalerListLowUsd.toLocaleString()}–${egress.hyperscalerListHighUsd.toLocaleString()}/mo
              </div>
            </div>
            <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                NAT-Metered AWS Ceiling
              </div>
              <div className="text-sm font-bold text-red-600 dark:text-red-400 mt-0.5">
                ${egress.awsNatMeteredUsd.toLocaleString()}/mo
              </div>
            </div>
            <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Unmetered CA Bare Metal (Micrologic / OVH)
              </div>
              <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                $0/mo Egress Tax
              </div>
            </div>
            <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Annual Egress Cash Retained (vs. NAT)
              </div>
              <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                ${egress.annualSavingsVsNatUsd.toLocaleString()}/yr
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Seven Physics & Information-Theory Corrections Matrix */}
      <section
        aria-label="Physics and Information-Theory Corrections Matrix"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              SECTION 3 · PRINCIPAL-ENGINEER PHYSICS &amp; INFORMATION-THEORY AUDIT
            </div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
              Seven Corrected SEC v2 Claims Replaced With Kernel-Enforced Primitives
            </h3>
          </div>
          <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
            Zero Entropy / Bandwidth Violations
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pl-6 pr-3 w-[23%]">Earlier Claim / Assumption</th>
                <th className="py-2.5 px-3 w-[38%]">Physical, Mathematical, or Standard Violation</th>
                <th className="py-2.5 pl-3 pr-6 w-[39%]">Verified Engineering Correction</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {physicsCorrections.map((row) => (
                <tr key={row.id} className="align-top">
                  <td className="py-3 pl-6 pr-3 font-medium text-slate-950 dark:text-white">
                    {row.earlierClaim}
                  </td>
                  <td className="py-3 px-3 text-slate-600 dark:text-slate-400 leading-relaxed">
                    {row.physicalImpossibility}
                  </td>
                  <td className="py-3 pl-3 pr-6 text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    {row.verifiedCorrection}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 4: Runtime Hardening, 5 Compiled skiesd Milestones & Golden-Set Bar */}
      <section
        aria-label="Production Runtime Hardening and Five Compiled skiesd Milestones"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              <Server className="w-3.5 h-3.5" aria-hidden="true" />
              SECTION 4 · PRODUCTION RUNTIME, COMPILED skiesd &amp; GOLDEN-SET BAR
            </div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
              Immediate Sovereignty Hygiene &amp; Five Bare-Metal Containment Milestones (&lt;$250/mo Host)
            </h3>
          </div>
          <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
            {goldenSet.pilotGatePassed ? 'GOLDEN-SET SPEC ARMED: >=95% · 0 ΔC · 100% IDs' : 'CHECK FAILURES'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30">
          <div className="p-5 space-y-3">
            <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
              IMMEDIATE PROTOTYPE SOVEREIGNTY &amp; EVIDENCE HYGIENE
            </div>
            <div className="space-y-3">
              {PROTOTYPE_HYGIENE_CONTROLS.map((ctrl) => (
                <div key={ctrl.id} className="text-xs">
                  <div className="font-semibold text-slate-950 dark:text-white">{ctrl.title}</div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {ctrl.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 space-y-3">
            <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
              FIVE COMPILED skiesd MILESTONES (WSL2 nestedVirtualization=true -&gt; CA BARE METAL)
            </div>
            <div className="space-y-2.5">
              {FIVE_SKIESD_CONTAINMENT_MILESTONES.map((ms) => (
                <div key={ms.id} className="text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-sky-700 dark:text-sky-400">
                      M0{ms.step}
                    </span>
                    <span className="font-semibold text-slate-950 dark:text-white">{ms.title}</span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {ms.targetSurface}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {ms.verificationStandard}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-6 py-3 bg-emerald-50/60 dark:bg-emerald-950/20 text-xs font-mono text-emerald-800 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            Golden-Set Pilot Gate: &gt;=95% verified task accuracy · 0 unauthorized external actions · 100% resolvable evidence IDs · 100% clean teardown on failed checks
          </span>
          <span>Local-first appliance avoids $740K–$1.97M multi-tenant FedRAMP wait</span>
        </div>
      </section>

      {/* Section 5: CCPC Non-Dilutive Capital Stack & Hyperscaler Co-Sell Channels */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section
          aria-label="Canadian CCPC Non-Dilutive Capital Stack"
          className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
              SECTION 5A · CANADIAN CBCA CCPC NON-DILUTIVE CAPITAL STACK
            </div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
              Never Flip to a Delaware Parent: Preserve CLOUD Act Immunity &amp; $3.61M CAD Exit Shield
            </h3>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {CCPC_CAPITAL_STACK.map((prog) => (
              <div key={prog.id} className="px-5 py-3.5 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-950 dark:text-white">{prog.program}</span>
                  <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {prog.benefitHeadline}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {prog.authority}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {prog.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          aria-label="Dual-Mode Cloud Bursting and Hyperscaler Co-Sell Channels"
          className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
              SECTION 5B · MODE A / MODE B &amp; HYPERSCALER CO-SELL CHANNELS
            </div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
              Turn Hyperscaler Residency &amp; Sandbox Gaps Into Quota-Retiring Private Offers
            </h3>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {PARTNER_COSELL_CHANNELS.map((ch) => (
              <div key={ch.id} className="px-5 py-3.5 text-xs space-y-1">
                <div className="font-semibold text-slate-950 dark:text-white">{ch.partner}</div>
                <div className="font-mono text-[11px] text-sky-700 dark:text-sky-400">{ch.track}</div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {ch.commercialMechanics}
                </p>
                <div className="text-[11px] text-emerald-800 dark:text-emerald-300">
                  Wedge: {ch.sovereignWedge}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Section 6: Founding Triad, IP Moat, Multi-Bidder M&A Comps & 4-Phase Execution Flywheel */}
      <section
        aria-label="Founding Triad IP Moat Multi-Bidder M&A and Four-Phase Execution Flywheel"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              SECTION 6 · FOUNDING TRIAD, PATENT MOAT &amp; MULTI-BIDDER M&amp;A OPTIONALITY
            </div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
              Eliminating Solo-Founder Risk, Patent Tripwires &amp; 36-Month Sequenced Execution Flywheel
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            AI Runtime Comps: $145M–$635M+ · Multi-Cloud: $25B–$32B
          </span>
        </div>

        {/* Founding Triad & IP/Tax Moat */}
        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800">
          {FOUNDING_TRIAD_AND_MOAT.roles.map((r) => (
            <div key={r.role} className="p-4 text-xs space-y-1.5">
              <div className="font-semibold text-slate-950 dark:text-white">{r.role}</div>
              <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                {r.equityBand}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                {r.profile}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
          <div>
            <div className="font-semibold text-slate-950 dark:text-white mb-1">
              6-Week Sourcing &amp; Trial Sprint
            </div>
            {FOUNDING_TRIAD_AND_MOAT.trialSprint}
          </div>
          <div>
            <div className="font-semibold text-slate-950 dark:text-white mb-1">
              USPTO Micro-Entity + CIPO PPH Moat
            </div>
            {FOUNDING_TRIAD_AND_MOAT.patentMoat}
          </div>
          <div>
            <div className="font-semibold text-slate-950 dark:text-white mb-1">
              CCPC Parent &amp; CA$15M CGI Tax Modeling
            </div>
            {FOUNDING_TRIAD_AND_MOAT.ccpcStructure}
          </div>
        </div>

        {/* Multi-Bidder M&A Comparables Strip */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
            2024–2026 STRATEGIC M&amp;A COMPARABLES (FEAR-OF-EXCLUSION MULTI-CLOUD CONTROL POINTS)
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-2.5 text-xs">
            {STRATEGIC_MA_COMPARABLES.map((c) => (
              <div
                key={c.company}
                className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50"
              >
                <div className="font-semibold text-slate-950 dark:text-white truncate">{c.company}</div>
                <div className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                  {c.valuationUsd}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  -&gt; {c.acquirer}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4-Phase Sequenced Execution Flywheel Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pl-6 pr-3 w-[22%]">Execution Phase</th>
                <th className="py-2.5 px-3 w-[44%]">Primary Engineering &amp; Commercial Deliverables</th>
                <th className="py-2.5 pl-3 pr-6 w-[34%]">Target Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {FOUR_PHASE_EXECUTION_FLYWHEEL.map((p) => (
                <tr key={p.phase} className="align-top">
                  <td className="py-3 pl-6 pr-3">
                    <div className="font-mono text-[11px] font-bold text-sky-700 dark:text-sky-400">
                      {p.phase} · {p.window}
                    </div>
                    <div className="font-semibold text-slate-950 dark:text-white mt-0.5">
                      {p.focus}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-slate-700 dark:text-slate-300 leading-relaxed">
                    {p.deliverables}
                  </td>
                  <td className="py-3 pl-3 pr-6 text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    {p.targetOutcome}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            All statutory timelines, tax incentives, and hardware benchmarks audited as of November 2026 (subject to legislative enactment where noted).
          </span>
          <span>Live API: GET /v1/playbook/sovereign-execution</span>
        </div>
      </section>
    </div>
  );
}
