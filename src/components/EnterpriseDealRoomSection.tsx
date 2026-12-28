import React, { useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Landmark,
  Layers,
  RotateCcw,
  Scale,
  Server,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  buildFortune500DealRoomMarkdown,
  COMMAND_LIFECYCLE_BLUEPRINT,
  DEFAULT_FLYWHEEL_INPUTS,
  EXTRA_ADDON_OFFERINGS,
  FlywheelSimulationInputs,
  FORTUNE500_LEGAL_CLAUSES,
  OWNERSHIP_LIFECYCLE_MATRIX,
  PAYMENT_BANK_BLUEPRINT,
  PRICING_TIERS,
  simulateCommercialFlywheel,
} from '../engine/enterpriseDealRoomEngine';
import {
  INPUT_FIELD_LIMITS,
  ROUTE_RATE_POLICIES,
  SOVEREIGN_CANADIAN_ZONES,
} from '../engine/rateLimitEngine';
import { copyTextReliably, ExportPayload, triggerReliableExport } from '../utils/exportFile';
import { ExportPreviewModal } from './ExportPreviewModal';

type DealRoomSubTab = 'ownership' | 'limits' | 'pricing' | 'flywheel';

interface LiveAuditProbeResult {
  status: number;
  rateLimitLimit: string;
  rateLimitRemaining: string;
  measuredServerMs: string;
  responseSha256: string;
  xContentTypeOptions: string;
  devKvmAvailable: boolean;
  zoneCount: number;
  policyCount: number;
  checkedAt: string;
  error?: string;
}

function formatCad(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-CA')} CAD`;
}

