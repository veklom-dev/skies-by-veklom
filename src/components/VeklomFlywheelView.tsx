import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Code2,
  Copy,
  Download,
  Landmark,
  Layers,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  ARCHITECTURE_CHAIN,
  AUDIENCE_PITCHES,
  AudiencePitch,
  buildVeklomIpoBriefMarkdown,
  CLOUD_VS_PRIVATE_BOUNDARY,
  computeIpoFlywheelProjection,
  DEFAULT_FLYWHEEL_INPUTS,
  DOCKER_COOLIFY_SYNTHESIS,
  FLYWHEEL_STAGES,
  FlywheelInputs,
  formatUsdCompact,
  VEKLOM_BRAND,
} from '../engine/flywheelEngine';
import { SovereignState } from '../engine/sovereignEngine';
import { MasterBlueprintSections } from './MasterBlueprintSections';

interface VeklomFlywheelViewProps {
  state: SovereignState;
  onNavigateTab: (tab: 'cells' | 'vault' | 'fabric' | 'audit' | 'blueprints') => void;
}

const SCENARIO_PRESETS: { id: string; label: string; inputs: FlywheelInputs }[] = [
  {
    id: 'series-b',
    label: 'Series B Wedge',
    inputs: {
      communityNodes: 22000,
      enterpriseClusters: 160,
      seatsPerCluster: 25,
      cloudCoSellAttachPct: 40,
      registryAttachPct: 45,
    },
  },
  {
    id: 'pre-ipo',
    label: 'Pre-IPO Breakout',
    inputs: DEFAULT_FLYWHEEL_INPUTS,
  },
  {
    id: 'ipo-ready',
    label: 'IPO Scale ($100M+)',
    inputs: {
      communityNodes: 95000,
      enterpriseClusters: 850,
      seatsPerCluster: 45,
      cloudCoSellAttachPct: 75,
      registryAttachPct: 80,
    },
  },
];

