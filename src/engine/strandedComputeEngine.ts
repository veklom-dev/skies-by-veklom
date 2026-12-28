/**
 * Stranded Cloud Compute Monetization & Canadian Sovereign Control Plane Engine
 *
 * Pure, isomorphic TypeScript module implementing the verified late-2026 economics,
 * legal/ToS compliance boundaries, workload egress physics, marginal provider power math,
 * Canadian sovereignty split-plane rules, and Ontario IESO / Hydro-Québec grid-flex arbitrage.
 */

export type WorkloadProfileId =
  | 'monte-carlo'
  | 'batch-inference'
  | 'async-agents'
  | 'llm-finetuning'
  | 'sync-inference'
  | 'heavy-etl';

export interface WorkloadArbitrageInput {
  workloadId: WorkloadProfileId;
  egressGbPerGpuHr: number;
  onDemandRateUsd: number;
  spotRateUsd: number;
  egressRatePerGbUsd: number; // $0.09 public internet, $0.02 AWS Direct Connect
  preemptionOverheadPct: number; // e.g. 5-8% verified DC, 20-40% unverified peer
  useConfidentialTee: boolean;
  requiresStrictCanadianCustody: boolean;
}

export interface WorkloadArbitrageDecision {
  workloadId: WorkloadProfileId;
  effectiveSpotCostPerGpuHr: number;
  egressCostPerGpuHr: number;
  totalArbitrageCostPerGpuHr: number;
  onDemandCostPerGpuHr: number;
  netSavingsPerGpuHrUsd: number;
  netSavingsPct: number;
  egressShareOfTotalPct: number;
  verdict: 'APPROVE_SPOT_BURST' | 'HYBRID_BASELINE_PLUS_SPOT' | 'PIN_CANADIAN_SOVEREIGN' | 'KILL_EGRESS_TRAP';
  rationale: string;
}

export interface WorkloadPresetSpec {
  id: WorkloadProfileId;
  label: string;
  egressGbPerGpuHr: number;
  defaultSla: string;
  checkpointStrategy: string;
  recommendedVerdict: WorkloadArbitrageDecision['verdict'];
}

export const WORKLOAD_ARBITRAGE_PRESETS: readonly WorkloadPresetSpec[] = [
  {
    id: 'monte-carlo',
    label: 'Monte Carlo & Quant Simulation',
    egressGbPerGpuHr: 0.2,
    defaultSla: 'Delay-tolerant batch',
    checkpointStrategy: 'Seed + iteration snapshots',
    recommendedVerdict: 'APPROVE_SPOT_BURST',
  },
  {
    id: 'batch-inference',
    label: 'AI Batch Inference & Synthetic Data',
    egressGbPerGpuHr: 0.5,
    defaultSla: 'Async 50% off sync APIs',
    checkpointStrategy: 'Row-chunked idempotent queue',
    recommendedVerdict: 'APPROVE_SPOT_BURST',
  },
  {
    id: 'async-agents',
    label: 'Async Agentic Pipelines (Eval / Docs)',
    egressGbPerGpuHr: 0.8,
    defaultSla: '30–300s task boundaries',
    checkpointStrategy: '30–120s heartbeat + Bucket B WAL',
    recommendedVerdict: 'APPROVE_SPOT_BURST',
  },
  {
    id: 'llm-finetuning',
    label: 'Checkpointed LLM Fine-Tuning (LoRA/FSDP)',
    egressGbPerGpuHr: 2.0,
    defaultSla: 'Interruptible multi-node',
    checkpointStrategy: '100-step async FSDP + NVIDIA Snapshot (3.6–42.7s)',
    recommendedVerdict: 'APPROVE_SPOT_BURST',
  },
  {
    id: 'sync-inference',
    label: 'Synchronous User-Facing Inference (<2s SLA)',
    egressGbPerGpuHr: 0.4,
    defaultSla: '<2s real-time SLA',
    checkpointStrategy: '20–30% Canadian dedicated anchor + 70–80% elastic spot',
    recommendedVerdict: 'HYBRID_BASELINE_PLUS_SPOT',
  },
  {
    id: 'heavy-etl',
    label: 'Heavy ETL & Lakehouse Shuffles',
    egressGbPerGpuHr: 120.0,
    defaultSla: 'High-bandwidth data scan',
    checkpointStrategy: 'DO NOT BURST over internet egress (transfer eats ~85.6% of bill)',
    recommendedVerdict: 'KILL_EGRESS_TRAP',
  },
] as const;

