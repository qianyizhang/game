import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { browserBudget } from './budget';
import {
  dispatch,
  exportSession,
  importSession,
  newSession,
  SAVE_KEY,
  type Session,
} from '../../src/games/cartographer/application/session';
import { chamber, RELICS } from '../../src/games/cartographer/domain/content';
import { adapter } from '../../src/games/cartographer/agent/adapter';
import { builtins } from '../../src/games/cartographer/agent/policy';
import { type Command } from '../../src/games/cartographer/domain/game';

const review = 'test-results/cartographer';
test.beforeEach(() => mkdirSync(review, { recursive: true }));
async function act(page: Page, session: Session, command: Command): Promise<Session> {
  if (command.type === 'move')
    await page.getByRole('button', { name: `Move ${command.direction}`, exact: true }).click();
  else if (command.type === 'explore')
    await page
      .getByRole('button', { name: `Explore ${command.direction} · draft a room`, exact: true })
      .click();
  else if (command.type === 'draft') {
    const name = chamber(session.state.offers[command.offer]).name;
    const offer = page
      .locator('.dc-offers article')
      .filter({ has: page.getByRole('heading', { name, exact: true }) });
    const label = `${name} preview, ${command.rotation * 90} degrees`;
    for (
      let rotation = 0;
      rotation < 3 && (await offer.locator('.dc-mini').getAttribute('aria-label')) !== label;
      rotation++
    )
      await offer.getByRole('button', { name: `Rotate ${name}`, exact: true }).click();
    await expect(offer.locator('.dc-mini')).toHaveAttribute('aria-label', label);
    await offer.getByRole('button', { name: `Place ${name}`, exact: true }).click();
  } else if (command.type === 'relic')
    await page
      .getByRole('button', {
        name: `Take ${RELICS.find((r) => r.id === command.id)!.name}`,
        exact: true,
      })
      .click();
  else if (command.type === 'brace')
    await page.getByRole('button', { name: 'Brace / wait', exact: false }).click();
  else if (command.type === 'strike' || command.type === 'shove' || command.type === 'flare') {
    const enemy = session.state.enemies.find((e) => e.id === command.target)!;
    await page.getByRole('button', { name: new RegExp(`^${enemy.x},${enemy.y}:`) }).click();
    await page
      .locator('.dc-actions')
      .getByRole('button', { name: new RegExp(`^${command.type}`, 'i') })
      .click();
  } else throw new Error('Unsupported journey command');
  const result = dispatch(session, command);
  expect(result.error).toBeNull();
  return result.session;
}

test('the same Cistern turn previews each choice before it spends life or focus', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/?game=cartographer');
  const room = page.getByRole('group', { name: 'Tactical room', exact: true });
  await room.focus();
  for (let n = 0; n < 3; n++) await page.keyboard.press('ArrowUp');
  await page.keyboard.press('e');
  await page.getByRole('button', { name: 'Place Cistern', exact: true }).click();
  const controls = page.getByRole('group', { name: 'Combat choices' });
  await expect(room).toBeInViewport({ ratio: 1 });
  await expect(controls).toBeInViewport({ ratio: 1 });
  const flare = controls.getByRole('button', { name: /^Flare/ });
  await expect(flare).toBeDisabled();
  await expect(flare).toContainText('Align row or column');
  const brace = controls.getByRole('button', { name: /^Brace/ });
  for (let n = 0; n < 4; n++) await brace.click();
  const saved = () => page.evaluate((key) => localStorage.getItem(key)!, SAVE_KEY);
  const before = await saved();
  const snapshot = importSession(before);
  expect(snapshot.state.player.hp).toBe(35);
  await room.getByRole('button', { name: /Scribe/ }).click();
  await expect(flare).toBeDisabled();
  await room.getByRole('button', { name: /Inkling/ }).press('Enter');
  await expect(controls).toContainText('Inkling · 7 life');
  await expect(controls.getByRole('button', { name: 'Move north' })).toBeDisabled();
  await expect(controls.getByRole('button', { name: 'Move west' })).toHaveAccessibleDescription(
    '35 life left',
  );
  expect(await saved()).toBe(before);
  await page.screenshot({ path: info.outputPath('turn-phone.png') });
  await page.setViewportSize({ width: 1366, height: 768 });
  await room.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await expect(controls).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('turn-laptop.png') });
  for (const [name, life, focus] of [
    ['Strike', 32, 3],
    ['Shove', 35, 3],
    ['Flare', 32, 2],
    ['Brace', 34, 3],
  ] as const) {
    const action = controls.getByRole('button', { name: new RegExp('^' + name) });
    await expect(action).toContainText(`You → ${life} life`);
    await action.click();
    const after = importSession(await saved());
    expect(after.state.turn).toBe(snapshot.state.turn + 1);
    expect(after.state.player).toMatchObject({ hp: life, focus });
    await page.getByLabel('Import Cartographer replay').setInputFiles({
      name: 'cistern.json',
      mimeType: 'application/json',
      buffer: Buffer.from(before),
    });
    await expect.poll(saved).toBe(before);
  }
  await controls.getByRole('button', { name: 'Move west' }).click();
  expect(importSession(await saved()).state.player).toMatchObject({ hp: 35, x: 21 });
});

