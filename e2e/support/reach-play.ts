import type { Page } from '@playwright/test';
import { navigateToGame, startGame } from '../fixtures/arcade.fixture';
import { ensurePhaserFocus, waitForCountdownComplete, waitForGameReady } from '../fixtures/test-utils';
import type { GameUnderTest } from './games';

export async function openPortal(page: Page, game: GameUnderTest, query = ''): Promise<void> {
  await page.goto(`/?test=1&seed=42${query}`);
  await page.waitForSelector('body[data-landing-ready="true"]', { timeout: 15_000 });
  await navigateToGame(page, game.id);
  // perf runs lost their game to CTRL-S while the landing faded out
  await page.waitForFunction(() => document.body.dataset.landingReady === undefined);
}

// the same steps and menu settle as runPlaythrough, without its pictures
export async function reachPlay(page: Page, game: GameUnderTest): Promise<void> {
  await startGame(page);
  await ensurePhaserFocus(page);
  await page.waitForTimeout(3_000);
  await game.beginPlay(page);
  await ensurePhaserFocus(page);
  await waitForGameReady(page, game.playScene);
  await waitForCountdownComplete(page);
}

// swaps the running scene for another, such as a shared screen
export async function showScene(page: Page, key: string, data: object): Promise<void> {
  await page.evaluate(({ key, data }) => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScenes: (active: boolean) => Array<{ scene: { start: (k: string, d: object) => void } }> } } }).__PHASER_GAME__;
    game.scene.getScenes(true)[0].scene.start(key, data);
  }, { key, data });
  await page.waitForFunction((k) => document.body.dataset.gameReady === k, key);
  await page.waitForTimeout(500);
}
