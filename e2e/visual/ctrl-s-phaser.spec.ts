import { test, expect } from '../fixtures/arcade.fixture';
import { STILL, nextParagraph, onScene, showParagraph } from '../support/ctrl-s';

/**
 * CTRL-S World (Phaser) — visual regression baselines.
 * Captures MenuScene, ChapterHubScene, NarrativeScene (prologue start),
 * and a mid-story checkpoint for pixel-stable comparison.
 *
 * Test mode (?test=1&seed=42) disables animated rain for determinism.
 */
test.describe('CTRL-S Phaser — visual baselines', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?test=1&seed=42');
    await page.waitForSelector('body[data-landing-ready="true"]', { timeout: 15_000 });

    const card = page.locator('[role="button"][aria-label="Play CTRL-S | The World"]');
    await card.click();
    await page.waitForFunction(
      () => document.body.dataset.portalReady === 'true' && document.body.dataset.portalGameId === 'ctrl-s-world',
      undefined,
      { timeout: 15_000 },
    );

    const wheel = page.locator('[role="toolbar"][aria-label^="Game navigation wheel"]');
    await wheel.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(
      () => document.body.dataset.portalIsPlaying === 'true',
      undefined,
      { timeout: 10_000 },
    );
  });

  test('MenuScene — ASCII title + start button', async ({ page }) => {
    test.setTimeout(30_000);
    await onScene(page, 'menu');
    await expect(page).toHaveScreenshot('ctrl-s-phaser-menu.png', STILL);
  });

  test('ChapterHubScene — mission select grid', async ({ page }) => {
    test.setTimeout(30_000);
    await onScene(page, 'menu');
    await page.keyboard.press('Enter');
    await onScene(page, 'hub');
    await expect(page).toHaveScreenshot('ctrl-s-phaser-hub.png', STILL);
  });

  test('NarrativeScene — prologue opening', async ({ page }) => {
    await onScene(page, 'menu');
    await page.keyboard.press('Enter');
    await onScene(page, 'hub');
    await page.keyboard.press('Enter');
    await showParagraph(page, 0);
    await expect(page).toHaveScreenshot('ctrl-s-phaser-prologue-start.png', STILL);
  });

  test('NarrativeScene — mid-story after advances', async ({ page }) => {
    await onScene(page, 'menu');
    await page.keyboard.press('Enter');
    await onScene(page, 'hub');
    await page.keyboard.press('Enter');
    await showParagraph(page, 0);
    await nextParagraph(page, 1);
    await nextParagraph(page, 2);
    await expect(page).toHaveScreenshot('ctrl-s-phaser-mid-story.png', STILL);
  });
});
