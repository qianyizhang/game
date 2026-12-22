import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { replayCodec } from '../../src/shared/replay';
import { blindsideSession } from '../../src/games/balatro/application/session';
import { scoreHand } from '../../src/games/balatro/domain/scoring';
import { JOKERS, JOKER_BY_ID } from '../../src/games/balatro/content/jokers';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('card-workshop.playback-speed', '100'));
});

async function saved(page: Page) {
  const value = await page.evaluate((key) => localStorage.getItem(key), blindsideSession.key);
  return blindsideSession.decode(value!);
}
async function playBestHand(page: Page) {
  const { state: run } = await saved(page);
  let best: string[] = [];
  let score = -1;
  for (let bits = 1; bits < 2 ** run.hand.length; bits++) {
    const cards = run.hand.filter((_, i) => (bits & (1 << i)) !== 0);
    if (cards.length > 5) continue;
    const value = scoreHand(run, cards).total;
    if (value > score) {
      score = value;
      best = cards;
    }
  }
  for (const id of best) await page.locator('.playing-card').nth(run.hand.indexOf(id)).click();
  await page.getByRole('button', { name: 'Play hand' }).click();
}

test(
  'play, inspect, save, shop, buy, reorder, advance and resume',
  { tag: '@smoke' },
  async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/?game=balatro');
    await expect(page.getByRole('heading', { name: /Every hand/ })).toBeVisible();
    await page.screenshot({ path: info.outputPath('desktop-ready.png'), fullPage: true });
    await page.getByRole('button', { name: 'Play Small Blind' }).click();
    await expect(page.locator('.playing-card')).toHaveCount(8);
    await page.locator('.playing-card').first().click();
    await expect(page.getByRole('heading', { name: 'Your hand, explained.' })).toBeVisible();
    await page.getByRole('button', { name: 'Discard', exact: true }).click();
    expect((await saved(page)).state.discardsLeft).toBe(2);
    await page.screenshot({ path: info.outputPath('desktop-playing.png'), fullPage: true });
    for (let hand = 0; hand < 4 && (await saved(page)).state.phase === 'playing'; hand++)
      await playBestHand(page);
    await expect(
      page.getByRole('heading', { name: 'Find your next unfair advantage.' }),
    ).toBeVisible();
    await page.screenshot({ path: info.outputPath('desktop-shop.png'), fullPage: true });
    const affordable = page
      .locator('.shop-card')
      .filter({ has: page.getByRole('button', { name: /^Buy/ }) })
      .getByRole('button', { name: /^Buy/ });
    await affordable.first().click();
    await expect(page.locator('.owned-joker')).toHaveCount(1);
    await affordable.first().click();
    await expect(page.locator('.owned-joker')).toHaveCount(2);
    const previousOrder = (await saved(page)).state.jokers;
    const movedName = JOKER_BY_ID[previousOrder[1].definitionId].name;
    await page.getByRole('button', { name: `Move ${movedName} left`, exact: true }).click();
    await expect(page.locator('.owned-joker').first()).toContainText(movedName);
    expect((await saved(page)).state.jokers.map((j) => j.id)).toEqual([
      previousOrder[1].id,
      previousOrder[0].id,
    ]);
    const before = await saved(page);
    await page.reload();
    expect(await saved(page)).toEqual(before);
    await expect(page.locator('.owned-joker')).toHaveCount(2);
    await page.getByRole('button', { name: 'Next blind' }).click();
    await page.getByRole('button', { name: 'Play Big Blind' }).click();
    expect((await saved(page)).state.blind).toBe(1);
    await expect(page.locator('.playing-card')).toHaveCount(8);
    await page.getByRole('button', { name: 'Rank', exact: true }).click();
    const sorted = (await saved(page)).state;
    const ranks = sorted.hand.map((id) => sorted.deck.find((card) => card.id === id)!.rank);
    expect(ranks).toEqual([...ranks].sort((a, b) => b - a));
    await page.getByRole('button', { name: 'Move card 1 right', exact: true }).click();
    expect((await saved(page)).state.hand[1]).toBe(sorted.hand[0]);
    expect(errors).toEqual([]);
  },
);

