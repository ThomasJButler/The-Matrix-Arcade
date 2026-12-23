import { describe, expect, it, vi } from 'vitest';
import { FakeObject, fakeScene } from '@/lib/phaser/ui/fake-scene';
import { TOKENS } from '@/lib/phaser/ui/tokens';
import { createHud, type HudState } from './hud';

// the fake object has no setTexture, which news swaps pictures with
(FakeObject.prototype as unknown as { setTexture: (key: string) => FakeObject }).setTexture = function (this: FakeObject, key: string) {
  this.texture = key;
  return this;
};

const state: HudState = { score: 0, distance: 0, streak: 0, time: 0, x: 150, y: 225, falling: false };

const made = () => {
  const made = fakeScene({ key: 'GameScene' });
  const tweens = { add: vi.fn() };
  const scene = made.scene as unknown as { tweens: typeof tweens; add: Record<string, unknown> };
  scene.tweens = tweens;
  scene.add.ellipse = (x: number, y: number, w: number, h: number) => {
    const object = new FakeObject('Ellipse', x, y).setSize(w, h);
    made.made.push(object);
    return object;
  };
  const hud = createHud(made.scene);
  hud.update(state);
  return { ...made, hud, tweens };
};

const box = (o: { x: number; y: number; displayWidth: number; displayHeight: number }) =>
  [o.x, o.y, Math.round(o.displayWidth), Math.round(o.displayHeight)];

