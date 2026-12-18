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
const shapes: GameId[] = ['snake-classic', 'neo-jump'];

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
