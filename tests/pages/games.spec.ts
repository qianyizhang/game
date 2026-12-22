import { expect, test } from '@playwright/test';

test('the published build loads every game and keeps replay navigation inside the site', async ({
  page,
  baseURL,
}) => {
  const picker = page.getByLabel('Choose game');
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Game library' })).toBeVisible();
  await page.getByRole('link', { name: 'Play Blindside', exact: true }).click();
  await expect(page).toHaveURL(`${baseURL}?game=balatro`);
  await page.getByRole('button', { name: 'Play Small Blind' }).click();
  await expect(page.locator('.playing-card')).toHaveCount(8);
  await page.reload();
  await expect(page.locator('.playing-card')).toHaveCount(8);
  await page.goto('?game=balatro&review=policy');
  await page.getByRole('link', { name: 'Return to game' }).click();
  await expect(page).toHaveURL(`${baseURL}?game=balatro`);
  await expect(page.locator('.playing-card')).toHaveCount(8);

  await picker.selectOption('spire');
  await expect(page.getByRole('heading', { name: 'The Ironclad' })).toBeVisible();
  await picker.selectOption('battlegrounds');
  await expect(page.getByRole('heading', { name: 'Who will lead your warband?' })).toBeVisible();
  await picker.selectOption('diablo2');
  await expect(page.getByRole('button', { name: /Barbarian Rook/ })).toBeVisible();
  await picker.selectOption('cartographer');
  await expect(page.getByRole('button', { name: 'New expedition', exact: true })).toBeVisible();
  await picker.selectOption('night-passage');
  await page.getByRole('button', { name: 'Begin passage', exact: true }).click();
  const arena = page.getByLabel('Night Passage combat arena', { exact: true });
  await expect(arena).toHaveAttribute('data-tick', /^[1-9]\d*$/);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Passage paused' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export chronicle', exact: true }).click();
  const file = await (await download).path();
  await page.getByRole('button', { name: 'Watch replay', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Night Passage · Replay' })).toBeVisible();
  await page.getByLabel('Open replay to watch').setInputFiles(file);
  await page.getByRole('button', { name: 'Play replay', exact: true }).click();
  await expect(page.getByText(/^Replay complete/)).toBeVisible();
  // The live HUD can lag the pause. Compare against the end of the exported recording.
  const tick = await page.getByRole('slider', { name: 'Replay position' }).inputValue();
  expect(Number(tick)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Back to game', exact: true }).click();
  await expect(page).toHaveURL(`${baseURL}?game=night-passage`);
  await expect(page.getByRole('heading', { name: 'Passage paused' })).toBeVisible();
  await expect(arena).toHaveAttribute('data-tick', tick);
});
