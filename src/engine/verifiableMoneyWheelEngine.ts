/**
 * Verifiable Sovereign AI Inference "Money Wheel" & Epoch 1186 Hardware Physics Engine
 *
 * Grounded in November 2026 empirical benchmarks:
 * - Ontario Energy Board (OEB) Regulated Price Plan tariffs (eff. Nov 1, 2026; FX 0.70255 USD/CAD)
 * - RTX 4090 (24 GB, 1,008 GB/s, 72 MB L2) vs RTX 5090 (32 GB, 1,792 GB/s, 96 MB L2) vs H100 PCIe 80 GB
 * - DeepInfra serverless baselines ($0.04/1M Llama 3.1 8B; $0.28/1M Qwen3-32B FP8)
 * - Prime Intellect TOPLOC (258 B/32 tok, 0.26 ms/tok) + INTELLECT-2 logit/EOS verification
 * - Starburst dynamic wait-budgeting + Canadian Tier 0/1/2 sovereign admission control
 * - Host 32 MB L3 / 16x2MB MAP_HUGETLB DTLB cliff & exact 95% Clopper-Pearson LCB
 */

export type WheelGpuProfileId = 'rtx-5090' | 'rtx-4090';
export type WheelModelId = 'llama-3.1-8b' | 'qwen-32b-int4';
export type CapexTreatmentId = 'sunk-capex' | 'msrp-amortized' | 'market-parity' | 'street-amortized';
export type OntarioTariffWindowId = 'ulo-overnight' | 'tou-off-peak' | 'household-avg' | 'ulo-evening-peak';
export type DataSovereigntyTierId = 'tier-0-public' | 'tier-1-proprietary' | 'tier-2-regulated-pii';

export interface OntarioTariffWindow {
  id: OntarioTariffWindowId;
  label: string;
  hoursLabel: string;
  supplyCentsCad: number;
  marginalVolumetricCentsCad: number;
  marginalUsdPerKwh: number;
  spreadVsUlo: number;
  dispatchAllowed: boolean;
}

export const ONTARIO_FX_USD_PER_CAD = 0.70255;
export const RESIDENTIAL_OVERHEAD_MULTIPLIER = 1.18; // ~3% TOPLOC+validator + ~15% churn/retry tax

export const ONTARIO_TARIFF_WINDOWS: Record<OntarioTariffWindowId, OntarioTariffWindow> = {
  'ulo-overnight': {
    id: 'ulo-overnight',
    label: 'OEB ULO Overnight',
    hoursLabel: '11 p.m. – 7 a.m. daily',
    supplyCentsCad: 3.7,
    marginalVolumetricCentsCad: 5.91,
    marginalUsdPerKwh: Number(((5.91 / 100) * ONTARIO_FX_USD_PER_CAD).toFixed(5)), // ~0.04152
    spreadVsUlo: 1.0,
    dispatchAllowed: true,
  },
  'tou-off-peak': {
    id: 'tou-off-peak',
    label: 'OEB TOU Off-Peak',
    hoursLabel: '7 p.m. – 7 a.m. & weekends',
    supplyCentsCad: 9.1,
    marginalVolumetricCentsCad: 11.05,
    marginalUsdPerKwh: Number(((11.05 / 100) * ONTARIO_FX_USD_PER_CAD).toFixed(5)), // ~0.07763
    spreadVsUlo: 1.87,
    dispatchAllowed: true,
  },
  'household-avg': {
    id: 'household-avg',
    label: 'Ontario All-In Average',
    hoursLabel: 'Blended 24h household rate',
    supplyCentsCad: 15.0,
    marginalVolumetricCentsCad: 21.1,
    marginalUsdPerKwh: Number(((21.1 / 100) * ONTARIO_FX_USD_PER_CAD).toFixed(5)), // ~0.14824
    spreadVsUlo: 3.57,
    dispatchAllowed: true,
  },
  'ulo-evening-peak': {
    id: 'ulo-evening-peak',
    label: 'OEB ULO Weekday Peak',
    hoursLabel: 'Mon–Fri 4 p.m. – 9 p.m.',
    supplyCentsCad: 37.7,
    marginalVolumetricCentsCad: 38.29,
    marginalUsdPerKwh: Number(((38.29 / 100) * ONTARIO_FX_USD_PER_CAD).toFixed(5)), // ~0.26901
    spreadVsUlo: 6.48,
    dispatchAllowed: false,
  },
};

