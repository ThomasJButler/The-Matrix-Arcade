import { test, expect, navigateToGame, startGame, type GameId } from '../../fixtures/arcade.fixture';

// map step 12: the portal's pictures hold at 1%
const STILL = { maxDiffPixelRatio: 0.01 };

// the corners and bottom edge of the game canvas, and what covers each
const coveredPoints = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const canvas = document.querySelector('.ipod-screen canvas')!;
  const r = canvas.getBoundingClientRect();
  const points: Array<[string, number, number]> = [
    ['top left', r.left + 2, r.top + 2],
    ['top right', r.right - 2, r.top + 2],
    ['bottom left', r.left + 2, r.bottom - 2],
    ['bottom middle', (r.left + r.right) / 2, r.bottom - 2],
    ['bottom right', r.right - 2, r.bottom - 2],
  ];
  return points
    .filter(([, x, y]) => document.elementFromPoint(x, y) !== canvas)
    .map(([name, x, y]) => `${name} (${Math.round(x)}, ${Math.round(y)}) shows ${document.elementFromPoint(x, y)?.className || 'nothing'}`);
});

const widths: Array<[number, number]> = [[1280, 800], [768, 1024], [375, 667]];
const shapes: GameId[] = ['snake-classic', 'neo-jump', 'matrix-frogger'];

test.describe('The whole canvas shows', () => {
  for (const [width, height] of widths) {
    for (const id of shapes) {
      test(`${id} at ${width}x${height}: nothing covers or clips the canvas`, async ({ arcadePage }) => {
        await arcadePage.setViewportSize({ width, height });
        await navigateToGame(arcadePage, id);
        await startGame(arcadePage);
        await arcadePage.waitForSelector('.ipod-dashbar');
        await arcadePage.waitForTimeout(1_500);
        expect(await coveredPoints(arcadePage)).toEqual([]);
      });
    }
  }

  // the kit frame once cost the game 120 px here, unnoticed
  test('vortex-pong at 1280x800: the canvas is at least 1020 px wide', async ({ arcadePage }) => {
    await navigateToGame(arcadePage, 'vortex-pong');
    await startGame(arcadePage);
    await arcadePage.waitForSelector('.ipod-dashbar');
    await arcadePage.waitForTimeout(1_500);
    const width = await arcadePage.evaluate(() => document.querySelector('.ipod-screen canvas')!.getBoundingClientRect().width);
    expect(width).toBeGreaterThanOrEqual(1020);
  });
});

test.describe('Portal view', () => {
  test('snake portal preview is stable', async ({ arcadePage }) => {
    await navigateToGame(arcadePage, 'snake-classic');
    await expect(arcadePage).toHaveScreenshot('portal-snake.png', STILL);
  });

  test('clickwheel navigates to next game', async ({ arcadePage }) => {
    await navigateToGame(arcadePage, 'snake-classic');
    // Clickwheel zones use clip-path which Playwright's hit-testing can't resolve,
    // so navigate via keyboard (ArrowRight triggers onNext on the toolbar)
    const wheel = arcadePage.locator('[role="toolbar"][aria-label^="Game navigation wheel"]');
    await wheel.focus();
    await arcadePage.keyboard.press('ArrowRight');
    await expect.poll(() => arcadePage.evaluate(() => document.body.dataset.portalGameId)).not.toBe('snake-classic');
    await expect(arcadePage).toHaveScreenshot('portal-after-next.png', STILL);
  });

  test('in-play dashbar + expanded frame', async ({ arcadePage }) => {
    // Captures the R82.17 width expansion + R82.18 clickwheel→dashbar morph.
    // Framer Motion's layout spring (~350ms) is rAF-driven so Playwright's
    // animations:'disabled' can't freeze it — wait for the morph to settle.
    await navigateToGame(arcadePage, 'snake-classic');
    await startGame(arcadePage);
    await arcadePage.waitForSelector('.ipod-dashbar', { timeout: 5000 });
    await arcadePage.waitForTimeout(600);
    await expect(arcadePage).toHaveScreenshot('portal-in-play.png', STILL);
  });
});

const box = async (page: import('@playwright/test').Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
const meets = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test.describe('Small screens', () => {
  for (const [width, height] of [[768, 1024], [375, 667]] as const) {
    test(`${width}x${height}: the install pop-up never sits on the dashbar`, async ({ arcadePage }) => {
      await arcadePage.setViewportSize({ width, height });
      await navigateToGame(arcadePage, 'vortex-pong');
      await startGame(arcadePage);
      await arcadePage.waitForSelector('.ipod-dashbar');
      await arcadePage.evaluate(() => {
        const e = new Event('beforeinstallprompt');
        Object.assign(e, { prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'dismissed' }) });
        window.dispatchEvent(e);
      });
      await arcadePage.waitForTimeout(2_800);
      const prompt = arcadePage.getByText('INSTALL MATRIX ARCADE');
      if (!(await prompt.isVisible())) return;
      expect(meets(await box(arcadePage, '.kit-toast'), await box(arcadePage, '.ipod-dashbar'))).toBe(false);
    });
  }

  test('375x667: the audio settings dialog fits the window', async ({ arcadePage }) => {
    await arcadePage.setViewportSize({ width: 375, height: 667 });
    await navigateToGame(arcadePage, 'vortex-pong');
    await arcadePage.locator('button[aria-label="Audio Settings"]').click();
    const dialog = await box(arcadePage, '[role="dialog"]');
    expect([dialog.y >= 0, dialog.y + dialog.height <= 667]).toEqual([true, true]);
  });

  test('375x667: the header title stays on one line, clear of the buttons', async ({ arcadePage }) => {
    await arcadePage.setViewportSize({ width: 375, height: 667 });
    await navigateToGame(arcadePage, 'vortex-pong');
    const title = await box(arcadePage, 'header h1');
    expect(title.height).toBeLessThan(40);
    for (const button of await arcadePage.locator('header').first().locator('button').all()) {
      const b = (await button.boundingBox())!;
      expect(meets(title, b), await button.getAttribute('aria-label') ?? 'Games').toBe(false);
      expect(b.x + b.width).toBeLessThanOrEqual(375);
    }
  });
});
