import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePccWithRetirement } from '../src/engine/isoStigmergyGuard';

const okSuite = {
  rcpt1316: { prefixHash: 'p', expectedPrefixHash: 'p', memoryPinned: true, tokenInsideMask: true },
};

test('ISO-07 auto-retires >5% FP and >30d rules while allowing active valid PCC suite', () => {
  assert.equal(evaluatePccWithRetirement(okSuite, { ruleId: 'ok', falsePositives: 1, totalChecks: 100, reviewAgeDays: 10 }).allowed, true);
  assert.equal(evaluatePccWithRetirement(okSuite, { ruleId: 'fp', falsePositives: 8, totalChecks: 100, reviewAgeDays: 5 }).status, 'AUTO_RETIRED');
  assert.equal(evaluatePccWithRetirement(okSuite, { ruleId: 'age', falsePositives: 0, totalChecks: 100, reviewAgeDays: 35 }).status, 'AUTO_RETIRED');
});
