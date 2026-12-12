import { expect, test, type Page } from '@playwright/test';
import { spireSession, spireV3 } from '../../src/games/spire/application/session';
import { spirePolicy } from '../simulation/spire-policy';

type Ascent = ReturnType<typeof spireSession.create>;
const load = async (page: Page) =>
  spireSession.decode(await page.evaluate((key) => localStorage.getItem(key)!, spireSession.key));

// Use accepted actions between the two player decisions. No injected event state.
async function reach(page: Page, start: Ascent, event: string) {
  let cursor = start;
  while (cursor.state.phase !== 'event' || cursor.state.event !== event) {
    if (['won', 'lost'].includes(cursor.state.phase) || cursor.replay.commands.length > 2000)
      throw new Error(`${start.state.seed} did not reach ${event}`);
    const result = spireSession.act(cursor, spirePolicy(cursor.state));
    if (result.error) throw new Error(result.error);
    cursor = result.session;
  }
  await page.getByLabel('Import replay file').setInputFiles({
    name: 'ascent.json',
    mimeType: 'application/json',
    buffer: Buffer.from(spireSession.encode(cursor)),
  });
  return cursor;
}

test('a copied pair can be upgraded or kept while another card is traded for life', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?game=spire');
  const start = spireSession.act(spireSession.create('SILENT-03'), {
    type: 'configure',
    character: 'silent',
    ascension: 0,
  }).session;
  const press = await reach(page, start, 'echoPress');
  await expect(page.getByRole('heading', { name: 'The Echo Press' })).toBeVisible();
  expect(press.state.act).toBe(2);
  const selector = page.getByRole('combobox', { name: 'Copy one card' });
  await selector.selectOption({ label: 'Neutralize' });
  expect(await load(page)).toEqual(press);
  await page.locator('.sts-late-event').screenshot({ path: info.outputPath('press.png') });
  await page.getByRole('button', { name: 'Pay 60 gold' }).click();
  const printed = await load(page);
  expect(printed.state.gold).toBe(press.state.gold - 60);
  const copies = printed.state.deck.filter((c) => c.definitionId === 'neutralize');
  expect(new Set(copies.map((c) => c.id)).size).toBe(2);
  const kiln = await reach(page, printed, 'ashKiln');
  await expect(page.getByRole('heading', { name: 'The Ash Kiln' })).toBeVisible();
  expect(kiln.state.act).toBe(3);
  const temper = page.getByRole('combobox', { name: 'Upgrade all copies' });
  await temper.selectOption({ label: 'Neutralize × 2' });
  await expect(page.getByRole('article', { name: 'Upgrade all copies' })).toContainText(
    'Upgrade 2 cards.',
  );
  await page.locator('.sts-late-event').screenshot({ path: info.outputPath('kiln.png') });
  await page.getByRole('button', { name: 'Lose 7 HP' }).press('Enter');
  await page.reload();
  const upgraded = await load(page);
  expect(upgraded.state.hp).toBe(kiln.state.hp - 7);
  expect(upgraded.state.deck.filter((c) => c.definitionId === 'neutralize')).toEqual(
    copies.map((c) => ({ ...c, upgraded: true })),
  );
  expect(upgraded.state.seenEvents.filter((id) => id === 'echoPress' || id === 'ashKiln')).toEqual([
    'echoPress',
    'ashKiln',
  ]);
  await page.setViewportSize({ width: 390, height: 844 });
  await reach(page, kiln, 'ashKiln');
  const burn = page.getByRole('button', { name: 'Remove and heal 15 HP' });
  await expect(burn).toBeEnabled();
  await page.locator('.sts-late-event').screenshot({ path: info.outputPath('kiln-phone.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await burn.click();
  const healed = await load(page);
  expect(healed.state.hp).toBe(kiln.state.hp + 15);
  expect(healed.state.deck.length).toBe(kiln.state.deck.length - 1);
  expect(healed.state.deck.filter((c) => c.definitionId === 'neutralize')).toEqual(copies);
});

test('v3 restoration preserves the previous slot and new ascents start on v4', async ({ page }) => {
  const previous = spireV3.encode(
    spireV3.act(spireV3.create('RETURNING'), {
      type: 'configure',
      character: 'silent',
      ascension: 2,
    }).session,
  );
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [spireV3.key, previous],
  );
  await page.goto('/?game=spire');
  await page.getByRole('button', { name: 'Restore v3 save' }).click();
  await expect(page.locator('.round-strip')).toContainText('v3 rules');
  await page.getByRole('button', { name: 'Obtain +7 Max HP' }).click();
  expect((await load(page)).state).toMatchObject({
    version: 3,
    character: 'silent',
    ascension: 2,
    phase: 'map',
  });
  expect(await page.evaluate((key) => localStorage.getItem(key), spireV3.key)).toBe(previous);
  await page.getByRole('button', { name: '+ New run', exact: true }).click();
  await page.getByRole('button', { name: 'Start new run →' }).click();
  expect((await load(page)).state.version).toBe(4);
  expect(await page.evaluate((key) => localStorage.getItem(key), spireV3.key)).toBe(previous);
});
