import { browserBudget } from './budget';
import { expect, test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { playCampaign } from '../../packages/diablo2/src/domain/campaign-policy';
import {
  exportSession,
  importSession,
  SAVE_KEY,
  SAVE_V3_KEY,
  SANDBOX_SAVE_KEY,
  ACTIVE_MODE_KEY,
  dispatch,
  newSession,
} from '../../packages/diablo2/src/application/session';
import { distance, lineOfSight } from '../../packages/diablo2/src/domain/maps';
import { currentWorld } from '../../packages/diablo2/src/domain/world';
import { camera, TILE, VIEW_WIDTH, VIEW_HEIGHT } from '../../packages/diablo2/src/ui/render';
import { bodyFits } from '../../packages/diablo2/src/domain/maps';
import { BASE_CONTENT } from '../../packages/diablo2/src/domain/content';
import { stats } from '../../packages/diablo2/src/domain/stats';
import { RULES_V3 } from '../../packages/diablo2/src/domain/game';
const review = 'test-results/emberwake';
test.beforeEach(() => {
  mkdirSync(review, { recursive: true });
});

test('field, belt and skill controls keep their proportions and keyboard focus', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?game=diablo2');
  await page.getByRole('button', { name: /Sorceress Mira/ }).click();
  await page.getByRole('button', { name: 'Begin journey', exact: true }).click();
  const map = page.getByRole('button', { name: 'M · map', exact: true });
  await map.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(map).not.toBeFocused();
  await page.keyboard.press('Tab');
  await expect(map).toBeFocused();
  await expect(map).toHaveAccessibleName('M · map');
  await expect(map).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('m');
  await expect(map).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Space');
  await expect(map).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '→ Briarfen Enter from the road', exact: true }).click();
  const field = page.locator('.ew-canvas-wrap canvas');
  await expect(field).toHaveAttribute('data-frames', /^[1-9]\d*$/);
  await expect(field).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.ew-hud')).toBeInViewport({ ratio: 1 });
  await expect(map).toBeInViewport({ ratio: 1 });
  const run = page.getByRole('button', { name: /Shift ·/ });
  await expect(run).toContainText('Walk');
  await field.focus();
  await page.keyboard.press('Tab');
  await expect(field).not.toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(field).toBeFocused();
  await expect(run).toContainText('Walk');
  await page.keyboard.press('Shift');
  await expect(run).toContainText('Run');
  await map.press('Space');
  await expect(map).toHaveAttribute('aria-pressed', 'false');
  await field.press('m');
  await expect(map).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('field-laptop.png') });
  for (const [width, height] of [
    [1366, 768],
    [1280, 720],
    [1024, 768],
    [390, 844],
    [320, 740],
  ]) {
    await page.setViewportSize({ width, height });
    const bounds = (await field.boundingBox())!;
    expect(bounds.width / bounds.height).toBeCloseTo(VIEW_WIDTH / VIEW_HEIGHT, 2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await expect(page.locator('.ew-hotbar')).toBeInViewport({ ratio: 1 });
  }
  const more = page.getByRole('button', { name: 'More', exact: true });
  await more.press('Space');
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await more.press('Escape');
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
});

