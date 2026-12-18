import { test, expect, navigateToGame, type GameId } from '../../fixtures/arcade.fixture';

// every frame from the click until settled: where the canvas is, and if it shows
const recordFrames = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const frames: Array<{ t: number; box: number[] | null; shown: boolean }> = [];
  const opacityThrough = (el: Element) => {
    let opacity = 1;
    for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
    return opacity;
  };
  const coverOpacity = () => {
    const cover = document.querySelector('.ipod-boot-overlay, .ipod-loading-screen');
    return cover ? opacityThrough(cover) : 0;
  };
  const start = performance.now();
  const step = () => {
    const canvas = document.querySelector('.phaser-game-container canvas');
    const r = canvas?.getBoundingClientRect();
    frames.push({
      t: Math.round(performance.now() - start),
      box: r ? [r.x, r.y, r.width, r.height] : null,
      shown: !!canvas && opacityThrough(canvas) > 0.01 && coverOpacity() < 0.99,
    });
    if (performance.now() - start < 2_000) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  (window as unknown as { __frames: typeof frames }).__frames = frames;
});

const sizes: Array<[number, number]> = [[1280, 800], [1440, 900]];
const games: GameId[] = ['metris', 'vortex-pong', 'agent-chase'];

test.describe('Pressing play', () => {
  for (const [width, height] of sizes) {
    for (const id of games) {
      test(`${id} at ${width}x${height}: the game shows only once it fills its frame`, async ({ arcadePage }) => {
        await arcadePage.setViewportSize({ width, height });
        await navigateToGame(arcadePage, id);
        await expect(arcadePage.locator('[role="button"][aria-label^="Play "]')).toHaveCount(0);
        // a player looks at the picker first, so the page is idle at the click
        await arcadePage.waitForTimeout(1_000);
        const play = (await arcadePage.locator('.clickwheel-centre').boundingBox())!;
        await recordFrames(arcadePage);
        await arcadePage.mouse.click(play.x + play.width / 2, play.y + play.height / 2);
        await expect(arcadePage.locator('.ipod-dashbar')).toBeVisible();
        await arcadePage.waitForTimeout(2_200);
        const frames = await arcadePage.evaluate(() => (window as unknown as { __frames: Array<{ t: number; box: number[] | null; shown: boolean }> }).__frames);
        const settled = frames[frames.length - 1].box!;
        const wrong = frames
          .filter((f) => f.shown && f.box!.some((v, i) => Math.abs(v - settled[i]) > 2))
          .map((f) => `${f.t} ms: ${f.box!.map(Math.round).join(' ')}`);
        expect(wrong, `settled at ${settled.map(Math.round).join(' ')}`).toEqual([]);
      });
    }
  }
});
