import { test, expect, type Page } from '@playwright/test';
import { startGame } from '../fixtures/arcade.fixture';
import { ensurePhaserFocus } from '../fixtures/test-utils';
import { GAMES } from '../support/games';
import { openPortal, showScene } from '../support/reach-play';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface UiElement {
  scene: string;
  name: string;
  part: string;
  bounds: Rect;
  textWidth: number;
  innerWidth: number;
}

interface ArcadeGame {
  config: { width: number | string; height: number | string };
}

// rhythm hacker and ctrl-s draw their own menus
const OWN_MENU = ['rhythm-hacker', 'ctrl-s-world'];
const STILL = { maxDiffPixelRatio: 0.01 };

const canvasSize = (page: Page) => page.evaluate(() => {
  const game = (window as unknown as { __PHASER_GAME__: ArcadeGame }).__PHASER_GAME__;
  return { w: Number(game.config.width), h: Number(game.config.height) };
});

const elementsIn = (page: Page, scene: string) => page.evaluate(
  (key) => ((window as unknown as { __UI_ELEMENTS__?: UiElement[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === key),
  scene,
);

const rounded = (r: Rect): Rect => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) });

const fontLoaded = (page: Page) => page.evaluate(() => document.fonts.check('16px "Press Start 2P"'));

const GAME_OVER = { score: 1200, highScore: 5000, reason: 'OUT OF LIVES', stats: [{ label: 'Level', value: 3 }, { label: 'Time', value: '1:05' }] };

// no text wider than the part it sits on
const overflowing = (all: UiElement[]) => all.filter((e) => e.textWidth > e.innerWidth).map((e) => e.name);

const openMenu = async (page: Page, game: (typeof GAMES)[number]): Promise<void> => {
  await openPortal(page, game);
  await startGame(page);
  await ensurePhaserFocus(page);
  // the same menu settle as the playthroughs
  await page.waitForTimeout(3_000);
};

for (const game of GAMES.filter((g) => !OWN_MENU.includes(g.id))) {
  test(`${game.title} menu: START is a 200x40 primary button at 0.75h`, async ({ page }) => {
    await openMenu(page, game);
    const { w, h } = await canvasSize(page);
    const start = (await elementsIn(page, 'MenuScene')).find((e) => e.name === 'START');
    expect(start?.part).toBe('button.primary');
    expect(rounded(start!.bounds)).toEqual(rounded({ x: w / 2 - 100, y: h * 0.75 - 20, w: 200, h: 40 }));
    expect(await fontLoaded(page)).toBe(true);
    await expect(page).toHaveScreenshot(`${game.id}-menu.png`, STILL);
  });
}

for (const game of GAMES) {
  test(`${game.title} game over: the dialog fills 90x94%, RESTART and MENU 180x36`, async ({ page }) => {
    const key = game.id === 'ctrl-s-world' ? 'CtrlSGameOverScene' : 'GameOverScene';
    await openMenu(page, game);
    await showScene(page, key, GAME_OVER);
    const { w, h } = await canvasSize(page);
    const all = await elementsIn(page, key);
    const part = (name: string) => all.find((e) => e.name === name);
    expect(part('panel.dialog')?.part).toBe('panel.dialog');
    expect(rounded(part('panel.dialog')!.bounds)).toEqual(rounded({ x: w * 0.05, y: h * 0.03, w: w * 0.9, h: h * 0.94 }));
    expect(part('RESTART')?.part).toBe('button.primary');
    expect(part('MENU')?.part).toBe('button.secondary');
    expect([part('RESTART')!.bounds.w, part('RESTART')!.bounds.h, part('MENU')!.bounds.w, part('MENU')!.bounds.h]).toEqual([180, 36, 180, 36]);
    expect(Math.round(part('RESTART')!.bounds.x + 90)).toBe(Math.round(w / 2));
    expect(overflowing(all)).toEqual([]);
    expect(await fontLoaded(page)).toBe(true);
    await expect(page).toHaveScreenshot(`${game.id}-game-over.png`, STILL);
  });
}

for (const game of GAMES.filter((g) => g.id !== 'ctrl-s-world')) {
  test(`${game.title} high-score entry: the same dialog, letters on 40 px slots 52 apart`, async ({ page }) => {
    await openMenu(page, game);
    await showScene(page, 'HighScoreEntryScene', { score: 12000, level: 3, durationMs: 65_000 });
    const { w, h } = await canvasSize(page);
    const all = await elementsIn(page, 'HighScoreEntryScene');
    const dialog = all.find((e) => e.name === 'panel.dialog');
    expect(dialog?.part).toBe('panel.dialog');
    expect(rounded(dialog!.bounds)).toEqual(rounded({ x: w * 0.05, y: h * 0.03, w: w * 0.9, h: h * 0.94 }));
    const slots = all.filter((e) => e.part.startsWith('slot.'));
    expect(slots.map((e) => [e.part, Math.round(e.bounds.x + 20), e.bounds.w])).toEqual([
      ['slot.selected', Math.round(w / 2 - 52), 40],
      ['slot.normal', Math.round(w / 2), 40],
      ['slot.normal', Math.round(w / 2 + 52), 40],
    ]);
    expect(await fontLoaded(page)).toBe(true);
    await expect(page).toHaveScreenshot(`${game.id}-high-score-entry.png`, STILL);
  });
}