describe('Cloud Jumper HUD', () => {
  it('puts SCORE, DISTANCE and STREAK on plates in the top band, filled when made', () => {
    const { shown } = made();
    const plates = shown('NineSlice').filter((o) => o.frame === 'plate');
    // three stat plates and the news plate, all above y30
    expect(plates.map(box)).toEqual([[6, 6, 176, 23], [188, 6, 236, 23], [616, 6, 178, 23], [436, 6, 168, 23]]);
    for (const p of plates) expect(p.y + p.displayHeight).toBeLessThanOrEqual(30);
    expect(shown('Text').map((t) => t.text)).toEqual(expect.arrayContaining(['SCORE 0', 'DISTANCE 0m', 'STREAK 0']));
  });

  it('writes the score, the distance in metres and the streak as they change', () => {
    const { hud, shown } = made();
    hud.update({ ...state, score: 130, distance: 1304.7, streak: 6 });
    expect(shown('Text').map((t) => t.text)).toEqual(expect.arrayContaining(['SCORE 130', 'DISTANCE 1304m', 'STREAK 6']));
  });

  it('fits a 5-digit score, a 6-digit distance and a 3-digit streak inside the slashes', () => {
    const w = window as Window & { __TEST__?: boolean; __UI_ELEMENTS__?: Array<{ name: string; textWidth: number; innerWidth: number }> };
    w.__TEST__ = true;
    w.__UI_ELEMENTS__ = [];
    const { hud } = made();
    hud.update({ ...state, score: 99999, distance: 999999, streak: 999 });
    for (const e of w.__UI_ELEMENTS__) expect(e.textWidth, e.name).toBeLessThanOrEqual(e.innerWidth);
    delete w.__TEST__;
  });

  it('draws the plates under the clouds (5) and above the backdrop, so the action is never covered', () => {
    const { shown } = made();
    for (const o of [...shown('NineSlice'), ...shown('Text')].filter((o) => o.y < 30)) {
      expect(o.depth).toBeGreaterThan(-1);
      expect(o.depth).toBeLessThan(5);
    }
  });

  it('fills the streak bar to ten bounces, and a bar with no streak is empty', () => {
    const { hud, shown } = made();
    const fill = shown('Image').find((o) => o.frame === 'bar.energy.full')!;
    expect(fill.crop?.w).toBe(0);
    hud.update({ ...state, streak: 5 });
    expect(fill.crop?.w).toBeCloseTo(fill.width * 0.5);
    hud.update({ ...state, streak: 25 });
    expect(fill.crop?.w).toBeCloseTo(fill.width);
  });

  it('keeps the streak bar inside the canvas, under its plate', () => {
    const { shown } = made();
    const frame = shown('Image').find((o) => o.frame === 'bar.energy.frame')!;
    expect(frame.x + frame.displayWidth).toBeLessThanOrEqual(800);
    expect(frame.y).toBeGreaterThanOrEqual(28);
  });

  it('follows the player with a halo that grows brighter with the streak', () => {
    const { hud, shown } = made();
    const halo = shown('Image').find((o) => o.texture === 'cj_halo')!;
    expect([halo.x, halo.y]).toEqual([150, 225]);
    const dim = halo.alpha;
    hud.update({ ...state, x: 200, y: 180, streak: 10 });
    expect([halo.x, halo.y]).toEqual([200, 180]);
    expect(halo.alpha).toBeGreaterThan(dim);
  });

  it('shows the floor line only while falling, and breathes it without flashing', () => {
    const { hud, shown } = made();
    const floor = () => shown('Rectangle').find((o) => o.y > 400 && o.width === 800)!;
    expect(floor().visible).toBe(false);
    const seen: number[] = [];
    for (let t = 0; t < 1000; t += 10) {
      hud.update({ ...state, falling: true, time: t });
      seen.push(floor().alpha);
    }
    expect(floor().visible).toBe(true);
    // never below 0.4: it dims and brightens, it never goes out
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(0.4);
    // no jump of more than 0.2 between two frames 10 ms apart
    for (let i = 1; i < seen.length; i++) expect(Math.abs(seen[i] - seen[i - 1])).toBeLessThan(0.2);
    hud.update({ ...state, falling: false, time: 1000 });
    expect(floor().visible).toBe(false);
  });

  it('says FALLING! once as the drop starts, not on every frame of it', () => {
    const { hud, shown } = made();
    const says = () => shown('Text').filter((t) => t.visible && t.text === 'FALLING!').length;
    hud.update({ ...state, falling: true, time: 0 });
    expect(says()).toBe(1);
    hud.update({ ...state, falling: true, time: 16 });
    expect(says()).toBe(1);
  });

  it('builds its text once: landing, pickups, storms and death make no new Text', () => {
    const { hud, shown } = made();
    const before = shown('Text').length;
    hud.landed(150, 240, 0xccffcc, 5);
    hud.pickedUp('gem', 200, 100, 100);
    hud.stormed(150, 240, 4);
    hud.closeCall();
    hud.died(150, 240, true);
    expect(shown('Text')).toHaveLength(before);
  });

  it.each([
    ['a landing on the fifth bounce', (h: ReturnType<typeof createHud>) => h.landed(1, 1, 1, 5), '5 BOUNCES', TOKENS.warning, 1200],
    ['a storm after a short streak', (h: ReturnType<typeof createHud>) => h.stormed(1, 1, 1), 'STORM!', TOKENS.error, 1200],
    ['a storm that ends a long streak', (h: ReturnType<typeof createHud>) => h.stormed(1, 1, 3), 'STREAK LOST', TOKENS.error, 1200],
    ['a close call', (h: ReturnType<typeof createHud>) => h.closeCall(), 'CLOSE CALL', TOKENS.accent, 1200],
    ['a pickup with its points', (h: ReturnType<typeof createHud>) => h.pickedUp('coin', 1, 1, 100), 'COIN +100', TOKENS.primary, 1000],
    ['a bird', (h: ReturnType<typeof createHud>) => h.died(1, 1, true), 'HIT!', TOKENS.error, 1500],
    ['a fall', (h: ReturnType<typeof createHud>) => h.died(1, 1, false), 'FELL!', TOKENS.error, 1500],
  ])('says %s as "%s" in its colour for %i ms', (_name, say, text, colour, ms) => {
    const { hud, shown, advance } = made();
    say(hud);
    const line = shown('Text').find((t) => t.text === text)!;
    expect(line.visible).toBe(true);
    expect(line.colour).toBe(colour);
    advance(ms - 1);
    expect(line.visible).toBe(true);
    advance(1);
    expect(line.visible).toBe(false);
  });

  it('says nothing on a landing that is not a multiple of five', () => {
    const { hud, shown } = made();
    hud.landed(1, 1, 1, 4);
    expect(shown('Text').filter((t) => t.visible && /BOUNCES/.test(t.text))).toEqual([]);
  });

  it('keeps its news plate between the distance and the streak plates', () => {
    const { hud, shown } = made();
    hud.closeCall();
    const news = shown('NineSlice').filter((o) => o.frame === 'plate' && o.visible && o.x === 436);
    expect(box(news[0])).toEqual([436, 6, 168, 23]);
    expect(news[0].x).toBeGreaterThanOrEqual(188 + 236);
    expect(news[0].x + news[0].displayWidth).toBeLessThanOrEqual(616);
  });

  it('shows a pickup with its picture beside the word', () => {
    const { hud, shown } = made();
    hud.pickedUp('star', 1, 1, 100);
    const badge = shown('Image').find((o) => o.texture === 'collectible_sprite_star')!;
    expect(badge.visible).toBe(true);
    hud.closeCall();
    expect(badge.visible).toBe(false);
  });

  it('puts a ring and a burst of squares under a landing, each one gone by its own tween', () => {
    const { hud, tweens } = made();
    hud.landed(150, 240, 0x00ffaa, 1);
    // one ring and six squares
    expect(tweens.add).toHaveBeenCalledTimes(7);
    for (const [config] of tweens.add.mock.calls) expect(config.alpha).toBe(0);
  });

  it('hides the halo and the floor line when the player is dead', () => {
    const { hud, shown } = made();
    hud.update({ ...state, falling: true });
    hud.died(150, 240, false);
    expect(shown('Image').find((o) => o.texture === 'cj_halo')!.visible).toBe(false);
    expect(shown('Rectangle').find((o) => o.width === 800)!.visible).toBe(false);
  });
});