export interface WheelGpuSpec {
  id: WheelGpuProfileId;
  name: string;
  architecture: string;
  vramGb: number;
  usableVramGb: number;
  vramBandwidthGbs: number;
  onDieL2Mb: number;
  pcieGen: string;
  pcieMeasuredGbs: number;
  bandwidthCliffVsPcie: number;
  wallDrawKw: number;
  msrpUsd: number;
  streetUsd2026: number;
  marketParityHrUsd: number;
  sustainedTokSec8b: number;
  sustainedTokSec32bInt4: number;
  freeKvGb32bInt4: number;
  vramScrubMs: number;
}

export const WHEEL_GPU_SPECS: Record<WheelGpuProfileId, WheelGpuSpec> = {
  'rtx-5090': {
    id: 'rtx-5090',
    name: 'RTX 5090 (Blackwell sm_120)',
    architecture: 'Blackwell · GDDR7',
    vramGb: 32,
    usableVramGb: 28.8,
    vramBandwidthGbs: 1792,
    onDieL2Mb: 96,
    pcieGen: 'PCIe 5.0 x16',
    pcieMeasuredGbs: 55,
    bandwidthCliffVsPcie: 32.6,
    wallDrawKw: 0.63,
    msrpUsd: 2040, // CAD-MSRP converted / launch band
    streetUsd2026: 3500,
    marketParityHrUsd: 0.45,
    sustainedTokSec8b: 1650,
    sustainedTokSec32bInt4: 420,
    freeKvGb32bInt4: 11.2,
    vramScrubMs: 22,
  },
  'rtx-4090': {
    id: 'rtx-4090',
    name: 'RTX 4090 (Ada Lovelace)',
    architecture: 'Ada · GDDR6X',
    vramGb: 24,
    usableVramGb: 21.6,
    vramBandwidthGbs: 1008,
    onDieL2Mb: 72,
    pcieGen: 'PCIe 4.0 x16',
    pcieMeasuredGbs: 26,
    bandwidthCliffVsPcie: 38.8,
    wallDrawKw: 0.51,
    msrpUsd: 1600,
    streetUsd2026: 2500,
    marketParityHrUsd: 0.3,
    sustainedTokSec8b: 1100,
    sustainedTokSec32bInt4: 180,
    freeKvGb32bInt4: 4.0,
    vramScrubMs: 31,
  },
};

export interface WheelModelSpec {
  id: WheelModelId;
  label: string;
  residentialPrecision: string;
  cloudPrecision: string;
  h100Spot50UtilUsdPer1M: number;
  h100SpotSaturatedUsdPer1M: number;
  h100Secure50UtilUsdPer1M: number;
  deepInfraUsdPer1M: number;
  defaultX402SaleUsdPer1M: number;
  accuracyDeltaNote: string;
}

export const WHEEL_MODEL_SPECS: Record<WheelModelId, WheelModelSpec> = {
  'llama-3.1-8b': {
    id: 'llama-3.1-8b',
    label: 'Llama 3.1 8B',
    residentialPrecision: 'FP8 (7.48 GiB weights)',
    cloudPrecision: 'FP8 (H100 PCIe 80 GB)',
    h100Spot50UtilUsdPer1M: 0.1382,
    h100SpotSaturatedUsdPer1M: 0.0691,
    h100Secure50UtilUsdPer1M: 0.2007,
    deepInfraUsdPer1M: 0.04,
    defaultX402SaleUsdPer1M: 0.032,
    accuracyDeltaNote: 'Precision-matched FP8 on both residential RTX and H100 PCIe.',
  },
  'qwen-32b-int4': {
    id: 'qwen-32b-int4',
    label: 'Qwen 32B',
    residentialPrecision: 'INT4 / AWQ (~17.6 GiB)',
    cloudPrecision: 'FP8 (30.5 GiB weights)',
    h100Spot50UtilUsdPer1M: 0.6142,
    h100SpotSaturatedUsdPer1M: 0.3071,
    h100Secure50UtilUsdPer1M: 0.892,
    deepInfraUsdPer1M: 0.28,
    defaultX402SaleUsdPer1M: 0.22,
    accuracyDeltaNote: 'Consumer INT4 vs Cloud FP8 introduces ~1%–3% accuracy delta; Experiment 2 calibrates TOPLOC INT4 thresholds.',
  },
};

