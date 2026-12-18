import { test, expect } from '../fixtures/arcade.fixture';
import { getPhaserState } from '../fixtures/test-utils';

/**
 * CTRL-S World (Phaser) — E2E smoke test for the Phaser rewrite.
 * Navigates: landing → portal → menu → chapter hub → prologue paragraph.
 * Coexists with the React version's test until R80.25 cut-over.
 */
test.describe('CTRL-S World (Phaser)', () => {
  test('smoke: menu → hub → prologue first paragraphs', async ({ page }) => {
    test.setTimeout(60_000);

    await page.goto('/?test=1&seed=42');
    await page.waitForSelector('body[data-landing-ready="true"]', { timeout: 15_000 });

    const card = page.locator('[role="button"][aria-label="Play CTRL-S | The World"]');
    await card.click();
    await page.waitForFunction(
      () => document.body.dataset.portalReady === 'true' && document.body.dataset.portalGameId === 'ctrl-s-world',
      undefined,
      { timeout: 15_000 },
    );
    await expect(page).toHaveScreenshot('ctrl-s-phaser-01-portal.png');

    const wheel = page.locator('[role="toolbar"][aria-label^="Game navigation wheel"]');
    await wheel.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(
      () => document.body.dataset.portalIsPlaying === 'true',
      undefined,
      { timeout: 10_000 },
    );

    await page.waitForTimeout(2_000);
    await expect(page).toHaveScreenshot('ctrl-s-phaser-02-menu.png');

    await page.keyboard.press('Enter');
    await page.waitForTimeout(1_500);

    const hubState = await getPhaserState(page);
    expect(hubState).toBeTruthy();
    await expect(page).toHaveScreenshot('ctrl-s-phaser-03-chapter-hub.png');

    await page.keyboard.press('Enter');
    await page.waitForTimeout(3_000);

    const narrativeState = await getPhaserState(page);
    expect(narrativeState).toBeTruthy();
    await expect(page).toHaveScreenshot('ctrl-s-phaser-04-prologue.png');

    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Space');
      await page.waitForTimeout(1_000);
    }
    await expect(page).toHaveScreenshot('ctrl-s-phaser-05-after-advances.png');

    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  });

  test("a speaker's portrait shows again after the reader goes back to the hub", async ({ page }) => {
    test.setTimeout(60_000);

    await page.goto('/?test=1&seed=42');
    await page.waitForSelector('body[data-landing-ready="true"]', { timeout: 15_000 });
    await page.locator('[role="button"][aria-label="Play CTRL-S | The World"]').click();
    await page.waitForFunction(
      () => document.body.dataset.portalReady === 'true' && document.body.dataset.portalGameId === 'ctrl-s-world',
      undefined,
      { timeout: 15_000 },
    );
    await page.locator('[role="toolbar"][aria-label^="Game navigation wheel"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.body.dataset.portalIsPlaying === 'true', undefined, { timeout: 10_000 });
    await page.waitForTimeout(2_000);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1_500);

    type Scene = Record<string, unknown> & { scene: { start: (key: string, data?: object) => void } };
    type Game = { scene: { getScene: (key: string) => Scene } };
    // chapter 1 paragraph 4 is the first line a character speaks
    const openSpeaker = () => page.evaluate(() => {
      const g = (window as unknown as { __PHASER_GAME__: Game }).__PHASER_GAME__;
      g.scene.getScene('CtrlSChapterHubScene').scene.start('CtrlSNarrativeScene', { chapterIndex: 1, startFromParagraph: 4 });
    });
    const portraitShows = () => page.waitForFunction(() => {
      const g = (window as unknown as { __PHASER_GAME__: Game }).__PHASER_GAME__;
      const p = g.scene.getScene('CtrlSNarrativeScene').portraitContainer as { active?: boolean; visible?: boolean } | undefined;
      return p?.active === true && p.visible === true;
    }, undefined, { timeout: 10_000 });

    await openSpeaker();
    await portraitShows();

    await page.evaluate(() => {
      const g = (window as unknown as { __PHASER_GAME__: Game }).__PHASER_GAME__;
      g.scene.getScene('CtrlSNarrativeScene').scene.start('CtrlSChapterHubScene');
    });
    await page.waitForTimeout(1_500);
    await openSpeaker();
    await portraitShows();
    // one resume handler, or a solved puzzle would resume the story twice
    const resumeHandlers = await page.evaluate(() => {
      const g = (window as unknown as { __PHASER_GAME__: Game }).__PHASER_GAME__;
      const n = g.scene.getScene('CtrlSNarrativeScene') as unknown as { events: { listenerCount: (e: string) => number } };
      return n.events.listenerCount('resume');
    });
    expect(resumeHandlers).toBe(1);
  });
});
