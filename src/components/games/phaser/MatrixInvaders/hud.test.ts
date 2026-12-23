import { describe, expect, it } from 'vitest';
import { fakeScene } from '@/lib/phaser/ui/fake-scene';
import type { UiElement } from '@/lib/phaser/ui/registry';
import { createHud, type HudState } from './hud';

const state = (over: Partial<HudState> = {}): HudState => ({
  score: 0, wave: 1, highScore: 0, combo: 0, health: 1, charge: 1, ready: false, time: 0, ...over,
});

const at = (o: { x: number; y: number; displayWidth: number; displayHeight: number }) =>
  [o.x, o.y, Math.round(o.displayWidth), Math.round(o.displayHeight)];

describe('Invaders HUD', () => {
  it('puts SCORE, WAVE and HI on plates in the top band, y3 to y25, each wide enough for its number', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    createHud(scene);
    const plates = shown('NineSlice').filter((o) => o.frame === 'plate' && o.y < 28);
    expect(plates.map((o) => at(o).slice(0, 3))).toEqual([[6, 3, 164], [176, 3, 123], [660, 3, 134]]);
    for (const o of plates) expect(o.y + o.displayHeight).toBeLessThanOrEqual(28);
    expect(shown('Text').map((t) => t.text).slice(0, 3)).toEqual(['SCORE 0', 'WAVE 1', 'HI 0']);
  });

  it('writes five-digit scores and a two-digit wave inside their plates', () => {
    const w = window as Window & { __TEST__?: boolean; __UI_ELEMENTS__?: UiElement[] };
    w.__TEST__ = true;
    w.__UI_ELEMENTS__ = [];
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    createHud(scene).update(state({ score: 99999, wave: 99, highScore: 99999 }));
    expect(shown('Text').map((t) => t.text).slice(0, 3)).toEqual(['SCORE 99999', 'WAVE 99', 'HI 99999']);
    const plates = w.__UI_ELEMENTS__.filter((e) => ['SCORE', 'WAVE', 'HI'].includes(e.name));
    expect(plates).toHaveLength(3);
    for (const p of plates) expect(p.textWidth).toBeLessThanOrEqual(p.innerWidth);
    delete w.__TEST__;
  });

  it('shows COMBO on a plate in the bottom band, centred under the ship, and hides it at 0', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const combo = () => shown('NineSlice').filter((o) => o.frame === 'plate')[3];
    const words = () => shown('Text').find((t) => t.text.startsWith('COMBO'));
    hud.update(state({ combo: 0 }));
    expect([combo().visible, words()?.visible]).toEqual([false, false]);
    hud.update(state({ combo: 12 }));
    expect([combo().visible, words()?.visible, words()?.text]).toEqual([true, true, 'COMBO 12x']);
    expect(at(combo()).slice(0, 3)).toEqual([328, 428, 144]);
  });

  it('shows HP and the kit health bar at the bottom left, its low fill below 30%', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const [frame, fill] = shown('Image').filter((o) => o.frame?.startsWith('bar.health'));
    const label = shown('Text').find((t) => t.text === 'HP')!;
    expect([label.x, label.originX, label.fontSize]).toEqual([8, 0, 8]);
    expect([frame.x, frame.y, frame.displayHeight]).toEqual([26, 430, 16]);
    expect(label.x + label.displayWidth).toBeLessThan(frame.x);
    hud.update(state({ health: 0.25 }));
    expect([fill.frame, fill.crop?.w]).toEqual(['bar.health.low', fill.width * 0.25]);
  });

  it('shows [B] and the bullet-time charge on the kit energy bar at the bottom right', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const [frame, fill] = shown('Image').filter((o) => o.frame?.startsWith('bar.energy'));
    const key = shown('Text').find((t) => t.text === '[B]')!;
    expect([frame.x, frame.y, frame.displayHeight]).toEqual([652, 432, 14]);
    expect(frame.x + frame.displayWidth).toBeLessThanOrEqual(794);
    expect([key.x, key.originX]).toEqual([648, 1]);
    hud.update(state({ charge: 0.4 }));
    expect(fill.crop?.w).toBeCloseTo(fill.width * 0.4);
  });

  it('pulses the energy fill while bullet time is ready, as the old meter did, and holds it still otherwise', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const [frame, fill] = shown('Image').filter((o) => o.frame?.startsWith('bar.energy'));
    // the old meter: 0.75 + 0.25 * sin(time * 0.008), lowest at 3pi/2
    hud.update(state({ ready: true, time: (3 * Math.PI) / 2 / 0.008 }));
    expect([frame.alpha, fill.alpha]).toEqual([1, 0.5]);
    hud.update(state({ ready: false, time: (3 * Math.PI) / 2 / 0.008 }));
    expect(fill.alpha).toBe(1);
  });

  it('says wave complete in the toast slot at 0.38h, with the medkit, inside its plate', () => {
    const w = window as Window & { __TEST__?: boolean; __UI_ELEMENTS__?: UiElement[] };
    w.__TEST__ = true;
    w.__UI_ELEMENTS__ = [];
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    createHud(scene).say('waveComplete');
    const words = shown('Text').find((t) => t.text === 'WAVE COMPLETE - HEALTH RESTORED')!;
    expect([words.y, shown('Image').some((o) => o.frame === 'icon.medkit')]).toEqual([450 * 0.38, true]);
    const slot = w.__UI_ELEMENTS__.find((e) => e.name === 'WAVE COMPLETE - HEALTH RESTORED')!;
    expect(slot.textWidth).toBeLessThanOrEqual(slot.innerWidth);
    delete w.__TEST__;
  });

  it('says BOSS INCOMING in the error token for the 1.5 s before the boss lands', () => {
    const { scene, shown, advance } = fakeScene({ key: 'GameScene' });
    createHud(scene).say('bossIncoming');
    const words = shown('Text').find((t) => t.text === 'BOSS INCOMING')!;
    expect([words.colour, words.y]).toEqual(['#FF3366', 450 * 0.38]);
    advance(1500);
    expect(shown('Text').some((t) => t.text === 'BOSS INCOMING')).toBe(false);
  });

  it('says BULLET TIME in the top band between WAVE and HI, off the invaders', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    createHud(scene).say('bulletTime');
    const [, wave, hi, , slot] = shown('NineSlice');
    const words = shown('Text').find((t) => t.text === 'BULLET TIME')!;
    expect(words.y).toBe(14);
    expect(slot.y + slot.displayHeight).toBeLessThanOrEqual(28);
    expect(slot.x).toBeGreaterThan(wave.x + wave.displayWidth);
    expect(slot.x + slot.displayWidth).toBeLessThan(hi.x);
  });

  it.each([
    ['bulletTimeReady', 'BULLET TIME READY', undefined],
    ['rapidFire', 'RAPID FIRE RATE 2.5X 8s', 'icon.smg'],
    ['shield', 'SHIELD BLOCKS 1 HIT', undefined],
    ['scoreMultiplier', '2X SCORE DOUBLE 8s', undefined],
    ['bomb', 'BOMB CLEARS THE SCREEN', 'icon.grenade'],
  ] as const)('says %s as "%s" in the same gap, its text inside its plate', (saying, text, badge) => {
    const w = window as Window & { __TEST__?: boolean; __UI_ELEMENTS__?: UiElement[] };
    w.__TEST__ = true;
    w.__UI_ELEMENTS__ = [];
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    createHud(scene).say(saying);
    const [, wave, hi, , slot] = shown('NineSlice');
    expect(shown('Text').find((t) => t.text === text)?.y).toBe(14);
    expect(shown('Image').find((o) => o.frame?.startsWith('icon.'))?.frame).toBe(badge);
    expect(slot.x).toBeGreaterThan(wave.x + wave.displayWidth);
    expect(slot.x + slot.displayWidth).toBeLessThan(hi.x);
    const entry = w.__UI_ELEMENTS__.find((e) => e.name === text)!;
    expect(entry.textWidth).toBeLessThanOrEqual(entry.innerWidth);
    delete w.__TEST__;
  });

  it('holds the boss bar still in the top band centre, x320 to x480, only while a boss is up', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const boss = () => shown('Image').filter((o) => o.frame?.startsWith('bar.boss'));
    expect(boss()).toEqual([]);
    hud.showBoss();
    const [frame, fill] = boss();
    expect(at(frame)).toEqual([320, 4, 160, 19]);
    hud.setBoss(0.5, 0);
    expect(fill.crop?.w).toBe(fill.width / 2);
    hud.hideBoss();
    expect(boss()).toEqual([]);
  });

  it('pulses the boss fill below 25%, where the boss enrages, as the old bar turned red there', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    hud.showBoss();
    const [, fill] = shown('Image').filter((o) => o.frame?.startsWith('bar.boss'));
    hud.setBoss(0.3, (3 * Math.PI) / 2 / 0.008);
    expect(fill.alpha).toBe(1);
    hud.setBoss(0.2, (3 * Math.PI) / 2 / 0.008);
    expect(fill.alpha).toBe(0.5);
  });

  it('keeps mid-play news off the boss bar: none from BOSS INCOMING until the boss goes', () => {
    const { scene, shown, advance } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const said = () => shown('Text').some((t) => t.text === 'BULLET TIME');
    hud.say('bossIncoming');
    advance(1500);
    hud.showBoss();
    hud.say('bulletTime');
    expect(said()).toBe(false);
    hud.hideBoss();
    hud.say('bulletTime');
    expect(said()).toBe(true);
  });

  it('draws plates, bars and labels above play, bullets and scanlines included', () => {
    const { scene, made } = fakeScene({ key: 'GameScene' });
    createHud(scene).showBoss();
    expect(new Set(made.map((o) => o.depth))).toEqual(new Set([100]));
  });
});