export function VeklomFlywheelView({ state, onNavigateTab }: VeklomFlywheelViewProps) {
  const [selectedAudience, setSelectedAudience] = useState<AudiencePitch['id']>('investor');
  const [selectedStageIdx, setSelectedStageIdx] = useState<number>(0);
  const [inputs, setInputs] = useState<FlywheelInputs>(DEFAULT_FLYWHEEL_INPUTS);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const projection = useMemo(() => computeIpoFlywheelProjection(inputs), [inputs]);
  const activePitch = AUDIENCE_PITCHES.find((p) => p.id === selectedAudience) ?? AUDIENCE_PITCHES[0];
  const activeStage = FLYWHEEL_STAGES[selectedStageIdx] ?? FLYWHEEL_STAGES[0];
  const activeCellsCount = state.cells.filter(
    (c) => c.status === 'running' || c.status === 'awaiting-approval'
  ).length;

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback gracefully when clipboard permissions are restricted
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleDownloadBrief = () => {
    const md = buildVeklomIpoBriefMarkdown(inputs, projection);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SKIES-Q4-Cloud-Flywheel-IPO-Brief.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const audienceIcon = (id: AudiencePitch['id']) => {
    switch (id) {
      case 'investor':
        return TrendingUp;
      case 'enterprise':
        return Building2;
      case 'developer':
        return Code2;
      case 'government':
        return Landmark;
    }
  };

  return (
    <div className="space-y-6">
      {/* Q4 Executive Brand Hero */}
      <section
        aria-label="Veklom Sovereign Brand & Positioning"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6 lg:p-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-white tracking-wider">
                {VEKLOM_BRAND.name}
              </span>
              <span aria-hidden="true">·</span>
              <span>SOVEREIGN EXECUTION BOUNDARY</span>
              <span aria-hidden="true">·</span>
              <span>0 TCP · UDP QUIC CH. 100000</span>
            </div>

            <div className="space-y-2">
              <h2 className="text-3xl lg:text-4xl font-bold tracking-tight text-slate-950 dark:text-white leading-tight">
                {VEKLOM_BRAND.slogan}
              </h2>
              <p className="text-base lg:text-lg font-medium text-sky-700 dark:text-sky-400">
                {VEKLOM_BRAND.mantra}
              </p>
            </div>

            <p className="text-sm lg:text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              {VEKLOM_BRAND.subheadline}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleDownloadBrief}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download Q4 IPO Brief (.md)
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopyText('brief', buildVeklomIpoBriefMarkdown(inputs, projection))
                }
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {copiedKey === 'brief' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    Copied Q4 Brief
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy Brand &amp; Flywheel Deck
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('cells')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors cursor-pointer"
              >
                Inspect {activeCellsCount} Live Vek-Contain-URS Cells
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Core Promise Box */}
          <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 rounded-md p-5 space-y-3">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Core Architectural Promise
            </div>
            <div className="space-y-1">
              <div className="text-lg font-semibold text-slate-900 dark:text-white leading-snug">
                {VEKLOM_BRAND.corePromiseLine1}
              </div>
              <div className="text-lg font-semibold text-sky-700 dark:text-sky-400 leading-snug">
                {VEKLOM_BRAND.corePromiseLine2}
              </div>
            </div>
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Projected ARR</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {formatUsdCompact(projection.arrUsd)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Cloud Pull</div>
                <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                  {projection.cloudPartnerRevenueMultiplier}x Partner Spend
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5-Step Architecture Authority Chain */}
      <section
        aria-label="Veklom 5-Step Authority Chain"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              The 5-Layer Sovereign Authority Chain
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Click any component to jump directly into its live RewindAI-Dev Control Plane workspace.
            </p>
          </div>
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Think → Authorize → Isolate → Verify → Approve
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 mt-4">
          {ARCHITECTURE_CHAIN.map((pillar) => (
            <button
              key={pillar.step}
              type="button"
              onClick={() => onNavigateTab(pillar.targetTab)}
              className="text-left border border-slate-200 dark:border-slate-800 hover:border-sky-600 dark:hover:border-sky-500 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-4 transition-colors cursor-pointer flex flex-col justify-between gap-3"
            >
              <div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  STEP {pillar.step}
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  {pillar.component}
                </div>
                <div className="text-xs font-semibold text-sky-700 dark:text-sky-400 mt-0.5">
                  {pillar.verb}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  {pillar.role}
                </p>
              </div>
              <div className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                Open Layer
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Boundary Table + Brand Narrative & Audience One-Liners */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cloud Side vs Veklom Private Side */}
        <section
          aria-label="Cloud Side versus Veklom Private Side Boundary"
          className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden flex flex-col justify-between"
        >
          <div>
            <div className="p-6 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                The Missing Boundary: Cloud Side vs. Your Private Side (SKIES)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                The cloud is welcome — only at the cryptographic boundary YOU define.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/60">
                    <th className="py-3.5 pl-6 pr-4">Cloud Side</th>
                    <th className="py-3.5 pl-4 pr-6 text-slate-900 dark:text-white">
                      Your Private Side (SKIES-Enforced)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {CLOUD_VS_PRIVATE_BOUNDARY.map((row) => (
                    <tr key={row.cloudSide}>
                      <td className="py-3.5 pl-6 pr-4 text-slate-600 dark:text-slate-400">
                        {row.cloudSide}
                      </td>
                      <td className="py-3.5 pl-4 pr-6 font-medium text-slate-900 dark:text-slate-100">
                        {row.veklomPrivateSide}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-800 dark:text-slate-200">
              Boundary Rule: The cloud can help, but YOU get to say — not the cloud, not SKIES.
            </span>
            <span className="font-mono text-emerald-700 dark:text-emerald-400">
              Master Access: NEVER · UDP QUIC Ch. 100000
            </span>
          </div>
        </section>

        {/* Audience One-Liners & Brand Narrative */}
        <section
          aria-label="Audience Positioning and Full Brand Narrative"
          className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6 flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Q4 Audience One-Liners
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Tailored positioning for investors, enterprise CISOs, developers, and defense.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Audience selector">
              {AUDIENCE_PITCHES.map((pitch) => {
                const Icon = audienceIcon(pitch.id);
                const active = pitch.id === selectedAudience;
                return (
                  <button
                    key={pitch.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedAudience(pitch.id)}
                    className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-600 dark:bg-sky-600 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{pitch.audience}</span>
                  </button>
                );
              })}
            </div>

            <div className="border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 rounded-md p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-sky-700 dark:text-sky-400">
                  {activePitch.audience.toUpperCase()} ONE-LINER
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyText(activePitch.id, activePitch.oneLiner)}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {copiedKey === activePitch.id ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                “{activePitch.oneLiner}”
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {activePitch.proofPoint}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Full Brand Narrative
            </div>
            {VEKLOM_BRAND.narrativeParagraphs.map((para, idx) => (
              <p key={idx} className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {para}
              </p>
            ))}
          </div>
        </section>
      </div>

      {/* Three Commercial Tickets, Interactive 5-Minute Live Proof Demo, & M&A Playbook */}
      <MasterBlueprintSections />

      {/* Docker + Coolify + Hyperscalers Synthesis */}
      <section
        aria-label="Docker, Coolify, and Hyperscaler Synthesis"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Docker + Coolify + Hyperscalers Synthesis: Take What Works, Fix What Breaks
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Absorbs the developer ergonomics of Docker and the self-hosted simplicity of Coolify while turning hyperscalers into eager co-sell partners.
            </p>
          </div>
          <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
            Collaborative Boundary · Zero Hostile Lock-In
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-5">
          {DOCKER_COOLIFY_SYNTHESIS.map((track) => (
            <div
              key={track.source}
              className="border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 rounded-md p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    From {track.source}
                  </div>
                  <Layers className="w-4 h-4 text-slate-400" aria-hidden="true" />
                </div>

                <div>
                  <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    What Works (Kept in Veklom)
                  </div>
                  <ul className="mt-1.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {track.whatWorks.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="text-emerald-600 dark:text-emerald-400 mt-0.5">+</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    Structural Limit
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {track.structuralLimit}
                  </p>
                </div>

                <div>
                  <div className="text-xs font-medium text-sky-700 dark:text-sky-400">
                    Veklom Architectural Upgrade
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                    {track.veklomUpgrade}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Why They Gravitate to Veklom
                </div>
                <p className="text-xs font-medium text-slate-900 dark:text-white mt-1 leading-relaxed">
                  {track.partnerPull}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5-Stage Cloud Flywheel */}
      <section
        aria-label="Veklom 5-Stage Cloud Flywheel"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                The Veklom Cloud Flywheel (Compounding IPO Engine)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Every stage feeds the next: bottom-up Docker/Coolify velocity unlocks Hyperscaler co-sell budgets, VekCode Registry gravity, and 86%+ gross-margin IPO expansion.
              </p>
            </div>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            Velocity Index: <strong className="text-slate-900 dark:text-white">{projection.flywheelVelocityIndex}/100</strong>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mt-5">
          {FLYWHEEL_STAGES.map((stage, idx) => {
            const selected = idx === selectedStageIdx;
            return (
              <button
                key={stage.stage}
                type="button"
                onClick={() => setSelectedStageIdx(idx)}
                className={`text-left p-4 rounded-md border transition-colors cursor-pointer ${
                  selected
                    ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  STAGE {stage.stage}
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1 leading-snug">
                  {stage.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                  {stage.actor}
                </div>
                <div className="text-xs font-mono text-sky-700 dark:text-sky-400 mt-2">
                  {stage.metricBadge}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Stage {activeStage.stage}: {activeStage.title}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              {activeStage.mechanism}
            </p>
          </div>
          <div className="md:border-l md:border-slate-200 md:dark:border-slate-800 md:pl-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Compounding Flywheel Effect
            </div>
            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400 mt-1 leading-relaxed">
              {activeStage.compoundingEffect}
            </p>
          </div>
        </div>
      </section>

      {/* Interactive IPO Economics & Partner Pull Simulator */}
      <section
        aria-label="Interactive IPO Flywheel Economics Simulator"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              IPO Flywheel &amp; Hyperscaler Co-Sell Economics Simulator
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Adjust developer wedge, enterprise clusters, and hyperscaler co-sell levers to model ARR, unlocked cloud partner spend, Rule of 40, and IPO valuation range.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {SCENARIO_PRESETS.map((preset) => {
              const isPresetActive =
                inputs.communityNodes === preset.inputs.communityNodes &&
                inputs.enterpriseClusters === preset.inputs.enterpriseClusters &&
                inputs.seatsPerCluster === preset.inputs.seatsPerCluster &&
                inputs.cloudCoSellAttachPct === preset.inputs.cloudCoSellAttachPct &&
                inputs.registryAttachPct === preset.inputs.registryAttachPct;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setInputs(preset.inputs)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    isPresetActive
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-600 dark:bg-sky-600 dark:text-white'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* KPI Output Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-5">
          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Projected ARR
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
              {formatUsdCompact(projection.arrUsd)}
            </div>
            <div className="text-xs font-medium text-sky-700 dark:text-sky-400 mt-1">
              {projection.ipoReadinessTier}
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Unlocked Cloud Partner Spend
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
              {formatUsdCompact(projection.unlockedCloudPartnerSpendUsd)}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 font-mono tabular-nums">
              {projection.cloudPartnerRevenueMultiplier}x hyperscaler co-sell pull
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Software Margin &amp; NDR
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
              {projection.grossMarginPct}% / {projection.ndrPct}%
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Rule of 40 Score: <span className="font-mono font-semibold">{projection.ruleOf40Score}</span> ({projection.yoyGrowthPct}% YoY)
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Implied IPO Valuation (Base)
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
              {formatUsdCompact(projection.baseValuationUsd)}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 font-mono tabular-nums">
              Range: {formatUsdCompact(projection.conservativeValuationUsd)} – {formatUsdCompact(projection.expansionValuationUsd)}
            </div>
          </div>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
          <label className="block space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Self-Hosted Community Nodes
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {inputs.communityNodes.toLocaleString()}
              </span>
            </div>
            <input
              type="range"
              min={5000}
              max={150000}
              step={5000}
              value={inputs.communityNodes}
              onChange={(e) =>
                setInputs((prev) => ({ ...prev, communityNodes: Number(e.target.value) }))
              }
              className="w-full accent-sky-600 cursor-pointer"
            />
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Docker + Coolify migration bottom-up developer wedge
            </div>
          </label>

          <label className="block space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Enterprise Vek-Contain-URS Clusters
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {inputs.enterpriseClusters.toLocaleString()}
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={1500}
              step={10}
              value={inputs.enterpriseClusters}
              onChange={(e) =>
                setInputs((prev) => ({ ...prev, enterpriseClusters: Number(e.target.value) }))
              }
              className="w-full accent-sky-600 cursor-pointer"
            />
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Local-first sovereign deployments (zero cloud COGS bleed)
            </div>
          </label>

          <label className="block space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Cold Key Seats / Cluster
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {inputs.seatsPerCluster}
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={inputs.seatsPerCluster}
              onChange={(e) =>
                setInputs((prev) => ({ ...prev, seatsPerCluster: Number(e.target.value) }))
              }
              className="w-full accent-sky-600 cursor-pointer"
            />
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Human approval &amp; RewindAI-Dev Control Plane seats
            </div>
          </label>

          <label className="block space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Hyperscaler Co-Sell Attach
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {inputs.cloudCoSellAttachPct}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={inputs.cloudCoSellAttachPct}
              onChange={(e) =>
                setInputs((prev) => ({ ...prev, cloudCoSellAttachPct: Number(e.target.value) }))
              }
              className="w-full accent-sky-600 cursor-pointer"
            />
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Deals co-sold via AWS / GCP / Azure Marketplaces
            </div>
          </label>

          <label className="block space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                VekCode Policy Registry Attach
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {inputs.registryAttachPct}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={inputs.registryAttachPct}
              onChange={(e) =>
                setInputs((prev) => ({ ...prev, registryAttachPct: Number(e.target.value) }))
              }
              className="w-full accent-sky-600 cursor-pointer"
            />
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Signed zero-CVE cell &amp; compliance policy packs
            </div>
          </label>

          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 rounded-md p-4 flex flex-col justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              Why Public Markets Reward This Model
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              Veklom sells sovereign software authority at ~{projection.grossMarginPct}% gross margins while hyperscalers absorb GPU CapEx and co-sell Veklom to unlock regulated enterprise AI spend.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
