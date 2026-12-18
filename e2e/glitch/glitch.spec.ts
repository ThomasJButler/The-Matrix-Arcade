import { test, expect, type Page } from '@playwright/test';
import { startGame } from '../fixtures/arcade.fixture';
import { ensurePhaserFocus, waitForCountdownComplete, waitForGameReady } from '../fixtures/test-utils';
import { GAMES, type GameUnderTest } from '../support/games';
import { openPortal, reachPlay, showScene } from '../support/reach-play';
import { MUTED, PANEL_FILL, TOKENS } from '../../src/lib/phaser/ui/tokens';
import { partFaults, wordFaults, type Part, type Words } from './rules';
import { KNOWN_GLITCHES, type State } from './known';
import { getChapterTitle, TOTAL_CHAPTERS } from '../../src/data/ctrlsChapters';
import { ITEMS } from '../../src/data/items';
import { PUZZLES } from '../../src/data/puzzles';

interface Shown {
  type: string;
  text?: string;
  visible?: boolean;
  alpha?: number;
  texture?: { key: string };
  list?: Shown[];
  getBounds?: () => { x: number; y: number; width: number; height: number };
}

interface ArcadeGame {
  renderer: { snapshot: (callback: (image: HTMLImageElement) => void) => void };
  config: { width: number | string; height: number | string; backgroundColor: { r: number; g: number; b: number } };
  scene: { getScenes: (active: boolean) => Array<{ sys: { settings: { key: string } }; children: { list: Shown[] } }> };
}

const hex = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// the site's tokens, the kit's fill and silver, black and success green
const PALETTE = [...Object.values(TOKENS), PANEL_FILL, MUTED, '#00FF66', '#000000'].map(hex);
// further than this from every token and blend of two is off the palette
const NEAR = 24;
const OFF_PALETTE_PERCENT = 0.5;
const BLANK_PERCENT = 1;
// rain and glow behind the words are this faint or fainter
const FAINT = 0.6;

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

// everything the rules read, from the running game and the test registry
const lookAtTheGame = (page: Page, palette: number[][] | null) => page.evaluate(async ({ palette, near, faint }) => {
  const game = (window as unknown as { __PHASER_GAME__: ArcadeGame }).__PHASER_GAME__;
  const canvas = { w: Number(game.config.width), h: Number(game.config.height) };
  const scenes = game.scene.getScenes(true);
  const keys = scenes.map((s) => s.sys.settings.key);

  const missing: string[] = [];
  const words: Array<{ scene: string; text: string; bounds: { x: number; y: number; w: number; h: number } }> = [];
  const walk = (scene: string, list: Shown[]): void => {
    for (const shown of list) {
      if (shown.texture?.key === '__MISSING') missing.push(`missing texture: ${shown.type} in ${scene}`);
      if (shown.visible === false || (shown.alpha ?? 1) < 0.05) continue;
      if (shown.type === 'Text' && (shown.alpha ?? 1) >= faint && shown.text?.trim() && shown.getBounds) {
        const b = shown.getBounds();
        const onCanvas = b.x < canvas.w && b.y < canvas.h && b.x + b.width > 0 && b.y + b.height > 0;
        if (onCanvas) words.push({ scene, text: shown.text, bounds: { x: b.x, y: b.y, w: b.width, h: b.height } });
      }
      walk(scene, shown.list ?? []);
    }
  };
  for (const scene of scenes) walk(scene.sys.settings.key, scene.children.list);

  const parts = ((window as unknown as { __UI_ELEMENTS__?: Array<{ scene: string }> }).__UI_ELEMENTS__ ?? [])
    .filter((e) => keys.includes(e.scene));

  const image = await new Promise<HTMLImageElement>((resolve) => game.renderer.snapshot(resolve));
  await image.decode();
  const copy = document.createElement('canvas');
  copy.width = image.width;
  copy.height = image.height;
  const context = copy.getContext('2d')!;
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, copy.width, copy.height);
  const { r, g, b } = game.config.backgroundColor;

  // distance from a colour to the line between two palette colours
  const toSegment = (p: number[], a: number[], c: number[]): number => {
    const d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const len = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
    const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / len)) : 0;
    return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1], p[2] - a[2] - t * d[2]);
  };
  const seen = new Map<number, boolean>();
  const onPalette = (p: number[]): boolean => {
    const key = (p[0] << 16) | (p[1] << 8) | p[2];
    const known = seen.get(key);
    if (known !== undefined) return known;
    let ok = false;
    for (let i = 0; i < palette!.length && !ok; i++) {
      for (let j = i; j < palette!.length && !ok; j++) ok = toSegment(p, palette![i], palette![j]) <= near;
    }
    seen.set(key, ok);
    return ok;
  };

  let drawn = 0;
  let off = 0;
  const offColours = new Map<string, number>();
  for (let i = 0; i < data.length; i += 4) {
    const p = [data[i], data[i + 1], data[i + 2]];
    if (Math.max(Math.abs(p[0] - r), Math.abs(p[1] - g), Math.abs(p[2] - b)) > 8) drawn++;
    if (!palette || onPalette(p)) continue;
    off++;
    const key = '#' + p.map((c) => (c & 0xf0).toString(16).padStart(2, '0')).join('');
    offColours.set(key, (offColours.get(key) ?? 0) + 1);
  }
  const pixels = data.length / 4;
  const worst = [...offColours].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => c);
  return { keys, canvas, missing, words, parts, worst, drawnPercent: (100 * drawn) / pixels, offPalettePercent: (100 * off) / pixels };
}, { palette, near: NEAR, faint: FAINT });

