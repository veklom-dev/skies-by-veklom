import React, { useCallback, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Scale,
  ShieldCheck,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  calculateLayeredRevenueAndGridFlex,
  calculateProviderMarginalPowerEconomics,
  evaluateWorkloadArbitrage,
  FIVE_COMPLIANT_PATHWAYS,
  LATE_2026_MARKET_SIGNALS,
  OPERATIONAL_DECISION_RULES,
  THREE_YEAR_TCO_BENCHMARKS,
  WORKLOAD_ARBITRAGE_PRESETS,
  type LayeredRevenueResult,
  type ProviderPowerMarginResult,
  type WorkloadArbitrageDecision,
  type WorkloadProfileId,
} from '../engine/strandedComputeEngine';

interface StrandedComputeArbitragePanelProps {
  onNotify?: (tone: 'info' | 'warning' | 'error', text: string) => void;
}

const fmtUsd = (val: number) =>
  new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val);

export const StrandedComputeArbitragePanel: React.FC<StrandedComputeArbitragePanelProps> = ({
  onNotify,
}) => {
  // Interactive Workload Egress Physics inputs
  const [workloadId, setWorkloadId] = useState<WorkloadProfileId>('batch-inference');
  const [egressGbPerGpuHr, setEgressGbPerGpuHr] = useState<number>(0.5);
  const [onDemandRateUsd, setOnDemandRateUsd] = useState<number>(6.88);
  const [spotRateUsd, setSpotRateUsd] = useState<number>(1.55);
  const [egressRatePerGbUsd, setEgressRatePerGbUsd] = useState<number>(0.09);
  const [preemptionOverheadPct, setPreemptionOverheadPct] = useState<number>(8);
  const [useConfidentialTee, setUseConfidentialTee] = useState<boolean>(true);
  const [requiresStrictCanadianCustody, setRequiresStrictCanadianCustody] = useState<boolean>(false);

  // Interactive Provider Power + Revenue / Grid-Flex inputs
  const [offPeakPriceUsd, setOffPeakPriceUsd] = useState<number>(1.5);
  const [managedGpus, setManagedGpus] = useState<number>(1000);
  const [avgFillRatePct, setAvgFillRatePct] = useState<number>(60);
  const [ontarioGridFlexMw, setOntarioGridFlexMw] = useState<number>(2);

  // Live server-evaluated outputs (with deterministic pure initial state)
  const [evaluating, setEvaluating] = useState(false);
  const [serverVerifiedMs, setServerVerifiedMs] = useState<string | null>(null);
  const [decision, setDecision] = useState<WorkloadArbitrageDecision>(() =>
    evaluateWorkloadArbitrage({
      workloadId: 'batch-inference',
      egressGbPerGpuHr: 0.5,
      onDemandRateUsd: 6.88,
      spotRateUsd: 1.55,
      egressRatePerGbUsd: 0.09,
      preemptionOverheadPct: 8,
      useConfidentialTee: true,
      requiresStrictCanadianCustody: false,
    })
  );
  const [providerPower, setProviderPower] = useState<ProviderPowerMarginResult>(() =>
    calculateProviderMarginalPowerEconomics(1.5, 0.12, 1.4)
  );
  const [revenue, setRevenue] = useState<LayeredRevenueResult>(() =>
    calculateLayeredRevenueAndGridFlex({
      managedGpus: 1000,
      avgFillRatePct: 60,
      ontarioGridFlexMw: 2,
      softwareGridSharePct: 25,
    })
  );

  const syncWithServer = useCallback(
    async (overrides?: {
      workloadId?: WorkloadProfileId;
      egressGbPerGpuHr?: number;
      onDemandRateUsd?: number;
      spotRateUsd?: number;
      egressRatePerGbUsd?: number;
      preemptionOverheadPct?: number;
      useConfidentialTee?: boolean;
      requiresStrictCanadianCustody?: boolean;
      offPeakPriceUsd?: number;
      managedGpus?: number;
      avgFillRatePct?: number;
      ontarioGridFlexMw?: number;
    }) => {
      const next = {
        workloadId: overrides?.workloadId ?? workloadId,
        egressGbPerGpuHr: overrides?.egressGbPerGpuHr ?? egressGbPerGpuHr,
        onDemandRateUsd: overrides?.onDemandRateUsd ?? onDemandRateUsd,
        spotRateUsd: overrides?.spotRateUsd ?? spotRateUsd,
        egressRatePerGbUsd: overrides?.egressRatePerGbUsd ?? egressRatePerGbUsd,
        preemptionOverheadPct: overrides?.preemptionOverheadPct ?? preemptionOverheadPct,
        useConfidentialTee: overrides?.useConfidentialTee ?? useConfidentialTee,
        requiresStrictCanadianCustody:
          overrides?.requiresStrictCanadianCustody ?? requiresStrictCanadianCustody,
        offPeakLiquidationPriceUsd: overrides?.offPeakPriceUsd ?? offPeakPriceUsd,
        electricityRatePerKwhUsd: 0.12,
        pue: 1.4,
        managedGpus: overrides?.managedGpus ?? managedGpus,
        avgFillRatePct: overrides?.avgFillRatePct ?? avgFillRatePct,
        ontarioGridFlexMw: overrides?.ontarioGridFlexMw ?? ontarioGridFlexMw,
        softwareGridSharePct: 25,
      };

      // Optimistic deterministic calculation keeps sliders instant
      setDecision(evaluateWorkloadArbitrage(next));
      setProviderPower(
        calculateProviderMarginalPowerEconomics(next.offPeakLiquidationPriceUsd, 0.12, 1.4)
      );
      setRevenue(calculateLayeredRevenueAndGridFlex(next));

      setEvaluating(true);
      try {
        const res = await fetch('/v1/substrate/arbitrage-evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(next),
        });
        if (res.ok) {
          const measured = res.headers.get('X-Measured-Server-Ms');
          const data = (await res.json()) as {
            decision: WorkloadArbitrageDecision;
            providerPower: ProviderPowerMarginResult;
            revenueAndGridFlex: LayeredRevenueResult;
          };
          setDecision(data.decision);
          setProviderPower(data.providerPower);
          setRevenue(data.revenueAndGridFlex);
          if (measured) setServerVerifiedMs(`${measured} ms`);
        }
      } catch {
        // Pure local calculation already applied above
      } finally {
        setEvaluating(false);
      }
    },
    [
      workloadId,
      egressGbPerGpuHr,
      onDemandRateUsd,
      spotRateUsd,
      egressRatePerGbUsd,
      preemptionOverheadPct,
      useConfidentialTee,
      requiresStrictCanadianCustody,
      offPeakPriceUsd,
      managedGpus,
      avgFillRatePct,
      ontarioGridFlexMw,
    ]
  );

  const handleSelectPreset = (presetId: WorkloadProfileId) => {
    const preset = WORKLOAD_ARBITRAGE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setWorkloadId(preset.id);
    setEgressGbPerGpuHr(preset.egressGbPerGpuHr);
    void syncWithServer({
      workloadId: preset.id,
      egressGbPerGpuHr: preset.egressGbPerGpuHr,
    });
    if (preset.id === 'heavy-etl') {
      const exactDecision = evaluateWorkloadArbitrage({
        workloadId: preset.id,
        egressGbPerGpuHr: preset.egressGbPerGpuHr,
        onDemandRateUsd,
        spotRateUsd,
        egressRatePerGbUsd,
        preemptionOverheadPct,
        useConfidentialTee,
        requiresStrictCanadianCustody,
      });
      onNotify?.(
        'warning',
        `Heavy ETL (${preset.egressGbPerGpuHr} GB/hr) tripped the Egress Physics Firewall: transfer consumes ${exactDecision.egressShareOfTotalPct}% of the hourly bill (${exactDecision.netSavingsPct}% net loss).`
      );
    }
  };

  const verdictTone =
    decision.verdict === 'KILL_EGRESS_TRAP'
      ? 'text-red-700 dark:text-red-400'
      : decision.verdict === 'PIN_CANADIAN_SOVEREIGN'
        ? 'text-sky-700 dark:text-sky-400'
        : decision.verdict === 'HYBRID_BASELINE_PLUS_SPOT'
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-emerald-700 dark:text-emerald-400';

  const verdictLabel =
    decision.verdict === 'KILL_EGRESS_TRAP'
      ? 'KILL · Egress Trap Blocked'
      : decision.verdict === 'PIN_CANADIAN_SOVEREIGN'
        ? 'PIN · Canadian Sovereign GPUs Only'
        : decision.verdict === 'HYBRID_BASELINE_PLUS_SPOT'
          ? 'HYBRID · 25% CA Anchor + 75% Spot'
          : 'APPROVE · Split-Plane Spot Burst';

  return (
    <div className="space-y-6">
      {/* 1. Late-2026 Stranded Compute & Canadian Sovereignty Signals Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Enterprise Stranded GPUs (Oct 2026)
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            79% <span className="text-sm font-normal text-slate-500 dark:text-slate-400">≥50% idle</span>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Unmanaged K8s clusters average ~5% GPU util; 29% cloud IaaS/PaaS waste.
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Marginal GPU Power Floor (8× H100)
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            ${providerPower.marginalElectricityPerGpuHrUsd.toFixed(3)}
            <span className="text-sm font-normal text-slate-500 dark:text-slate-400">/GPU-hr</span>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {providerPower.incrementalContributionMarginPct}% contribution margin at ${providerPower.offPeakLiquidationPriceUsd.toFixed(2)}/hr spot vs. $19.84–$22.50 breakeven at 5% util.
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Canadian Sovereignty Gap (CLOUD Act)
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-sky-700 dark:text-sky-400">
            59% US <span className="text-sm font-normal text-slate-500 dark:text-slate-400">vs. 19% CA</span>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            59% US-parented (18 U.S.C. §2713); 0 federal SCIP GPUs delivered by late 2026.
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Hydro-Québec &amp; IESO Grid Wall
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            5,000 MW <span className="text-sm font-normal text-slate-500 dark:text-slate-400">frozen</span>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Montréal→Virginia RTT {LATE_2026_MARKET_SIGNALS.montrealToVirginiaRttMs} ms · Tuned NVIDIA TEE {LATE_2026_MARKET_SIGNALS.tunedNvidiaTeeThroughputPct}.
          </div>
        </div>
      </div>

      {/* 2. Interactive Workload Egress Physics & Sovereignty Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Workload Egress Physics &amp; Spot Arbitrage Firewall
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {evaluating ? 'Evaluating…' : serverVerifiedMs ? `Live Node · ${serverVerifiedMs}` : 'OCPI $3.16 · Silicon Data $2.82'}
            </span>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
              1. Select AI / Data Workload Profile
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {WORKLOAD_ARBITRAGE_PRESETS.map((preset) => {
                const selected = workloadId === preset.id;
                const isTrap = preset.id === 'heavy-etl';
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`text-left p-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                      selected
                        ? isTrap
                          ? 'border-red-500 bg-red-50/70 dark:bg-red-950/40 text-red-900 dark:text-red-200'
                          : 'border-sky-600 bg-sky-50/70 dark:bg-sky-950/40 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="font-semibold leading-snug">{preset.label}</div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
                      {preset.egressGbPerGpuHr} GB/GPU-hr
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <label htmlFor="arb-egress-gb" className="font-medium text-slate-700 dark:text-slate-300">
                  Data Egress (GB / GPU-hr)
                </label>
                <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                  {egressGbPerGpuHr} GB/hr
                </span>
              </div>
              <input
                id="arb-egress-gb"
                type="number"
                min={0}
                max={500}
                step={0.1}
                value={egressGbPerGpuHr}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setEgressGbPerGpuHr(val);
                  void syncWithServer({ egressGbPerGpuHr: val });
                }}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block font-medium text-slate-700 dark:text-slate-300">
                Network Egress Tariff
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { label: '$0.09/GB Internet', val: 0.09 },
                  { label: '$0.02/GB Direct', val: 0.02 },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => {
                      setEgressRatePerGbUsd(opt.val);
                      void syncWithServer({ egressRatePerGbUsd: opt.val });
                    }}
                    className={`px-2.5 py-2 text-xs font-mono rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      egressRatePerGbUsd === opt.val
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between">
                <label htmlFor="arb-ondemand" className="font-medium text-slate-700 dark:text-slate-300">
                  Hyperscaler On-Demand ($/GPU-hr)
                </label>
                <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                  ${onDemandRateUsd.toFixed(2)}
                </span>
              </div>
              <input
                id="arb-ondemand"
                type="number"
                min={1}
                max={20}
                step={0.05}
                value={onDemandRateUsd}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setOnDemandRateUsd(val);
                  void syncWithServer({ onDemandRateUsd: val });
                }}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between">
                <label htmlFor="arb-spot" className="font-medium text-slate-700 dark:text-slate-300">
                  Spot / Neocloud Clearing ($/GPU-hr)
                </label>
                <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                  ${spotRateUsd.toFixed(2)} · +{preemptionOverheadPct}% ovh
                </span>
              </div>
              <input
                id="arb-spot"
                type="number"
                min={0.5}
                max={12}
                step={0.05}
                value={spotRateUsd}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setSpotRateUsd(val);
                  void syncWithServer({ spotRateUsd: val });
                }}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={useConfidentialTee}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setUseConfidentialTee(checked);
                  void syncWithServer({ useConfidentialTee: checked });
                }}
                className="rounded border-slate-300 dark:border-slate-700"
              />
              <span>Tuned NVIDIA H100/B200 TEE (~3% overhead vs. 30–40% untuned)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={requiresStrictCanadianCustody}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setRequiresStrictCanadianCustody(checked);
                  void syncWithServer({ requiresStrictCanadianCustody: checked });
                }}
                className="rounded border-slate-300 dark:border-slate-700"
              />
              <span>Strict Canadian Custody (PHIPA / Unredacted Law 25 · No CLOUD Act)</span>
            </label>
          </div>
        </div>

        {/* Right: Live Arbitrage Verdict Card */}
        <div className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Skies Routing &amp; Egress Verdict
            </span>
            <span className={`text-xs font-mono font-semibold ${verdictTone}`}>
              {verdictLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Net Arbitrage Savings</div>
              <div className={`text-2xl font-semibold font-mono tabular-nums mt-0.5 ${verdictTone}`}>
                {decision.netSavingsPct > 0 ? `+${decision.netSavingsPct}%` : `${decision.netSavingsPct}%`}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {decision.netSavingsPerGpuHrUsd >= 0
                  ? `$${decision.netSavingsPerGpuHrUsd.toFixed(2)}/GPU-hr saved`
                  : `-$${Math.abs(decision.netSavingsPerGpuHrUsd).toFixed(2)}/GPU-hr lost`}
              </div>
            </div>

            <div>
              <div className="text-slate-500 dark:text-slate-400">Egress Share of Bill</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {decision.egressShareOfTotalPct}%
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                ${decision.egressCostPerGpuHr.toFixed(2)}/hr transfer
              </div>
            </div>
          </div>

          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-mono tabular-nums">
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Effective Spot + Preemption + TEE</dt>
              <dd className="text-slate-900 dark:text-white">${decision.effectiveSpotCostPerGpuHr.toFixed(3)}/hr</dd>
            </div>
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Total Arbitrage Cost (incl. Egress)</dt>
              <dd className="text-slate-900 dark:text-white font-semibold">${decision.totalArbitrageCostPerGpuHr.toFixed(3)}/hr</dd>
            </div>
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Hyperscaler On-Demand Baseline</dt>
              <dd className="text-slate-700 dark:text-slate-300">${decision.onDemandCostPerGpuHr.toFixed(2)}/hr</dd>
            </div>
          </dl>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800">
            {decision.rationale}
          </p>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <label htmlFor="arb-preempt-ovh" className="text-slate-500 dark:text-slate-400">
              Preemption overhead ({preemptionOverheadPct}%):
            </label>
            <input
              id="arb-preempt-ovh"
              type="range"
              min={2}
              max={40}
              step={1}
              value={preemptionOverheadPct}
              onChange={(e) => {
                const val = Number(e.target.value);
                setPreemptionOverheadPct(val);
                void syncWithServer({ preemptionOverheadPct: val });
              }}
              className="w-36 accent-sky-600"
            />
          </div>
        </div>
      </div>

      {/* 3. Three-Year TCO Audit Table + Layered Revenue & Ontario Grid-Flex Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              3-Year 8× H100 TCO Audit: Colocation vs. On-Demand vs. Spot Arbitrage
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Colocation carries $280k upfront CapEx + power + Direct Connect; software-defined arbitrage leads across every utilization tier.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Buyer Profile</th>
                  <th className="py-2 pr-3 font-medium text-right">3-Yr Colocation</th>
                  <th className="py-2 pr-3 font-medium text-right">AWS On-Demand</th>
                  <th className="py-2 pr-3 font-medium text-right">Spot Arbitrage</th>
                  <th className="py-2 font-medium text-right">Savings vs. Colo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {THREE_YEAR_TCO_BENCHMARKS.map((row) => (
                  <tr key={row.profile} className="align-top">
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{row.profile}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {row.utilizationLabel}
                      </div>
                    </td>
                    <td className="py-3 pr-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                      {fmtUsd(row.colocation3YrUsd)}
                    </td>
                    <td className="py-3 pr-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                      {fmtUsd(row.awsOnDemand3YrUsd)}
                    </td>
                    <td className="py-3 pr-3 font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-white">
                      {fmtUsd(row.spotArbitrage3YrUsd)}
                    </td>
                    <td className="py-3 font-mono tabular-nums text-right font-semibold text-emerald-700 dark:text-emerald-400">
                      -{row.savingsVsColocationPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 dark:text-slate-400">
              Off-Peak Provider Spot Liquidation Price: <strong className="font-mono text-slate-900 dark:text-white">${offPeakPriceUsd.toFixed(2)}/GPU-hr</strong>
            </span>
            <input
              aria-label="Off-peak spot liquidation price"
              type="range"
              min={0.5}
              max={3.5}
              step={0.1}
              value={offPeakPriceUsd}
              onChange={(e) => {
                const val = Number(e.target.value);
                setOffPeakPriceUsd(val);
                void syncWithServer({ offPeakPriceUsd: val });
              }}
              className="w-40 accent-sky-600"
            />
          </div>
        </div>

        {/* Right: Layered Revenue & Ontario IESO Grid-Flex Simulator */}
        <div className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Layered Fiat Revenue &amp; Ontario Grid-Flex
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            <div className="space-y-1">
              <div className="flex justify-between">
                <label htmlFor="arb-managed-gpus" className="font-medium text-slate-700 dark:text-slate-300">
                  Managed Fleet GPUs ({avgFillRatePct}% fill)
                </label>
                <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                  {managedGpus.toLocaleString()} GPUs
                </span>
              </div>
              <input
                id="arb-managed-gpus"
                type="range"
                min={100}
                max={5000}
                step={100}
                value={managedGpus}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setManagedGpus(val);
                  void syncWithServer({ managedGpus: val });
                }}
                className="w-full accent-sky-600"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <label htmlFor="arb-grid-mw" className="font-medium text-slate-700 dark:text-slate-300">
                  Ontario IESO / ICI Grid-Flex Load
                </label>
                <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                  {ontarioGridFlexMw} MW (25% software share)
                </span>
              </div>
              <input
                id="arb-grid-mw"
                type="range"
                min={0}
                max={20}
                step={1}
                value={ontarioGridFlexMw}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setOntarioGridFlexMw(val);
                  void syncWithServer({ ontarioGridFlexMw: val });
                }}
                className="w-full accent-sky-600"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <label htmlFor="arb-fill-pct" className="font-medium text-slate-700 dark:text-slate-300">
                  Average Spot Fill Rate
                </label>
                <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                  {avgFillRatePct}% ({revenue.monthlyGpuHours.toLocaleString()} GPU-hrs/mo)
                </span>
              </div>
              <input
                id="arb-fill-pct"
                type="range"
                min={20}
                max={90}
                step={5}
                value={avgFillRatePct}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setAvgFillRatePct(val);
                  void syncWithServer({ avgFillRatePct: val });
                }}
                className="w-full accent-sky-600"
              />
            </div>
          </div>

          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-mono tabular-nums">
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Pure Brokerage (12% Spot GMV)</dt>
              <dd className="text-slate-900 dark:text-white">{fmtUsd(revenue.pureBrokerageAnnualUsd)}/yr</dd>
            </div>
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Managed SaaS ($150/GPU-mo)</dt>
              <dd className="text-slate-900 dark:text-white">{fmtUsd(revenue.managedSaasAnnualUsd)}/yr</dd>
            </div>
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Gain-Share (25% of Savings · 82% GM)</dt>
              <dd className="font-semibold text-emerald-700 dark:text-emerald-400">{fmtUsd(revenue.gainShareAnnualUsd)}/yr</dd>
            </div>
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">IESO DR ($171.6k/MW) · Skies 25%</dt>
              <dd className="text-slate-900 dark:text-white">
                {fmtUsd(revenue.skiesGridFlexShareDrUsd)}/yr{' '}
                <span className="text-slate-400">({fmtUsd(revenue.ontarioIesoDrAnnualUsd)} gross)</span>
              </dd>
            </div>
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Class A ICI ($250k/MW) · Skies 25%</dt>
              <dd className="text-slate-900 dark:text-white">
                {fmtUsd(revenue.skiesGridFlexShareIciUsd)}/yr{' '}
                <span className="text-slate-400">({fmtUsd(revenue.ontarioIciAnnualUsd)} gross)</span>
              </dd>
            </div>
          </dl>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
            Settled strictly in fiat CAD/USD (AWS Marketplace 3% SaaS tier, EDP-eligible). Zero speculative DePIN utility tokens (70%–99% 12-month decay across 2025–2026).
          </p>
        </div>
      </div>

      {/* 4. Five Legally Compliant Pathways Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <Scale className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Five Legally Compliant Commercial Pathways (Zero Hyperscaler Resale)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Strictly avoids AWS §5.5.1/5.5.2, Azure MCA, and GCP §3.3 sub-leasing/resale bans.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-4 font-medium">Compliant Pathway</th>
                <th className="py-2 pr-4 font-medium">Legal Mechanism</th>
                <th className="py-2 pr-4 font-medium">2026 Exemplars</th>
                <th className="py-2 font-medium">Skies by Veklom Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {FIVE_COMPLIANT_PATHWAYS.map((item) => (
                <tr key={item.pathway} className="align-top">
                  <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {item.pathway}
                  </td>
                  <td className="py-3 pr-4 text-slate-600 dark:text-slate-400 leading-relaxed max-w-xs">
                    {item.legalMechanism}
                  </td>
                  <td className="py-3 pr-4 text-slate-700 dark:text-slate-300 leading-relaxed max-w-xs">
                    {item.exemplars2026}
                  </td>
                  <td className="py-3 font-medium text-sky-700 dark:text-sky-400 leading-relaxed">
                    {item.skiesFit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Explicit Operational Decision Rules (KEEP & BUILD / REVISE / KILL) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {OPERATIONAL_DECISION_RULES.map((rule) => {
          const isKeep = rule.action === 'KEEP & BUILD';
          const isKill = rule.action === 'KILL';
          const Icon = isKeep ? CheckCircle2 : isKill ? XCircle : AlertTriangle;
          const tone = isKeep
            ? 'text-emerald-700 dark:text-emerald-400'
            : isKill
              ? 'text-red-700 dark:text-red-400'
              : 'text-amber-700 dark:text-amber-400';
          return (
            <div
              key={rule.action}
              className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2"
            >
              <div className={`flex items-center gap-1.5 text-xs font-mono font-semibold ${tone}`}>
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{rule.action}</span>
              </div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                {rule.title}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {rule.detail}
              </p>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
        <span>
          Architectural Discipline: Sovereign Canadian data custody stays pinned to Canadian entities (Quebec Law 25 / PHIPA), while blinded, delay-tolerant math bursts globally over tuned H100/B200 TEEs.
        </span>
      </div>
    </div>
  );
};