test('collection, mod guide, export/import and new seed', async ({ page }) => {
  await page.goto('/?game=balatro');
  await page.getByRole('button', { name: 'Collection' }).click();
  await expect(page.locator('.catalogue-card')).toHaveCount(JOKERS.length);
  await page.getByRole('textbox', { name: 'Search collection' }).fill('Retrigger');
  await expect(page.getByRole('heading', { name: 'Little Echo' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Search collection' }).fill('');
  await page.getByRole('button', { name: 'Consumables', exact: true }).click();
  await expect(page.locator('.catalogue-card')).toHaveCount(18);
  await page.getByRole('button', { name: 'Rules & workshop' }).click();
  await expect(page.getByRole('heading', { name: 'Make it your game.' })).toBeVisible();
  await page.getByRole('button', { name: '+ New run' }).click();
  await page.getByLabel('Run seed').fill('BROWSER-ROUNDTRIP');
  await page.getByRole('button', { name: 'Start new run' }).click();
  await page.getByRole('button', { name: 'Play Small Blind' }).click();
  const before = await saved(page);
  const cards = page.locator('.playing-card');
  await cards.first().click();
  await expect(cards.first()).toHaveAttribute('aria-pressed', 'true');
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const download = await downloadEvent;
  await page.getByLabel('Import replay file').setInputFiles(await download.path());
  expect(await saved(page)).toEqual(before);
  await expect(page.locator('.playing-card[aria-pressed="true"]')).toHaveCount(0);
  await cards.first().click();
  const corruptedFile = {
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"game":"wrong"}'),
  };
  await page.getByLabel('Import replay file').setInputFiles(corruptedFile);
  await expect(page.getByRole('alert')).toContainText('Import failed');
  expect(await saved(page)).toEqual(before);
  await expect(cards.first()).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '+ New run' }).click();
  await page.getByLabel('Run seed').fill('BROWSER-ROUNDTRIP');
  await page.getByRole('button', { name: 'Start new run' }).click();
  await page.getByRole('button', { name: 'Play Small Blind' }).click();
  await expect(page.locator('.playing-card[aria-pressed="true"]')).toHaveCount(0);
});

test('phone layout stays within viewport and actions are reachable', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?game=balatro');
  await page.getByRole('button', { name: 'Play Small Blind' }).click();
  await page.locator('.playing-card').first().click();
  await page.getByRole('button', { name: 'Play hand' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: info.outputPath('phone-playing.png'), fullPage: true });
  await page.getByRole('button', { name: 'Guide', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Build an engine.' })).toBeVisible();
});

test('a complete legal eight-ante replay restores its victory screen', async ({ page }, info) => {
  await page.goto('/?game=balatro');
  await page
    .getByLabel('Import replay file')
    .setInputFiles(resolve('tests/fixtures/blindside-win.json'));
  await expect(page.getByRole('heading', { name: 'You broke the blind.' })).toBeVisible();
  const session = await saved(page);
  expect(session.state.phase).toBe('won');
  expect(session.state.ante).toBe(8);
  expect(session.replay.commands.filter((command) => command.type === 'startBlind')).toHaveLength(
    24,
  );
  await page.screenshot({ path: info.outputPath('desktop-victory.png'), fullPage: true });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'You broke the blind.' })).toBeVisible();
});

test('laptop deck selection, blind choices and hand controls fit before scrolling', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?game=balatro');
  const deck = page.getByRole('radio', { name: /Deep Pockets/ });
  await expect(deck).toHaveAccessibleName(/Deep Pockets deck.*\$2 interest if held/);
  await expect(page.getByRole('radio', { name: /Classic/ })).toBeChecked();
  await page.getByLabel('Blindside difficulty').selectOption('severe');
  await deck.check();
  await page.reload();
  await expect(deck).toBeChecked();
  await expect(page.locator('.play-offer')).toContainText('Score 270');
  await expect(page.locator('.play-offer')).toContainText('4 hands · 2 discards');
  await expect(page.locator('.wallet strong')).toHaveText('$10');
  await expect(
    page
      .getByRole('group', { name: 'Workshop tools' })
      .getByRole('button', { name: /3D art gallery/ }),
  ).toBeVisible();
  const play = page.getByRole('button', { name: /Play Small Blind/ });
  await expect(play).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: /Skip blind/ })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('setup.png') });
  await play.click();
  await expect(deck).toHaveCount(0);
  await expect(page.locator('.hand-cards')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: /Play hand/ })).toBeInViewport({ ratio: 1 });
  const discard = page.getByRole('button', { name: 'Discard', exact: true });
  await expect(discard).toBeInViewport({ ratio: 1 });
  await page.locator('.playing-card').first().click();
  await page.screenshot({ path: info.outputPath('hand.png'), animations: 'disabled' });
  await discard.click();
  await page.reload();
  await expect(page.locator('.resources strong').last()).toHaveText('1');
  expect((await saved(page)).state).toMatchObject({
    startingDeck: 'deepPockets',
    discardsLeft: 1,
    cash: 10,
    difficulty: 'severe',
  });
});