const faultsNow = async (page: Page, state: State, shared: boolean): Promise<string[]> => {
  const seen = await lookAtTheGame(page, shared ? PALETTE : null);
  const faults = [
    ...seen.missing,
    ...partFaults(seen.parts as Part[], seen.canvas),
    ...wordFaults(seen.words as Words[]),
  ];
  if (seen.drawnPercent < BLANK_PERCENT) faults.push(`blank canvas in ${seen.keys.join(', ')}`);
  if (shared && seen.offPalettePercent > OFF_PALETTE_PERCENT) faults.push(`colours outside the palette in ${seen.keys.join(', ')}`);
  test.info().annotations.push({
    type: state,
    description: `${seen.keys.join(', ')}: ${seen.parts.length} parts, ${seen.words.length} texts, `
      + `${seen.drawnPercent.toFixed(1)}% drawn${shared ? `, ${seen.offPalettePercent.toFixed(2)}% off the palette ${seen.worst.join(' ')}` : ''}`,
  });
  return [...new Set(faults)].map((f) => `${state}: ${f}`);
};

const GAME_OVER = { score: 1200, highScore: 5000, reason: 'OUT OF LIVES', stats: [{ label: 'Level', value: 3 }, { label: 'Time', value: '1:05' }] };

const walkThrough = async (page: Page, game: GameUnderTest): Promise<string[]> => {
  const faults: string[] = [];
  await openPortal(page, game);
  await startGame(page);
  await ensurePhaserFocus(page);
  // the same menu settle as the playthroughs
  await page.waitForTimeout(3_000);
  faults.push(...await faultsNow(page, 'menu', true));

  await game.beginPlay(page);
  await ensurePhaserFocus(page);
  await waitForGameReady(page, game.playScene);
  await waitForCountdownComplete(page);
  for (let round = 0; round < 3; round++) await game.play(page);
  faults.push(...await faultsNow(page, 'play', false));

  const over = game.id === 'ctrl-s-world' ? 'CtrlSGameOverScene' : 'GameOverScene';
  await showScene(page, over, GAME_OVER);
  faults.push(...await faultsNow(page, 'game over', true));

  if (game.id === 'ctrl-s-world') return faults;
  await showScene(page, 'HighScoreEntryScene', { score: 12000, level: 3, durationMs: 65_000 });
  faults.push(...await faultsNow(page, 'high-score entry', true));
  return faults;
};

for (const game of GAMES) {
  test(`${game.title}: no glitch in menu, play, game over or high-score entry`, async ({ page }) => {
    test.setTimeout(90_000);
    const loaded = watchFaults(page);
    const faults = await walkThrough(page, game);
    const seen = new Set([...faults, ...[...loaded].map((f) => `any: ${f}`)]);

    const known = KNOWN_GLITCHES.filter((k) => k.game === game.id).map((k) => `${k.state}: ${k.fault}`);
    expect([...seen].filter((f) => !known.includes(f)), 'glitches not in known.ts').toEqual([]);
    expect(known.filter((f) => !seen.has(f)), 'known glitches that no longer happen; delete their lines').toEqual([]);
  });
}

// the map's own checks for Invaders: its top band and one toast slot
const HUD_PLATES = ['SCORE', 'WAVE', 'HI', 'COMBO'];

const invadersNow = (page: Page) => page.evaluate(() => {
  const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
  const scene = game.scene.getScene('GameScene') as { enemies: Array<{ sprite: { y: number; displayHeight: number } }> };
  const parts = ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === 'GameScene');
  const tops = scene.enemies.map((e) => e.sprite.y - e.sprite.displayHeight / 2);
  return { parts, topRow: tops.length ? Math.min(...tops) : null };
});

test('Matrix Invaders: the top row and the boss bar keep to their bands, one toast at a time', async ({ page }) => {
  test.setTimeout(90_000);
  const invaders = GAMES.find((g) => g.id === 'matrix-invaders')!;
  const toasts = (parts: Part[]) => parts.filter((p) => p.part === 'plate' && !HUD_PLATES.includes(p.name));

  await openPortal(page, invaders);
  await reachPlay(page, invaders);
  const wave1 = await invadersNow(page);
  expect(wave1.topRow, 'top invader row').toBeGreaterThanOrEqual(28);
  // its colours moved to the tokens, so play is held to the palette too
  expect(await faultsNow(page, 'play', true), 'wave 1 against the palette').toEqual([]);

  await openPortal(page, invaders, '&wave=5');
  await reachPlay(page, invaders);
  let most = 0;
  await expect.poll(async () => {
    const now = await invadersNow(page);
    most = Math.max(most, toasts(now.parts).length);
    return now.parts.some((p) => p.part === 'bar.boss');
  }, { timeout: 10_000, intervals: [100] }).toBe(true);
  for (let i = 0; i < 3; i++) await invaders.play(page);
  const boss = await invadersNow(page);
  const bar = boss.parts.find((p) => p.part === 'bar.boss')!;
  expect(bar.bounds.y + bar.bounds.h, 'boss bar bottom').toBeLessThanOrEqual(28);
  expect(partFaults(boss.parts, { w: 800, h: 450 }), 'boss bar against the plates').toEqual([]);
  expect(Math.max(most, toasts(boss.parts).length), 'toasts at once').toBeLessThanOrEqual(1);
});

