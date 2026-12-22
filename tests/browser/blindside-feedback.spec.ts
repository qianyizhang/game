import { expect, test } from '@playwright/test';
import { blindsideSession } from '../../src/games/balatro/application/session';
import { replayCodec } from '../../src/shared/replay';

const practice = replayCodec(blindsideSession.rules, true);

test('playing a kicker loses a held effect while clearing the selection leaves the run untouched', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/?game=balatro');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Play Small Blind ↗').click();
  const hand = page.locator('.hand-cards');
  await expect(page.locator('.playmat')).toBeInViewport({ ratio: 1 });
  expect(await hand.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const normal = await page.evaluate((key) => localStorage.getItem(key), blindsideSession.key);
  const setup = {
    jokers: ['locket'],
    deck: [
      ...[2, 3, 4, 5, 6].map((rank) => ({ rank, suit: 'hearts' })),
      { rank: 2, suit: 'spades' },
      { rank: 13, suit: 'clubs' },
      { rank: 9, suit: 'diamonds' },
    ],
  };
  const open = async (seed: string, blind: number) => {
    await button('Practice lab').click();
    await page.getByLabel('Scenario seed').fill(seed);
    await page.getByLabel('Scenario setup').fill(JSON.stringify({ ...setup, blind }));
    await page.getByRole('button', { name: /^Start practice scenario/ }).click();
    await expect(page.locator('.playing-card[aria-pressed=true]')).toHaveCount(0);
  };
  await open('HAND-PREVIEW-1', 0);
  const saved = () => page.evaluate((key) => localStorage.getItem(key)!, practice.key);
  const before = await saved();
  const play = page.getByRole('button', { name: /^Play hand/ });
  const king = button('K of clubs');
  await button('2 of hearts').click();
  await button('2 of spades').press('Enter');
  await expect(king).toHaveAccessibleDescription(/staying in hand/);
  await expect(play).toHaveAccessibleDescription(/Pair, 98 points.*102 to go/);
  await king.click();
  await expect(king).toHaveAccessibleDescription(/without its own card score/);
  await expect(play).toHaveAccessibleDescription(/Pair, 28 points.*172 to go/);
  await expect(page.getByTestId('round-score')).toHaveText('0 / 200');
  await expect(button('Discard')).toHaveAccessibleDescription('Draws 0');
  await page
    .locator('.playmat')
    .screenshot({ path: info.outputPath('extra-card.png'), animations: 'disabled' });
  await page.getByRole('button', { name: /^Clear selection/ }).press('Enter');
  await expect(play).toBeDisabled();
  await expect(page.locator('.playing-card[aria-pressed=true]')).toHaveCount(0);
  expect(await saved()).toBe(before);

  // The same card IDs appear in another practice scenario. A prior choice must not leak.
  await king.click();
  await open('EDGE-6', 2);
  await button('2 of hearts').click();
  await expect(play).toBeDisabled();
  await expect(play).toHaveAccessibleDescription(/The Five.*Pick 4 more/);
  for (const rank of [3, 4]) await button(rank + ' of hearts').click();
  await expect(button('Discard')).toHaveAccessibleDescription('Draws 0');
  await button('6 of hearts').click();
  await expect(button('Discard')).toHaveAccessibleDescription('Ends run');
  await king.click();
  await expect(play).toHaveAccessibleDescription(/Too few cards · run ends.*385 short/);
  await king.click();
  await button('5 of hearts').click();
  await expect(play).toHaveAccessibleDescription(
    /Straight Flush, 1,560 points.*Clears blind.*1,160 over/,
  );
  await play.click();
  const played = practice.decode(await saved());
  expect(played.state.lastScore?.total).toBe(1560);
  expect(played.state.phase).toBe('shop');
  expect(played.replay.commands).toHaveLength(1);
  expect(await page.evaluate((key) => localStorage.getItem(key), blindsideSession.key)).toBe(
    normal,
  );
});

