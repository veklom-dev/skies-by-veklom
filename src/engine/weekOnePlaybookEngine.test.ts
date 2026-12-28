import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWeekOnePlaybookMarkdown,
  calculateCreditReadiness,
  CANADIAN_RETAIL_CHECKS,
  computeWeekOneProgress,
  HARDWARE_KEY_COMPARISON,
  KEY_BYPASS_METHODS,
  SEVEN_DAY_TASKS,
  STARTUP_CREDIT_PROGRAMS,
  ZERO_DOLLAR_CODE_SNIPPETS,
} from './weekOnePlaybookEngine.ts';

test('Week-One Playbook ships complete bypasses, 8 hardware comparison rows, 4 Canadian checks, 5 credit programs, and 4 snippets', () => {
  assert.equal(KEY_BYPASS_METHODS.length, 3);
  assert.equal(HARDWARE_KEY_COMPARISON.length, 8);
  assert.equal(CANADIAN_RETAIL_CHECKS.length, 4);
  assert.equal(STARTUP_CREDIT_PROGRAMS.length, 5);
  assert.equal(ZERO_DOLLAR_CODE_SNIPPETS.length, 4);
  assert.equal(SEVEN_DAY_TASKS.length, 8);
});

test('calculateCreditReadiness accurately enforces card/domain/site/legal entity gates across $19,000 stack', () => {
  const allIds = STARTUP_CREDIT_PROGRAMS.map((p) => p.id);

  const noneReady = calculateCreditReadiness(allIds, {
    cardOnFile: false,
    registeredDomain: false,
    livePublicSite: false,
    legalEntity: false,
  });
  assert.equal(noneReady.selectedMaxUsd, 19000);
  assert.equal(noneReady.readyNowUsd, 0);
  assert.equal(noneReady.blockedProgramsCount, 5);

  const cardAndSiteOnly = calculateCreditReadiness(allIds, {
    cardOnFile: true,
    registeredDomain: true,
    livePublicSite: true,
    legalEntity: false,
  });
  // Cloudflare $10k + Google $2k + AWS $1k + Claude $1k + Microsoft $200 starter = $14,200
  assert.equal(cardAndSiteOnly.readyNowUsd, 14200);
  assert.equal(cardAndSiteOnly.blockedProgramsCount, 0);

  const allReady = calculateCreditReadiness(allIds, {
    cardOnFile: true,
    registeredDomain: true,
    livePublicSite: true,
    legalEntity: true,
  });
  assert.equal(allReady.readyNowUsd, 19000);
  assert.equal(allReady.missingPrereqs.length, 0);
});

test('computeWeekOneProgress and markdown export reflect checked tasks accurately', () => {
  const prog = computeWeekOneProgress(['d1-wsl-kvm', 'd2-virtual-auth', 'non-existent-id']);
  assert.equal(prog.completedCount, 2);
  assert.equal(prog.totalCount, 8);
  assert.equal(prog.percent, 25);

  const summary = calculateCreditReadiness(['cloudflare', 'claude-startups'], {
    cardOnFile: true,
    registeredDomain: true,
    livePublicSite: true,
    legalEntity: false,
  });
  const md = buildWeekOnePlaybookMarkdown(['d1-wsl-kvm'], summary);
  assert.ok(md.includes('AN #100957'));
  assert.ok(md.includes('$11,000'));
  assert.ok(md.includes('[x] **Days 1–2'));
});