// the map's checks for CodeBreaker: one top band, bottom bars apart
const codeBreakerNow = (page: Page) => page.evaluate(() => (
  ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === 'GameScene')
));

test('CodeBreaker: the top band ends at the ceiling and the boss bar never meets the timers', async ({ page }) => {
  test.setTimeout(60_000);
  const breaker = GAMES.find((g) => g.id === 'code-breaker')!;
  await openPortal(page, breaker, '&level=5');
  await reachPlay(page, breaker);
  await expect.poll(async () => (await codeBreakerNow(page)).some((p) => p.part === 'bar.boss'), { timeout: 10_000 }).toBe(true);
  // the widest bottom band: every timed power-up running beside the boss bar
  await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene') as { activatePowerUp: (t: string) => void };
    for (const type of ['widePaddle', 'laser', 'firewall']) scene.activatePowerUp(type);
  });
  await page.waitForTimeout(400);
  const parts = await codeBreakerNow(page);
  const top = parts.filter((p) => p.bounds.y < 225);
  const bars = parts.filter((p) => p.part === 'bar.energy' || p.part === 'bar.boss');
  expect(bars.filter((p) => p.part === 'bar.energy'), 'three timers and the [B] meter').toHaveLength(4);
  for (const p of top) expect(p.bounds.y + p.bounds.h, `${p.part} ${p.name ?? ''} bottom`).toBeLessThanOrEqual(24);
  expect(partFaults(parts, { w: 800, h: 450 }), 'HUD parts against each other').toEqual([]);
});

// the map's checks for Vortex Pong: RALLY off the scores, row off toast
const vortexNow = (page: Page) => page.evaluate(() => {
  const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
  const scene = game.scene.getScene('GameScene') as Record<string, { getBounds: () => { x: number; y: number; width: number; height: number } }>;
  const scores = ['playerScoreText', 'aiScoreText'].map((k) => {
    const b = scene[k].getBounds();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });
  const parts = ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === 'GameScene');
  return { parts, scores };
});

test('Vortex Pong: RALLY clears the scores and the power-up row never meets the toast', async ({ page }) => {
  test.setTimeout(60_000);
  const pong = GAMES.find((g) => g.id === 'vortex-pong')!;
  await openPortal(page, pong);
  await reachPlay(page, pong);
  // the widest rally, all three timed power-ups running and a toast up
  await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene') as {
      hud: { setRally: (n: number) => void; say: (s: string) => void };
      activatePowerUp: (t: string) => void;
    };
    scene.hud.setRally(99);
    for (const type of ['bigger_paddle', 'slower_ball', 'score_multiplier']) scene.activatePowerUp(type);
    scene.hud.say('score_multiplier');
  });
  await page.waitForTimeout(400);
  const { parts, scores } = await vortexNow(page);
  const of = (part: string) => parts.filter((p) => p.part === part);
  const rally = parts.find((p) => p.name === 'RALLY')!;
  const toast = parts.find((p) => p.part === 'plate' && p.name !== 'RALLY')!;
  expect(of('slot'), 'power-up row').toHaveLength(3);
  expect(toast, 'the pickup toast').toBeTruthy();

  const apart = (a: Part['bounds'], b: Part['bounds']) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  for (const score of scores) expect(apart(rally.bounds, score), 'RALLY against a score').toBe(true);
  for (const slot of of('slot')) expect(apart(slot.bounds, toast.bounds), 'a power-up against the toast').toBe(true);
  expect(partFaults(parts, { w: 800, h: 450 }), 'HUD parts against each other').toEqual([]);
});

// the map's checks for Metris: plates apart, news off the board
const BOARD = { x: 300, y: 25, w: 200, h: 400 };

test('Metris: a 7-digit score fits its plate, the previews clear the plates, and news stays off the board', async ({ page }) => {
  test.setTimeout(60_000);
  const metris = GAMES.find((g) => g.id === 'metris')!;
  await openPortal(page, metris);
  await reachPlay(page, metris);
  // the widest numbers and the longest news line
  await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene') as { score: number; highScore: number; hud: { cleared: (l: number, p: number, c: number) => void } };
    scene.score = 1_234_567;
    scene.highScore = 9_876_543;
    scene.hud.cleared(4, 99_999, 12);
  });
  await page.waitForTimeout(300);
  const parts = await page.evaluate(() => (
    ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === 'GameScene')
  ));
  const score = parts.find((p) => p.name === 'SCORE')!;
  expect(score.textWidth, 'SCORE 1234567 inside the slashes').toBeLessThanOrEqual(score.innerWidth);
  const apart = (a: Part['bounds'], b: Part['bounds']) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  for (const p of parts.filter((q) => q.part !== 'panel.screen')) expect(apart(p.bounds, BOARD), `${p.part} ${p.name} against the board`).toBe(true);
  expect(partFaults(parts, { w: 800, h: 450 }), 'HUD parts against each other').toEqual([]);
});

// the map's checks for Snake: a 5-digit score fits, seven power-ups end inside the column
const SNAKE_BOARD = { x: 164, y: 24, w: 352, h: 352 };

test('Snake: a 5-digit score fits its plate, all seven power-ups stay in the right column and news stays off the board', async ({ page }) => {
  test.setTimeout(60_000);
  const snake = GAMES.find((g) => g.id === 'snake-classic')!;
  await openPortal(page, snake);
  await reachPlay(page, snake);
  // the widest numbers, every power-up running at once and the longest news line
  await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene') as {
      score: number;
      highScore: number;
      foodEaten: number;
      collectPowerUp: (t: string) => void;
      hud: { ate: (points: number, bonus: boolean, streak: number) => void };
    };
    scene.score = 99_999;
    scene.highScore = 99_999;
    scene.foodEaten = 999;
    for (const type of ['speed', 'double', 'shield', 'ghost', 'reverse', 'hyper', 'glitch']) scene.collectPowerUp(type);
    scene.hud.ate(20, true, 5);
  });
  await page.waitForTimeout(300);
  const parts = await page.evaluate(() => (
    ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === 'GameScene')
  ));
  expect(parts.filter((p) => p.part === 'bar.energy'), 'the speed bar and seven timers').toHaveLength(8);
  const apart = (a: Part['bounds'], b: Part['bounds']) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  for (const p of parts) expect(apart(p.bounds, SNAKE_BOARD), `${p.part} ${p.name} against the board`).toBe(true);
  const timers = parts.filter((p) => p.part === 'bar.energy' && p.bounds.x >= 516);
  for (const p of timers) expect(p.bounds.y + p.bounds.h, 'a timer ends above the bottom of its column').toBeLessThanOrEqual(310);
  expect(partFaults(parts, { w: 640, h: 400 }), 'HUD parts against each other').toEqual([]);
  expect(await faultsNow(page, 'play', true), 'play against the palette').toEqual([]);
});

// the map's checks for Matrix Cloud: the HUD keeps to the ground strip
const FLIGHT = { x: 0, y: 30, w: 800, h: 380 };

test('Matrix Cloud: a 6-digit score fits, the ground plates never overlap and the boss bar stays in the canvas', async ({ page }) => {
  test.setTimeout(60_000);
  const cloud = GAMES.find((g) => g.id === 'matrix-cloud')!;
  await openPortal(page, cloud);
  await reachPlay(page, cloud);
  // the widest numbers, five lives, every power-up running and a boss in
  await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene') as {
      score: number;
      highScore: number;
      level: number;
      lives: number;
      activatePowerUp: (t: string) => void;
      startBossBattle: (t: string) => void;
      hud: { showBoss: () => void };
    };
    scene.score = 999_999;
    scene.highScore = 999_999;
    scene.level = 15;
    scene.lives = 5;
    for (const type of ['shield', 'timeSlow', 'doublePoints']) scene.activatePowerUp(type);
    scene.startBossBattle('architect');
    // the bar waits for the 1.5 s sweep; an unflapped bird dies first
    scene.hud.showBoss();
  });
  await page.waitForTimeout(300);
  const parts = await page.evaluate(() => (
    ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === 'GameScene')
  ));
  for (const name of ['SCORE', 'HI', 'LV', 'BOSS']) {
    const plate = parts.find((p) => p.name === name)!;
    expect(plate.textWidth, `${name} inside the slashes`).toBeLessThanOrEqual(plate.innerWidth);
  }
  expect(parts.filter((p) => p.part === 'bar.energy'), 'the slow and 2X timers').toHaveLength(2);
  const boss = parts.find((p) => p.part === 'bar.boss')!;
  expect(boss.bounds.x >= 0 && boss.bounds.y >= 0 && boss.bounds.x + boss.bounds.w <= 800, 'the boss bar inside the canvas').toBe(true);
  const apart = (a: Part['bounds'], b: Part['bounds']) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  for (const p of parts) expect(apart(p.bounds, FLIGHT), `${p.part} ${p.name} out of the flight lane`).toBe(true);
  expect(partFaults(parts, { w: 800, h: 450 }), 'HUD parts against each other').toEqual([]);
  expect(await faultsNow(page, 'play', true), 'play against the palette').toEqual([]);
});

// the map's checks for Cloud Jumper: the HUD stays in the top band
const SKY = { x: 0, y: 44, w: 800, h: 406 };

test('Cloud Jumper: a 5-digit score and a 6-digit distance fit, and the HUD stays in the top band', async ({ page }) => {
  test.setTimeout(60_000);
  const jumper = GAMES.find((g) => g.id === 'cloud-jumper')!;
  await openPortal(page, jumper);
  await reachPlay(page, jumper);
  // the widest numbers, a long streak and the longest news line
  await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene') as {
      score: number;
      distance: number;
      bounceStreak: number;
      updateUI: () => void;
      hud: { stormed: (x: number, y: number, lost: number) => void };
    };
    scene.score = 99_999;
    scene.distance = 999_999;
    scene.bounceStreak = 999;
    scene.updateUI();
    scene.hud.stormed(100, 100, 5);
  });
  await page.waitForTimeout(300);
  const parts = await page.evaluate(() => (
    ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === 'GameScene')
  ));
  for (const name of ['SCORE', 'DISTANCE', 'STREAK']) {
    const plate = parts.find((p) => p.name === name)!;
    expect(plate.textWidth, `${name} inside the slashes`).toBeLessThanOrEqual(plate.innerWidth);
  }
  const news = parts.find((p) => p.part === 'plate' && p.name === 'plate')!;
  expect(news.bounds.y + news.bounds.h, 'the news plate in the band').toBeLessThanOrEqual(SKY.y);
  const apart = (a: Part['bounds'], b: Part['bounds']) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  for (const p of parts) expect(apart(p.bounds, SKY), `${p.part} ${p.name} out of the sky`).toBe(true);
  expect(partFaults(parts, { w: 800, h: 450 }), 'HUD parts against each other').toEqual([]);
  expect(await faultsNow(page, 'play', true), 'play against the palette').toEqual([]);
});

// the map's checks for Neo Jump: plates and bars apart, news inside
test('Neo Jump: the widest height and score fit their plates, the tanks keep clear, and news stays inside the canvas', async ({ page }) => {
  test.setTimeout(60_000);
  const neo = GAMES.find((g) => g.id === 'neo-jump')!;
  await openPortal(page, neo);
  await reachPlay(page, neo);
  // the widest numbers, a shield running and the longest news line up
  await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene') as {
      lastMaxAltitude: number;
      score: number;
      handleCollectiblePickup: (c: unknown) => void;
      hud: { say: (text: string) => void };
      checkGameOver: () => void;
      handleEnemyCollision: () => void;
    };
    // nothing kills Neo while the numbers are read
    scene.checkGameOver = () => {};
    scene.handleEnemyCollision = () => {};
    scene.lastMaxAltitude = 99_999;
    scene.score = 999_999;
    scene.handleCollectiblePickup({ collectibleType: 'shield', destroy: () => {}, x: 200, y: 300 });
    scene.hud.say('SPACE SHOOT P PAUSE');
  });
  await page.waitForTimeout(300);
  const parts = await page.evaluate(() => (
    ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === 'GameScene')
  ));
  for (const name of ['ALT', 'SCORE']) {
    const plate = parts.find((p) => p.name === name)!;
    expect(plate.textWidth, `${name} inside the slashes`).toBeLessThanOrEqual(plate.innerWidth);
  }
  expect(parts.filter((p) => p.part === 'bar.energy'), 'the fuel and shield tanks').toHaveLength(2);
  for (const p of parts) {
    expect(p.bounds.x >= 0 && p.bounds.y >= 0 && p.bounds.x + p.bounds.w <= 400, `${p.part} ${p.name} inside the canvas`).toBe(true);
  }
  expect(partFaults(parts, { w: 400, h: 600 }), 'HUD parts against each other').toEqual([]);
  expect(await faultsNow(page, 'play', true), 'play against the palette').toEqual([]);
});

// the map's checks for Agent Chase: the whole maze shows and the HUD stays in its two bands
const MAZE = { x: 0, y: 40, w: 560, h: 620 };

test('Agent Chase: the last maze row is on screen, the widest numbers fit, and no HUD part touches the maze', async ({ page }) => {
  test.setTimeout(60_000);
  const chase = GAMES.find((g) => g.id === 'agent-chase')!;
  await openPortal(page, chase);
  await reachPlay(page, chase);
  // the widest score and level, then the longest line of news
  await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene') as {
      score: number;
      level: number;
      updateUI: () => void;
      hud: { caught: (x: number, y: number, left: number) => void };
    };
    scene.score = 999_999;
    scene.level = 99;
    scene.updateUI();
    scene.hud.caught(100, 100, 0);
  });
  await page.waitForTimeout(300);
  const seen = await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { config: { width: number; height: number }; scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene') as {
      currentLayout: { grid: string[] };
      walls: { getChildren: () => Array<{ y: number; displayHeight: number }> };
    };
    const bottom = Math.max(...scene.walls.getChildren().map((w) => w.y + w.displayHeight / 2));
    const parts = ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === 'GameScene');
    return { parts, bottom, rows: scene.currentLayout.grid.length, canvas: { w: Number(game.config.width), h: Number(game.config.height) } };
  });
  expect(seen.canvas, 'the canvas the map asks for').toEqual({ w: 560, h: 700 });
  expect(seen.rows, 'rows in the maze').toBe(31);
  expect(seen.bottom, 'the bottom wall row ends on the canvas').toBeLessThanOrEqual(seen.canvas.h);
  expect(seen.bottom, 'and at the maze bottom, y660').toBe(MAZE.y + MAZE.h);
  for (const name of ['SCORE', 'LEVEL']) {
    const plate = seen.parts.find((p) => p.name === name)!;
    expect(plate.textWidth, `${name} inside the slashes`).toBeLessThanOrEqual(plate.innerWidth);
  }
  const apart = (a: Part['bounds'], b: Part['bounds']) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  for (const p of seen.parts) expect(apart(p.bounds, MAZE), `${p.part} ${p.name} out of the maze`).toBe(true);
  expect(partFaults(seen.parts, seen.canvas), 'HUD parts against each other').toEqual([]);
  expect(await faultsNow(page, 'play', true), 'play against the palette').toEqual([]);
});