for (const control of ['keyboard', 'hotbar']) {
  test(`${control} casts follow a stationary cursor after camera movement`, async ({ page }) => {
    await page.clock.install({ time: new Date('2026-10-30T00:00:00Z') });
    await page.goto('/?game=diablo2');
    await page.getByRole('button', { name: /Sorceress Mira/ }).click();
    await page.getByRole('button', { name: 'Begin journey', exact: true }).click();
    await page.clock.pauseAt(new Date('2026-10-30T00:01:00Z'));
    await page.getByRole('button', { name: '→ Briarfen Enter from the road', exact: true }).click();
    await page.clock.runFor(100);
    const read = async () =>
      importSession((await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY))!);
    const initial = await read();
    const field = page.locator('.ew-canvas-wrap canvas');
    await field.focus();
    const bounds = (await field.boundingBox())!;
    const c = camera(initial.state);
    const cursor = {
      x: ((initial.state.player.x + 2 - c.x) * TILE * bounds.width) / VIEW_WIDTH,
      y: ((initial.state.player.y - c.y) * TILE * bounds.height) / VIEW_HEIGHT,
    };
    await field.hover({ position: cursor });
    await page.keyboard.down('w');
    await page.clock.runFor(800);
    await page.keyboard.up('w');
    await page.clock.runFor(100);
    const moved = await read();
    expect(initial.state.player.y - moved.state.player.y).toBeGreaterThan(2);
    expect(c.y - camera(moved.state).y).toBeGreaterThan(2);
    if (control === 'keyboard') await page.keyboard.press('q');
    else await page.locator('.ew-hotbar button').first().click();
    const cast = (await read()).replay.commands.at(-1);
    if (cast?.type !== 'cast') throw new Error('Skill cast was not accepted.');
    expect(cast.skill).toBe('firebolt');
    // The camera follows vertically: the unchanged cursor remains two tiles right.
    expect(cast.target.x).toBeCloseTo(moved.state.player.x + 2, 1);
    expect(cast.target.y).toBeCloseTo(moved.state.player.y, 1);
    await page.clock.runFor(600);
    await expect(page.locator('.ew-hotbar button').first()).toBeEnabled();
    const beforeClick = await read();
    await field.click({ button: 'right', position: cursor });
    const clicked = await read();
    expect(clicked.replay.commands.filter((command) => command.type === 'cast')).toHaveLength(
      beforeClick.replay.commands.filter((command) => command.type === 'cast').length + 1,
    );
    expect(clicked.replay.commands.at(-1)).toEqual(cast);
  });
}

test('self-centered skills and region arrival ignore an old field cursor', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-30T00:00:00Z') });
  await page.goto('/?game=diablo2');
  await page.getByRole('button', { name: 'Developer sandbox · Lv. 20', exact: true }).click();
  await page.clock.pauseAt(new Date('2026-10-30T00:01:00Z'));
  await page.getByRole('button', { name: /^Jump to Lantern Approach/ }).click();
  await page.clock.runFor(100);
  const read = async () =>
    importSession((await page.evaluate((key) => localStorage.getItem(key), SANDBOX_SAVE_KEY))!);
  const before = await read();
  const field = page.locator('.ew-canvas-wrap canvas');
  await field.focus();
  const bounds = (await field.boundingBox())!;
  await field.hover({ position: { x: bounds.width - 10, y: bounds.height - 10 } });
  await page.keyboard.press('q');
  const cleave = (await read()).replay.commands.at(-1);
  expect(cleave).toEqual({
    type: 'cast',
    skill: 'cleave',
    target: { x: before.state.player.x, y: before.state.player.y },
  });
  await page.getByRole('button', { name: 'Developer tools · F8', exact: true }).click();
  await page.getByRole('button', { name: /^Drowned Grove/ }).click();
  await page.getByRole('button', { name: /^Jump to Drowned Grove/ }).click();
  await page.clock.runFor(100);
  const arrived = await read();
  expect(arrived.state.region).not.toBe(before.state.region);
  await page.keyboard.press('e');
  const leaped = await read();
  const leap = leaped.replay.commands.at(-1);
  expect(leap?.type).toBe('cast');
  if (leap?.type !== 'cast') throw new Error('Arrival cast was not accepted.');
  expect(leap.skill).toBe('leap');
  expect(distance(arrived.state.player, leap.target)).toBeCloseTo(2, 1);
  expect(leaped.state.player.x).toBe(leap.target.x);
  expect(leaped.state.player.y).toBe(leap.target.y);
});