test('Field guide keyboard activation does not consume a combat turn', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?game=cartographer');
  await page.getByRole('button', { name: 'New expedition', exact: true }).click();
  const room = page.getByRole('group', { name: 'Tactical room', exact: true });
  await room.focus();
  for (let step = 0; step < 3; step++) await page.keyboard.press('ArrowUp');
  await page.keyboard.press('e');
  await page
    .getByRole('region', { name: 'Room draft' })
    .getByRole('button', { name: /^Place / })
    .first()
    .click();
  await expect(page.locator('.dc-enemy-card')).toHaveCount(4);
  const saved = () => page.evaluate((key) => localStorage.getItem(key)!, SAVE_KEY);
  const before = await saved();
  const guide = page.locator('.dc-sidebar details');
  const summary = guide.locator('summary');
  await summary.focus();
  await page.keyboard.press('Space');
  await expect(guide).toHaveJSProperty('open', true);
  expect(await saved()).toBe(before);
  await expect(guide.getByText(/Clear eight rooms/)).toBeVisible();
  await page.keyboard.press('Space');
  await expect(guide).toHaveJSProperty('open', false);
  expect(await saved()).toBe(before);
  await page.keyboard.press('Enter');
  await expect(guide).toHaveJSProperty('open', true);
  await summary.click();
  await expect(guide).toHaveJSProperty('open', false);
  expect(await saved()).toBe(before);

  const enemy = page.locator('.dc-enemy-card').last();
  await enemy.focus();
  await page.keyboard.press('Space');
  await expect(enemy).toHaveAttribute('aria-pressed', 'true');
  expect(await saved()).toBe(before);

  await room.focus();
  await page.keyboard.press('Space');
  const after = importSession(await saved());
  const original = importSession(before);
  expect(after.replay.commands).toEqual([...original.replay.commands, { type: 'brace' }]);
  expect(after.state.turn).toBe(original.state.turn + 1);
  await expect(page.getByTestId('dc-turn')).toHaveText(String(after.state.turn));
});