// Matrix Frogger: lane row 0 under the band, slots clear of LEVEL
test('Matrix Frogger: the lanes start under the HUD band, the widest numbers fit, and no slot meets LEVEL', async ({ page }) => {
  test.setTimeout(60_000);
  const frogger = GAMES.find((g) => g.id === 'matrix-frogger')!;
  await openPortal(page, frogger);
  await reachPlay(page, frogger);
  // widest numbers, a combo, every power-up and a long news line
  await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene') as {
      score: number;
      level: number;
      combo: number;
      maxDistance: number;
      shieldHits: number;
      activatePowerUp: (type: string, ms: number) => void;
      handleEnemyCollision: () => void;
      hud: { say: (text: string) => void };
    };
    // nothing kills the frog while the numbers are read
    scene.handleEnemyCollision = () => {};
    scene.score = 999_999;
    scene.level = 99;
    scene.combo = 99;
    scene.maxDistance = 8;
    for (const type of ['bullet_time', 'ghost', 'magnet', 'neo_mode']) scene.activatePowerUp(type, 8000);
    scene.shieldHits = 1;
    scene.hud.say('SHIELD SAVED YOU');
  });
  await page.waitForTimeout(300);
  const seen = await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { config: { width: number; height: number }; scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene') as { laneYPos: number[]; laneH: number[] };
    const last = scene.laneYPos.length - 1;
    const parts = ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === 'GameScene');
    return { parts, top: scene.laneYPos[0], bottom: scene.laneYPos[last] + scene.laneH[last], canvas: { w: Number(game.config.width), h: Number(game.config.height) } };
  });
  expect(seen.canvas, 'the canvas the map asks for').toEqual({ w: 800, h: 640 });
  const band = Math.max(...seen.parts.map((p) => p.bounds.y + p.bounds.h));
  expect(seen.top, 'lane row 0 starts below the band').toBeGreaterThan(band);
  expect(seen.top, 'and at y56').toBe(56);
  expect(seen.bottom, 'the start row ends on the canvas').toBeLessThanOrEqual(seen.canvas.h);
  for (const name of ['SCORE', 'DIST', 'COMBO', 'LEVEL']) {
    const plate = seen.parts.find((p) => p.name === name)!;
    expect(plate.textWidth, `${name} inside the slashes`).toBeLessThanOrEqual(plate.innerWidth);
  }
  const slots = seen.parts.filter((p) => p.part === 'slot');
  expect(slots, 'a slot for each of the five power-ups').toHaveLength(5);
  const level = seen.parts.find((p) => p.name === 'LEVEL')!.bounds;
  const apart = (a: Part['bounds'], b: Part['bounds']) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  for (const s of slots) expect(apart(s.bounds, level), `${s.name} clear of LEVEL`).toBe(true);
  expect(partFaults(seen.parts, seen.canvas), 'HUD parts against each other').toEqual([]);
  expect(await faultsNow(page, 'play', true), 'play against the palette').toEqual([]);
});

// the map's checks for Rhythm Hacker: the menu, its card and its plates
const HOW_TO_PLAY = ['HOW TO PLAY', 'Q W O P: Hit notes in time | Hold keys for hold notes'];

test('Rhythm Hacker: the menu buttons keep off HOW TO PLAY, the longest track name fits its card, and the widest numbers fit their plates', async ({ page }) => {
  test.setTimeout(90_000);
  const rhythm = GAMES.find((g) => g.id === 'rhythm-hacker')!;
  await openPortal(page, rhythm);
  await startGame(page);
  await ensurePhaserFocus(page);
  await page.waitForTimeout(3_000);

  const menu = await page.evaluate((lines) => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => { children: { list: Shown[] } } } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('MenuScene');
    const box = (s: Shown) => {
      const b = s.getBounds!();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    };
    const words = scene.children.list.filter((s) => s.type === 'Text' && lines.includes(s.text ?? '')).map(box);
    const parts = ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === 'MenuScene');
    return { words, parts };
  }, HOW_TO_PLAY);
  const buttons = menu.parts.filter((p) => p.part.startsWith('button.'));
  expect(buttons.filter((p) => p.part === 'button.primary'), 'a primary button for each track').toHaveLength(5);
  expect(buttons.filter((p) => p.part === 'button.secondary'), 'a plain button for each track').toHaveLength(5);
  for (const b of buttons) expect(b.textWidth, `${b.name} inside its button`).toBeLessThanOrEqual(b.innerWidth);
  expect(menu.words, 'the HOW TO PLAY lines').toHaveLength(2);
  for (const b of buttons) {
    for (const w of menu.words) {
      const apart = b.bounds.y + b.bounds.h <= w.y || w.y + w.h <= b.bounds.y;
      expect(apart, `${b.name} button clear of the HOW TO PLAY text`).toBe(true);
    }
  }

  // the widest word on a card is CYBERPSYCHOTIC: pick that track and play
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await waitForGameReady(page, rhythm.playScene);
  await waitForCountdownComplete(page);
  await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => unknown } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene') as {
      score: number;
      combo: number;
      updateUI: () => void;
      hud: { milestone: (n: number) => void };
    };
    scene.score = 9_999_999;
    scene.combo = 999;
    scene.updateUI();
    scene.hud.milestone(1000);
  });
  await page.waitForTimeout(300);
  const play = await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { config: { width: number; height: number }; scene: { getScene: (k: string) => { children: { list: Shown[] } } } } }).__PHASER_GAME__;
    const scene = game.scene.getScene('GameScene');
    const name = scene.children.list.find((s) => s.type === 'Text' && s.text === 'CYBERPSYCHOTIC');
    const parts = ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === 'GameScene');
    return { parts, nameWidth: name?.getBounds?.().width ?? 0, canvas: { w: Number(game.config.width), h: Number(game.config.height) } };
  });
  const card = play.parts.find((p) => p.part === 'panel.small')!;
  expect(play.nameWidth, 'CYBERPSYCHOTIC inside the track card').toBeGreaterThan(0);
  expect(play.nameWidth, 'CYBERPSYCHOTIC inside the track card').toBeLessThanOrEqual(card.innerWidth);
  for (const p of play.parts.filter((x) => x.part === 'plate')) {
    expect(p.textWidth, `plate ${p.name} inside the slashes`).toBeLessThanOrEqual(p.innerWidth);
  }
  // the gutters hold the HUD; the lanes are x177 to x622
  for (const p of play.parts) {
    const left = p.bounds.x + p.bounds.w <= 177.5;
    const right = p.bounds.x >= 622.5;
    expect(left || right, `${p.part} ${p.name} stays out of the lanes`).toBe(true);
  }
  expect(partFaults(play.parts, play.canvas), 'HUD parts against each other').toEqual([]);
});

// the map's checks for CTRL-S World: no failed request, the longest chapter
// title inside its tile, every modal's text inside the dialog's inner rect
interface Looked {
  words: Words[];
  parts: Part[];
  canvas: { w: number; h: number };
}

const lookAtScene = (page: Page, key: string): Promise<Looked> => page.evaluate((sceneKey) => {
  const game = (window as unknown as { __PHASER_GAME__: ArcadeGame & { scene: { getScene: (k: string) => { children: { list: Shown[] } } } } }).__PHASER_GAME__;
  const words: Words[] = [];
  const walk = (list: Shown[]): void => {
    for (const shown of list) {
      if (shown.visible === false || (shown.alpha ?? 1) < 0.05) continue;
      if (shown.type === 'Text' && shown.text?.trim() && shown.getBounds) {
        const b = shown.getBounds();
        words.push({ scene: sceneKey, text: shown.text, bounds: { x: b.x, y: b.y, w: b.width, h: b.height } });
      }
      walk(shown.list ?? []);
    }
  };
  walk(game.scene.getScene(sceneKey).children.list);
  const parts = ((window as unknown as { __UI_ELEMENTS__?: Part[] }).__UI_ELEMENTS__ ?? []).filter((e) => e.scene === sceneKey);
  return { words, parts, canvas: { w: Number(game.config.width), h: Number(game.config.height) } };
}, key);

// panel.dialog's insets at the size it is drawn: l130 r70 t70 b40 kit units, halved
const DIALOG_INSET = { left: 65, right: 35, top: 35, bottom: 20 };

const modalFaults = async (page: Page, key: string, label: string): Promise<string[]> => {
  const seen = await lookAtScene(page, key);
  const dialog = seen.parts.find((p) => p.part === 'panel.dialog');
  if (!dialog) return [`${label}: no dialog panel on screen`];
  const d = dialog.bounds;
  const inner = { x: d.x + DIALOG_INSET.left, y: d.y + DIALOG_INSET.top, r: d.x + d.w - DIALOG_INSET.right, b: d.y + d.h - DIALOG_INSET.bottom };
  const faults: string[] = [];
  for (const w of seen.words) {
    const b = w.bounds;
    // the title strip holds the header line, between the dialog's top and its inner rect
    const inStrip = b.y >= d.y && b.y + b.h <= inner.y && b.x >= d.x && b.x + b.w <= d.x + d.w;
    const inside = b.x >= inner.x - 0.5 && b.y >= inner.y - 0.5 && b.x + b.w <= inner.r + 0.5 && b.y + b.h <= inner.b + 0.5;
    if (!inside && !inStrip) faults.push(`${label}: text outside the dialog's inner rect: ${oneLineOf(w.text)}`);
  }
  faults.push(...wordFaults(seen.words).map((f) => `${label}: ${f}`), ...partFaults(seen.parts, seen.canvas).map((f) => `${label}: ${f}`));
  return faults;
};

const oneLineOf = (text: string): string => text.replace(/\s+/g, ' ').trim().slice(0, 40);