test('inspecting gear is free and previews the equipped, stashed and socketed totals', async ({
  page,
}, info) => {
  const sandbox = newSession('GLASS-HOUSE', 'barbarian', BASE_CONTENT, true);
  const buy = { type: 'buy', kind: 'gear' } as const;
  const start = dispatch(dispatch(sandbox, buy).session, buy).session;
  const original = exportSession(start);
  const saved = () => page.evaluate((key) => localStorage.getItem(key)!, SANDBOX_SAVE_KEY);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?game=emberwake');
  await page.evaluate(
    ([slot, mode, save]) => {
      localStorage.setItem(slot, save);
      localStorage.setItem(mode, 'sandbox');
    },
    [SANDBOX_SAVE_KEY, ACTIVE_MODE_KEY, original],
  );
  await page.reload();
  await page.getByRole('button', { name: 'Inventory · I' }).click();
  const panel = page.getByRole('dialog', { name: 'Inventory and stash' });
  const detail = panel.getByRole('region', { name: 'Item inspection' });
  const charm = panel.getByRole('button', { name: /Inspect Vigilant Seal charm/ });
  await charm.focus();
  await page.keyboard.press('Enter');
  await expect(detail).toBeFocused();
  await expect(detail).toContainText('Replaces Trial Seal charm');
  const row = (name: string) => detail.getByRole('row').filter({ hasText: name }).getByRole('cell');
  await expect(row('Armor')).toHaveText(['32', '38', '+6']);
  await expect(row('Resistance')).toHaveText(['30%', '32%', '+2%']);
  await expect(row('Melee leech')).toHaveText(['0%', '3%', '+3%']);
  await expect(row('War cry damage')).toHaveText(['168', '162', '-6']);
  expect(await saved()).toBe(original);
  await panel.screenshot({ path: info.outputPath('compare-gear.png') });
  await detail.getByRole('button', { name: 'Stash', exact: true }).click();
  await expect(detail).toContainText('If equipped after withdrawal');
  await detail.getByRole('button', { name: 'Withdraw' }).click();
  await expect(row('Armor')).toHaveText(['32', '38', '+6']);
  await page.keyboard.press('Tab');
  await expect(detail.getByRole('button', { name: 'Equip', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  const equipped = importSession(await saved());
  expect(stats(equipped.state, equipped.replay.content)).toMatchObject({
    armor: 38,
    resist: 32,
    leech: 3,
  });
  await expect(detail).toContainText('Preview with one more ember rune');
  await expect(row('Resistance')).toHaveText(['32%', '36%', '+4%']);
  await detail.getByRole('button', { name: 'Socket ember rune' }).click();
  await expect(detail.getByRole('button', { name: 'Socket ember rune' })).toBeDisabled();
  await expect(detail).toContainText('All sockets are filled.');
  await page.reload();
  const socketed = importSession(await saved());
  expect(stats(socketed.state, socketed.replay.content).resist).toBe(36);
  expect(socketed.state.player.runes).toBe(19);
  expect(socketed.replay.commands.slice(2).map((c) => c.type)).toEqual([
    'stash',
    'withdraw',
    'equip',
    'socket',
  ]);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.getByRole('button', { name: 'Inventory · I' }).click();
  await panel.getByRole('button', { name: /Inspect Worn Bone wand/ }).click();
  await expect(row('Basic damage')).toHaveText(['89', '25', '-64']);
  expect(await panel.evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth)).toBe(true);
  await panel.screenshot({ path: info.outputPath('compare-phone.png') });
});

test('modal panels pause play, contain focus, switch with shortcuts and restore their opener', async ({
  page,
}, info) => {
  await page.goto('/?game=emberwake');
  await page.getByRole('button', { name: 'Begin journey', exact: true }).click();
  await page.getByRole('button', { name: '→ Briarfen Enter from the road', exact: true }).click();
  const canvas = page.locator('.ew-canvas-wrap canvas');
  const opener = page.getByRole('button', { name: 'Inventory · I', exact: true });
  await canvas.focus();
  await page.keyboard.down('d');
  await opener.click();
  await page.keyboard.up('d');
  const saved = await page.evaluate((key) => localStorage.getItem(key)!, SAVE_KEY);
  expect(importSession(saved).state.player.direction).toEqual({ x: 0, y: 0 });
  const dialog = page.getByRole('dialog');
  const close = dialog.getByRole('button', { name: 'Close · Esc', exact: true });
  await expect(dialog).toHaveAccessibleName('Inventory and stash');
  await expect(close).toBeFocused();
  const tick = await canvas.getAttribute('data-ticks');
  await page.keyboard.press('d');
  await page.waitForTimeout(200);
  await expect(canvas).toHaveAttribute('data-ticks', tick!);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await expect.poll(() => canvas.getAttribute('data-ticks')).not.toBe(tick);
  await opener.click();
  // The game picker is outside the game root; native modality must exclude it too.
  await page.getByRole('combobox', { name: 'Choose game' }).evaluate((element) => element.focus());
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  // Native dialogs can traverse browser chrome; they must never focus the inert page.
  expect(
    await dialog.evaluate(
      (element) =>
        document.activeElement === document.body || element.contains(document.activeElement),
    ),
  ).toBe(true);
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('k');
  await expect(dialog).toHaveAccessibleName('Character and skills');
  await page.keyboard.press('j');
  await expect(dialog).toHaveAccessibleName('Quest journal');
  await page.screenshot({ path: info.outputPath('modal-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  const bounds = await dialog.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(844);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await page.screenshot({ path: info.outputPath('modal-phone.png') });
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await close.click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await page.keyboard.press('j');
  const choosing = page.waitForEvent('filechooser');
  await dialog.getByRole('button', { name: 'Load content mod', exact: true }).click();
  await (
    await choosing
  ).setFiles({
    name: 'content.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(BASE_CONTENT)),
  });
  await page.getByRole('button', { name: 'Return to current journey', exact: true }).click();
  await expect(dialog).toHaveAccessibleName('Quest journal');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test(
  'real hero selection, town shopping, movement, spells, pause, and save reload',
  { tag: '@smoke' },
  async ({ page }) => {
    test.setTimeout(browserBudget(45000));
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/?game=diablo2');
    await expect(page).toHaveTitle('Emberwake · Card Workshop');
    await expect(page.getByRole('button', { name: /Barbarian Rook/ })).toBeVisible();
    await page.getByRole('button', { name: /Sorceress Mira/ }).click();
    await page.screenshot({ path: `${review}/heroes.png` });
    await page.getByRole('button', { name: 'Begin journey', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Lantern Refuge', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Life potion · 12g', exact: true }).click();
    await expect(page.getByRole('button', { name: '1 · Life potion ×6' })).toBeVisible();
    await page.getByRole('button', { name: '→ Briarfen Enter from the road', exact: true }).click();
    const canvas = page.locator('.ew-canvas-wrap canvas');
    await expect(canvas).toBeVisible();
    await canvas.focus();
    // The first animation frame publishes both counters after the canvas mounts.
    await expect(canvas).toHaveAttribute('data-frames', /^[1-9]\d*$/);
    await expect(canvas).toHaveAttribute('data-ticks', /^\d+$/);
    const framesBefore = await canvas.evaluate((c) => ({
      frames: Number(c.dataset.frames),
      ticks: Number(c.dataset.ticks),
    }));
    await page.waitForTimeout(1000);
    const framesAfter = await canvas.evaluate((c) => ({
      frames: Number(c.dataset.frames),
      ticks: Number(c.dataset.ticks),
    }));
    console.log(
      `Emberwake 1 s observation: ${framesAfter.frames - framesBefore.frames} rendered frames, ${framesAfter.ticks - framesBefore.ticks} simulation steps`,
    );
    expect(framesAfter.frames - framesBefore.frames).toBeGreaterThan(
      (framesAfter.ticks - framesBefore.ticks) * 1.5,
    );
    await page.keyboard.down('d');
    await page.waitForTimeout(900);
    await page.keyboard.up('d');
    await canvas.click({ position: { x: 260, y: 150 }, button: 'right' });
    await expect(page.locator('.ew-topline')).toContainText('Mira · Sorceress');
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Paused', exact: true })).toBeVisible();
    const saved = await page.evaluate((key) => localStorage.getItem(key)!, SAVE_KEY);
    const state = importSession(saved).state;
    expect(state.player.x).toBeGreaterThan(8.5);
    expect(state.player.mana).toBeLessThan(110);
    await page.getByRole('button', { name: 'Resume journey', exact: true }).click();
    await canvas.focus();
    const foe = currentWorld(state)
      .enemies.filter(
        (e) =>
          e.hp > 0 &&
          distance(e, state.player) < 7 &&
          lineOfSight(currentWorld(state), state.player, e),
      )
      .sort((a, b) => distance(a, state.player) - distance(b, state.player))[0];
    expect(foe).toBeDefined();
    await page.keyboard.press('Space');
    await expect
      .poll(
        async () => {
          const text = await page.evaluate((key) => localStorage.getItem(key)!, SAVE_KEY);
          return currentWorld(importSession(text).state).enemies.find((e) => e.uid === foe.uid)?.hp;
        },
        { timeout: browserBudget(15000) },
      )
      .toBe(0);
    await page.screenshot({ path: `${review}/briarfen.png` });
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await page.keyboard.press('i');
    await expect(page.getByRole('dialog', { name: 'Inventory and stash' })).toBeVisible();
    await page.keyboard.press('Shift+Tab');
    expect(
      await page
        .getByRole('dialog')
        .evaluate(
          (element) =>
            document.activeElement === document.body || element.contains(document.activeElement),
        ),
    ).toBe(true);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Close · Esc', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Lantern Approach', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Paused', exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  },
);

test('historical v3 campaign replay reaches the ending; mod import preserves invalid-save recovery', async ({
  page,
}) => {
  test.setTimeout(browserBudget(60000));
  const { session } = playCampaign('necromancer', RULES_V3);
  await page.goto('/?game=diablo2');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'journey.json',
      mimeType: 'application/json',
      buffer: Buffer.from(exportSession(session)),
    });
  await expect(page.getByRole('heading', { name: 'Dawn belongs to everyone.' })).toBeVisible();
  await page.screenshot({ path: `${review}/victory.png` });
  await page.getByRole('button', { name: 'Begin another journey', exact: true }).click();
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'broken.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"format":"invalid"}'),
    });
  await expect(page.getByRole('status')).toContainText('Import rejected');
  const mod = structuredClone(BASE_CONTENT);
  mod.id = 'browser-mod';
  mod.version = '2';
  mod.heroes[0].name = 'Wren';
  await page
    .locator('input[type=file]')
    .nth(1)
    .setInputFiles({
      name: 'mod.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(mod)),
    });
  await expect(page.getByRole('button', { name: /Barbarian Wren/ })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${review}/mobile-heroes.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Begin journey', exact: true }).click();
  await expect(page.locator('.ew-topline')).toContainText('Wren · Barbarian');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('real stairs traverse persistent dungeon floors; legacy demo storage stays recoverable', async ({
  page,
}) => {
  test.setTimeout(browserBudget(45000));
  const legacy = 'original-demo-bytes';
  await page.addInitScript(
    (value) => localStorage.setItem('card-workshop.emberwake.v1', value),
    legacy,
  );
  const campaign = playCampaign('barbarian', RULES_V3, 'browser-stairs').session;
  let prefix = newSession(
    campaign.replay.seed,
    campaign.replay.hero,
    campaign.replay.content,
    false,
    'standard',
    RULES_V3,
  );
  for (const command of campaign.replay.commands) {
    const next = dispatch(prefix, command).session;
    if (prefix.state.region === 'fen-3' && next.state.region === 'fen-4') break;
    prefix = next;
  }
  expect(prefix.state.region).toBe('fen-3');
  await page.goto('/?game=diablo2');
  await expect(page.getByRole('button', { name: 'Export original demo save' })).toBeVisible();
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'stairs.json',
      mimeType: 'application/json',
      buffer: Buffer.from(exportSession(prefix)),
    });
  await page.getByRole('button', { name: 'Resume journey', exact: true }).click();
  const canvas = page.locator('.ew-canvas-wrap canvas');
  await canvas.focus();
  await page.keyboard.press('f');
  await expect(page.getByRole('heading', { name: 'Buried Sanctuary', exact: true })).toBeVisible();
  await expect(page.locator('.ew-header')).toContainText('Floor 2');
  const first = importSession(
    await page.evaluate((key) => localStorage.getItem(key)!, SAVE_V3_KEY),
  );
  await page.keyboard.press('f');
  await expect(page.getByRole('heading', { name: 'Root Cellars', exact: true })).toBeVisible();
  await page.keyboard.press('f');
  await expect(page.getByRole('heading', { name: 'Buried Sanctuary', exact: true })).toBeVisible();
  const returned = importSession(
    await page.evaluate((key) => localStorage.getItem(key)!, SAVE_V3_KEY),
  );
  expect(currentWorld(returned.state).enemies.map((e) => e.uid)).toEqual(
    currentWorld(first.state).enemies.map((e) => e.uid),
  );
  expect(currentWorld(returned.state).seen).toEqual(
    expect.arrayContaining(currentWorld(first.state).seen),
  );
  await page.keyboard.press('j');
  await expect(page.getByRole('dialog')).toContainText('Heart of the Briar · floor 3');
  await page.keyboard.press('Escape');
  await page.screenshot({ path: `${review}/dungeon-floor.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Buried Sanctuary', exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('card-workshop.emberwake.v1'))).toBe(
    legacy,
  );
});

test('developer atlas reaches every region and floor, reloads separately, and preserves the campaign', async ({
  page,
}) => {
  test.setTimeout(browserBudget(90000));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?game=diablo2');
  await page.getByRole('button', { name: 'Begin journey', exact: true }).click();
  const original = await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);
  await page.getByRole('button', { name: 'Developer tools · F8', exact: true }).click();
  for (const region of BASE_CONTENT.regions) {
    const act = BASE_CONTENT.acts.find((a) => a.id === region.act)!;
    await page
      .getByRole('navigation', { name: 'Choose act' })
      .getByRole('button', { name: new RegExp(act.name) })
      .click();
    await page
      .locator('.ew-dev-regions, .ew-dev-floors')
      .getByRole('button', { name: new RegExp(region.name) })
      .click();
    if (region.boss) await page.getByRole('button', { name: 'Boss', exact: true }).click();
    else if (region.ward) await page.getByRole('button', { name: 'Ward', exact: true }).click();
    await page.getByRole('button', { name: new RegExp(`^Jump to ${region.name}`) }).click();
    await expect(page.getByRole('heading', { name: region.name, exact: true })).toBeVisible();
    const canvas = page.locator('.ew-canvas-wrap canvas');
    await expect(canvas).toHaveAttribute('data-map-reveal', 'full');
    await expect(page.locator('.ew-sandbox-banner')).toContainText('God mode');
    await page.getByRole('button', { name: 'Developer tools · F8', exact: true }).click();
  }
  await page.screenshot({ path: `${review}/developer-desktop.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${review}/developer-mobile.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole('checkbox', { name: 'God mode · infinite life, mana & stamina' }).uncheck();
  await page.getByRole('checkbox', { name: 'Reveal map · no fog' }).uncheck();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('.ew-canvas-wrap canvas')).toHaveAttribute(
    'data-map-reveal',
    'explored',
  );
  await page.reload();
  await expect(page.locator('.ew-sandbox-banner')).toContainText('Normal damage');
  expect(await page.evaluate((key) => localStorage.getItem(key), ACTIVE_MODE_KEY)).toBe('sandbox');
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBe(original);
  await page.getByRole('button', { name: 'Return to campaign', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Lantern Refuge', exact: true })).toBeVisible();
  await expect(page.locator('.ew-topline')).toContainText('Lv. 1');
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBe(original);
  expect(errors).toEqual([]);
});

for (const hero of BASE_CONTENT.heroes)
  test(`visible accepted skill effects for ${hero.className}, pause controls, and summoning`, async ({
    page,
  }) => {
    await page.goto('/?game=diablo2');
    await page.getByRole('button', { name: new RegExp(`${hero.className} ${hero.name}`) }).click();
    await page.getByRole('button', { name: 'Developer sandbox · Lv. 20', exact: true }).click();
    await page.getByRole('button', { name: /^Jump to Lantern Approach/ }).click();
    const canvas = page.locator('.ew-canvas-wrap canvas');
    await expect(page.locator('.ew-topline')).toContainText('Lv. 20');
    if (hero.id === 'necromancer') {
      await canvas.focus();
      await page.keyboard.press('e');
      await expect(page.getByRole('status')).toContainText('slain enemy body');
      await expect(canvas).not.toHaveAttribute('data-effects', /raise/);
    }
    // Bodies are placed after arrival so a region reset cannot remove them.
    await page.getByRole('button', { name: 'Developer tools · F8', exact: true }).click();
    await page.getByRole('button', { name: 'Place practice bodies', exact: true }).click();
    await page.getByRole('button', { name: 'Close · Esc', exact: true }).click();
    for (const [index, id] of hero.skills.entries()) {
      const saved = importSession(
        await page.evaluate((key) => localStorage.getItem(key)!, SANDBOX_SAVE_KEY),
      );
      const p = saved.state.player,
        w = currentWorld(saved.state),
        c = camera(saved.state);
      const target = [
        { x: p.x + 2, y: p.y },
        { x: p.x - 2, y: p.y },
        { x: p.x, y: p.y + 2 },
      ].find((at) => bodyFits(w, at) && lineOfSight(w, p, at))!;
      const bounds = (await canvas.boundingBox())!;
      await canvas.hover({
        position: {
          x: ((target.x - c.x) * TILE * bounds.width) / 960,
          y: ((target.y - c.y) * TILE * bounds.height) / 576,
        },
      });
      await canvas.focus();
      if (id === 'cleave') {
        await canvas.hover({ position: { x: bounds.width - 15, y: bounds.height - 15 } });
        await page.locator('.ew-hotbar button').nth(index).click();
      } else await page.keyboard.press(['q', 'e', 'r'][index]);
      await page.waitForTimeout(200);
      await page.keyboard.press('Escape');
      await expect(canvas).toHaveAttribute('data-effects', new RegExp(id));
      const frozen = await canvas.screenshot();
      await page.waitForTimeout(150);
      expect(await canvas.screenshot()).toEqual(frozen);
      // Inspect the actual renderer pixels, without the HTML pause overlay dimming them.
      writeFileSync(
        `${review}/vfx-${id}.png`,
        Buffer.from(
          await canvas.evaluate((c) => (c as HTMLCanvasElement).toDataURL().split(',')[1]),
          'base64',
        ),
      );
      await expect(page.locator('.ew-hotbar button').nth(index)).toBeDisabled();
      const pausedSave = await page.evaluate((key) => localStorage.getItem(key), SANDBOX_SAVE_KEY);
      await page.keyboard.press(['q', 'e', 'r'][index]);
      expect(await page.evaluate((key) => localStorage.getItem(key), SANDBOX_SAVE_KEY)).toBe(
        pausedSave,
      );
      await page.keyboard.press('Escape');
    }
    if (hero.id === 'necromancer') {
      const saved = importSession(
        await page.evaluate((key) => localStorage.getItem(key)!, SANDBOX_SAVE_KEY),
      );
      expect(currentWorld(saved.state).allies.length).toBeGreaterThan(0);
      expect(currentWorld(saved.state).enemies.some((e) => e.hp === -1)).toBe(true);
    }
    await canvas.focus();
    await page.keyboard.down('i');
    await page.keyboard.down('i');
    await expect(page.getByRole('dialog', { name: 'Inventory and stash' })).toBeVisible();
    await page.keyboard.up('i');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });
