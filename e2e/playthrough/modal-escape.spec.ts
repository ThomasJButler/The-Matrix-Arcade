import type { Page } from '@playwright/test';
import { test, expect, startGame } from '../fixtures/arcade.fixture';
import { GAMES } from '../support/games';
import { openPortal } from '../support/reach-play';

const isPlaying = (page: Page) => page.evaluate(() => document.body.dataset.portalIsPlaying === 'true');
const windows = (page: Page) => page.locator('[aria-modal="true"]');

const openInstructions = async (page: Page) => {
  await page.locator('[aria-label^="Show game instructions"]').click();
  await expect(windows(page)).toHaveCount(1);
};

for (const game of GAMES) {
  test(`ESC closes the instructions and ${game.title} carries on`, async ({ page }) => {
    await openPortal(page, game);
    await startGame(page);
    await page.waitForTimeout(1_500);
    await openInstructions(page);
    await page.keyboard.press('Escape');
    await expect(windows(page)).toHaveCount(0);
    expect(await isPlaying(page)).toBe(true);
    // focus on nothing, so the page's own ESC handler is the one tried
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Escape');
    await expect.poll(() => isPlaying(page)).toBe(false);
  });
}

for (const name of ['Audio Settings', 'Save Data Manager', 'High Scores', 'About']) {
  test(`ESC closes ${name} and the game carries on`, async ({ page }) => {
    await openPortal(page, GAMES[1]);
    await startGame(page);
    await page.waitForTimeout(1_500);
    await page.getByRole('button', { name, exact: true }).click();
    await expect(windows(page)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(windows(page)).toHaveCount(0);
    expect(await isPlaying(page)).toBe(true);
  });
}

for (const game of GAMES.slice(0, 2)) {
  test(`ESC closes a window in ${game.title} with the in-game controls focused`, async ({ page }) => {
    await openPortal(page, game);
    await startGame(page);
    await page.waitForTimeout(1_500);
    await page.getByRole('button', { name: 'Save Data Manager', exact: true }).click();
    await expect(windows(page)).toHaveCount(1);
    await page.getByRole('toolbar', { name: 'In-game controls' }).focus();
    await page.keyboard.press('Escape');
    await expect(windows(page)).toHaveCount(0);
    expect(await isPlaying(page)).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(() => isPlaying(page)).toBe(false);
  });
}

test('held down, ESC closes only the window', async ({ page }) => {
  await openPortal(page, GAMES[1]);
  await startGame(page);
  await page.waitForTimeout(1_500);
  await openInstructions(page);
  await page.keyboard.down('Escape');
  await expect(windows(page)).toHaveCount(0);
  // a second down with no up is a repeat, as a held key sends
  await page.keyboard.down('Escape');
  await page.waitForTimeout(300);
  expect(await isPlaying(page)).toBe(true);
  await page.keyboard.up('Escape');
  await page.keyboard.press('Escape');
  await expect.poll(() => isPlaying(page)).toBe(false);
});
