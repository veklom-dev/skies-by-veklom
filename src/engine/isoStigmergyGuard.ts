/**
 * ISO-07 Stigmergy & Auto-Retirement Guard composed with PCC 48-byte LUT suite.
 */

import { evaluatePccCartridgeSuite, type PccSuiteInput } from './pccCartridgeLutGuards';

export interface StigmergyRuleHealth {
  ruleId: string;
  falsePositives: number;
  totalChecks: number;
  reviewAgeDays: number;
}

export function evaluatePccWithRetirement(suite: PccSuiteInput, health: StigmergyRuleHealth) {
  const fpRate = health.totalChecks > 0 ? health.falsePositives / health.totalChecks : 0;
  const reasons: string[] = [];
  if (fpRate > 0.05) reasons.push(`FP_RATE_EXCEEDED:${(fpRate * 100).toFixed(2)}%`);
  if (health.reviewAgeDays > 30) reasons.push(`REVIEW_EXPIRED:${health.reviewAgeDays}d`);
  const retired = reasons.length > 0;
  if (retired) {
    return { allowed: false, status: 'AUTO_RETIRED' as const, retired: true, fpRate: Number(fpRate.toFixed(4)), reasons, pcc: null };
  }
  const pcc = evaluatePccCartridgeSuite(suite);
  return { allowed: pcc.allAllowed, status: pcc.allAllowed ? ('ACTIVE_ALLOW' as const) : ('BLOCK' as const), retired: false, fpRate: Number(fpRate.toFixed(4)), reasons: [], pcc };
}