test('The Lock warns before spending the last hand without changing which plays are legal', async ({
  page,
}, info) => {
  let start = practice.create('EDGE-4', {
    blind: 2,
    deck: [2, 2, 3, 4, 5, 6, 9, 13].map((rank) => ({ rank, suit: 'hearts' })),
  });
  for (const rank of [3, 4, 5]) {
    const card = start.state.deck.find((c) => c.rank === rank)!;
    const result = practice.act(start, { type: 'play', cards: [card.id] });
    expect(result.error).toBeUndefined();
    start = result.session;
  }
  expect(start.state.firstHandType).toBe('high');
  expect(start.state.handsLeft).toBe(1);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/?game=balatro');
  await page.getByRole('button', { name: 'Practice lab', exact: true }).click();
  await page.getByLabel('Import practice replay', { exact: true }).setInputFiles({
    name: 'last-hand.json',
    mimeType: 'application/json',
    buffer: Buffer.from(practice.encode(start)),
  });
  const cards = page.getByRole('button', { name: '2 of hearts', exact: true });
  await cards.first().click();
  const play = page.getByRole('button', { name: /^Play hand/ });
  await expect(play).toHaveAccessibleDescription(/Last hand · run ends.*366 short/);
  await cards.last().click();
  await expect(play).toBeEnabled();
  await expect(play).toHaveAccessibleDescription(/Run ends · 0 points.*Only High Card scores/);
  await page
    .locator('.playmat')
    .screenshot({ path: info.outputPath('lock-warning.png'), animations: 'disabled' });
  for (const name of ['6 of hearts', '9 of hearts', 'K of hearts']) {
    await page.getByRole('button', { name, exact: true }).click();
  }
  await expect(
    page.getByRole('button', { name: 'Discard', exact: true }),
  ).toHaveAccessibleDescription('Ends run');
  expect(await page.evaluate((key) => localStorage.getItem(key), practice.key)).toBe(
    practice.encode(start),
  );
  await play.click();
  const result = practice.decode(
    await page.evaluate((key) => localStorage.getItem(key)!, practice.key),
  );
  expect(result.state).toMatchObject({
    phase: 'lost',
    handsLeft: 0,
    roundScore: 27,
    lastScore: { blocked: true, total: 0 },
  });
});