export function evaluateWorkloadArbitrage(input: WorkloadArbitrageInput): WorkloadArbitrageDecision {
  const onDemand = Math.max(0.5, Math.min(50, Number.isFinite(input.onDemandRateUsd) ? input.onDemandRateUsd : 6.88));
  const spotBase = Math.max(0.15, Math.min(30, Number.isFinite(input.spotRateUsd) ? input.spotRateUsd : 1.55));
  const egressGb = Math.max(0, Math.min(500, Number.isFinite(input.egressGbPerGpuHr) ? input.egressGbPerGpuHr : 0.5));
  const egressRate = Math.max(0, Math.min(1, Number.isFinite(input.egressRatePerGbUsd) ? input.egressRatePerGbUsd : 0.09));
  const overheadPct = Math.max(0, Math.min(60, Number.isFinite(input.preemptionOverheadPct) ? input.preemptionOverheadPct : 8));

  // Tuned NVIDIA H100/B200 TEE adds ~3% latency/throughput overhead (vs. 30-40% untuned!)
  const teeMultiplier = input.useConfidentialTee ? 1.03 : 1.0;
  const effectiveSpotCostPerGpuHr = Number((spotBase * (1 + overheadPct / 100) * teeMultiplier).toFixed(3));
  const egressCostPerGpuHr = Number((egressGb * egressRate).toFixed(3));
  const totalArbitrageCostPerGpuHr = Number((effectiveSpotCostPerGpuHr + egressCostPerGpuHr).toFixed(3));
  const netSavingsPerGpuHrUsd = Number((onDemand - totalArbitrageCostPerGpuHr).toFixed(3));
  const netSavingsPct = Number(((netSavingsPerGpuHrUsd / onDemand) * 100).toFixed(1));
  const egressShareOfTotalPct =
    totalArbitrageCostPerGpuHr > 0
      ? Number(((egressCostPerGpuHr / totalArbitrageCostPerGpuHr) * 100).toFixed(1))
      : 0;

  if (netSavingsPct <= 0 || egressShareOfTotalPct >= 45) {
    return {
      workloadId: input.workloadId,
      effectiveSpotCostPerGpuHr,
      egressCostPerGpuHr,
      totalArbitrageCostPerGpuHr,
      onDemandCostPerGpuHr: onDemand,
      netSavingsPerGpuHrUsd,
      netSavingsPct,
      egressShareOfTotalPct,
      verdict: 'KILL_EGRESS_TRAP',
      rationale: `Egress physics fail-closed: transfer consumes ${egressShareOfTotalPct}% of the hourly bill ($${egressCostPerGpuHr.toFixed(2)}/hr), flipping net arbitrage to ${netSavingsPct}%. Keep data local or run inside the source region.`,
    };
  }

  if (input.requiresStrictCanadianCustody) {
    return {
      workloadId: input.workloadId,
      effectiveSpotCostPerGpuHr,
      egressCostPerGpuHr,
      totalArbitrageCostPerGpuHr,
      onDemandCostPerGpuHr: onDemand,
      netSavingsPerGpuHrUsd,
      netSavingsPct,
      egressShareOfTotalPct,
      verdict: 'PIN_CANADIAN_SOVEREIGN',
      rationale: `Regulated health (PHIPA) / solicitor-client / unredacted Law 25 workload pinned exclusively to Canadian-incorporated sovereign GPUs (Denvr Dataworks, Hut 8, Nebula Block, Breqwatr) to avoid US CLOUD Act (18 U.S.C. §2713) jurisdiction.`,
    };
  }

  if (input.workloadId === 'sync-inference') {
    return {
      workloadId: input.workloadId,
      effectiveSpotCostPerGpuHr,
      egressCostPerGpuHr,
      totalArbitrageCostPerGpuHr,
      onDemandCostPerGpuHr: onDemand,
      netSavingsPerGpuHrUsd,
      netSavingsPct,
      egressShareOfTotalPct,
      verdict: 'HYBRID_BASELINE_PLUS_SPOT',
      rationale: `Real-time <2s SLA requires a 20%–30% Canadian dedicated baseline anchor while routing 70%–80% elastic overflow + 97% local SLM filtering to capture up to ${netSavingsPct}% unit savings.`,
    };
  }

  return {
    workloadId: input.workloadId,
    effectiveSpotCostPerGpuHr,
    egressCostPerGpuHr,
    totalArbitrageCostPerGpuHr,
    onDemandCostPerGpuHr: onDemand,
    netSavingsPerGpuHrUsd,
    netSavingsPct,
    egressShareOfTotalPct,
    verdict: 'APPROVE_SPOT_BURST',
    rationale: `Compute-dense, low-egress sweet spot (${egressShareOfTotalPct}% transfer share). Blinded/tokenized payload bursts safely via Skies Split-Plane for ${netSavingsPct}% net savings ($${netSavingsPerGpuHrUsd.toFixed(2)}/GPU-hr saved).`,
  };
}

