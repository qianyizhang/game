import { expect, test } from '@playwright/test';
import { blindsideSession } from '../../src/games/balatro/application/session';

test('illustrated guide explains all games and returns to the saved run', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?game=balatro');
  await page.getByRole('button', { name: 'Play Small Blind' }).click();
  await expect(page.locator('.playing-card')).toHaveCount(8);
  const before = await page.evaluate((key) => localStorage.getItem(key), blindsideSession.key);
  await page.getByRole('link', { name: 'Explore all games' }).click();
  await expect(page).toHaveTitle('Game library · Card Workshop');
  await expect(page.getByRole('article')).toHaveCount(6);
  await expect(page.locator('.game-guide-plate svg')).toHaveCount(6);
  const names = [
    'Blindside',
    'Slay the Spire',
    'Last Hearth',
    'Emberwake',
    'Dungeon Cartographer',
    'Night Passage',
  ];
  const ids = ['balatro', 'spire', 'battlegrounds', 'diablo2', 'cartographer', 'night-passage'];
  for (let i = 0; i < names.length; i++) {
    const entry = page.getByRole('article', { name: names[i], exact: true });
    const instructions = entry.getByText('How to play', { exact: true });
    await expect(entry.getByRole('link', { name: `Play ${names[i]}`, exact: true })).toBeVisible();
    await instructions.click();
    const dialog = page.getByRole('dialog', { name: names[i], exact: true });
    await expect(dialog.getByRole('heading', { name: 'Your first moves' })).toBeVisible();
    await expect(dialog.getByRole('listitem')).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(instructions).toBeFocused();
    await expect(
      entry.getByRole('link', { name: `Play ${names[i]}`, exact: true }),
    ).toHaveAttribute('href', `?game=${ids[i]}`);
  }
  await page.screenshot({ path: info.outputPath('guide-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('heading', { name: 'Night Passage', exact: true }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('heading', { name: 'Night Passage', exact: true })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: info.outputPath('guide-phone.png'), fullPage: true });
  await page.getByRole('link', { name: 'Return to Blindside' }).click();
  await expect(page.locator('.playing-card')).toHaveCount(8);
  expect(await page.evaluate((key) => localStorage.getItem(key), blindsideSession.key)).toBe(
    before,
  );
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('link', { name: 'Explore all games' }).click();
  await page.getByRole('link', { name: 'Play Slay the Spire', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Choose game' })).toHaveValue('spire');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('link', { name: 'Explore all games' }).click();
  await expect(page.getByRole('link', { name: 'Return to Slay the Spire' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('glossary translates chat terms, finds abbreviations and teaches Block on phone', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?guide=games');
  await page.getByRole('article', { name: 'Slay the Spire' }).getByText('How to play').click();
  await page.getByRole('link', { name: 'Terms for Slay the Spire' }).click();
  await expect(page.getByRole('combobox', { name: 'Glossary topic' })).toHaveValue('spire');
  const search = page.getByRole('searchbox', { name: 'Search terms and abbreviations' });
  await search.fill('A0');
  await expect(
    page.getByRole('heading', { name: 'Ascension · A0 / A2 / A5', exact: true }),
  ).toBeVisible();
  await search.fill('reserved');
  await expect(page.getByRole('heading', { name: 'No matching terms' })).toBeVisible();
  await page.getByRole('button', { name: 'Search all topics' }).click();
  await expect(
    page.getByRole('heading', { name: 'Reserved evaluation', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(search).toHaveValue('reserved');
  await expect(
    page.getByRole('heading', { name: 'Reserved evaluation', exact: true }),
  ).toBeVisible();
  for (const [lookup, title] of [
    ['boss-relic choice', 'Relic / boss relic'],
    ['Tempo', 'Tempo / Economy / Composition'],
    ['work unit', 'Work unit'],
    ['Holm', 'Multiple-comparison correction'],
    ['four audits', 'Four audits / unavailable'],
  ]) {
    await search.fill(lookup);
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(search).toHaveValue('');
  await page.getByText('Examples from a workshop discussion', { exact: true }).click();
  await page.getByRole('link', { name: 'Spheric Guardian', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Spheric Guardian', exact: true })).toBeFocused();
  await expect(page.getByRole('article', { name: 'Spheric Guardian', exact: true })).toContainText(
    'carries its Block between turns',
  );
  await page.getByRole('link', { name: 'Link to Spheric Guardian', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Spheric Guardian', exact: true }),
  ).toBeInViewport();
  await page.getByRole('link', { name: 'Block ↗', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Return to Slay the Spire' })).toHaveAttribute(
    'href',
    '?game=spire',
  );
  const block = page.getByRole('article', { name: 'Block', exact: true });
  await expect(block.getByText('4 HP lost', { exact: true })).toBeVisible();
  await block.getByRole('slider', { name: 'Incoming damage', exact: true }).press('ArrowRight');
  await expect(block.getByText('5 HP lost', { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('glossary-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await block.getByRole('slider', { name: 'Your Block', exact: true }).press('ArrowRight');
  await expect(block.getByText('4 HP lost', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await block.screenshot({ path: info.outputPath('block-example-phone.png') });
  await page.screenshot({ path: info.outputPath('glossary-phone.png'), fullPage: true });
  await page.goto('/?guide=glossary');
  await page.getByRole('combobox', { name: 'Glossary topic' }).selectOption('ai');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page
    .getByRole('article', { name: 'Policy', exact: true })
    .screenshot({ path: info.outputPath('policy-diagram-phone.png') });
  await page
    .getByRole('article', { name: 'Benchmark', exact: true })
    .screenshot({ path: info.outputPath('matrix-diagram-phone.png') });
  await page.screenshot({ path: info.outputPath('glossary-ai-phone.png'), fullPage: true });
  await page.getByRole('combobox', { name: 'Glossary topic' }).selectOption('all');
  await search.fill('no such game term');
  await expect(page.getByRole('heading', { name: 'No matching terms' })).toBeVisible();
  await expect(page.locator('.glossary-term')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('game aliases agree across play, policy review, guides and saved navigation', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('card-workshop.active-game'))
      localStorage.setItem('card-workshop.active-game', 'spire');
  });
  for (const [alias, id, name] of [
    ['blindside', 'balatro', 'Blindside'],
    ['hearth', 'battlegrounds', 'Last Hearth'],
    ['emberwake', 'diablo2', 'Emberwake'],
  ]) {
    await page.goto(`/?game=${alias}`);
    await expect(page.getByRole('combobox', { name: 'Choose game' })).toHaveValue(id);
    await expect(page).toHaveTitle(`${name} · Card Workshop`);
    await page.goto(`/?guide=games&game=${alias}`);
    await expect(
      page.getByRole('link', { name: new RegExp(`Return to ${name}$`) }),
    ).toHaveAttribute('href', `?game=${id}`);
    await page.goto(`/?guide=glossary&game=${alias}&group=${alias}`);
    await expect(page.getByRole('combobox', { name: 'Glossary topic' })).toHaveValue(id);
    await expect(
      page.getByRole('link', { name: `Return to ${name}`, exact: true }),
    ).toHaveAttribute('href', `?game=${id}`);
    await page.goto(`/?review=policy&game=${alias}`);
    await expect(
      page.getByRole('heading', { name: `${name} policy review`, exact: true }),
    ).toBeVisible();
  }
  await page.goto('/?game=unknown');
  await expect(page.getByRole('combobox', { name: 'Choose game' })).toHaveValue('spire');
  for (const id of ['night-passage', 'cartographer', 'balatro']) {
    await page.getByRole('combobox', { name: 'Choose game' }).selectOption(id);
    await expect(page).toHaveURL(new RegExp(`game=${id}`));
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Choose game' })).toHaveValue(id);
  }
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Game library' })).toBeVisible();
});

test('an explicit game alias works when local storage is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new Error('Storage unavailable');
    };
  });
  await page.goto('/?game=emberwake');
  await expect(page.getByRole('combobox', { name: 'Choose game' })).toHaveValue('diablo2');
  await expect(page.getByRole('button', { name: 'Begin journey', exact: true })).toBeVisible();
});

test('library keeps every game in reach and opening instructions leaves the grid in place', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    localStorage.setItem('card-workshop.active-game', 'spire');
    localStorage.setItem('card-workshop.screen', 'challenges');
  });
  await page.goto('/');
  const games = page.getByRole('article');
  await expect(games).toHaveCount(6);
  for (const play of await page.getByRole('link', { name: /^Play / }).all())
    await expect(play).toBeInViewport({ ratio: 1 });
  const last = games.last();
  const position = await last.boundingBox();
  await games.first().getByRole('button', { name: 'How to play' }).press('Enter');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  expect(await last.boundingBox()).toEqual(position);
  await page.getByRole('link', { name: 'Play Blindside' }).click();
  await page.getByRole('button', { name: 'Play Small Blind' }).click();
  await expect(page.getByRole('button', { name: /Play hand/ })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Collection', exact: true }).click();
  const header = page.getByRole('navigation', { name: 'Card Workshop' });
  await page.locator('.catalogue-card').last().scrollIntoViewIfNeeded();
  await expect(header).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Back to play' }).click();
  await expect(page.locator('.playing-card')).toHaveCount(8);
  await page.getByRole('link', { name: 'Card Workshop', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Game library' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to play' })).toHaveCount(0);
});

test('the six games open inside a stable laptop frame', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  for (const [game, selector] of [
    ['balatro', '.play-offer button'],
    ['spire', '.neow .event-options button'],
    ['battlegrounds', '.hero-choices > button'],
    ['diablo2', '.ew-selection .ew-primary'],
    ['cartographer', '.dc-controls'],
    ['night-passage', '.np-quay .np-primary'],
  ]) {
    await page.goto('/?game=' + game);
    await expect(page.locator(selector).last()).toBeInViewport({ ratio: 1 });
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight),
      game,
    ).toBe(true);
  }
  await page.getByRole('button', { name: 'Begin passage', exact: true }).click();
  await expect(page.getByLabel('Night Passage combat arena', { exact: true })).toBeInViewport({
    ratio: 1,
  });
  await expect(page.locator('.np-controls')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('navigation', { name: 'Card Workshop' })).toBeInViewport({
    ratio: 1,
  });
});

test('language toggle switches Card Workshop between English and Chinese without overflow', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Game library', exact: true })).toBeVisible();

  await page.getByRole('button', { name: '中文', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await expect(page).toHaveTitle('游戏库 · 卡牌工坊');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /六款卡牌、策略与动作游戏/,
  );
  await expect(page.getByRole('heading', { name: '游戏库', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: '探索全部游戏', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: '术语速查', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: '← 项目索引', exact: true })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(6);
  for (const play of await page.getByRole('link', { name: /^开始游玩 / }).all())
    await expect(play).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);

  const blindside = page.getByRole('article', { name: 'Blindside', exact: true });
  await expect(blindside).toContainText('扑克构筑 · 回合制');
  await expect(blindside).toContainText('用一手小牌，打出惊人高分。');
  await blindside.getByRole('button', { name: '玩法说明', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Blindside', exact: true });
  await expect(dialog.getByRole('heading', { name: '新手前三步', exact: true })).toBeVisible();
  await expect(dialog.getByRole('listitem')).toHaveCount(3);
  await expect(dialog).toContainText('目标');
  await expect(dialog).toContainText('操作');
  await expect(
    dialog.getByRole('link', { name: '查看 Blindside 术语 →', exact: true }),
  ).toBeVisible();
  await dialog.getByRole('button', { name: '关闭', exact: true }).click();

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.getByRole('link', { name: '术语速查', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await expect(page).toHaveTitle('术语速查 · 卡牌工坊');
  await expect(page.getByRole('heading', { name: '术语速查', exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: '术语分类' })).toBeVisible();
  await expect(page.getByText('工坊讨论语境示例', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('Visual glossary · Card Workshop');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /Play six browser card/,
  );
  await expect(page.getByRole('heading', { name: 'Visual glossary', exact: true })).toBeVisible();

  await page.goto('/?lang=zh-CN');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await expect(page.getByRole('heading', { name: '游戏库', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('Game library · Card Workshop');
  await expect(page.getByRole('heading', { name: 'Game library', exact: true })).toBeVisible();

  expect(errors).toEqual([]);
});
