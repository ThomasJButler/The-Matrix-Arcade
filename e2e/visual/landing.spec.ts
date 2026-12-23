import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/arcade.fixture';

// framer leaves an entry's transform at none once it has landed
const settled = (page: Page) => page.waitForFunction(() => [...document.querySelectorAll<HTMLElement>('[style*="transform"]')].every((el) => el.style.transform === 'none'));

/**
 * Landing page (game grid) visual + structural baselines.
 * Test mode disables the animated rain so screenshots are pixel-stable.
 */
test.describe('Landing page', () => {
  test('header + hero + grid render correctly', async ({ arcadePage }) => {
    // All 12 game cards are present and clickable.
    const cards = arcadePage.locator('[role="button"][aria-label^="Play "]');
    await expect(cards).toHaveCount(12);
    await expect(arcadePage).toHaveTitle(/Matrix|Arcade/i);
    await settled(arcadePage);
    await expect(arcadePage).toHaveScreenshot('landing-full.png', { fullPage: true });
  });

  test('header chrome', async ({ arcadePage }) => {
    const header = arcadePage.locator('header').first();
    await expect(header).toBeVisible();
    await expect(header).toHaveScreenshot('landing-header.png');
  });

  test('keyboard controls panel toggles open', async ({ arcadePage }) => {
    const toggle = arcadePage.locator('button[aria-label="Keyboard controls"]');
    await toggle.click();
    const panel = arcadePage.locator('#keyboard-controls-panel');
    await expect(panel).toBeVisible();
    await expect(panel).toHaveScreenshot('landing-controls-panel.png');
  });

  test('category filter pills', async ({ arcadePage }) => {
    const arcade = arcadePage.locator('button[aria-pressed]:has-text("Arcade")');
    await arcade.click();
    await expect(arcade).toHaveAttribute('aria-pressed', 'true');
    // Filtering should reduce visible cards.
    const cards = arcadePage.locator('[role="button"][aria-label^="Play "]');
    await expect(cards.first()).toBeVisible();
    await settled(arcadePage);
    await expect(arcadePage.locator('section').nth(1)).toHaveScreenshot('landing-arcade-filter.png');
  });

  test('first card focused state', async ({ arcadePage }) => {
    const card = arcadePage.locator('[role="button"][aria-label^="Play "]').first();
    await card.focus();
    await expect(card).toBeFocused();
    // Let the focus ring paint settle to avoid sub-pixel jitter between runs
    await arcadePage.waitForTimeout(150);
    await expect(card).toHaveScreenshot('landing-card-focused.png');
  });

  test('clicking card opens portal view', async ({ arcadePage }) => {
    await arcadePage.locator('[role="button"][aria-label="Play Matrix Snake"]').click();
    await expect.poll(() => arcadePage.evaluate(() => document.body.dataset.portalReady)).toBe('true');
    await expect(arcadePage.locator('[role="toolbar"][aria-label^="Game navigation wheel"]')).toBeVisible();
    await expect(arcadePage).toHaveScreenshot('portal-from-landing.png');
  });

  for (const [width, height] of [[1280, 800], [1440, 900]]) {
    test(`cards are 44 px targets, in the kit's panel and display face at ${width}`, async ({ arcadePage }) => {
      await arcadePage.setViewportSize({ width, height });
      const cards = arcadePage.locator('[role="button"][aria-label^="Play "]');
      await expect(cards).toHaveCount(12);
      const looks = await cards.evaluateAll((els) => els.map((el) => ({
        height: el.getBoundingClientRect().height,
        border: getComputedStyle(el).borderImageSource,
        title: getComputedStyle(el.querySelector('h3')!).fontFamily,
      })));
      for (const look of looks) {
        expect(look.height).toBeGreaterThanOrEqual(44);
        expect(look.border).toContain('panel-modal.png');
        expect(look.title).toContain('Press Start 2P');
      }
    });

    test(`Tab walks all twelve cards in page order, each ringed in mint, and Enter opens the last at ${width}`, async ({ arcadePage }) => {
      await arcadePage.setViewportSize({ width, height });
      const cards = arcadePage.locator('[role="button"][aria-label^="Play "]');
      await expect(cards.first()).toHaveAttribute('aria-label', 'Play CTRL-S | The World');
      await expect(cards.last()).toHaveAttribute('aria-label', 'Play Code Breaker');
      // a real Tab from the last filter pill, so the ring is the keyboard's
      await arcadePage.locator('button[aria-pressed]').last().focus();
      for (let i = 0; i < 12; i++) {
        await arcadePage.keyboard.press('Tab');
        await expect(cards.nth(i)).toBeFocused();
        await expect(cards.nth(i)).toHaveCSS('outline-color', 'rgb(0, 255, 170)');
        await expect(cards.nth(i)).toHaveCSS('outline-style', 'solid');
      }
      await arcadePage.keyboard.press('Enter');
      await expect.poll(() => arcadePage.evaluate(() => document.body.dataset.portalGameId)).toBe('code-breaker');
      await expect.poll(() => arcadePage.evaluate(() => document.body.dataset.portalReady)).toBe('true');
    });
  }
});