// ---------------------------------------------------------------------------
// 2. Provider Marginal Power Physics (Spheron 10.1 kW 8x H100 SXM5 Benchmark)
// ---------------------------------------------------------------------------

export interface ProviderPowerMarginResult {
  activeKwPerNode: number;
  idleKwPerNode: number;
  incrementalKwPerGpu: number;
  pue: number;
  electricityRatePerKwhUsd: number;
  marginalElectricityPerGpuHrUsd: number;
  offPeakLiquidationPriceUsd: number;
  incrementalContributionMarginPct: number;
  breakevenAt5PctUtilRangeUsd: string;
}

export function calculateProviderMarginalPowerEconomics(
  offPeakLiquidationPriceUsd = 1.5,
  electricityRatePerKwhUsd = 0.12,
  pue = 1.4
): ProviderPowerMarginResult {
  const activeKwPerNode = 10.1;
  const idleKwPerNode = 2.8;
  const gpusPerNode = 8;
  const incrementalKwPerGpu = (activeKwPerNode - idleKwPerNode) / gpusPerNode; // 0.9125 kW
  const safeRate = Math.max(0.03, Math.min(0.5, Number.isFinite(electricityRatePerKwhUsd) ? electricityRatePerKwhUsd : 0.12));
  const safePue = Math.max(1.05, Math.min(2.2, Number.isFinite(pue) ? pue : 1.4));
  const safePrice = Math.max(0.25, Math.min(10, Number.isFinite(offPeakLiquidationPriceUsd) ? offPeakLiquidationPriceUsd : 1.5));

  const marginalElectricityPerGpuHrUsd = Number((incrementalKwPerGpu * safePue * safeRate).toFixed(3));
  const incrementalContributionMarginPct = Number(
    (((safePrice - marginalElectricityPerGpuHrUsd) / safePrice) * 100).toFixed(1)
  );

  return {
    activeKwPerNode,
    idleKwPerNode,
    incrementalKwPerGpu: Number(incrementalKwPerGpu.toFixed(4)),
    pue: safePue,
    electricityRatePerKwhUsd: safeRate,
    marginalElectricityPerGpuHrUsd,
    offPeakLiquidationPriceUsd: safePrice,
    incrementalContributionMarginPct,
    breakevenAt5PctUtilRangeUsd: '$19.84 – $22.50 / GPU-hr',
  };
}

