import { MINIONS } from '../../src/games/battlegrounds/content/minions';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { bgSession } from '../../src/games/battlegrounds/application/session';
import type { BGCommand, BGState } from '../../src/games/battlegrounds/domain/types';

async function saved(page: Page) {
  return bgSession.decode(
    (await page.evaluate((key) => localStorage.getItem(key), bgSession.key))!,
  );
}
async function loadUntil(page: Page, predicate: (state: BGState) => boolean) {
  const replay = JSON.parse(readFileSync('tests/fixtures/battlegrounds-v6-win.json', 'utf8')) as {
    seed: string;
    commands: BGCommand[];
  };
  let session = bgSession.create(replay.seed);
  for (const command of replay.commands) {
    session = bgSession.act(session, command).session;
    if (predicate(session.state)) break;
  }
  expect(predicate(session.state)).toBe(true);
  await page.getByLabel('Import replay file').setInputFiles({
    name: 'run.json',
    mimeType: 'application/json',
    buffer: Buffer.from(bgSession.encode(session)),
  });
}

test(
  'Battlegrounds recruitment, combat playback, save/resume and navigation',
  { tag: '@smoke' },
  async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/?game=balatro');
    await page.getByLabel('Choose game').selectOption('battlegrounds');
    await expect(page.getByRole('heading', { name: 'Who will lead your warband?' })).toBeVisible();
    await page.locator('.hero-choices > button').first().click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.getByRole('region', { name: 'Tavern spells' })).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.scouting')).toContainText('No previous warband');
    await page.locator('.tavern-offers button').first().click();
    const ready = page.getByRole('button', { name: 'Ready · fight →' });
    await expect(ready).toHaveAccessibleDescription('1 minion still in hand.');
    await expect(page.locator('.tavern-offers button').first()).toHaveAccessibleDescription(
      /Divine Shield\. Needs 3 gold/,
    );
    await expect(page.locator('.recruit-hand button').first()).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: info.outputPath('hearth-bought.png') });
    await page.locator('.recruit-hand button').first().click();
    await expect(page.locator('.warband')).toBeInViewport({ ratio: 1 });
    await expect(ready).toBeInViewport({ ratio: 1 });
    await expect(ready).toHaveAccessibleDescription('Warband returns after combat.');
    expect((await saved(page)).state.players[0].board.length).toBeGreaterThanOrEqual(1);
    await page.getByRole('button', { name: 'Freeze', exact: true }).click();
    await page.screenshot({ path: info.outputPath('hearth-recruit.png'), fullPage: true });
    await page.getByRole('button', { name: 'Ready · fight →' }).click();
    await expect(page.locator('.combat-replay')).toBeVisible();
    const before = await saved(page);
    await page.getByRole('button', { name: 'Next combat event' }).click();
    await page.getByRole('button', { name: 'Last combat event' }).click();
    await page.getByLabel('Playback speed').selectOption('200');
    expect(await saved(page)).toEqual(before);
    await page.screenshot({ path: info.outputPath('hearth-combat.png'), fullPage: true });
    await page.reload();
    expect(await saved(page)).toEqual(before);
    await page.getByRole('button', { name: /Return to tavern/ }).click();
    const scout = page.getByRole('button', { name: /Scout .*Round 1/ });
    const recruited = await saved(page);
    await scout.focus();
    await page.keyboard.press('Enter');
    const report = page.getByRole('region', { name: /scouting report/ });
    await expect(report).toContainText('Last seen in round 1');
    await expect(report.getByRole('listitem').first()).toContainText(/ATK .* HP/);
    await expect(scout).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(report).toBeHidden();
    expect(await saved(page)).toEqual(recruited);
    await page.getByRole('button', { name: /Hero power/ }).click();
    expect((await saved(page)).state.players[0].powerUsed).toBe(true);
    await page.getByRole('button', { name: 'Collection', exact: true }).click();
    await expect(page.locator('.minion-catalogue .minion-card')).toHaveCount(MINIONS.length);
    await page.getByRole('button', { name: 'Rules & workshop' }).click();
    await expect(page.getByRole('heading', { name: 'Automatic combat' })).toBeVisible();
    const hearth = await saved(page);
    await page.getByLabel('Choose game').selectOption('spire');
    await page.getByLabel('Choose game').selectOption('battlegrounds');
    expect(await saved(page)).toEqual(hearth);
    expect(errors).toEqual([]);
  },
);

