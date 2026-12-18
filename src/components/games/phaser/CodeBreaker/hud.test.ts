import { describe, expect, it } from 'vitest';
import { fakeScene } from '@/lib/phaser/ui/fake-scene';
import type { UiElement } from '@/lib/phaser/ui/registry';
import { createHud, type HudState } from './hud';

const state: HudState = { score: 0, level: 1, highScore: 0, combo: 0, lives: 3, charge: 0, ready: false, time: 0, timers: [] };

const at = (o: { x: number; y: number; displayWidth: number; displayHeight: number }) =>
  [o.x, o.y, Math.round(o.displayWidth), Math.round(o.displayHeight)];

describe('CodeBreaker HUD', () => {
  it('puts SCORE, LEVEL and HI on plates in one top row, y1 to y23.5, filled when made', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    createHud(scene);
    const plates = shown('NineSlice').filter((o) => o.frame === 'plate' && o.y < 24);
    expect(plates.map(at)).toEqual([[6, 1, 164, 23], [176, 1, 133, 23], [660, 1, 134, 23]]);
    expect(shown('Text').map((t) => t.text).slice(0, 3)).toEqual(['SCORE 0', 'LEVEL 1', 'HI 0']);
  });

  it('shows lives as three pips just left of HI, and drops one per life lost', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const [unlit, lit] = shown('Image').filter((o) => o.frame?.startsWith('pips'));
    // three segments end at 132 of the strip's 224 atlas px, 32 tall, drawn 16
    expect([unlit.x, unlit.y, unlit.displayHeight, unlit.crop?.w]).toEqual([588, 4, 16, 132]);
    expect(unlit.x + 132 / 2).toBeLessThanOrEqual(660 - 6);
    expect(lit.crop?.w).toBe(132);
    hud.update({ ...state, lives: 1 });
    expect(lit.crop?.w).toBe(52);
  });

  it('shows COMBO on a plate in the bottom band, under the paddle, and hides it at 0', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const combo = () => shown('NineSlice').filter((o) => o.frame === 'plate')[3];
    const words = () => shown('Text').find((t) => t.text.startsWith('COMBO'));
    expect([combo().visible, words()?.visible]).toEqual([false, false]);
    hud.update({ ...state, combo: 12 });
    expect([combo().visible, words()?.visible, words()?.text]).toEqual([true, true, 'COMBO 12x']);
    // the paddle ends at y427
    expect(at(combo()).slice(0, 3)).toEqual([474, 428, 144]);
  });

  it('shows [B] and the bullet-time charge on the kit energy bar at the bottom right, empty at 0', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const [frame, fill] = shown('Image').filter((o) => o.frame?.startsWith('bar.energy'));
    const key = shown('Text').find((t) => t.text === '[B]')!;
    expect([frame.x, frame.y, frame.displayHeight]).toEqual([654, 433, 14]);
    expect(frame.x + frame.displayWidth).toBeLessThanOrEqual(794);
    expect([key.x, key.originX, key.fontSize]).toEqual([650, 1, 8]);
    expect(fill.crop?.w).toBe(0);
    hud.update({ ...state, charge: 0.4 });
    expect(fill.crop?.w).toBeCloseTo(fill.width * 0.4);
  });

  it('pulses the charge while bullet time is ready, as the old meter flashed, and holds it still otherwise', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const [, fill] = shown('Image').filter((o) => o.frame?.startsWith('bar.energy'));
    // 0.75 + 0.25 * sin(time * 0.008) is lowest at 3pi/2
    hud.update({ ...state, charge: 1, ready: true, time: (3 * Math.PI) / 2 / 0.008 });
    expect(fill.alpha).toBe(0.5);
    hud.update({ ...state, charge: 1, ready: false, time: (3 * Math.PI) / 2 / 0.008 });
    expect(fill.alpha).toBe(1);
  });

  it('shows each running power-up as its own 16 px image and a draining bar, left to right from x8', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    hud.update({ ...state, timers: [{ type: 'widePaddle', left: 0.5, ending: false }, { type: 'laser', left: 0.25, ending: false }] });
    const images = shown('Image').filter((o) => o.texture?.startsWith('powerup_'));
    expect(images.map((o) => [o.texture, o.x, o.y, Math.round(o.displayWidth)])).toEqual([
      ['powerup_widePaddle', 16, 440, 16],
      ['powerup_laser', 120, 440, 16],
    ]);
    const bars = shown('Image').filter((o) => o.frame === 'bar.energy.frame').slice(1);
    expect(bars.map((o) => [o.x, o.y, o.displayHeight])).toEqual([[27, 436, 8], [131, 436, 8]]);
    const fills = shown('Image').filter((o) => o.frame === 'bar.energy.full').slice(1);
    expect(fills.map((o) => o.crop?.w)).toEqual([fills[0].width * 0.5, fills[1].width * 0.25]);
    hud.update({ ...state, timers: [{ type: 'laser', left: 0.2, ending: false }] });
    expect(shown('Image').filter((o) => o.texture?.startsWith('powerup_')).map((o) => [o.texture, o.x])).toEqual([['powerup_laser', 16]]);
    hud.update(state);
    expect(shown('Image').filter((o) => o.texture?.startsWith('powerup_'))).toEqual([]);
  });

  it('sits each running power-up on its own panel-filled tile across the band, so the firewall line runs behind it', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    hud.update({ ...state, timers: [{ type: 'widePaddle', left: 1, ending: false }, { type: 'firewall', left: 1, ending: false }] });
    const tiles = () => shown('Rectangle').filter((o) => o.fill === 0x001400);
    // the firewall draws at depth 1, its line from y438 to y442
    expect(tiles().map((o) => [o.x, o.y, o.width, o.height, o.depth])).toEqual([[6, 430, 104, 20, 2], [110, 430, 104, 20, 2]]);
    hud.update(state);
    expect(tiles()).toEqual([]);
  });

  it('blinks a power-up that is about to run out, 150 ms on and 150 ms at 0.3', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const ending = [{ type: 'laser' as const, left: 0.1, ending: true }];
    const looks = () => [
      shown('Image').find((o) => o.texture === 'powerup_laser')!.alpha,
      shown('Image').filter((o) => o.frame === 'bar.energy.full')[1].alpha,
    ];
    hud.update({ ...state, time: 100, timers: ending });
    expect(looks()).toEqual([1, 1]);
    hud.update({ ...state, time: 200, timers: ending });
    expect(looks()).toEqual([0.3, 0.3]);
    hud.update({ ...state, time: 200, timers: [{ ...ending[0], ending: false }] });
    expect(looks()).toEqual([1, 1]);
  });

  it('holds the boss bar still in the bottom band centre, clear of the timers and COMBO, only while a boss is up', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const boss = () => shown('Image').filter((o) => o.frame?.startsWith('bar.boss'));
    expect(boss()).toEqual([]);
    hud.showBoss();
    const [frame, fill] = boss();
    expect(at(frame)).toEqual([333, 432, 135, 16]);
    // the third timer ends at x315 and COMBO starts at x474
    expect(frame.x).toBeGreaterThan(315);
    expect(frame.x + frame.displayWidth).toBeLessThan(474);
    hud.setBoss(0.5, 0);
    expect(fill.crop?.w).toBe(fill.width / 2);
    hud.hideBoss();
    expect(boss()).toEqual([]);
  });

  it('pulses the boss fill below 25%, where the old bar turned red', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    hud.showBoss();
    const [, fill] = shown('Image').filter((o) => o.frame?.startsWith('bar.boss'));
    hud.setBoss(0.3, (3 * Math.PI) / 2 / 0.008);
    expect(fill.alpha).toBe(1);
    hud.setBoss(0.2, (3 * Math.PI) / 2 / 0.008);
    expect(fill.alpha).toBe(0.5);
  });

  it.each([
    ['multiBall', 0, 'MULTI +2 BALLS', 'powerup_multiBall'],
    ['widePaddle', 0, 'WIDE PADDLE 10s', 'powerup_widePaddle'],
    ['laser', 0, 'LASER FIRES 8s', 'powerup_laser'],
    ['bulletTime', 0, 'BULLET TIME FULL', 'powerup_bulletTime'],
    ['firewall', 0, 'WALL CATCHES ONCE', 'powerup_firewall'],
    ['emp', 0, 'EMP CLEARS NEARBY', 'powerup_emp'],
    ['slowMo', 0, 'BULLET TIME', undefined],
    ['slowMoReady', 0, 'PRESS B: BULLET TIME', undefined],
    ['portal', 0, 'HIT THE PORTAL', undefined],
    ['bossIncoming', 0, 'BOSS INCOMING', undefined],
    ['bossDown', 0, 'BOSS DOWN +500', undefined],
    ['lifeLost', 2, '2 LIVES LEFT', undefined],
    ['lifeLost', 1, 'LAST LIFE', undefined],
  ] as const)('says %s (%i) as "%s" in the top band between LEVEL and the lives, off the bricks', (saying, n, text, image) => {
    const w = window as Window & { __TEST__?: boolean; __UI_ELEMENTS__?: UiElement[] };
    w.__TEST__ = true;
    w.__UI_ELEMENTS__ = [];
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    createHud(scene).say(saying, n);
    const words = shown('Text').find((t) => t.text === text)!;
    expect(words.y).toBe(12);
    expect(shown('Image').find((o) => o.texture?.startsWith('powerup_'))?.texture).toBe(image);
    const slot = w.__UI_ELEMENTS__.find((e) => e.name === text)!;
    // LEVEL ends at x309 and the pips start at x588
    expect(slot.bounds.x).toBeGreaterThan(309);
    expect(slot.bounds.x + slot.bounds.w).toBeLessThan(588);
    expect(slot.bounds.y + slot.bounds.h).toBeLessThanOrEqual(24);
    expect(slot.textWidth).toBeLessThanOrEqual(slot.innerWidth);
    delete w.__TEST__;
  });

  it.each([
    ['levelComplete', 3, 'LEVEL 3 COMPLETE'],
    ['escaped', 12, 'SIMULATION ESCAPED! YOU ARE FREE'],
  ] as const)('says %s at 0.38h, where play has stopped, for the 2 s until the next level, over any news in play', (saying, n, text) => {
    const { scene, shown, advance } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    hud.say('slowMoReady');
    hud.say('portal');
    hud.say(saying, n);
    expect(shown('Text').filter((t) => ['PRESS B: BULLET TIME', 'HIT THE PORTAL'].includes(t.text))).toEqual([]);
    const words = shown('Text').find((t) => t.text === text)!;
    expect([words.x > 0, words.y]).toEqual([true, 450 * 0.38]);
    advance(1999);
    expect(shown('Text').some((t) => t.text === text)).toBe(true);
    advance(1);
    expect(shown('Text').some((t) => t.text === text)).toBe(false);
  });

  it('puts HIT THE PORTAL up at once, over older news, since it is the way out', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    hud.say('slowMoReady');
    hud.say('portal');
    expect(shown('Text').map((t) => t.text)).toContain('HIT THE PORTAL');
    expect(shown('Text').map((t) => t.text)).not.toContain('PRESS B: BULLET TIME');
  });

  it('draws the top band above play and the bottom band under the ball, paddle and anything falling', () => {
    const { scene, made } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    hud.showBoss();
    hud.update({ ...state, combo: 3, timers: [{ type: 'laser', left: 1, ending: false }] });
    const top = made.filter((o) => o.y < 24);
    const bottom = made.filter((o) => o.y >= 428);
    expect(new Set(top.map((o) => o.depth))).toEqual(new Set([100]));
    // bricks draw at 3, the paddle at 5 and the ball at 6
    expect(new Set(bottom.map((o) => o.depth))).toEqual(new Set([2]));
    expect(top.length + bottom.length).toBe(made.length);
  });
});