test('shop keeps spending controls visible and Guide agrees after Seed Money', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?game=balatro');
  await page.getByRole('button', { name: /Play Small Blind/ }).click();
  await page.locator('.playing-card').first().click();
  await page.getByRole('button', { name: 'Discard', exact: true }).click();
  for (let n = 0; n < 4 && (await saved(page)).state.phase === 'playing'; n++)
    await playBestHand(page);
  const voucher = page.getByRole('button', { name: /Buy voucher/ });
  await expect(page.locator('.shop-footer [role=status]')).toContainText('$2 interest if held');
  await expect(page.locator('.shop-footer button')).toHaveAccessibleDescription(
    '$5 left · $1 interest',
  );
  await expect(
    page.locator('.shop-card').filter({ hasText: 'Mercury' }).getByRole('button'),
  ).toHaveAccessibleDescription('$7 left · $1 interest');
  await expect(page.getByRole('button', { name: 'Open pack · $8' })).toHaveAccessibleDescription(
    '$2 left · $0 interest',
  );
  await expect(voucher).toHaveAccessibleDescription('$0 left · $0 interest');
  await voucher.scrollIntoViewIfNeeded();
  for (const selector of ['.wallet', '.shop-footer button', '.shop-heading .primary'])
    await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('offers.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await voucher.scrollIntoViewIfNeeded();
  await expect(page.locator('.shop-heading')).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('offers-phone.png') });
  await page.setViewportSize({ width: 1366, height: 768 });
  await voucher.click();
  await expect(page.locator('.shop-footer button')).toBeDisabled();
  await expect(page.locator('.shop-footer button')).toHaveAccessibleDescription('Need $5 more');
  await page.getByRole('button', { name: 'Guide', exact: true }).click();
  await expect(page.locator('.shop-footer')).toContainText('caps at $10');
  await expect(page.locator('.guide')).toContainText('maximum $10');
  await page.screenshot({ path: info.outputPath('guide.png') });
});

test('v5 run and practice checkpoints reopen separately without changing the old slots', async ({
  page,
}) => {
  const previous = blindsideSession.rulesForVersion(5);
  const normal = replayCodec(previous);
  const practice = replayCodec(previous, true);
  const savedRun = normal.act(normal.create('OLD'), {
    type: 'configure',
    difficulty: 'severe',
  }).session;
  const savedPractice = practice.create('OLD-LAB', { difficulty: 'relaxed' });
  const slots = {
    [normal.key]: normal.encode(savedRun),
    [practice.key]: practice.encode(savedPractice),
    [practice.key + '.branches']: JSON.stringify([
      { name: 'Old lab', text: practice.encode(savedPractice) },
    ]),
  };
  await page.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries))
      if (!localStorage.getItem(key)) localStorage.setItem(key, value);
  }, slots);
  await page.goto('/?game=balatro');
  await page.getByRole('button', { name: 'Restore v5 save' }).click();
  await expect(page.getByLabel('Blindside difficulty')).toHaveValue('severe');
  await expect(page.getByRole('group', { name: 'Starting deck' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Practice lab', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Open Old lab' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume last practice' }).click();
  await expect(page.getByTestId('round-score')).toContainText('150');
  await page.getByRole('button', { name: 'Return to normal run' }).click();
  await page.getByRole('button', { name: /Play Small Blind/ }).click();
  await page.reload();
  await expect(page.getByTestId('round-score')).toContainText('270');
  expect((await saved(page)).replay.version).toBe(5);
  for (const [key, value] of Object.entries(slots))
    expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(value);
});

test('focus mode fits a full Joker rack and keeps the selected hand and paused score intact', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?game=balatro');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const lab = replayCodec(blindsideSession.rules, true);
  const practice = () => page.evaluate((key) => localStorage.getItem(key), lab.key);
  await button('Practice lab').click();
  await page.getByLabel('Scenario seed').fill('WORKSHOP-FOCUS');
  await page.getByLabel('Scenario setup').fill(
    JSON.stringify({
      ante: 4,
      jokers: ['spark', 'hearts', 'granite', 'bankroll', 'echo'],
    }),
  );
  await page.getByRole('button', { name: /Start practice scenario/ }).click();
  await button('Deck').click();
  const card = page.locator('.hand-cards .playing-card').first();
  await card.click();
  const before = await practice();
  await button('Focus mode').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation')).toBeHidden();
  await expect(button('Practice lab')).toBeHidden();
  await expect(button('Return to normal run')).toBeVisible();
  await expect(page.locator('.inspector')).toBeHidden();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  for (const selector of ['.joker-rack', '.upcoming', '.hand-cards', '.hand-actions'])
    await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('focus-rack.png'), animations: 'disabled' });
  await button('+ New run').click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(button('Exit focus')).toBeVisible();
  expect(await practice()).toBe(before);
  await page.getByRole('button', { name: /^Play hand/ }).click();
  await expect(page.locator('.hand-actions')).toBeInViewport({ ratio: 1 });
  await button('Inspect last action').click();
  await button('Next event').click();
  const after = await practice();
  await page.keyboard.press('Escape');
  await expect(button('Focus mode')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your evolving deck' })).toBeVisible();
  await expect(page.getByLabel('Resolution event')).toHaveValue('1');
  expect(await practice()).toBe(after);
});