export interface MoneyWheelInputs {
  gpuId: WheelGpuProfileId;
  modelId: WheelModelId;
  capexMode: CapexTreatmentId;
  tariffWindowId: OntarioTariffWindowId;
  sovereigntyTier: DataSovereigntyTierId;
  monthlyOutputMillions: number;
  controlPlaneMonthlyUsd: number; // $150 Canadian VPS vs $0 co-located local
  x402SellPricePer1MUsd: number;
  hostCompensationMultiplier?: number; // default 2x electricity for sunk-capex owner incentive
}

export interface MoneyWheelOutcome {
  gpu: WheelGpuSpec;
  model: WheelModelSpec;
  tariff: OntarioTariffWindow;
  electricityCostPerHrUsd: number;
  baseNodeHourlyCostUsd: number;
  effectiveHourlyCostUsd: number;
  sustainedTokPerSec: number;
  residentialCostPer1MUsd: number;
  savingsVsH100Spot50Pct: number;
  savingsVsH100SaturatedPct: number;
  savingsVsDeepInfraPct: number;
  clears40PctH100Gate: boolean;
  beatsDeepInfra: boolean;
  routeDecision:
    | 'SPIN_MONEY_WHEEL_TIER0'
    | 'PAUSE_ULO_PEAK_ROUTE_CLOUD'
    | 'BLOCK_CAPEX_GATE_FAILED'
    | 'BLOCK_SOVEREIGNTY_TIER_CLOUD_ONLY';
  routeReason: string;
  grossSpreadPer1MUsd: number;
  monthlyVariableCostUsd: number;
  monthlyGrossRevenueUsd: number;
  monthlyNetProfitUsd: number;
  h100SecureMonthlyBaselineUsd: number;
  pilotNetSavingsVsH100SecurePct: number;
  clears20PctPilotGate: boolean;
  breakEvenMillionsTokens: number | null;
}

/**
 * Computes exact November 2026 residential inference unit economics, Ontario OEB tariff dispatch,
 * Canadian Tier 0/1/2 admission control, and x402 Money Wheel monthly P&L.
 */