// ---------------------------------------------------------------------------
// 3. Three-Year TCO Audit & Layered Revenue + Ontario Grid-Flex Calculator
// ---------------------------------------------------------------------------

export interface ThreeYearTcoRow {
  profile: string;
  utilizationLabel: string;
  colocation3YrUsd: number;
  awsOnDemand3YrUsd: number;
  spotArbitrage3YrUsd: number;
  savingsVsColocationPct: number;
  verdictNote: string;
}

export const THREE_YEAR_TCO_BENCHMARKS: readonly ThreeYearTcoRow[] = [
  {
    profile: 'Bursty 8-GPU Startup',
    utilizationLabel: '25% avg utilization',
    colocation3YrUsd: 726_141,
    awsOnDemand3YrUsd: 394_466,
    spotArbitrage3YrUsd: 124_454,
    savingsVsColocationPct: 82.9,
    verdictNote: 'Fixed $280k CapEx + power + Direct Connect makes colocation 5.8× costlier than software-defined spot arbitrage.',
  },
  {
    profile: 'Steady Mid-Market AI Team',
    utilizationLabel: '55%–65% utilization',
    colocation3YrUsd: 782_000,
    awsOnDemand3YrUsd: 867_800,
    spotArbitrage3YrUsd: 438_700,
    savingsVsColocationPct: 43.9,
    verdictNote: 'Zero balance-sheet GPU depreciation while capturing 43.9% savings vs. colocation.',
  },
  {
    profile: 'High-Egress Enterprise (>85% Util)',
    utilizationLabel: '>85% util · Direct Connect',
    colocation3YrUsd: 845_000,
    awsOnDemand3YrUsd: 1_340_000,
    spotArbitrage3YrUsd: 781_600,
    savingsVsColocationPct: 7.5,
    verdictNote: 'Colocation only nears parity above 85% utilization + >7.4 TB/mo egress; Skies still leads by 7.5% without CapEx.',
  },
] as const;

export interface LayeredRevenueInput {
  managedGpus: number;
  avgFillRatePct: number; // default 60%
  ontarioGridFlexMw: number; // default 2 MW
  softwareGridSharePct: number; // 20-30%, default 25%
}

export interface LayeredRevenueResult {
  monthlyGpuHours: number;
  monthlySpotGmvUsd: number;
  pureBrokerageAnnualUsd: number;
  managedSaasAnnualUsd: number;
  gainShareAnnualUsd: number;
  gainShareGrossProfitUsd: number;
  ontarioIesoDrAnnualUsd: number;
  ontarioIciAnnualUsd: number;
  skiesGridFlexShareDrUsd: number;
  skiesGridFlexShareIciUsd: number;
  combinedLayeredAnnualUsd: number;
}