test('reordering the warband preserves the displayed buff target', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?game=battlegrounds');
  await page.getByRole('button', { name: /The Oathkeeper/ }).click();
  await page
    .locator('.tavern-offers')
    .getByRole('button', { name: /^Coal Imp,/ })
    .click();
  await page.locator('.recruit-hand button').click();
  await page.getByRole('button', { name: 'Ready · fight →', exact: true }).click();
  await page.getByRole('button', { name: /Return to tavern/ }).click();
  await page
    .locator('.tavern-offers')
    .getByRole('button', { name: /^Hearth Squire,/ })
    .click();
  await page.locator('.recruit-hand button').click();
  const before = (await saved(page)).state.players[0];
  const [imp, squire] = before.board;
  expect(before.board.map((unit) => unit.definitionId)).toEqual(['imp', 'squire']);
  const impCard = page.locator('.warband').getByRole('button', { name: /^Coal Imp,/ });
  const squireCard = page.locator('.warband').getByRole('button', { name: /^Hearth Squire,/ });
  await expect(impCard).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Move minion 1 right', exact: true }).focus();
  await page.keyboard.press('Enter');
  expect((await saved(page)).state.players[0].board.map((unit) => unit.id)).toEqual([
    squire.id,
    imp.id,
  ]);
  await expect(impCard).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /Hero power/ }).focus();
  await page.keyboard.press('Enter');
  const powered = await saved(page);
  expect(powered.replay.commands.at(-1)).toEqual({ type: 'power', target: imp.id });
  expect(powered.state.players[0].board.find((unit) => unit.id === imp.id)).toMatchObject({
    health: imp.health + 3,
    keywords: [...imp.keywords, 'taunt'],
  });
  expect(powered.state.players[0].board.find((unit) => unit.id === squire.id)).toEqual(squire);
  expect(powered.state.players[0].gold).toBe(before.gold - 1);

  await page.getByRole('button', { name: 'Move minion 1 right', exact: true }).click();
  await expect(impCard).toHaveAttribute('aria-pressed', 'true');
  await squireCard.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Move minion 2 left', exact: true }).click();
  await expect(squireCard).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Move minion 2 left', exact: true }).click();
  await expect(squireCard).toHaveAttribute('aria-pressed', 'true');
  expect((await saved(page)).state.players[0].board.map((unit) => unit.id)).toEqual([
    imp.id,
    squire.id,
  ]);
  await expect(
    page.getByRole('button', { name: 'Move minion 1 left', exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Move minion 2 right', exact: true }),
  ).toBeDisabled();
});

test('Battlegrounds triples, Discover, legal victory, invalid import and phone controls', async ({
  page,
}, info) => {
  await page.goto('/?game=balatro');
  await page.getByLabel('Choose game').selectOption('battlegrounds');
  await loadUntil(page, (s) => s.players[0].discover.length > 0);
  await expect(
    page.getByRole('heading', { name: 'Discover one minion. It costs nothing.' }),
  ).toBeVisible();
  const before = await saved(page);
  await page.locator('.discover-panel button').first().click();
  expect((await saved(page)).state.players[0].gold).toBe(before.state.players[0].gold);
  expect((await saved(page)).state.players[0].discover).toHaveLength(0);
  await loadUntil(page, (s) => s.phase === 'won');
  await expect(page.getByRole('heading', { name: 'First place.', exact: true })).toBeVisible();
  const victory = await saved(page);
  await page.getByLabel('Import replay file').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":999}'),
  });
  await expect(page.getByRole('alert')).toBeVisible();
  expect(await saved(page)).toEqual(victory);
  await page.getByRole('button', { name: 'Dismiss error' }).click();
  await page.screenshot({ path: info.outputPath('hearth-victory.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await loadUntil(
    page,
    (s) => s.phase === 'recruit' && s.round >= 7 && s.players[0].board.length >= 5,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('hearth-phone.png'), fullPage: true });
  await page.getByRole('button', { name: 'Collection', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Build a warband with a plan.' })).toBeVisible();
});

for (const hero of ['archivist', 'oathkeeper']) {
  test(`${hero} power is playable, persisted and isolated from v4 saves`, async ({
    page,
  }, info) => {
    await page.goto('/?game=balatro');
    await page.evaluate(() =>
      localStorage.setItem('card-workshop.last-hearth.v4', 'legacy-save-preserved'),
    );
    await page.getByLabel('Choose game').selectOption('battlegrounds');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: new RegExp(`The ${hero}`, 'i') }).click();
    await page.locator('.tavern-offers button').first().click();
    await page.locator('.recruit-hand button').first().click();
    await page.getByRole('button', { name: 'Ready · fight →' }).click();
    await page.getByRole('button', { name: /Return to tavern/ }).click();
    const before = (await saved(page)).state.players[0];
    await page.getByRole('button', { name: /Hero power/ }).click();
    const after = (await saved(page)).state.players[0];
    expect(after.powerUsed).toBe(true);
    expect(after.gold).toBe(before.gold - 1);
    if (hero === 'archivist') {
      expect(after.hand[0]).toEqual(before.board[0]);
      await page.locator('.recruit-hand button').first().click();
      expect(
        (await saved(page)).state.players[0].board.some((u) => u.id === before.board[0].id),
      ).toBe(true);
    } else {
      expect(after.board[0].health).toBe(before.board[0].health + 3);
      expect(after.board[0].keywords).toContain('taunt');
      await expect(page.locator('.selected-minion-detail')).toContainText('Taunt');
    }
    const snapshot = await saved(page);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Power used', exact: true })).toBeVisible();
    expect(await saved(page)).toEqual(snapshot);
    expect(await page.evaluate(() => localStorage.getItem('card-workshop.last-hearth.v4'))).toBe(
      'legacy-save-preserved',
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: info.outputPath(`${hero}-phone.png`), fullPage: true });
  });
}
