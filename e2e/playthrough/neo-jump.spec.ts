import { expect, test } from '../fixtures/arcade.fixture';
import { runPlaythrough, runExitToPortal } from '../fixtures/playthrough';
import { GAMES } from '../support/games';
import { openPortal, reachPlay } from '../support/reach-play';

test.describe('Neo Jump', () => {
  test('full human playthrough', async ({ gameplayPage: page }) => {
    test.setTimeout(60_000);
    await runPlaythrough(page, {
      gameId: 'neo-jump',
      hooks: {
        firstAction: async (p) => { await p.keyboard.press('Space'); await p.waitForTimeout(300); },
        scoreLoop: async (p) => {
          await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150);
          await p.keyboard.press('Space'); await p.waitForTimeout(300);
        },
        triggerGameOver: async (p) => {
          // Walk left off the world edge.
          for (let i = 0; i < 30; i++) {
            await p.keyboard.press('ArrowLeft');
            await p.waitForTimeout(120);
          }
          await p.waitForTimeout(4_000);
        },
      },
    });
  });

  test('exits to portal cleanly', async ({ gameplayPage: page }) => {
    await runExitToPortal(page, 'neo-jump');
  });

  test('a spring lands you where it is drawn, before and after it bounces you', async ({ page }) => {
    const game = GAMES.find((g) => g.id === 'neo-jump')!;
    await openPortal(page, game);
    await reachPlay(page, game);
    // one spring nobody has bounced on yet, kept on the window
    await page.evaluate(() => {
      const w = window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } }; spring?: unknown };
      const scene = w.__PHASER_GAME__.scene.getScene('GameScene') as { platforms: { getChildren: () => Array<{ platformType: string; originalY?: number }> } };
      w.spring = scene.platforms.getChildren().find((p) => p.platformType === 'spring' && p.originalY === undefined);
    });
    const area = () => page.evaluate(() => {
      const spring = (window as unknown as { spring: { getBounds: () => { y: number; height: number }; body: { top: number; height: number } } }).spring;
      const drawn = spring.getBounds();
      return { body: [spring.body.top, spring.body.height], drawn: [drawn.y, drawn.height] };
    });
    const before = await area();
    // the slab the art draws is 16 tall
    expect(before.body[1]).toBe(16);
    expect(before.drawn).toEqual(before.body);
    await page.evaluate(() => {
      const w = window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } }; spring: unknown };
      const scene = w.__PHASER_GAME__.scene.getScene('GameScene') as { handlePlatformCollision: (p: unknown) => void };
      scene.handlePlatformCollision(w.spring);
    });
    // the squash and its return take 200 ms
    await page.waitForTimeout(600);
    const after = await area();
    expect(after.body).toEqual(before.body);
    expect(after.drawn).toEqual(after.body);
  });
});