export function calculateLayeredRevenueAndGridFlex(input: LayeredRevenueInput): LayeredRevenueResult {
  const gpus = Math.max(10, Math.min(50_000, Math.floor(Number.isFinite(input.managedGpus) ? input.managedGpus : 1000)));
  const fillPct = Math.max(10, Math.min(100, Number.isFinite(input.avgFillRatePct) ? input.avgFillRatePct : 60));
  const mw = Math.max(0, Math.min(500, Number.isFinite(input.ontarioGridFlexMw) ? input.ontarioGridFlexMw : 2));
  const gridShare = Math.max(5, Math.min(50, Number.isFinite(input.softwareGridSharePct) ? input.softwareGridSharePct : 25)) / 100;

  // 730 hrs/mo per GPU * fill rate -> at 1,000 GPUs @ 60% fill = 438,000 GPU-hrs/mo
  const monthlyGpuHours = Math.round(gpus * 730 * (fillPct / 100));
  const avgSpotPrice = 1.65; // $722.7k/mo at 438,000 GPU-hrs
  const monthlySpotGmvUsd = Math.round(monthlyGpuHours * avgSpotPrice);

  const pureBrokerageAnnualUsd = Math.round(monthlySpotGmvUsd * 12 * 0.12); // ~$1.04M at 1,000 GPUs
  const managedSaasAnnualUsd = Math.round(gpus * 150 * 12); // $1.80M at 1,000 GPUs ($150/GPU-mo)

  // Verified net savings vs $6.50 effective benchmark = $4.85/hr * 25% gain-share
  const verifiedMonthlySavingsUsd = monthlyGpuHours * (6.5 - avgSpotPrice);
  const gainShareAnnualUsd = Math.round(verifiedMonthlySavingsUsd * 12 * 0.25); // ~$6.37M at 1,000 GPUs
  const gainShareGrossProfitUsd = Math.round(gainShareAnnualUsd * 0.82); // 82% gross margin

  // Ontario IESO Demand Response ($171,600/MW-yr) & Class A ICI ($250,000/MW-yr)
  const ontarioIesoDrAnnualUsd = Math.round(mw * 171_600);
  const ontarioIciAnnualUsd = Math.round(mw * 250_000);
  const skiesGridFlexShareDrUsd = Math.round(ontarioIesoDrAnnualUsd * gridShare);
  const skiesGridFlexShareIciUsd = Math.round(ontarioIciAnnualUsd * gridShare);

  const combinedLayeredAnnualUsd = gainShareAnnualUsd + skiesGridFlexShareDrUsd;

  return {
    monthlyGpuHours,
    monthlySpotGmvUsd,
    pureBrokerageAnnualUsd,
    managedSaasAnnualUsd,
    gainShareAnnualUsd,
    gainShareGrossProfitUsd,
    ontarioIesoDrAnnualUsd,
    ontarioIciAnnualUsd,
    skiesGridFlexShareDrUsd,
    skiesGridFlexShareIciUsd,
    combinedLayeredAnnualUsd,
  };
}

// ---------------------------------------------------------------------------
// 4. Legal & Contractual Firewall (Prohibited vs. 5 Compliant Pathways + KEEP/REVISE/KILL)
// ---------------------------------------------------------------------------

export interface CompliantPathwayRow {
  pathway: string;
  legalMechanism: string;
  exemplars2026: string;
  monetization: string;
  skiesFit: string;
}

export const FIVE_COMPLIANT_PATHWAYS: readonly CompliantPathwayRow[] = [
  {
    pathway: '1. BYOC Control-Plane Orchestration',
    legalMechanism: 'Operates via IAM/API inside each customer’s own AWS/Azure/GCP account — zero compute resale.',
    exemplars2026: 'Cast AI, SkyPilot, Spot by Flexera, ProsperOps, Archera',
    monetization: '20%–25% gain-share -> SaaS graduation; AWS Marketplace 3% SaaS tier (EDP-eligible)',
    skiesFit: 'Core Day-1 Engine (Zero CapEx, 100% ToS-compliant)',
  },
  {
    pathway: '2. Canadian & Independent Neocloud Aggregation',
    legalMechanism: 'Direct wholesale host agreements with non-hyperscaler GPU owners under take-or-pay pressure.',
    exemplars2026: 'Denvr Dataworks (Calgary), Hut 8, Nebula Block (Montréal), Breqwatr, Vast.ai, RunPod ($120M ARR)',
    monetization: '10%–15% clearing commission on compliance-screened off-peak demand',
    skiesFit: 'High-Value Canadian Sovereign Supply Pool',
  },
  {
    pathway: '3. Sovereign Privacy Gateway (SaaS / API)',
    legalMechanism: 'Sells a finished compliance & routing service (97% local SLM + NVIDIA TEE burst), not raw VM rental.',
    exemplars2026: 'Fireworks AI, Together AI, Modal, Nebula Block',
    monetization: 'Per-token / async batch (50% off sync) + sovereign workspace subscription in CAD/USD',
    skiesFit: 'Primary Product Wrapper (Skies Private Side)',
  },
  {
    pathway: '4. Compute Forwards & Price-Index Hedging',
    legalMechanism: 'Standardized forwards anchored to OCPI ($3.16/hr) & Silicon Data ($2.82/hr) indices.',
    exemplars2026: 'SF Compute, Silicon Data / CME Group, Ornn / ICE (CFTC review to Jan 2027)',
    monetization: 'Insured Spot SLA spreads & brokerage clearing fees',
    skiesFit: 'Phase 2–3 Fixed-Price SLA Guarantee Layer',
  },
  {
    pathway: '5. Canadian Grid-Flexible Power Arbitrage',
    legalMechanism: 'Pauses checkpointed batch AI loads during IESO/Hydro-Québec peak hours to earn utility payouts.',
    exemplars2026: 'Emerald AI ($1.05B val, Aug 2026), CPower, Workbench Energy, Peak Power',
    monetization: '20%–30% software share of $171.6k–$250k/MW-yr Ontario DR/ICI payouts',
    skiesFit: 'Unique Canadian Utility Multiplier (Paid from Both Sides)',
  },
] as const;