test('illustrated scoring follows recorded card, chip, multiplier and cash effects without changing the replay', async ({
  page,
}, info) => {
  await page.addInitScript(() => localStorage.setItem('card-workshop.playback-speed', '1000'));
  await page.goto('/?game=balatro');
  const normal = await page.evaluate((key) => localStorage.getItem(key), blindsideSession.key);
  await page.getByRole('button', { name: 'Practice lab', exact: true }).click();
  await page.getByLabel('Scenario seed').fill('SCORE-FEEDBACK-1');
  await page.getByLabel('Scenario setup').fill(
    JSON.stringify({
      ante: 3,
      cash: 30,
      jokers: ['granite', 'spark', 'bankroll', 'toll'],
      deck: [2, 3, 4, 5, 6, 7, 8, 9].map((rank) => ({ rank, suit: 'hearts' })),
    }),
  );
  await page.getByRole('button', { name: /^Start practice scenario/ }).click();
  for (let index = 0; index < 5; index++)
    await page.locator('.hand-cards .playing-card').nth(index).click();
  await page.getByRole('button', { name: /^Play hand/ }).click();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const saved = await page.evaluate((key) => localStorage.getItem(key), practice.key);
  const score = practice.decode(saved!).state.lastScore!;
  const stage = page.getByRole('region', { name: 'Scoring resolution' });
  for (let index = 0; index < score.steps.length; index++) {
    const step = score.steps[index];
    await page.getByLabel('Resolution event').fill(String(index));
    await expect(stage.locator('.score-source h3')).toHaveText(step.source);
    await expect(stage.locator('.score-source p')).toHaveText(step.detail);
    for (const kind of ['chips', 'mult', 'cash'] as const) {
      const tile = stage.locator(`.score-${kind}`);
      await expect(tile.locator('strong')).toHaveText(`${kind === 'cash' ? '$' : ''}${step[kind]}`);
      await expect(tile.locator('small')).toHaveText(
        step[kind] !== (score.steps[index - 1]?.[kind] ?? 0) ? 'Updated' : 'Unchanged',
      );
    }
    if (index === 1) {
      await expect(stage.locator('.scoring-cards li')).toHaveCount(5);
      await expect(stage.locator('[aria-current="true"] [data-art-rank]')).toHaveAttribute(
        'data-art-rank',
        '8',
      );
      await stage.screenshot({ path: info.outputPath('score-card.png'), animations: 'disabled' });
    }
    if (index === score.steps.length - 1)
      await stage.screenshot({ path: info.outputPath('score-cash.png'), animations: 'disabled' });
  }
  // Seeking backwards compares chronological score steps, not the last viewed values.
  const spark = score.steps.findIndex((step) => step.source === 'Spark');
  await page.getByLabel('Resolution event').fill(String(spark));
  const activeJoker = stage.locator('.scoring-jokers [aria-current="true"]');
  await expect(activeJoker).toHaveText('Spark');
  await expect(activeJoker.locator('svg')).toHaveCount(1);
  await expect(stage.locator('.score-mult small')).toHaveText('Updated');
  await expect(stage.locator('.score-chips small')).toHaveText('Unchanged');
  await page.getByLabel('Resolution speed').selectOption('100');
  await page.waitForTimeout(1100);
  await expect(page.getByLabel('Resolution event')).toHaveValue(String(spark));
  await stage.screenshot({ path: info.outputPath('score-desktop.png'), animations: 'disabled' });
  await page.screenshot({
    path: info.outputPath('desktop.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const name of [
    'Sound on',
    'Practice lab',
    'Return to normal run',
    'Export',
    'Import',
    '+ New run',
  ]) {
    await page.getByRole('button', { name, exact: true }).click({ trial: true });
  }
  await expect(stage.locator('.is-updated strong')).toHaveCSS('animation-name', 'none');
  await expect(activeJoker).toHaveCSS('animation-name', 'none');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Next event', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(stage.locator('.score-source h3')).toHaveText('Nest Egg');
  await page.getByRole('button', { name: 'Previous event', exact: true }).click();
  await expect(stage.locator('.score-source h3')).toHaveText('Spark');
  await stage.screenshot({ path: info.outputPath('score-phone.png'), animations: 'disabled' });
  await page.screenshot({
    path: info.outputPath('phone.png'),
    fullPage: true,
    animations: 'disabled',
  });
  expect(await page.evaluate((key) => localStorage.getItem(key), practice.key)).toBe(saved);
  expect(await page.evaluate((key) => localStorage.getItem(key), blindsideSession.key)).toBe(
    normal,
  );
  await page.getByRole('button', { name: 'Skip to result', exact: true }).click();
  await expect(stage).toHaveClass(/is-finished/);
  await expect(stage).toContainText('Blind cleared · Flush · +2,240 points');
  await page.locator('.owned-joker').nth(1).getByRole('button', { name: /^Sell/ }).click();
  await expect(page.locator('.owned-joker')).toHaveCount(3);
  await page.getByRole('button', { name: 'Inspect last action', exact: true }).click();
  await expect(page.getByLabel('Resolution event')).toHaveValue('0');
  await page.getByLabel('Resolution event').fill(String(spark));
  await expect(activeJoker).toHaveText('Spark');
  const sold = await page.evaluate((key) => localStorage.getItem(key), practice.key);
  await page.reload();
  expect(await page.evaluate((key) => localStorage.getItem(key), practice.key)).toBe(sold);
});

test('autoplay shows the final scoring card for a full beat before returning to the table', async ({
  page,
}, info) => {
  await page.clock.install({ time: new Date('2026-12-13T00:00:00Z') });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?game=balatro');
  await page.getByRole('button', { name: /Play Small Blind/ }).click();
  await page.locator('.playing-card').first().click();
  await page.clock.pauseAt(new Date('2026-12-13T00:01:00Z'));
  await page.getByRole('button', { name: /^Play hand/ }).click();
  const stage = page.getByRole('region', { name: 'Scoring resolution' });
  await expect(stage.locator('.score-source h3')).toHaveText('High Card · level 1');
  await page.clock.runFor(600);
  await expect(stage.locator('.score-source h3')).toHaveText('2 diamonds');
  await expect(stage.locator('.score-payoff')).toHaveText('High Card · +7 points');
  await expect(page.getByRole('button', { name: 'Skip to result' })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('final-card.png'), animations: 'disabled' });
  await page.clock.runFor(599);
  await expect(stage.locator('.score-source h3')).toHaveText('2 diamonds');
  await page.clock.runFor(1);
  await expect(stage).toHaveClass(/is-finished/);
  await expect(page.getByTestId('round-score')).toHaveText('7 / 200');
});
