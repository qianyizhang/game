import { expect, test } from '@playwright/test';

test('warning rims preserve safe space and restore canvas state at both consumer resolutions', async ({
  page,
}) => {
  await page.goto('/?game=night-passage');
  const result = await page.evaluate(async () => {
    const path = '/tests/browser/night-passage-threat-review.ts';
    const review = (await import(path)) as typeof import('./night-passage-threat-review');
    return review.inspectThreatBoundaries();
  });
  expect(result.cases).toBe(114);
  expect(result.painted).toBeGreaterThan(0);
  expect(result.violations).toEqual([]);
  expect(result.clearHoles).toBe(true);
  expect(result.restored).toBe(true);
});

test('windups track live aim, stop at cover, and vanish on release at both rendering scales', async ({
  page,
}) => {
  await page.goto('/?game=night-passage');
  const results = await page.evaluate(async () => {
    const path = '/tests/browser/night-passage-threat-review.ts';
    const review = (await import(path)) as typeof import('./night-passage-threat-review');
    return [1, 2].map(review.inspectShotGuides);
  });
  for (const result of results) {
    expect(result.stable).toBe(true);
    // Only the two outside paths run into the pair of pillars.
    expect(result.paths).toEqual([
      [true, false],
      [true, true],
      [true, true],
      [true, true],
      [true, false],
    ]);
    expect(result.oldAim).toBe(0);
    expect(result.onRelease).toBe(0);
    expect(result.beforeCover).toBeGreaterThan(0);
    expect(result.behindCover).toBe(0);
    expect(result.inFlight).toBe(1);
    expect(result.pastCover).toBe(0);
  }
});