export function EnterpriseDealRoomSection() {
  const [activeTab, setActiveTab] = useState<DealRoomSubTab>('ownership');
  const [inputs, setInputs] = useState<FlywheelSimulationInputs>(DEFAULT_FLYWHEEL_INPUTS);
  const [founderName, setFounderName] = useState<string>('Founder / Sovereign Licensor');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportPayload, setExportPayload] = useState<ExportPayload | null>(null);
  const [liveProbe, setLiveProbe] = useState<LiveAuditProbeResult | null>(null);
  const [isProbing, setIsProbing] = useState<boolean>(false);

  const sim = useMemo(() => simulateCommercialFlywheel(inputs), [inputs]);

  const updateNumericInput = <K extends keyof FlywheelSimulationInputs>(
    key: K,
    raw: string
  ) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    setInputs((prev) => ({ ...prev, [key]: parsed }));
  };

  const handleCopy = async (id: string, text: string) => {
    await copyTextReliably(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleExportDealRoom = () => {
    const markdown = buildFortune500DealRoomMarkdown(sim, founderName);
    const payload = triggerReliableExport(
      'Veklom-Fortune500-Deal-Room-And-Flywheel.md',
      markdown,
      'text/markdown;charset=utf-8'
    );
    setExportPayload(payload);
  };

  const handleProbeLiveServer = async () => {
    setIsProbing(true);
    try {
      const response = await fetch('/v1/enterprise/audit-status', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      const json = (await response.json()) as {
        sovereignZoneAllowlist?: string[];
        routeRatePolicies?: unknown[];
        hostProbe?: { devKvmAvailable?: boolean };
      };
      setLiveProbe({
        status: response.status,
        rateLimitLimit: response.headers.get('x-ratelimit-limit') ?? 'n/a',
        rateLimitRemaining: response.headers.get('x-ratelimit-remaining') ?? 'n/a',
        measuredServerMs: response.headers.get('x-measured-server-ms') ?? 'n/a',
        responseSha256: response.headers.get('x-response-sha256') ?? 'n/a',
        xContentTypeOptions: response.headers.get('x-content-type-options') ?? 'n/a',
        devKvmAvailable: Boolean(json.hostProbe?.devKvmAvailable),
        zoneCount: Array.isArray(json.sovereignZoneAllowlist)
          ? json.sovereignZoneAllowlist.length
          : 0,
        policyCount: Array.isArray(json.routeRatePolicies) ? json.routeRatePolicies.length : 0,
        checkedAt: new Date().toLocaleTimeString(),
      });
    } catch (err) {
      setLiveProbe({
        status: 0,
        rateLimitLimit: 'n/a',
        rateLimitRemaining: 'n/a',
        measuredServerMs: 'n/a',
        responseSha256: 'n/a',
        xContentTypeOptions: 'n/a',
        devKvmAvailable: false,
        zoneCount: 0,
        policyCount: 0,
        checkedAt: new Date().toLocaleTimeString(),
        error: err instanceof Error ? err.message : 'Unable to reach /v1/enterprise/audit-status',
      });
    } finally {
      setIsProbing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Deal Room Header */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              FORTUNE-500 ENTERPRISE DEAL ROOM · OWNERSHIP · RATE LIMITS · LEGAL · XRO2 &amp; FLYWHEEL
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
              Hardened Ownership Lifecycle, Enforced Server Boundaries &amp; Commercial Blueprint
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Complete due-diligence package separating Founder IP, Customer Data custody, and clean-room OSS dependencies—paired with live Express rate-limit enforcement, Fortune-500 legal draft clauses, Canadian payment-bank architecture, XRO2 pricing, and the Nexus Protocol AdSense self-funding growth model.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleProbeLiveServer}
              disabled={isProbing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              {isProbing ? 'Probing Live Server...' : 'Verify Live Server Rate Limits & Boundaries'}
            </button>
            <button
              type="button"
              onClick={handleExportDealRoom}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Fortune-500 Deal Room (.md)
            </button>
          </div>
        </div>

        {/* Entity Identity Inputs */}
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="deal-room-entity"
              className="block text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
            >
              Licensor Corporate Entity (For Exported Legal &amp; Diligence Package)
            </label>
            <input
              id="deal-room-entity"
              type="text"
              value={inputs.founderEntityName}
              onChange={(e) =>
                setInputs((prev) => ({ ...prev, founderEntityName: e.target.value }))
              }
              className="w-full px-3 py-1.5 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="deal-room-founder"
              className="block text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
            >
              Founder / Principal Signatory Name
            </label>
            <input
              id="deal-room-founder"
              type="text"
              value={founderName}
              onChange={(e) => setFounderName(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Live Server Rate-Limit & Audit Probe Result Strip */}
        {liveProbe && (
          <div
            role="status"
            className={`mt-4 rounded-md border px-4 py-3 text-xs font-mono ${
              liveProbe.status === 200
                ? 'border-emerald-300 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                : 'border-red-300 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200'
            }`}
          >
            {liveProbe.error ? (
              <div>Live probe failed: {liveProbe.error}</div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  LIVE HTTP {liveProbe.status} · GET /v1/enterprise/audit-status ({liveProbe.checkedAt})
                </span>
                <span>X-RateLimit: {liveProbe.rateLimitRemaining}/{liveProbe.rateLimitLimit} RPM</span>
                <span>Server: {liveProbe.measuredServerMs} ms</span>
                <span>X-Content-Type-Options: {liveProbe.xContentTypeOptions}</span>
                <span>Zones: {liveProbe.zoneCount} CA · Routes: {liveProbe.policyCount}</span>
                <span>/dev/kvm: {String(liveProbe.devKvmAvailable)} (Honest 501 Gate)</span>
                <span className="text-[11px] opacity-85">
                  SHA-256: {liveProbe.responseSha256.slice(0, 16)}…
                </span>
              </div>
            )}
          </div>
        )}

        {/* 4-Subtab Navigation */}
        <div
          className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2"
          role="tablist"
          aria-label="Enterprise Deal Room Sections"
        >
          {(
            [
              { id: 'ownership', label: '1. Ownership, IP & Fortune-500 Legal', icon: Scale },
              { id: 'limits', label: '2. Rate Limits, Boundaries & Commands', icon: Server },
              { id: 'pricing', label: '3. Pricing Ladder, XRO2 & Payment Bank', icon: Landmark },
              { id: 'flywheel', label: '4. Nexus AdSense & Add-On Flywheel', icon: TrendingUp },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  selected
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-600 dark:bg-sky-600'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: OWNERSHIP, IP & FORTUNE-500 LEGAL DRAFT */}
      {activeTab === 'ownership' && (
        <div className="space-y-6">
          <div
            role="note"
            className="border border-amber-300 dark:border-amber-900/80 bg-amber-50/70 dark:bg-amber-950/30 rounded-lg px-5 py-3.5 flex items-start gap-3 text-xs text-amber-950 dark:text-amber-200"
          >
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-semibold">Canadian Legal &amp; IP Counsel Review Notice:</span>{' '}
              The ownership boundaries and Fortune-500 clauses below are structured enterprise working drafts designed to protect your title and accelerate procurement diligence. Have a licensed Canadian IP/corporate attorney finalize your MSA, patent filings, and HoldCo assignment before executing customer contracts.
            </div>
          </div>

          {/* Ownership Matrix */}
          <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Complete Chain-of-Title &amp; Ownership Lifecycle Matrix (Who Owns What)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Clean-room separation across Founder proprietary IP, Customer data custody, MIT/Apache-2.0 runtime libraries (0 vulnerabilities across 268 audited packages), and hardware-gated contracts.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pl-6 pr-3">Asset Domain</th>
                    <th className="py-2.5 px-3">Legal Owner</th>
                    <th className="py-2.5 px-3">License / Right</th>
                    <th className="py-2.5 pl-3 pr-6">Commercial &amp; Diligence Boundary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {OWNERSHIP_LIFECYCLE_MATRIX.map((row) => (
                    <tr key={row.id} className="align-top hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-3 pl-6 pr-3 font-medium text-slate-900 dark:text-slate-100 min-w-[220px]">
                        {row.assetDomain}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px]">
                        <span
                          className={
                            row.legalOwner === 'FOUNDER_LICENSOR'
                              ? 'text-sky-700 dark:text-sky-400 font-semibold'
                              : row.legalOwner === 'CUSTOMER_LICENSEE'
                                ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                : 'text-slate-700 dark:text-slate-300 font-semibold'
                          }
                        >
                          {row.ownerLabel}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 min-w-[180px]">
                        {row.licenseOrRight}
                      </td>
                      <td className="py-3 pl-3 pr-6 text-slate-600 dark:text-slate-400 min-w-[240px]">
                        {row.commercialRestriction}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Fortune-500 Legal Clauses */}
          <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                  Fortune-500 Enterprise Legal &amp; IP Claim Draft Schedule
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Designed for instant low-friction 30-day evaluation converting cleanly into a full Enterprise MSA while preserving 100% Founder IP and trade-secret claims.
                </p>
              </div>
              <span className="text-[11px] font-mono text-amber-700 dark:text-amber-400">
                COUNSEL-REVIEW DRAFT · CANADA
              </span>
            </div>
            <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
              {FORTUNE500_LEGAL_CLAUSES.map((clause) => (
                <div
                  key={clause.id}
                  className="border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 rounded-md p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-mono font-semibold text-sky-700 dark:text-sky-400">
                          {clause.clauseNumber}
                        </div>
                        <h4 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
                          {clause.title}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(clause.id, `${clause.clauseNumber} — ${clause.title}\n\n${clause.draftText}`)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      >
                        {copiedId === clause.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-500" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" aria-hidden="true" />
                            Copy Clause
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Fortune-500 Expectation:
                      </span>{' '}
                      {clause.fortune500Expectation}
                    </p>
                    <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed pt-1 border-t border-slate-200 dark:border-slate-800">
                      {clause.draftText}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: RATE LIMITS, BOUNDARIES & COMMAND CONNECTIVITY */}
      {activeTab === 'limits' && (
        <div className="space-y-6">
          {/* Command Connectivity Blueprint */}
          <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Complete Command &amp; Architecture Connectivity Blueprint (How · When · Why · Boundaries)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Maps every separated product surface (Consumer OS, WSL CLI, API/WebMCP, Corridor Shield) to its live Express route, RPM ceiling, operational purpose, and fail-closed guardrail.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pl-6 pr-3">Surface &amp; Command</th>
                    <th className="py-2.5 px-3">Connected Endpoint &amp; Limit</th>
                    <th className="py-2.5 px-3">When To Use</th>
                    <th className="py-2.5 px-3">Why To Use</th>
                    <th className="py-2.5 pl-3 pr-6">Enforced Boundary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {COMMAND_LIFECYCLE_BLUEPRINT.map((row) => (
                    <tr key={row.id} className="align-top hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-3 pl-6 pr-3 min-w-[230px]">
                        <div className="text-[11px] font-mono text-sky-700 dark:text-sky-400 font-semibold">
                          {row.surface}
                        </div>
                        <code className="block font-mono text-[11px] text-slate-900 dark:text-slate-100 mt-1 break-all">
                          {row.commandOrAction}
                        </code>
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap">
                        <div className="text-slate-900 dark:text-slate-100 font-semibold">
                          {row.connectedEndpoint}
                        </div>
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                          {row.rateLimitRpm} RPM (HTTP 429)
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 min-w-[170px]">
                        {row.whenToUse}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 min-w-[190px]">
                        {row.whyToUse}
                      </td>
                      <td className="py-3 pl-3 pr-6 text-slate-600 dark:text-slate-400 min-w-[200px]">
                        {row.enforcedBoundary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Live Server Rate-Limit Policies + Hard Input Caps */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <section className="xl:col-span-8 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                  Enforced Express Sliding-Window Rate Limits (13 Live Routes)
                </h3>
                <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                  HTTP 429 + Retry-After
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pl-6 pr-3">Route</th>
                      <th className="py-2 px-3">Ceiling</th>
                      <th className="py-2 pl-3 pr-6">Protection Rationale</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {ROUTE_RATE_POLICIES.map((p) => (
                      <tr key={p.routePattern} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                        <td className="py-2 pl-6 pr-3 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {p.routePattern}
                        </td>
                        <td className="py-2 px-3 font-mono tabular-nums text-sky-700 dark:text-sky-400 whitespace-nowrap">
                          {p.limitRpm} RPM
                        </td>
                        <td className="py-2 pl-3 pr-6 text-slate-600 dark:text-slate-400">
                          {p.rationale}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="xl:col-span-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Hard Server Input &amp; Residency Caps
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Enforced synchronously before parsing or executing any route.
                </p>
              </div>

              <div className="space-y-2 text-xs font-mono tabular-nums">
                <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Per-Field Payload Limits (HTTP 400 on Breach)
                </div>
                <div className="border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-200 dark:divide-slate-800">
                  <div className="px-3 py-2 flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">HTTP JSON Body</span>
                    <span className="font-semibold text-slate-900 dark:text-white">256 KB max</span>
                  </div>
                  <div className="px-3 py-2 flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">VekCode .asd source</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {INPUT_FIELD_LIMITS.maxAsdSourceChars.toLocaleString()} chars
                    </span>
                  </div>
                  <div className="px-3 py-2 flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">PII / Prompt payload</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {INPUT_FIELD_LIMITS.maxPiiTextChars.toLocaleString()} chars
                    </span>
                  </div>
                  <div className="px-3 py-2 flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">VirtualDB SQL query</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {INPUT_FIELD_LIMITS.maxSqlChars.toLocaleString()} chars
                    </span>
                  </div>
                  <div className="px-3 py-2 flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">WebMCP Tool Name</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {INPUT_FIELD_LIMITS.maxToolNameChars} chars
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs font-mono">
                <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Canadian Sovereign Zone Allowlist (HTTP 403 on Others)
                </div>
                <div className="border border-slate-200 dark:border-slate-800 rounded-md p-3 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap gap-1.5">
                  {SOVEREIGN_CANADIAN_ZONES.map((zone) => (
                    <span
                      key={zone}
                      className="px-2 py-0.5 text-[11px] rounded border border-emerald-300 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300"
                    >
                      {zone}
                    </span>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: PRICING LADDER (INCL. XRO2), ADD-ONS & PAYMENT BANK */}
      {activeTab === 'pricing' && (
        <div className="space-y-6">
          {/* 4-Tier Pricing Ladder */}
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {PRICING_TIERS.map((tier) => {
              const isXro2 = tier.id === 'xro2';
              return (
                <div
                  key={tier.id}
                  className={`rounded-lg border p-5 flex flex-col justify-between gap-4 ${
                    isXro2
                      ? 'border-sky-500 dark:border-sky-500 bg-sky-50/40 dark:bg-sky-950/25'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="text-[11px] font-mono font-semibold text-sky-700 dark:text-sky-400">
                      {tier.badge}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-950 dark:text-white">
                        {tier.name}
                      </h3>
                      <div className="mt-1.5 font-mono tabular-nums">
                        <span className="text-2xl font-bold text-slate-950 dark:text-white">
                          {tier.monthlyCad === 0
                            ? '$0'
                            : `$${tier.monthlyCad.toLocaleString('en-CA')}`}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {' '}
                          CAD / mo
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {tier.annualCad === 0
                          ? '30-Day Instant Evaluation'
                          : `$${tier.annualCad.toLocaleString('en-CA')} CAD / yr (Annual Prepay)`}
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 leading-snug pt-2 border-t border-slate-200 dark:border-slate-800">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">Buyer:</span>{' '}
                      {tier.targetBuyer}
                    </div>
                    <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                      {tier.rateLimitCeiling}
                    </div>

                    <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {tier.includedCapabilities.map((cap) => (
                        <li key={cap} className="flex items-start gap-1.5">
                          <span className="text-sky-600 dark:text-sky-400 font-bold mt-0.5">›</span>
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Upgrade Trigger:
                    </span>{' '}
                    {tier.upgradeTrigger}
                  </div>
                </div>
              );
            })}
          </section>

          {/* Extra High-Margin Add-Ons */}
          <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  High-Margin Extra Add-On Offerings (Funding Self-Sustaining Growth)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  82%–94% gross-margin modular expansions whose net margin recycles directly into B2B customer acquisition ads.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pl-6 pr-3">Add-On Module</th>
                    <th className="py-2.5 px-3">Price (CAD)</th>
                    <th className="py-2.5 px-3">Gross Margin</th>
                    <th className="py-2.5 px-3">Flywheel Role</th>
                    <th className="py-2.5 pl-3 pr-6">Deliverable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {EXTRA_ADDON_OFFERINGS.map((addon) => (
                    <tr key={addon.id} className="align-top hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-3 pl-6 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                        {addon.name}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap text-sky-700 dark:text-sky-400 font-semibold">
                        ${addon.priceCad.toLocaleString('en-CA')}{' '}
                        {addon.billingCycle === 'monthly' ? '/ mo' : 'one-time'}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                        {addon.grossMarginPct}%
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                        {addon.flywheelRole}
                      </td>
                      <td className="py-3 pl-3 pr-6 text-slate-600 dark:text-slate-400">
                        {addon.deliverable}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 5-Step Canadian Payment Bank & HoldCo Blueprint */}
          <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  5-Step Canadian Payment Bank, Cloud Marketplace &amp; Family Reserve Blueprint
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Structured so Fortune-500 clients buy via pre-approved AWS/Azure Marketplace budgets, SMBs check out via Stripe in &lt;3 minutes, and net profits sweep cleanly into Tax + Family HoldCo reserves.
                </p>
              </div>
              <span className="text-[11px] font-mono text-amber-700 dark:text-amber-400">
                VERIFY WITH CANADIAN CPA &amp; ESTATE LAWYER
              </span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {PAYMENT_BANK_BLUEPRINT.map((step) => (
                <div key={step.step} className="px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
                  <div className="lg:col-span-4">
                    <div className="text-[11px] font-mono font-bold text-sky-700 dark:text-sky-400">
                      RAIL 0{step.step}
                    </div>
                    <div className="font-semibold text-slate-950 dark:text-white mt-0.5">
                      {step.rail}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1">
                      {step.feeProfile}
                    </div>
                  </div>
                  <div className="lg:col-span-4 text-slate-700 dark:text-slate-300 leading-relaxed">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">Purpose:</span>{' '}
                    {step.purpose}
                  </div>
                  <div className="lg:col-span-4 text-slate-600 dark:text-slate-400 leading-relaxed">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">Execution:</span>{' '}
                    {step.actionItem}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: NEXUS PROTOCOL ADSENSE & ADD-ON GROWTH FLYWHEEL SIMULATOR */}
      {activeTab === 'flywheel' && (
        <div className="space-y-6">
          <div
            role="note"
            className="border border-sky-200 dark:border-sky-900/80 bg-sky-50/60 dark:bg-sky-950/25 rounded-lg px-5 py-3.5 text-xs text-slate-700 dark:text-slate-300"
          >
            <span className="font-semibold text-slate-950 dark:text-white">
              Deterministic Financial &amp; AdSense Policy Note:
            </span>{' '}
            Every number below is computed deterministically from your editable assumptions (including 3% payment fees, lean Canadian infrastructure cost, monthly churn, and fractional CAC carryover—zero fabricated guarantees). Nexus Protocol AdSense monetization must rely exclusively on organic utility traffic complying with Google AdSense publisher policies.
          </div>

          {/* Interactive Controls + Summary KPIs */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Editable Inputs */}
            <section className="xl:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                    Flywheel &amp; Nexus Protocol Assumptions
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Adjust starting seats, Add-On recycling, and Nexus AdSense inputs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInputs(DEFAULT_FLYWHEEL_INPUTS)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Reset
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label htmlFor="fw-pro" className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Start Pro ($499/mo)
                  </label>
                  <input
                    id="fw-pro"
                    type="number"
                    min={0}
                    max={500}
                    value={inputs.startingProCustomers}
                    onChange={(e) => updateNumericInput('startingProCustomers', e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="fw-ent" className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Start Enterprise ($2,950/mo)
                  </label>
                  <input
                    id="fw-ent"
                    type="number"
                    min={0}
                    max={100}
                    value={inputs.startingEnterpriseCustomers}
                    onChange={(e) => updateNumericInput('startingEnterpriseCustomers', e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="fw-xro2" className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Start XRO2 ($12,500/mo)
                  </label>
                  <input
                    id="fw-xro2"
                    type="number"
                    min={0}
                    max={50}
                    value={inputs.startingXro2Customers}
                    onChange={(e) => updateNumericInput('startingXro2Customers', e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="fw-cac" className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Blended B2B CAC (CAD)
                  </label>
                  <input
                    id="fw-cac"
                    type="number"
                    min={100}
                    max={10000}
                    step={50}
                    value={inputs.blendedCacCad}
                    onChange={(e) => updateNumericInput('blendedCacCad', e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="fw-addon-attach" className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Add-On Attach Rate (%)
                  </label>
                  <input
                    id="fw-addon-attach"
                    type="number"
                    min={0}
                    max={100}
                    value={inputs.addonAttachRatePct}
                    onChange={(e) => updateNumericInput('addonAttachRatePct', e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="fw-addon-recycle" className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Add-On Margin -&gt; Ads (%)
                  </label>
                  <input
                    id="fw-addon-recycle"
                    type="number"
                    min={0}
                    max={100}
                    value={inputs.addonRecycleToAdsPct}
                    onChange={(e) => updateNumericInput('addonRecycleToAdsPct', e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="fw-nexus-imp" className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Nexus Monthly Impressions
                  </label>
                  <input
                    id="fw-nexus-imp"
                    type="number"
                    min={0}
                    max={10000000}
                    step={25000}
                    value={inputs.nexusMonthlyImpressions}
                    onChange={(e) => updateNumericInput('nexusMonthlyImpressions', e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="fw-nexus-rpm" className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Nexus AdSense RPM (CAD)
                  </label>
                  <input
                    id="fw-nexus-rpm"
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={inputs.nexusAdsenseRpmCad}
                    onChange={(e) => updateNumericInput('nexusAdsenseRpmCad', e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="fw-nexus-recycle" className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Nexus AdSense -&gt; Ads (%)
                  </label>
                  <input
                    id="fw-nexus-recycle"
                    type="number"
                    min={0}
                    max={100}
                    value={inputs.nexusAdsenseRecyclePct}
                    onChange={(e) => updateNumericInput('nexusAdsenseRecyclePct', e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="fw-family" className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Family Reserve Sweep (%)
                  </label>
                  <input
                    id="fw-family"
                    type="number"
                    min={0}
                    max={80}
                    value={inputs.familyReservePct}
                    onChange={(e) => updateNumericInput('familyReservePct', e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </section>

            {/* 6 Deterministic Output KPIs */}
            <section className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-4">
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  ENDING SOFTWARE ARR (MO {sim.inputs.months})
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400 mt-1">
                  {formatCad(sim.endingArrCad)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                  MRR: {formatCad(sim.endingMrrCad)}
                </div>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-4">
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  12-MO SELF-FUNDED AD BUDGET
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-slate-950 dark:text-white mt-1">
                  {formatCad(sim.total12MoAdBudgetSelfFundedCad)}
                </div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1 font-mono tabular-nums">
                  +{sim.total12MoNewCustomersFromFlywheel} Customers Funded
                </div>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-4">
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  12-MO CUMULATIVE NET PROFIT
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                  {formatCad(sim.total12MoNetProfitCad)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                  Gross Rev: {formatCad(sim.total12MoRevenueCad)}
                </div>
              </div>

              <div className="border border-emerald-300 dark:border-emerald-900/80 bg-emerald-50/40 dark:bg-emerald-950/20 rounded-lg p-4">
                <div className="text-[11px] font-mono text-emerald-800 dark:text-emerald-300">
                  12-MO FAMILY / HOLDCO RESERVE ({inputs.familyReservePct}%)
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                  {formatCad(sim.total12MoFamilyReserveCad)}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                  Dedicated daughter / family reserve sweep
                </div>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-4">
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  UNIT ECONOMICS (LTV:CAC)
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-slate-950 dark:text-white mt-1">
                  {sim.ltvToCacRatio}x
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                  ARPU {formatCad(sim.blendedArpuCad)} · Payback {sim.cacPaybackMonths} mo
                </div>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-4">
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  STRATEGIC ACQUIRER RANGE (6x–12x)
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400 mt-1">
                  {formatCad(sim.cloudAcquirerStrategicRangeCad.low)} –{' '}
                  {formatCad(sim.cloudAcquirerStrategicRangeCad.high)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Post-audit sovereign infra ARR benchmark
                </div>
              </div>
            </section>
          </div>

          {/* 12-Month Compounding Ledger */}
          <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                12-Month Deterministic Compounding Ledger (CAD)
              </h3>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                Includes 3% Stripe/Marketplace Fees · Canadian Ops Cost · Churn
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 font-sans">
                    <th className="py-2.5 pl-6 pr-2 text-left">Mo</th>
                    <th className="py-2.5 px-2">Pro / Ent / XRO2</th>
                    <th className="py-2.5 px-2">Tier MRR</th>
                    <th className="py-2.5 px-2">Add-On MRR</th>
                    <th className="py-2.5 px-2">Nexus AdSense</th>
                    <th className="py-2.5 px-2">Recycled Ads</th>
                    <th className="py-2.5 px-2">+New Accts</th>
                    <th className="py-2.5 px-2">Net Profit</th>
                    <th className="py-2.5 pl-2 pr-6">Family Reserve</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {sim.months.map((pt) => (
                    <tr key={pt.month} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-2 pl-6 pr-2 text-left font-semibold text-slate-900 dark:text-white">
                        M{String(pt.month).padStart(2, '0')}
                      </td>
                      <td className="py-2 px-2 text-slate-700 dark:text-slate-300">
                        {pt.proCustomers} / {pt.enterpriseCustomers} / {pt.xro2Customers}
                      </td>
                      <td className="py-2 px-2 text-slate-900 dark:text-slate-100">
                        ${Math.round(pt.tierMrrCad).toLocaleString('en-CA')}
                      </td>
                      <td className="py-2 px-2 text-slate-700 dark:text-slate-300">
                        ${Math.round(pt.addonMrrCad).toLocaleString('en-CA')}
                      </td>
                      <td className="py-2 px-2 text-sky-700 dark:text-sky-400">
                        ${Math.round(pt.nexusAdsenseCad).toLocaleString('en-CA')}
                      </td>
                      <td className="py-2 px-2 text-amber-700 dark:text-amber-400">
                        ${Math.round(pt.recycledAdBudgetCad).toLocaleString('en-CA')}
                      </td>
                      <td className="py-2 px-2 text-emerald-700 dark:text-emerald-400 font-semibold">
                        +{pt.newCustomersFundedByFlywheel}
                      </td>
                      <td className="py-2 px-2 text-slate-900 dark:text-white font-semibold">
                        ${Math.round(pt.netOperatingProfitCad).toLocaleString('en-CA')}
                      </td>
                      <td className="py-2 pl-2 pr-6 text-emerald-700 dark:text-emerald-400 font-semibold">
                        ${Math.round(pt.familyReserveContributionCad).toLocaleString('en-CA')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      <ExportPreviewModal
        payload={exportPayload}
        onClose={() => setExportPayload(null)}
      />
    </div>
  );
}