test(
  'draft rotation, combat, keyboard, reload, export/import and mobile navigation',
  { tag: '@smoke' },
  async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/?game=cartographer');
    await expect(page).toHaveTitle('Dungeon Cartographer · Card Workshop');
    await page.getByLabel('Difficulty', { exact: true }).selectOption('relaxed');
    await page.getByRole('button', { name: 'New expedition', exact: true }).click();
    await page.getByRole('group', { name: 'Tactical room', exact: true }).focus();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await page.getByRole('button', { name: 'Explore north · draft a room' }).click();
    const draft = page.getByRole('region', { name: 'Room draft' });
    await expect(draft).toBeFocused();
    await page.screenshot({ path: `${review}/draft-desktop.png`, fullPage: true });
    const first = page.locator('.dc-offers article').first();
    await expect(first).toContainText('2 enemies');
    await expect(first).toContainText('Threat 0 → 1');
    await expect(first).toContainText('Explore north · west');
    const draftSave = await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);
    const beforeRotation = await first.locator('.dc-mini').getAttribute('aria-label');
    await page.keyboard.press('Tab');
    await expect(draft.getByRole('button', { name: 'Back to the room' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(first.getByRole('button', { name: /Rotate/ })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(first.locator('.dc-mini')).not.toHaveAttribute('aria-label', beforeRotation!);
    await expect(first).toContainText('Explore north · east');
    expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBe(draftSave);
    await first.getByRole('button', { name: /^Place / }).click();
    await expect(page.getByRole('group', { name: 'Tactical room' })).toBeFocused();
    await expect(page.locator('.dc-enemy-card')).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(
      true,
    );
    const before = await page.evaluate((key) => localStorage.getItem(key)!, SAVE_KEY);
    await page.reload();
    await expect(page.locator('.dc-board')).toHaveAttribute(
      'data-room',
      importSession(before).state.layout.rooms.at(-1)!.id,
    );
    expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBe(before);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.dc-board').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${review}/combat-mobile.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.getByRole('button', { name: 'Brace / wait', exact: false }).click();
    const text = await page.evaluate((key) => localStorage.getItem(key)!, SAVE_KEY);
    expect(importSession(text).state.turn).toBe(importSession(before).state.turn + 1);
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export replay', exact: true }).click();
    const download = await pending;
    const path = await download.path();
    await page.getByRole('button', { name: 'New expedition', exact: true }).click();
    await page.getByLabel('Import Cartographer replay').setInputFiles(path);
    await expect(page.getByRole('alert')).toContainText('Replay restored');
    expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBe(text);
    await page.getByRole('combobox', { name: 'Choose game' }).selectOption('diablo2');
    await expect(page.getByRole('heading', { name: 'Choose your hero' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Choose game' }).selectOption('cartographer');
    await expect(page.locator('.dc-board')).toBeVisible();
    expect(errors).toEqual([]);
  },
);

test('wins a complete Relaxed expedition through the public Survival policy using visible controls and reloads the ending', async ({
  page,
}) => {
  test.setTimeout(browserBudget(120000));
  await page.goto('/?game=cartographer');
  await page.getByLabel('Difficulty', { exact: true }).selectOption('relaxed');
  await page.getByRole('button', { name: 'New expedition', exact: true }).click();
  let state = adapter.create('ink-and-ember', { difficulty: 'relaxed' });
  let session = state.session;
  const choose = builtins.survival.create({
    setup: { difficulty: 'relaxed' },
    options: {},
    policySeed: 'BROWSER-SURVIVAL-1',
  });
  for (let step = 0; step < 600 && !adapter.terminal(state); step++) {
    const next = adapter.act(state, choose(adapter.observe(state)).command);
    expect(next.error).toBeUndefined();
    // The adapter binds opaque policy targets to native IDs before the browser clicks.
    session = await act(page, session, next.state.session.replay.commands.at(-1)!);
    expect(session).toEqual(next.state.session);
    state = next.state;
  }
  expect(session.state.status).toBe('won');
  expect(session.state.difficulty).toBe('relaxed');
  expect(session.state.layout.rooms).toHaveLength(9);
  expect(session.state.relics).toHaveLength(3);
  await expect(page.getByRole('heading', { name: 'A way home, written in light.' })).toBeVisible();
  const saved = await page.evaluate((key) => localStorage.getItem(key)!, SAVE_KEY);
  expect(importSession(saved)).toEqual(session);
  await page.screenshot({ path: `${review}/victory-desktop.png`, fullPage: true });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'A way home, written in light.' })).toBeVisible();
});

test('preserves an unreadable save and reports unavailable storage without preventing play', async ({
  page,
}) => {
  await page.addInitScript(
    ({ key }) => {
      localStorage.setItem(key, 'broken-replay');
    },
    { key: SAVE_KEY },
  );
  await page.goto('/?game=cartographer');
  await expect(page.getByRole('alert')).toContainText('Saved expedition could not load');
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBe('broken-replay');
  await page.getByRole('button', { name: 'New expedition', exact: true }).click();
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBe(
    exportSession(newSession('ink-and-ember')),
  );
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error('blocked');
    };
  });
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Storage unavailable');
  await expect(page.getByTestId('dc-turn')).toHaveText('1');
});
