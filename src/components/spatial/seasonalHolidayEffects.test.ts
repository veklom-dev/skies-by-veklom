import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getSeasonalHolidayStatus,
  computeSnowAccumulation,
} from './seasonalHolidayEffects';
import {
  SKIES_COMMUNITY_PLEDGE,
  SKIES_HOLIDAY_BLUEPRINTS,
} from '../../engine/skiesHolidayGiftPack';

describe('December Seasonal Snow & Christmas Day 3D Holiday Mode', () => {
  it('remains completely inactive outside December', () => {
    const july = new Date(2026, 6, 15, 12, 0, 0);
    const status = getSeasonalHolidayStatus(july);
    assert.equal(status.isDecember, false);
    assert.equal(status.isChristmasDay, false);
    assert.equal(status.dayOfDecember, 0);
    assert.equal(computeSnowAccumulation(status, 300), 0);
  });

  it('activates snow & frost in December without Santa hat on non-Christmas days', () => {
    const dec4 = new Date(2026, 11, 4, 15, 0, 0);
    const status = getSeasonalHolidayStatus(dec4);
    assert.equal(status.isDecember, true);
    assert.equal(status.isChristmasDay, false);
    assert.equal(status.dayOfDecember, 4);

    const startDepth = computeSnowAccumulation(status, 0);
    const midDepth = computeSnowAccumulation(status, 60);
    const lateDepth = computeSnowAccumulation(status, 600);
    assert.ok(startDepth > 0 && startDepth < midDepth, 'Snow should start light and accumulate');
    assert.ok(lateDepth <= status.maxDepth, 'Snow accumulation must be capped realistically');
  });

  it('activates both snow and the 3D Christmas Santa hat on December 25', () => {
    const christmas = new Date(2026, 11, 25, 10, 0, 0);
    const status = getSeasonalHolidayStatus(christmas);
    assert.equal(status.isDecember, true);
    assert.equal(status.isChristmasDay, true);
    assert.equal(status.dayOfDecember, 25);
    assert.ok(status.seasonalBaseDepth > 0.5, 'December 25 should start with deeper seasonal base snow');
  });

  it('triggers Christmas Day cleanly across boundary timestamps and future years', () => {
    assert.equal(getSeasonalHolidayStatus(new Date(2026, 11, 24, 23, 59, 59)).isChristmasDay, false);
    assert.equal(getSeasonalHolidayStatus(new Date(2026, 11, 25, 0, 0, 0)).isChristmasDay, true);
    assert.equal(getSeasonalHolidayStatus(new Date(2026, 11, 25, 23, 59, 59)).isChristmasDay, true);
    assert.equal(getSeasonalHolidayStatus(new Date(2026, 11, 26, 0, 0, 0)).isChristmasDay, false);
    assert.equal(getSeasonalHolidayStatus(new Date(2030, 11, 25, 12, 0, 0)).isChristmasDay, true);
    assert.equal(getSeasonalHolidayStatus(new Date(2027, 0, 1, 0, 0, 0)).isDecember, false);
  });

  it('ships valid, hardened Christmas Day Community Pledge & 3 downloadable blueprints', () => {
    assert.ok(
      SKIES_COMMUNITY_PLEDGE.pledges.some((p) => /foster care/i.test(p.body)),
      'Community Pledge must include the foster care / never leave anyone behind commitment'
    );
    assert.equal(SKIES_HOLIDAY_BLUEPRINTS.length, 3);
    for (const bp of SKIES_HOLIDAY_BLUEPRINTS) {
      assert.ok(bp.filename.length > 0 && bp.content.length > 50);
      if (bp.mimeType === 'application/json') {
        const parsed = JSON.parse(bp.content) as Record<string, unknown>;
        assert.ok(parsed.schema, `${bp.id} JSON must contain schema`);
      }
    }
  });
});
