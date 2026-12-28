/**
 * Unit Test Suite for Real-Time Calendar Check & Graceful Restriction Logic
 * Run via: node test/test-calendar-restriction.js or npm test
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkIsWithinBusinessHours,
  computeBusinessDaysRemaining,
  calculateTargetBusinessDate,
  evaluateGracefulRestrictionTransition
} from '../src/utils/calendarCheck.ts';

test('Business Hours Invariant: Monday-Friday 09:00-17:00 Validation', () => {
  // Monday 10:30 AM (In hours)
  const mondayInHours = new Date('2026-11-02T10:30:00');
  assert.equal(checkIsWithinBusinessHours(mondayInHours), true, 'Monday 10:30 AM must be within business hours');

  // Monday 08:45 AM (Before 9am -> outside)
  const mondayEarly = new Date('2026-11-02T08:45:00');
  assert.equal(checkIsWithinBusinessHours(mondayEarly), false, 'Monday 08:45 AM must be outside business hours');

  // Friday 16:55 PM (Before 5pm -> inside)
  const fridayInHours = new Date('2026-11-06T16:55:00');
  assert.equal(checkIsWithinBusinessHours(fridayInHours), true, 'Friday 16:55 PM must be within business hours');

  // Friday 17:15 PM (After 5pm -> outside)
  const fridayLate = new Date('2026-11-06T17:15:00');
  assert.equal(checkIsWithinBusinessHours(fridayLate), false, 'Friday 17:15 PM must be outside business hours');

  // Saturday 12:00 PM (Weekend -> outside)
  const saturdayNoon = new Date('2026-11-07T12:00:00');
  assert.equal(checkIsWithinBusinessHours(saturdayNoon), false, 'Saturday noon must be outside business hours');

  // Sunday 14:00 PM (Weekend -> outside)
  const sundayAfternoon = new Date('2026-11-08T14:00:00');
  assert.equal(checkIsWithinBusinessHours(sundayAfternoon), false, 'Sunday afternoon must be outside business hours');

  // Override simulation
  assert.equal(checkIsWithinBusinessHours(sundayAfternoon, true), true, 'Override true must force in-hours');
  assert.equal(checkIsWithinBusinessHours(mondayInHours, false), false, 'Override false must force outside-hours');
});

test('Calendar Check: computeBusinessDaysRemaining excludes weekends', () => {
  // Monday Nov 2 to Friday Nov 6 (same week)
  const monday = new Date('2026-11-02T10:00:00');
  const friday = new Date('2026-11-06T17:00:00');
  const daysSameWeek = computeBusinessDaysRemaining(friday, monday);
  assert.equal(daysSameWeek, 5, 'Monday to Friday must have 5 business days');

  // Friday morning Nov 6 to Monday Nov 9 (crosses weekend)
  const fridayMorning = new Date('2026-11-06T10:00:00');
  const nextMonday = new Date('2026-11-09T17:00:00');
  const daysCrossWeekend = computeBusinessDaysRemaining(nextMonday, fridayMorning);
  // Friday morning + Monday = 2 business days (Sat & Sun skipped)
  assert.equal(daysCrossWeekend, 2, 'Friday morning to next Monday must exclude Sat and Sun');

  // Friday evening (after 17:00 close of business) to Monday = 1 business day (Friday completed)
  const fridayLate = new Date('2026-11-06T18:00:00');
  assert.equal(computeBusinessDaysRemaining(nextMonday, fridayLate), 1, 'Friday after 17:00 to next Monday has 1 business day remaining');

  // Past target date returns 0
  const pastTarget = new Date('2026-10-01T12:00:00');
  assert.equal(computeBusinessDaysRemaining(pastTarget, monday), 0, 'Past date must return 0 business days');
});

test('Restriction Policy: Graceful Restriction NEVER triggers outside Mon-Fri 9am-5pm', () => {
  const expiredTrialState = {
    tier: 'TIER_2_PRO_TRIAL',
    daysElapsed: 30,
    totalDays: 30,
    turnsUsed: 1000,
    turnCap: 1000,
    status: 'GRACE_PERIOD',
    isGracePeriod: true,
    isGracePeriodActive: true,
    gracePeriodDaysRemaining: 0, // Grace expired!
    businessDaysRemaining: 0,
    gracePeriodWindow: 'Monday-Friday 09:00-17:00 Business Hours',
    isWithinBusinessHours: false,
    gracefulRestrictionPending: false,
    gracefulRestrictionTriggered: false,
    autoDowngradeDate: '2026-11-07T17:00:00',
    downgradeScheduledDate: '2026-11-07T17:00:00',
    isExpiringBannerVisible: true,
    dollarsSavedThisMonth: 2140,
    destructiveActionsTrapped: 3,
    fairUsageStatus: {
      rateLimitPerMin: 120,
      currentBurstOps: 14,
      maxBurstCapacity: 250,
      guardrailStatus: 'HEALTHY'
    },
    featuresLocked: [],
    featuresUnlocked: []
  };

  // Case 1: Weekend or Night -> Restriction MUST BE DEFERRED (shouldRestrictNow = false)
  const sundayDate = new Date('2026-11-08T15:00:00');
  const evaluationSunday = evaluateGracefulRestrictionTransition(expiredTrialState, sundayDate);
  assert.equal(evaluationSunday.shouldRestrictNow, false, 'Graceful restriction must NOT trigger on Sunday');
  assert.equal(evaluationSunday.isDeferred, true, 'Graceful restriction must be deferred outside business hours');
  assert.equal(evaluationSunday.isWithinBusinessHours, false);

  // Case 2: Monday 14:00 PM (Active business window) -> Restriction MUST TRIGGER (shouldRestrictNow = true)
  const mondayDate = new Date('2026-11-09T14:00:00');
  const evaluationMonday = evaluateGracefulRestrictionTransition(expiredTrialState, mondayDate);
  assert.equal(evaluationMonday.shouldRestrictNow, true, 'Graceful restriction MUST trigger during Mon-Fri 9am-5pm');
  assert.equal(evaluationMonday.isDeferred, false);
  assert.equal(evaluationMonday.isWithinBusinessHours, true);
});
