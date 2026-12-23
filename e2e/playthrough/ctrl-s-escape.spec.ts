import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/arcade.fixture';
import { GAMES } from '../support/games';
import { openPortal, reachPlay } from '../support/reach-play';

type PhaserWindow = { __PHASER_GAME__: { scene: {
  isActive: (key: string) => boolean;
  getScene: (key: string) => { settled?: boolean; terminalState?: { phase: string; input: string }; scene: { start: (key: string, data: object) => void; pause: () => void; launch: (key: string, data: object) => void } };
} } };

const ctrlS = GAMES.find((game) => game.id === 'ctrl-s-world')!;

const waitForScene = (page: Page, key: string) => page.waitForFunction(
  (k) => (window as unknown as PhaserWindow).__PHASER_GAME__.scene.isActive(k),
  key,
);

const isActive = (page: Page, key: string) => page.evaluate(
  (k) => (window as unknown as PhaserWindow).__PHASER_GAME__.scene.isActive(k),
  key,
);

const isPlaying = (page: Page) => page.evaluate(() => document.body.dataset.portalIsPlaying === 'true');

// opened as the story opens it: story pauses, puzzle launches
const openPuzzle = async (page: Page) => {
  await page.evaluate(() => {
    const story = (window as unknown as PhaserWindow).__PHASER_GAME__.scene.getScene('CtrlSNarrativeScene');
    story.scene.pause();
    story.scene.launch('CtrlSPuzzleScene', { puzzleId: 'ch1_bunker_code', chapterIndex: 1, paragraphIndex: 22 });
  });
  await waitForScene(page, 'CtrlSPuzzleScene');
};

const openInventory = async (page: Page) => {
  await page.keyboard.press('i');
  await waitForScene(page, 'CtrlSInventoryScene');
};

const focusOn = {
  game: (page: Page) => page.locator('[data-phaser-game="true"]').focus(),
  controls: (page: Page) => page.locator('[role="toolbar"][aria-label="In-game controls"]').focus(),
};

test.describe('ESC in CTRL-S World', () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(60_000);
    await openPortal(page, ctrlS);
    await reachPlay(page, ctrlS);
  });

  for (const where of ['game', 'controls'] as const) {
    test(`closes a puzzle and keeps the story open, with the ${where} focused`, async ({ page }) => {
      await openPuzzle(page);
      await focusOn[where](page);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      expect(await isPlaying(page)).toBe(true);
      await waitForScene(page, 'CtrlSNarrativeScene');
      await page.keyboard.press('Escape');
      await expect.poll(() => isPlaying(page)).toBe(false);
    });
  }

  for (const [what, open] of [['a puzzle', openPuzzle], ['the inventory', openInventory]] as const) {
    test(`still exits the next game after leaving one with ${what} open`, async ({ page }) => {
      await open(page);
      await page.locator('[aria-label="Exit game"]').click();
      await expect.poll(() => isPlaying(page)).toBe(false);
      await reachPlay(page, ctrlS);
      await openInventory(page);
      await page.keyboard.press('Escape');
      await waitForScene(page, 'CtrlSNarrativeScene');
      await page.keyboard.press('Escape');
      await expect.poll(() => isPlaying(page)).toBe(false);
    });
  }

  test('is only for the puzzle while its result shows', async ({ page }) => {
    await openPuzzle(page);
    await page.keyboard.press('2');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => (window as unknown as PhaserWindow).__PHASER_GAME__.scene.getScene('CtrlSPuzzleScene').settled)).toBe(true);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'CtrlSNarrativeScene');
    expect(await isPlaying(page)).toBe(true);
  });

  test('closes the inventory and keeps the story open', async ({ page }) => {
    await openInventory(page);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    expect(await isPlaying(page)).toBe(true);
    await waitForScene(page, 'CtrlSNarrativeScene');
  });

  test('clears the typed command at the terminal and keeps the story open', async ({ page }) => {
    await page.evaluate(() => {
      const story = (window as unknown as PhaserWindow).__PHASER_GAME__.scene.getScene('CtrlSNarrativeScene');
      story.scene.start('CtrlSNarrativeScene', { chapterIndex: 5, startFromParagraph: 25 });
    });
    const terminal = () => page.evaluate(() => {
      const state = (window as unknown as PhaserWindow).__PHASER_GAME__.scene.getScene('CtrlSNarrativeScene').terminalState;
      return state ? { phase: state.phase, input: state.input } : null;
    });
    await expect.poll(async () => {
      await page.keyboard.press('Space');
      return (await terminal())?.phase;
    }, { timeout: 30_000, intervals: [1_000] }).toBe('awaiting');
    await page.keyboard.type('sa');
    expect((await terminal())?.input.toLowerCase()).toBe('sa');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    expect(await isPlaying(page)).toBe(true);
    expect((await terminal())?.input).toBe('');
    await page.keyboard.press('Escape');
    await expect.poll(() => isPlaying(page)).toBe(false);
  });

  test('leaves a puzzle alone while the instructions are open over it', async ({ page }) => {
    await openPuzzle(page);
    await page.locator('[aria-label^="Show game instructions"]').click();
    await expect(page.locator('[aria-modal="true"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);
    expect(await isActive(page, 'CtrlSPuzzleScene')).toBe(true);
    expect(await isPlaying(page)).toBe(true);
  });

  test('held down, i closes the inventory and leaves it closed', async ({ page }) => {
    await openInventory(page);
    await page.keyboard.down('i');
    await waitForScene(page, 'CtrlSNarrativeScene');
    // a second down with no up is a repeat, as a held key sends
    await page.keyboard.down('i');
    await page.waitForTimeout(500);
    expect(await isActive(page, 'CtrlSInventoryScene')).toBe(false);
    await page.keyboard.up('i');
    await openInventory(page);
  });

  test('held down closes only the puzzle', async ({ page }) => {
    await openPuzzle(page);
    await page.keyboard.down('Escape');
    await waitForScene(page, 'CtrlSNarrativeScene');
    await page.waitForTimeout(200);
    // a second down with no up is a repeat, as a held key sends
    await page.keyboard.down('Escape');
    await page.waitForTimeout(300);
    expect(await isPlaying(page)).toBe(true);
    await waitForScene(page, 'CtrlSNarrativeScene');
    await page.keyboard.up('Escape');
  });
});

test('the pause button throws nothing after an earlier game was exited', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openPortal(page, ctrlS);
  await reachPlay(page, ctrlS);
  await page.locator('[aria-label="Exit game"]').click();
  await expect.poll(() => isPlaying(page)).toBe(false);
  await reachPlay(page, ctrlS);
  await page.locator('[aria-label="Pause game"]').click();
  await expect(page.locator('[aria-label="Resume game"]')).toBeVisible();
  expect(errors).toEqual([]);
});
