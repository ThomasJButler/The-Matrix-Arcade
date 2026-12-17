import { test, expect, type Page } from '@playwright/test';
import { startGame } from '../fixtures/arcade.fixture';
import { ensurePhaserFocus } from '../fixtures/test-utils';
import { GAMES } from '../support/games';
import { openPortal, reachPlay, showScene } from '../support/reach-play';
import { KNOWN_FAILURES } from './known-failures';

interface Shown {
  type: string;
  texture?: { key: string };
  list?: Shown[];
}

interface ArcadeGame {
  renderer: { type: number; snapshot: (callback: (image: HTMLImageElement) => void) => void };
  textures: { exists: (key: string) => boolean };
  config: { backgroundColor: { r: number; g: number; b: number } };
  scene: { getScenes: (active: boolean) => Array<{ sys: { settings: { key: string } }; children: { list: Shown[] } }> };
}

const local = (url: string): string => decodeURI(url.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, ''));

const watchFaults = (page: Page): Set<string> => {
  const faults = new Set<string>();
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    // the browser's own line for a request the listeners below name by path
    if (/^Failed to load resource/.test(msg.text())) return;
    faults.add(`console error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => faults.add(`page error: ${err.message}`));
  page.on('requestfailed', (req) => faults.add(`request failed: ${local(req.url())}`));
  page.on('response', (res) => {
    if (res.status() >= 400) faults.add(`request failed: ${local(res.url())}`);
  });
  return faults;
};

// renderer, textures and pixels as the running game has them
const lookAtTheGame = (page: Page) => page.evaluate(async () => {
  const game = (window as unknown as { __PHASER_GAME__: ArcadeGame }).__PHASER_GAME__;
  const faults: string[] = [];
  if (game.renderer.type !== 2) faults.push(`renderer: ${game.renderer.type === 1 ? 'CANVAS' : game.renderer.type}`);
  if (!game.textures.exists('ui')) faults.push('no ui texture');

  const missing = (list: Shown[]): Shown[] =>
    list.flatMap((shown) => [...(shown.texture?.key === '__MISSING' ? [shown] : []), ...missing(shown.list ?? [])]);
  for (const scene of game.scene.getScenes(true)) {
    for (const type of new Set(missing(scene.children.list).map((shown) => shown.type))) {
      faults.push(`missing texture: ${type} in ${scene.sys.settings.key}`);
    }
  }

  const image = await new Promise<HTMLImageElement>((resolve) => game.renderer.snapshot(resolve));
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const { r, g, b } = game.config.backgroundColor;
  let drawn = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (Math.max(Math.abs(data[i] - r), Math.abs(data[i + 1] - g), Math.abs(data[i + 2] - b)) > 8) drawn++;
  }
  const drawnPercent = (100 * drawn) / (data.length / 4);
  if (drawnPercent < 1) faults.push('blank canvas');
  return { faults, drawnPercent };
});

for (const game of GAMES) {
  test(`${game.title} reaches play on WebGL with nothing wrong`, async ({ page }) => {
    test.setTimeout(60_000);
    const faults = watchFaults(page);
    await openPortal(page, game);
    await reachPlay(page, game);
    await game.play(page);

    const seen = await lookAtTheGame(page);
    for (const fault of seen.faults) faults.add(fault);
    test.info().annotations.push({ type: 'drawn', description: `${seen.drawnPercent.toFixed(1)}% of the canvas` });

    const known = KNOWN_FAILURES.filter((k) => k.game === game.id).map((k) => k.fault);
    expect([...faults].filter((f) => !known.includes(f)), 'faults not in known-failures.ts').toEqual([]);
    expect(known.filter((f) => !faults.has(f)), 'known failures that no longer happen; delete their lines').toEqual([]);
  });
}

// slices draw nothing on Canvas, so the shared screens draw rects
const drawnIn = (page: Page, key: string) => page.evaluate((k) => {
  const game = (window as unknown as { __PHASER_GAME__: ArcadeGame }).__PHASER_GAME__;
  const scene = game.scene.getScenes(true).find((s) => s.sys.settings.key === k)!;
  const types = (list: Shown[]): string[] => list.flatMap((shown) => [shown.type, ...types(shown.list ?? [])]);
  const all = types(scene.children.list);
  return { renderer: game.renderer.type, slices: all.filter((t) => t === 'NineSlice').length, rects: all.filter((t) => t === 'Rectangle').length };
}, key);

test('Matrix Invaders draws its shared screens as plain rects on Canvas', async ({ page }) => {
  test.setTimeout(60_000);
  const invaders = GAMES.find((g) => g.id === 'matrix-invaders')!;
  const faults = watchFaults(page);
  await openPortal(page, invaders, '&renderer=canvas');
  await startGame(page);
  await ensurePhaserFocus(page);
  await page.waitForTimeout(3_000);
  expect(await drawnIn(page, 'MenuScene')).toEqual({ renderer: 1, slices: 0, rects: 1 });
  await showScene(page, 'GameOverScene', { score: 1200, highScore: 5000 });
  expect(await drawnIn(page, 'GameOverScene')).toEqual({ renderer: 1, slices: 0, rects: 3 });
  await showScene(page, 'HighScoreEntryScene', { score: 12000, level: 3, durationMs: 65_000 });
  expect(await drawnIn(page, 'HighScoreEntryScene')).toEqual({ renderer: 1, slices: 0, rects: 1 });
  expect([...faults]).toEqual([]);
});
