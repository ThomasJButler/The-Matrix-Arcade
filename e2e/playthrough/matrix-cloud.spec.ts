import { test } from '../fixtures/arcade.fixture';
import { runPlaythrough, runExitToPortal } from '../fixtures/playthrough';

test.describe('Matrix Cloud', () => {
  test('full human playthrough', async ({ gameplayPage: page }) => {
    test.setTimeout(75_000);
    await runPlaythrough(page, {
      gameId: 'matrix-cloud',
      hooks: {
        // wait for the count to show: the focus click after this is the flap
        beginPlay: async (p) => {
          await p.keyboard.press('Enter');
          await p.waitForFunction(() => ((window as unknown as { __PHASER_GAME_STATE__?: { introLeft?: number } }).__PHASER_GAME_STATE__?.introLeft ?? 0) > 0);
        },
        firstAction: async (p) => { await p.keyboard.press('Space'); await p.waitForTimeout(200); },
        scoreLoop: async (p) => { await p.keyboard.press('Space'); await p.waitForTimeout(250); },
        triggerGameOver: async (p) => {
          // Stop flapping — gravity drops the bird into the floor.
          await p.waitForTimeout(8_000);
        },
      },
    });
  });

  test('exits to portal cleanly', async ({ gameplayPage: page }) => {
    await runExitToPortal(page, 'matrix-cloud');
  });
});