export function evaluateMoneyWheelEconomics(input: MoneyWheelInputs): MoneyWheelOutcome {
  const gpu = WHEEL_GPU_SPECS[input.gpuId];
  const model = WHEEL_MODEL_SPECS[input.modelId];
  const tariff = ONTARIO_TARIFF_WINDOWS[input.tariffWindowId];
  const monthlyM = Math.max(10, Math.min(20_000, Number(input.monthlyOutputMillions) || 200));
  const controlPlaneUsd = Math.max(0, Math.min(2_000, Number(input.controlPlaneMonthlyUsd) || 0));
  const sellPrice = Math.max(0.01, Math.min(2.0, Number(input.x402SellPricePer1MUsd) || model.defaultX402SaleUsdPer1M));
  const compMult = Math.max(1, Math.min(4, input.hostCompensationMultiplier ?? 2.0));

  const electricityCostPerHrUsd = Number((gpu.wallDrawKw * tariff.marginalUsdPerKwh).toFixed(4));
  const idleLifeHours3Yr = 10_950; // ~10 idle hrs/day * 365 * 3 yrs

  let baseNodeHourlyCostUsd: number;
  switch (input.capexMode) {
    case 'sunk-capex':
      // Owner-consented gaming PC / corporate workstation paid 2x marginal electricity
      baseNodeHourlyCostUsd = electricityCostPerHrUsd * compMult;
      break;
    case 'msrp-amortized':
      baseNodeHourlyCostUsd = gpu.msrpUsd / idleLifeHours3Yr + electricityCostPerHrUsd;
      break;
    case 'market-parity':
      baseNodeHourlyCostUsd = gpu.marketParityHrUsd;
      break;
    case 'street-amortized':
      baseNodeHourlyCostUsd = gpu.streetUsd2026 / idleLifeHours3Yr + electricityCostPerHrUsd;
      break;
  }

  const effectiveHourlyCostUsd = Number((baseNodeHourlyCostUsd * RESIDENTIAL_OVERHEAD_MULTIPLIER).toFixed(4));
  const sustainedTokPerSec =
    input.modelId === 'llama-3.1-8b' ? gpu.sustainedTokSec8b : gpu.sustainedTokSec32bInt4;

  // Output tokens per hour = tok/s * 3600 => cost per 1M = effectiveHourlyCostUsd / (tok/hr / 1e6)
  const millionTokensPerHr = (sustainedTokPerSec * 3600) / 1_000_000;
  const residentialCostPer1MUsd = Number((effectiveHourlyCostUsd / millionTokensPerHr).toFixed(4));

  const savingsVsH100Spot50Pct = Number(
    (((model.h100Spot50UtilUsdPer1M - residentialCostPer1MUsd) / model.h100Spot50UtilUsdPer1M) * 100).toFixed(1)
  );
  const savingsVsH100SaturatedPct = Number(
    (((model.h100SpotSaturatedUsdPer1M - residentialCostPer1MUsd) / model.h100SpotSaturatedUsdPer1M) * 100).toFixed(1)
  );
  const savingsVsDeepInfraPct = Number(
    (((model.deepInfraUsdPer1M - residentialCostPer1MUsd) / model.deepInfraUsdPer1M) * 100).toFixed(1)
  );

  const clears40PctH100Gate = savingsVsH100Spot50Pct >= 40.0;
  const beatsDeepInfra = residentialCostPer1MUsd < model.deepInfraUsdPer1M;

  let routeDecision: MoneyWheelOutcome['routeDecision'];
  let routeReason: string;
  if (input.sovereigntyTier !== 'tier-0-public') {
    routeDecision = 'BLOCK_SOVEREIGNTY_TIER_CLOUD_ONLY';
    routeReason =
      input.sovereigntyTier === 'tier-2-regulated-pii'
        ? 'Tier 2 (Law 25 / PHIPA / Protected B): Blocked from residential GPUs & U.S. CLOUD Act hosts. Route strictly to audited Canadian sovereign cloud with CMEK.'
        : 'Tier 1 (Internal Proprietary): Physical DDR4/DDR5 interposers break consumer/server TEEs. Route to Canadian-owned private cloud with CMEK.';
  } else if (!tariff.dispatchAllowed) {
    routeDecision = 'PAUSE_ULO_PEAK_ROUTE_CLOUD';
    routeReason = `Ontario OEB ULO weekday peak (38.29¢/kWh CAD, 6.5× overnight spread). Starburst dynamic wait-budget pauses residential dispatch and bursts urgent jobs to Canadian cloud.`;
  } else if (!clears40PctH100Gate) {
    routeDecision = 'BLOCK_CAPEX_GATE_FAILED';
    routeReason = `Unit cost $${residentialCostPer1MUsd.toFixed(4)}/1M saves only ${savingsVsH100Spot50Pct}% vs H100 PCIe Spot (misses >=40% gate). Switch to sunk-capex idle harvesting rather than buying/renting parity GPUs.`;
  } else {
    routeDecision = 'SPIN_MONEY_WHEEL_TIER0';
    routeReason = `Active Tier 0 Money Wheel: $${residentialCostPer1MUsd.toFixed(4)}/1M clears >=40% H100 Spot gate (${savingsVsH100Spot50Pct}% savings)${beatsDeepInfra ? ` and undercuts DeepInfra ($${model.deepInfraUsdPer1M.toFixed(2)}/1M) by ${savingsVsDeepInfraPct}%` : ''}. Idle-locked + TOPLOC+INTELLECT-2 verified.`;
  }

  // Pilot 75% residential / 25% H100 Secure overflow vs 100% H100 Secure baseline
  const hybridVariableCostPer1M = 0.75 * residentialCostPer1MUsd + 0.25 * model.h100Secure50UtilUsdPer1M;
  const monthlyVariableCostUsd = Number((monthlyM * residentialCostPer1MUsd).toFixed(2));
  const monthlyGrossRevenueUsd = Number((monthlyM * sellPrice).toFixed(2));
  const monthlyNetProfitUsd = Number((monthlyGrossRevenueUsd - monthlyVariableCostUsd - controlPlaneUsd).toFixed(2));
  const grossSpreadPer1MUsd = Number((sellPrice - residentialCostPer1MUsd).toFixed(4));

  const h100SecureMonthlyBaselineUsd = Number((monthlyM * model.h100Secure50UtilUsdPer1M).toFixed(2));
  const pilotHybridTotalUsd = monthlyM * hybridVariableCostPer1M + controlPlaneUsd;
  const pilotNetSavingsVsH100SecurePct =
    h100SecureMonthlyBaselineUsd > 0
      ? Number((((h100SecureMonthlyBaselineUsd - pilotHybridTotalUsd) / h100SecureMonthlyBaselineUsd) * 100).toFixed(1))
      : 0;
  const clears20PctPilotGate = pilotNetSavingsVsH100SecurePct >= 20.0;

  const breakEvenMillionsTokens =
    grossSpreadPer1MUsd > 0 ? Math.ceil(controlPlaneUsd / grossSpreadPer1MUsd) : null;

  return {
    gpu,
    model,
    tariff,
    electricityCostPerHrUsd,
    baseNodeHourlyCostUsd: Number(baseNodeHourlyCostUsd.toFixed(4)),
    effectiveHourlyCostUsd,
    sustainedTokPerSec,
    residentialCostPer1MUsd,
    savingsVsH100Spot50Pct,
    savingsVsH100SaturatedPct,
    savingsVsDeepInfraPct,
    clears40PctH100Gate,
    beatsDeepInfra,
    routeDecision,
    routeReason,
    grossSpreadPer1MUsd,
    monthlyVariableCostUsd,
    monthlyGrossRevenueUsd,
    monthlyNetProfitUsd,
    h100SecureMonthlyBaselineUsd,
    pilotNetSavingsVsH100SecurePct,
    clears20PctPilotGate,
    breakEvenMillionsTokens,
  };
}

