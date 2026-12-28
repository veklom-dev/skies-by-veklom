/**
 * src/engine/activeCliffRouter.ts
 *
 * Lightweight, zero-jargon Active Cliff-Hunting Workload Router for Skies by Veklom.
 * Remembers where latency spikes, memory limits, or cloud egress bills happen and
 * automatically routes each run to the cheapest, fastest safe tier BEFORE the user
 * hits a failure or surprise bill.
 */

export type ComputeTier = 'ollama-local' | 'private-vault' | 'cloud-burst';

export interface RunObservation {
  tier: ComputeTier;
  payloadMb: number;
  latencyMs: number;
  estimatedCostUsd: number;
  failed: boolean;
  timestampIso: string;
}

export interface TierSafetyProfile {
  tier: ComputeTier;
  runs: number;
  failures: number;
  avgLatencyMs: number;
  avgCostUsd: number;
  /** Learned payload size (MB) where failures or latency spikes begin */
  learnedCliffMb: number | null;
}

export interface RouteRecommendation {
  recommendedTier: ComputeTier;
  reason: string;
  avoidedCliff: boolean;
  estimatedCostUsd: number;
}

const DEFAULT_CLIFF_MB: Record<ComputeTier, number> = {
  'ollama-local': 64,
  'private-vault': 512,
  'cloud-burst': 8192,
};

const BASE_COST_PER_RUN: Record<ComputeTier, number> = {
  'ollama-local': 0.0,
  'private-vault': 0.002,
  'cloud-burst': 0.045,
};

export class ActiveCliffRouter {
  private observations: RunObservation[] = [];

  recordObservation(obs: Omit<RunObservation, 'timestampIso'>): void {
    this.observations.push({
      ...obs,
      timestampIso: new Date().toISOString(),
    });
    // Keep bounded rolling window of last 500 runs
    if (this.observations.length > 500) {
      this.observations.shift();
    }
  }

  getTierProfiles(): TierSafetyProfile[] {
    const tiers: ComputeTier[] = ['ollama-local', 'private-vault', 'cloud-burst'];
    return tiers.map((tier) => {
      const subset = this.observations.filter((o) => o.tier === tier);
      const failures = subset.filter((o) => o.failed);
      const avgLatencyMs =
        subset.length > 0
          ? Number((subset.reduce((acc, o) => acc + o.latencyMs, 0) / subset.length).toFixed(1))
          : 0;
      const avgCostUsd =
        subset.length > 0
          ? Number((subset.reduce((acc, o) => acc + o.estimatedCostUsd, 0) / subset.length).toFixed(4))
          : BASE_COST_PER_RUN[tier];

      // Lowest payload size that caused a failure or >2500ms latency spike
      const cliffCandidates = subset
        .filter((o) => o.failed || o.latencyMs > 2500)
        .map((o) => o.payloadMb);
      const learnedCliffMb = cliffCandidates.length > 0 ? Math.min(...cliffCandidates) : null;

      return {
        tier,
        runs: subset.length,
        failures: failures.length,
        avgLatencyMs,
        avgCostUsd,
        learnedCliffMb,
      };
    });
  }

  recommendRoute(input: {
    payloadMb: number;
    maxBudgetUsd?: number;
    privateOnly?: boolean;
  }): RouteRecommendation {
    const { payloadMb, maxBudgetUsd = 0.05, privateOnly = false } = input;
    const profiles = new Map(this.getTierProfiles().map((p) => [p.tier, p]));

    const orderedTiers: ComputeTier[] = privateOnly
      ? ['ollama-local', 'private-vault']
      : ['ollama-local', 'private-vault', 'cloud-burst'];

    let avoidedCliff = false;

    for (const tier of orderedTiers) {
      const profile = profiles.get(tier)!;
      const effectiveCliff = profile.learnedCliffMb ?? DEFAULT_CLIFF_MB[tier];
      // Stay 15% below any known failure/latency cliff
      const safeCeilingMb = effectiveCliff * 0.85;

      if (payloadMb <= safeCeilingMb && profile.avgCostUsd <= maxBudgetUsd) {
        return {
          recommendedTier: tier,
          reason: avoidedCliff
            ? `Routed to ${tier} to stay safely below the learned ${effectiveCliff} MB cliff on cheaper tiers.`
            : `Fastest, cheapest safe tier for ${payloadMb} MB (well under ${effectiveCliff} MB limit).`,
          avoidedCliff,
          estimatedCostUsd: profile.avgCostUsd,
        };
      }
      avoidedCliff = true;
    }

    const fallback: ComputeTier = privateOnly ? 'private-vault' : 'cloud-burst';
    return {
      recommendedTier: fallback,
      reason: `Payload (${payloadMb} MB) exceeds smaller tier ceilings; routed to ${fallback}.`,
      avoidedCliff: true,
      estimatedCostUsd: BASE_COST_PER_RUN[fallback],
    };
  }
}
