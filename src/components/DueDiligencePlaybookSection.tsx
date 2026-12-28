import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Layers,
  Scale,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  AI_SECURITY_MA_COMPS,
  buildDueDiligenceAuditMarkdown,
  COMPETITIVE_LANDSCAPE_2026,
  COMPLIANCE_COST_COMPARISON,
  COMPLIANCE_MANDATES_2026,
  DEFAULT_DILIGENCE_STATES,
  DILIGENCE_PILLARS,
  DiligenceStatus,
  evaluateDueDiligenceReadiness,
  FOUR_TIER_CONTAINMENT_STACK,
  HYBRID_SILICON_SPLIT,
  MARKET_FRACTURE_STATS,
} from '../engine/dueDiligenceEngine';

type PlaybookTab = 'landscape-ma' | 'containment-silicon' | 'compliance' | 'readiness';

const STATUS_CYCLE: DiligenceStatus[] = ['gap', 'in-progress', 'ready'];

const STATUS_LABELS: Record<DiligenceStatus, string> = {
  gap: 'Gap Open',
  'in-progress': 'In Progress',
  ready: 'Diligence Ready',
};

export function DueDiligencePlaybookSection() {
  const [activeTab, setActiveTab] = useState<PlaybookTab>('landscape-ma');
  const [diligenceStatuses, setDiligenceStatuses] = useState<Record<string, DiligenceStatus>>(
    DEFAULT_DILIGENCE_STATES
  );

  const readiness = useMemo(
    () => evaluateDueDiligenceReadiness(diligenceStatuses),
    [diligenceStatuses]
  );

  const handleCycleStatus = (pillarId: string) => {
    setDiligenceStatuses((prev) => {
      const current = prev[pillarId] ?? 'gap';
      const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(current) + 1) % STATUS_CYCLE.length];
      return { ...prev, [pillarId]: next };
    });
  };

  const handleSetAllStatus = (status: DiligenceStatus) => {
    const next: Record<string, DiligenceStatus> = {};
    for (const pillar of DILIGENCE_PILLARS) {
      next[pillar.id] = status;
    }
    setDiligenceStatuses(next);
  };

  const handleExportAudit = () => {
    const md = buildDueDiligenceAuditMarkdown(diligenceStatuses);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'VEKLOM-Technical-Due-Diligence-and-Acquisition-Playbook.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Technical Due-Diligence and Acquisition Playbook"
      className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-900 dark:text-white">NOVEMBER 2026 AUDIT</span>
            <span aria-hidden="true">·</span>
            <span>ARCHITECTURE HARDENING &amp; ACQUISITION PLAYBOOK</span>
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-1">
            Market Fracture, 2026 Hyperscaler Blind Spots &amp; Acquisition-Grade Diligence
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            Grounded in HyperFRAME Research Q3 2026 enterprise data, 28 AI security acquisitions ($180M–$32B), 4-tier microVM/eBPF/WASI containment, and an interactive 6-pillar buyer diligence scorecard.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportAudit}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export Diligence Playbook (.md)
        </button>
      </div>

      {/* Key 2026 Market Fracture Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs font-mono tabular-nums">
        <div className="px-5 py-3.5">
          <div className="font-sans text-slate-500 dark:text-slate-400">Sovereignty Priority (Q3 2026)</div>
          <div className="text-base font-bold text-slate-950 dark:text-white mt-0.5">
            {MARKET_FRACTURE_STATS.sovereigntyVeryImportantPct}%
          </div>
          <div className="font-sans text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
            Only {MARKET_FRACTURE_STATS.managedGovernancePct}% have managed AI governance
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="font-sans text-slate-500 dark:text-slate-400">Multi-Workflow Prod Agents</div>
          <div className="text-base font-bold text-amber-700 dark:text-amber-400 mt-0.5">
            {MARKET_FRACTURE_STATS.multiWorkflowAgentsPct}%
          </div>
          <div className="font-sans text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
            89% stalled by custody &amp; audit fear
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="font-sans text-slate-500 dark:text-slate-400">AI Security M&amp;A (2024–2026)</div>
          <div className="text-base font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
            {MARKET_FRACTURE_STATS.aiSecurityAcquisitions2024To2026} Deals
          </div>
          <div className="font-sans text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
            Specialists: {MARKET_FRACTURE_STATS.specialistExitRange}
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="font-sans text-slate-500 dark:text-slate-400">Diligence Readiness Score</div>
          <div className="text-base font-bold text-sky-700 dark:text-sky-400 mt-0.5">
            {readiness.readyCount}/{readiness.totalCount} Ready ({readiness.readinessPct}%)
          </div>
          <div className="font-sans text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            {readiness.valuationBand}
          </div>
        </div>
      </div>

      {/* Segmented Navigation Bar */}
      <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Due-Diligence Playbook Sections">
        {[
          { id: 'landscape-ma' as const, label: 'Competitive Landscape & M&A Comps' },
          { id: 'containment-silicon' as const, label: '4-Tier Containment & Hybrid Silicon' },
          { id: 'compliance' as const, label: '2026 Compliance Economics' },
          { id: 'readiness' as const, label: `Diligence Readiness (${readiness.readyCount}/${readiness.totalCount})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-600 dark:bg-sky-600 dark:text-white'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Competitive Landscape & M&A Comps */}
      {activeTab === 'landscape-ma' && (
        <div className="p-6 space-y-6">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <Scale className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" aria-hidden="true" />
                2026 Hyperscaler &amp; Sandbox Landscape — Where Their Walled-Garden Blind Spot Lies
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                Veklom Wedge: Vendor-Neutral Local-First Custody
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Platform / Competitor</th>
                    <th className="py-2.5 px-4">Key 2025–2026 Capabilities Shipped</th>
                    <th className="py-2.5 px-4 text-slate-900 dark:text-white">
                      Architectural Limitation (Veklom&apos;s Opening)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {COMPETITIVE_LANDSCAPE_2026.map((row) => (
                    <tr key={row.platform} className="align-top hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {row.platform}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 leading-relaxed max-w-[380px]">
                        {row.capabilities2026}
                      </td>
                      <td className="py-3 px-4 text-slate-800 dark:text-slate-200 leading-relaxed max-w-[380px]">
                        {row.architecturalLimitation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                Verified 2024–2026 AI Security Strategic Acquisitions ($180M – $32B)
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                Solo Pre-Revenue Cap: {MARKET_FRACTURE_STATS.soloProfitMultipleRange}
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Target</th>
                    <th className="py-2.5 px-4">Strategic Acquirer</th>
                    <th className="py-2.5 px-4 text-right">Disclosed / Reported Value</th>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4">Acquirer Product Anchor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {AI_SECURITY_MA_COMPS.map((deal) => (
                    <tr key={deal.target} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {deal.target}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {deal.acquirer}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {deal.reportedValue}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                        {deal.category}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {deal.productIntegration}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: 4-Tier Containment & Hybrid Silicon */}
      {activeTab === 'containment-silicon' && (
        <div className="p-6 space-y-6">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <Layers className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" aria-hidden="true" />
                Vek-Contain-URS Four-Tier Containment Stack (Beyond Shared-Kernel runc Docker)
              </div>
              <span className="text-xs font-mono text-amber-800 dark:text-amber-400">
                Mitigates CVE-2025-31133/52565/52881 &amp; CVE-2026-103916 (CVSS 8.2)
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Isolation Tier</th>
                    <th className="py-2.5 px-4">2026 Technology</th>
                    <th className="py-2.5 px-4">Security Boundary Enforced</th>
                    <th className="py-2.5 px-4">Measured Overhead</th>
                    <th className="py-2.5 px-4">Role in Vek-Contain-URS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {FOUR_TIER_CONTAINMENT_STACK.map((row) => (
                    <tr key={row.tier} className="align-top hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white max-w-[170px]">
                        {row.tier}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-sky-700 dark:text-sky-400 max-w-[180px]">
                        {row.technology}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 leading-relaxed max-w-[260px]">
                        {row.securityBoundary}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400 max-w-[170px]">
                        {row.overheadProfile}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 leading-relaxed max-w-[220px]">
                        {row.veklomRole}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Hybrid CPU / GPU Execution Split (Replaces Retired Software-GPU &amp; Seked Claims)
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                AIP + ANP · OpenSSF OMS · RFC 8693 OBO · 1% → 5% → 100% Canary
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Workload Layer</th>
                    <th className="py-2.5 px-4">Optimal Silicon Target</th>
                    <th className="py-2.5 px-4">Why This Split Wins</th>
                    <th className="py-2.5 px-4">Verified 2026 Engineering Basis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {HYBRID_SILICON_SPLIT.map((row) => (
                    <tr key={row.workloadLayer} className="align-top hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {row.workloadLayer}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                        {row.optimalSilicon}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 leading-relaxed">
                        {row.productionAdvantage}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 leading-relaxed">
                        {row.verified2026Basis}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Compliance Economics */}
      {activeTab === 'compliance' && (
        <div className="p-6 space-y-6">
          <div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mb-3">
              Binding 2026–2031 Sovereign AI &amp; Post-Quantum Mandates
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {COMPLIANCE_MANDATES_2026.map((item) => (
                <div
                  key={item.mandate}
                  className="border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 rounded-md p-4 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">{item.mandate}</span>
                      <span className="font-mono text-[11px] text-sky-700 dark:text-sky-400">
                        {item.effectiveDate}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                      {item.requirement}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    {item.veklomAdvantage}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mb-3">
              Compliance Capital Efficiency: Multi-Tenant SaaS vs. Veklom Local-First Appliance
            </div>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Compliance Path</th>
                    <th className="py-2.5 px-4 text-right">Estimated Cost</th>
                    <th className="py-2.5 px-4">Timeline</th>
                    <th className="py-2.5 px-4">Strategic Capital Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {COMPLIANCE_COST_COMPARISON.map((row) => (
                    <tr key={row.path} className="align-top hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {row.path}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                        {row.estimatedCost}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {row.timeline}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 leading-relaxed">
                        {row.notes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Interactive 6-Pillar Due-Diligence Readiness Checklist */}
      {activeTab === 'readiness' && (
        <div className="p-6 space-y-5">
          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono">
                <ShieldCheck className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span className="font-semibold text-slate-900 dark:text-white">
                  {readiness.valuationBand}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-600 dark:text-slate-400">
                  {readiness.readyCount}/{readiness.totalCount} Ready · {readiness.inProgressCount} In Progress · {readiness.gapCount} Gap
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                <strong className="font-medium text-slate-800 dark:text-slate-200">Next Leverage Gate:</strong>{' '}
                {readiness.nextMilestone}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDiligenceStatuses(DEFAULT_DILIGENCE_STATES)}
                className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                Current Q4 Baseline
              </button>
              <button
                type="button"
                onClick={() => handleSetAllStatus('ready')}
                className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer whitespace-nowrap shrink-0"
              >
                Simulate Full Exit Ready
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Diligence Pillar</th>
                  <th className="py-2.5 px-4">What Buyers Inspect First</th>
                  <th className="py-2.5 px-4">Gap to Close</th>
                  <th className="py-2.5 px-4">Target Artifact</th>
                  <th className="py-2.5 px-4 text-right">Status (Click to Toggle)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {DILIGENCE_PILLARS.map((pillar) => {
                  const status = diligenceStatuses[pillar.id] ?? 'gap';
                  return (
                    <tr key={pillar.id} className="align-top hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {pillar.pillar}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 leading-relaxed max-w-[220px]">
                        {pillar.buyerFocus}
                      </td>
                      <td className="py-3 px-4 text-amber-800 dark:text-amber-400 leading-relaxed max-w-[230px]">
                        {pillar.currentGap}
                      </td>
                      <td className="py-3 px-4 text-slate-800 dark:text-slate-200 leading-relaxed max-w-[260px]">
                        {pillar.targetArtifact}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleCycleStatus(pillar.id)}
                          aria-label={`Toggle status for ${pillar.pillar}, currently ${STATUS_LABELS[status]}`}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono font-medium rounded-md border transition-colors cursor-pointer ${
                            status === 'ready'
                              ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                              : status === 'in-progress'
                                ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                                : 'border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                          }`}
                        >
                          {status === 'ready' && (
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {STATUS_LABELS[status]}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
