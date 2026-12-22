import { expect, test } from '@playwright/test';
import { blindsideSession } from '../../src/games/balatro/application/session';

declare global {
  interface Window {
    tableAudio: { notes: number; closed: number };
  }
}

test('the deal and live scoring sound once, while inspection and restores stay silent', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-13T00:00:00Z') });
  await page.addInitScript(() => {
    // Count real scheduled voices, without replacing the device or changing its timing.
    window.tableAudio = { notes: 0, closed: 0 };
    const NativeContext = window.AudioContext;
    window.AudioContext = class extends NativeContext {
      override createOscillator() {
        const oscillator = super.createOscillator();
        const start = oscillator.start.bind(oscillator);
        oscillator.start = (when) => {
          start(when);
          window.tableAudio.notes++;
        };
        return oscillator;
      }
      override close() {
        window.tableAudio.closed++;
        return super.close();
      }
    };
  });
  const notes = () => page.evaluate(() => window.tableAudio.notes);
  const save = () => page.evaluate((key) => localStorage.getItem(key), blindsideSession.key);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.goto('/?game=balatro');
  expect(await notes()).toBe(0);
  await page.getByRole('button', { name: /Play Small Blind/ }).click();
  const dealt = await notes();
  expect(dealt).toBeGreaterThan(0);
  await page.locator('.playing-card').first().click();
  const selected = await notes();
  expect(selected).toBeGreaterThan(dealt);
  await page.clock.pauseAt(new Date('2026-12-13T00:01:00Z'));
  await page.getByRole('button', { name: /^Play hand/ }).click();
  await expect.poll(notes).toBeGreaterThan(selected);
  const initial = await notes();
  await button('Pause').click();
  await page.clock.runFor(1000);
  expect(await notes()).toBe(initial);
  await button('Play').click();
  expect(await notes()).toBe(initial);
  await page.clock.runFor(600);
  await expect.poll(notes).toBeGreaterThan(initial);
  const final = await notes();
  const played = await save();
  await button('Skip to result').click();
  await button('Inspect last action').click();
  await button('Play').click();
  await page.clock.runFor(600);
  await button('Skip to result').click();
  expect(await notes()).toBe(final);
  await button('Sound on').click();
  expect(await page.evaluate(() => window.tableAudio.closed)).toBe(1);
  await page.locator('.playing-card').first().click();
  expect(await notes()).toBe(final);
  expect(await save()).toBe(played);
  await page.clock.resume();
  await page.reload();
  await expect(button('Sound off')).toHaveAttribute('aria-pressed', 'false');
  expect(await notes()).toBe(0);
  await button('Sound off').click();
  await expect.poll(notes).toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByTestId('round-score')).toHaveText('7 / 200');
  expect(await notes()).toBe(0);
  expect(await save()).toBe(played);
});

test('a blocked audio device and reduced motion still allow a complete hand', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'AudioContext', {
      value: class {
        constructor() {
          throw new Error('Device unavailable');
        }
      },
    });
  });
  await page.goto('/?game=balatro');
  await page.getByRole('button', { name: /Play Small Blind/ }).click();
  await expect(page.locator('.card-column').first()).toHaveCSS('animation-name', 'none');
  await page.locator('.playing-card').first().click();
  await page.getByRole('button', { name: /^Play hand/ }).click();
  await expect(page.getByTestId('round-score')).toHaveText('7 / 200');
  expect(errors).toEqual([]);
});