/**
 * Computes exact one-sided 95% Clopper-Pearson lower confidence bound for k successes in n trials.
 * For 0 misses (k = n), exact LCB = alpha^(1/n) = 0.05^(1/n) => n = 598 gives 99.500%.
 * For misses > 0, finds exact p via monotone binary search on the binomial upper-tail CDF.
 */
export function evaluateClopperPearsonDetectionBound(trialsN: number, misses: number): {
  trialsN: number;
  misses: number;
  observedRatePct: number;
  lcb95Pct: number;
  clears995Gate: boolean;
} {
  const n = Math.max(1, Math.min(10_000, Math.round(trialsN)));
  const m = Math.max(0, Math.min(n, Math.round(misses)));
  const k = n - m;
  const alpha = 0.05;

  let lcb: number;
  if (m === 0) {
    lcb = Math.pow(alpha, 1 / n);
  } else if (k === 0) {
    lcb = 0;
  } else {
    // Upper tail P(X >= k | n, p) = sum_{i=k..n} C(n,i) p^i (1-p)^(n-i) = alpha
    const logFact = new Float64Array(n + 1);
    for (let i = 1; i <= n; i++) {
      logFact[i] = logFact[i - 1] + Math.log(i);
    }
    const upperTail = (p: number): number => {
      if (p <= 0) return 0;
      if (p >= 1) return 1;
      const lp = Math.log(p);
      const lq = Math.log(1 - p);
      let sum = 0;
      for (let i = k; i <= n; i++) {
        const logProb = logFact[n] - logFact[i] - logFact[n - i] + i * lp + (n - i) * lq;
        sum += Math.exp(logProb);
      }
      return sum;
    };

    let lo = 0;
    let hi = k / n;
    for (let iter = 0; iter < 55; iter++) {
      const mid = (lo + hi) / 2;
      if (upperTail(mid) < alpha) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    lcb = (lo + hi) / 2;
  }

  const lcb95Pct = Number((lcb * 100).toFixed(2));
  const observedRatePct = Number(((k / n) * 100).toFixed(2));
  return {
    trialsN: n,
    misses: m,
    observedRatePct,
    lcb95Pct,
    clears995Gate: lcb95Pct >= 99.5,
  };
}

export const VERIFICATION_PARADIGMS_2026 = [
  {
    name: 'TOPLOC + INTELLECT-2 (Selected)',
    commitLatency: '0.26 ms/tok (1.04%–2.60% on 4090/5090)',
    proofOverhead: '258 B / 32 tok (8 B/tok) · 10 KB/tok VRAM',
    validatorFinality: '~81 ms prefill replay (up to 100× faster than decode)',
    status: 'RECOMMENDED_WITH_PATCHES',
    caveat: 'Pair with INTELLECT-2 logit bimodality check, EOS > 0.1 check, INT4 threshold calibration, and Hush-Up spot-checks.',
  },
  {
    name: 'SVIP (Proxy Verification)',
    commitLatency: '1.7 ms/tok',
    proofOverhead: '980 MB GPU RAM overhead',
    validatorFinality: '5.6 ms/prompt; FNR <5%, FPR <3% single query',
    status: 'SECONDARY_FALLBACK',
    caveat: 'Higher single-query false-negative/positive rates than TOPLOC.',
  },
  {
    name: 'zkLLM / ZKML',
    commitLatency: '986 s/step on 13B (~23 days for 2K tok)',
    proofOverhead: '23.1 GB GPU RAM · 10³–10⁴ circuit expansion',
    validatorFinality: '803 s/step (~18 days for 2K tok)',
    status: 'UNVIABLE_FOR_SERVING',
    caveat: '>6 orders of magnitude too slow for commercial LLM serving.',
  },
  {
    name: 'opML (Optimistic Fraud Proofs)',
    commitLatency: 'Near-native compute',
    proofOverhead: 'Merkle root of VM / graph state',
    validatorFinality: 'Multi-phase bisection · 7-day dispute window',
    status: 'SLOW_FINALITY',
    caveat: 'Disputes expose prompts/traces; software FP determinism cripples GPU speed.',
  },
  {
    name: 'Batch-Invariant Kernels',
    commitLatency: '~38%–62% slowdown (26s → 42s on vLLM)',
    proofOverhead: '0 B proof storage (bitwise deterministic)',
    validatorFinality: 'Full re-execution on matched silicon',
    status: 'SPOT_CHECK_1_2_PCT',
    caveat: 'Use only for 1%–2% stochastic validator spot-checks against Hush-Up perturbations.',
  },
] as const;

export const TEE_COLLAPSE_ATTACKS_2026 = [
  {
    name: 'WireTap (2025)',
    cost: '~$1,000 passive DDR4 interposer',
    targets: 'Intel Scalable SGX',
    impact: 'Extracts Quoting Enclave ECDSA key; forges Intel DCAP remote attestation.',
  },
  {
    name: 'Battering RAM (Dec 2025 / Aug 2026)',
    cost: '<$50 open-source 4-layer DDR4 PCB',
    targets: 'Intel SGX, AMD SEV-SNP',
    impact: 'Grounds DDR4 A11/A13 address lines; plaintext read/write & forged SEV-SNP quotes.',
  },
  {
    name: 'TEE.fail (Oct 2025)',
    cost: '<$1,000 rig (<$500 probe)',
    targets: 'Intel TDX/SGX, AMD SEV-SNP (Zen 5), NVIDIA H100 CC',
    impact: 'Extracts Intel PCK key; forges composite CPU+GPU NVIDIA CC attestations.',
  },
  {
    name: 'DDRop (Sept–Nov 2026)',
    cost: '<$200 active DDR5 write-dropper',
    targets: 'Intel TDX, AMD SEV-SNP',
    impact: 'Selectively drops DDR5 writes to break CVM integrity and activate debug modes.',
  },
] as const;

export const GO_NOGO_PROMOTION_MATRIX = [
  {
    gate: 'GPU Verification Mechanism',
    unverified1186: 'Sliding window in 32 MB CPU L3 / 24 GiB VRAM Merkle tree',
    auditedReality: 'On-GPU TOPLOC (258 B/32 tok, 0.26 ms/tok) + INTELLECT-2 logit & EOS > 0.1 checks',
    promotionRule: '>=99.5% detection @ 95% Clopper-Pearson LCB (N >= 598–1,549) & <=3% overhead',
  },
  {
    gate: 'Hardware & Legal Sovereignty',
    unverified1186: 'Software verification unlocks general residential AI',
    auditedReality: 'DDR4/DDR5 interposers ($50–$1k) break TEEs; WebGPU leaks L2 in 2–12 min',
    promotionRule: 'Hard Tier 0 lock (public weights, 0 PII, idle-locked, 20–35ms cudaMemsetAsync scrub)',
  },
  {
    gate: 'Unit Economics (Nov 2026)',
    unverified1186: '>=40% cheaper than H100 across general residential GPUs',
    auditedReality: 'Clears gate ONLY on sunk-capex Ontario ULO/off-peak ($0.010–$0.144/1M); fails at parity',
    promotionRule: 'Verified cost/1M >=40% below H100 PCIe spot and competitive vs DeepInfra ($0.04 / $0.28)',
  },
  {
    gate: 'Hybrid Pilot Net Savings',
    unverified1186: '>=20% cost drop on 5–10 nodes regardless of volume',
    auditedReality: '$150/mo VPS control plane sinks <200M 32B tok/mo pilots (+8.6% to +15.5% cost)',
    promotionRule: '>=20% net savings incl. control plane (>=750M 32B tok/mo or $0 local) & <=500 ms p99 kill-switch',
  },
  {
    gate: 'Host Storage Engine (mmap)',
    unverified1186: '32 MB CPU L3 wall eliminates DRAM latency cliff alone',
    auditedReality: '4 KB pages span 8,192 entries vs ~2,048 L2 DTLB (>75% TLB miss rate)',
    promotionRule: 'Compiled Rust/C, 16×2MB MAP_HUGETLB (no THP), BLAKE3/SHA-NI, 4-step fsync + 3-epoch EBR',
  },
] as const;