export interface OperationalDecisionRule {
  action: 'KEEP & BUILD' | 'REVISE' | 'KILL';
  title: string;
  detail: string;
}

export const OPERATIONAL_DECISION_RULES: readonly OperationalDecisionRule[] = [
  {
    action: 'KEEP & BUILD',
    title: 'Software-Defined Canadian Sovereign Control Plane + Multi-Cloud Spot/Neocloud Orchestrator',
    detail:
      'Focus strictly on compute-dense, low-egress, delay-tolerant AI jobs (batch inference, synthetic data, async agents, checkpointed fine-tuning). Settle in fiat CAD/USD via Gain-Share graduating to SaaS + Ontario Grid-Flex revenue share.',
  },
  {
    action: 'REVISE',
    title: 'Decouple Sovereign Canadian Data Custody from Stateless Global Compute',
    detail:
      'Abandon megawatt cloud-adjacent GPU colocation. Keep physical Canadian presence to a compact vault/gateway (a few kW) unless an anchor client funds dedicated metal under multi-year take-or-pay. Disclose US CLOUD Act (18 U.S.C. §2713) & NVIDIA TEE caveats candidly in Law 25 §17 TIAs.',
  },
  {
    action: 'KILL',
    title: 'Hyperscaler Sub-Leasing, Speculative Crypto Utility Tokens & High-Egress ETL Bursting',
    detail:
      'Never resell AWS/Azure/GCP instances or pooled RIs (banned under AWS §5.5.1/5.5.2, Azure MCA, GCP §3.3). Never issue a DePIN utility token (70%–99% 12-month decay; rejected by enterprise procurement). Never burst 120 GB/hr ETL pipelines over $0.09/GB internet egress (-83.4% loss).',
  },
] as const;

export const LATE_2026_MARKET_SIGNALS = {
  enterpriseGpuIdlePct: '79% report ≥50% idle GPUs (Oct 2026 VentureBeat); unmanaged K8s averages ~5% util',
  cloudWastePct: '29% IaaS/PaaS waste (Flexera 2026); median Cloud Efficiency dropped 80% → 65% (CloudZero)',
  canadianSovereigntyGap: '59% of Canadian SaaS/cloud tools are US-parented (CLOUD Act); only 19% fully Canadian-owned (Upper Harbour)',
  ornnIndexH100Usd: 3.16,
  siliconDataForwardH100Usd: 2.82,
  federalScipGpusDeliveredLate2026: 0,
  hydroQuebecIesoFrozenMw: 5_000,
  montrealToVirginiaRttMs: 16.26,
  tunedNvidiaTeeThroughputPct: '96.1% – 98.2% (vs. 60%–70% untuned)',
} as const;