test('CTRL-S World: no failed request, the longest chapter title fits its tile, and every puzzle and the full inventory fit their dialog', async ({ page }) => {
  test.setTimeout(150_000);
  const ctrls = GAMES.find((g) => g.id === 'ctrl-s-world')!;
  const loaded = watchFaults(page);
  await openPortal(page, ctrls);
  await startGame(page);
  await ensurePhaserFocus(page);
  await page.waitForFunction(() => document.body.dataset.gameReady === 'CtrlSMenuScene');
  await page.waitForTimeout(2_500);

  // a hub with a finished, an open, an in-progress and three locked chapters
  await page.evaluate(() => {
    const game = (window as unknown as { __PHASER_GAME__: { registry: { set: (k: string, v: unknown) => void } } }).__PHASER_GAME__;
    game.registry.set('completedChapters', [0]);
    game.registry.set('completedPuzzles', ['prologue_first_command', 'ch1_team_quiz', 'ch2_console_log']);
    game.registry.set('currentChapter', 2);
  });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.body.dataset.gameReady === 'CtrlSChapterHubScene');
  await page.waitForTimeout(2_500);
  const hub = await lookAtScene(page, 'CtrlSChapterHubScene');
  const tiles = hub.parts.filter((p) => p.part === 'panel.small');
  expect(tiles, 'a panel for each of the six chapters').toHaveLength(TOTAL_CHAPTERS);
  expect(hub.parts.filter((p) => p.name === 'status locked'), 'the kit lock on each locked chapter').toHaveLength(3);
  expect(hub.parts.filter((p) => p.part === 'bar.energy'), 'a progress bar on each chapter that is not locked').toHaveLength(3);
  expect(hub.parts.some((p) => p.part === 'button.secondary' && p.name === 'START FROM BEGINNING'), 'the start button').toBe(true);
  const longest = Array.from({ length: TOTAL_CHAPTERS }, (_, i) => getChapterTitle(i)).sort((a, b) => b.length - a.length)[0];
  const title = hub.words.find((w) => w.text === longest)!;
  expect(title, `${longest} on the hub`).toBeTruthy();
  const tile = tiles.find((t) => title.bounds.x >= t.bounds.x && title.bounds.x < t.bounds.x + t.bounds.w && title.bounds.y >= t.bounds.y && title.bounds.y < t.bounds.y + t.bounds.h)!;
  // panel.small's insets are 26 across and 16 down at the size it is drawn
  const edge = (tile.bounds.w - tile.innerWidth) / 2;
  expect(title.bounds.x, 'the title starts inside its tile').toBeGreaterThanOrEqual(tile.bounds.x + edge - 0.5);
  expect(title.bounds.x + title.bounds.w, 'the title ends inside its tile').toBeLessThanOrEqual(tile.bounds.x + tile.bounds.w - edge + 0.5);
  expect(title.bounds.y + title.bounds.h, 'the title ends above the tile\'s bottom edge').toBeLessThanOrEqual(tile.bounds.y + tile.bounds.h - 16 + 0.5);
  expect(partFaults(hub.parts, hub.canvas), 'hub parts against each other').toEqual([]);
  expect(wordFaults(hub.words), 'hub words against each other').toEqual([]);

  // read the prologue, then put each modal up over it
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await waitForGameReady(page, ctrls.playScene);
  await page.waitForTimeout(1_500);
  const faults: string[] = [];
  const openModal = (scene: string, data: object | undefined) => page.evaluate(({ scene, data }) => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => { scene: { launch: (k: string, d?: object) => void } } } } }).__PHASER_GAME__;
    game.scene.getScene('CtrlSNarrativeScene').scene.launch(scene, data);
  }, { scene, data });
  const closeModal = (scene: string) => page.evaluate((key) => {
    const game = (window as unknown as { __PHASER_GAME__: { scene: { getScene: (k: string) => { closeAndResume: (s?: boolean) => void } } } }).__PHASER_GAME__;
    game.scene.getScene(key).closeAndResume(false);
  }, scene);

  for (const id of Object.keys(PUZZLES)) {
    await openModal('CtrlSPuzzleScene', { puzzleId: id, chapterIndex: 0, paragraphIndex: 0 });
    await page.waitForFunction(() => (window as unknown as { __PHASER_GAME__: { scene: { isActive: (k: string) => boolean } } }).__PHASER_GAME__.scene.isActive('CtrlSPuzzleScene'));
    await page.waitForTimeout(250);
    faults.push(...await modalFaults(page, 'CtrlSPuzzleScene', id));
    // every hint, one at a time, and the longest answer the box takes
    for (let i = 0; i < PUZZLES[id].hints.length; i++) {
      await page.keyboard.press('h');
      await page.waitForTimeout(80);
      faults.push(...await modalFaults(page, 'CtrlSPuzzleScene', `${id} hint ${i + 1}`));
    }
    if (!PUZZLES[id].optionA) {
      await page.keyboard.type('W'.repeat(40));
      faults.push(...await modalFaults(page, 'CtrlSPuzzleScene', `${id} typed`));
    }
    await closeModal('CtrlSPuzzleScene');
    await page.waitForTimeout(150);
  }

  // all 18 items, the widest quantity, and every row chosen in turn
  await page.evaluate((all) => {
    const game = (window as unknown as { __PHASER_GAME__: { registry: { set: (k: string, v: unknown) => void } } }).__PHASER_GAME__;
    game.registry.set('inventory', all);
  }, Object.values(ITEMS).map((item, i) => ({ ...item, quantity: 99, acquiredAt: String(i) })));
  await openModal('CtrlSInventoryScene', undefined);
  await page.waitForFunction(() => (window as unknown as { __PHASER_GAME__: { scene: { isActive: (k: string) => boolean } } }).__PHASER_GAME__.scene.isActive('CtrlSInventoryScene'));
  await page.waitForTimeout(250);
  for (let i = 0; i < Object.keys(ITEMS).length; i++) {
    faults.push(...await modalFaults(page, 'CtrlSInventoryScene', `item ${i + 1}`));
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(60);
  }
  expect([...new Set(faults)], 'modal text outside the dialog, or parts crossing').toEqual([]);
  expect([...loaded], 'failed requests and console errors').toEqual([]);
});
