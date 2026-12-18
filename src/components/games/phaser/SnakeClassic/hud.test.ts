import { describe, expect, it, vi } from 'vitest';
import { FakeObject, fakeScene } from '@/lib/phaser/ui/fake-scene';
import { TOKENS } from '@/lib/phaser/ui/tokens';
import { GAME_CONFIG, POWERUP_DEFS, POWERUP_ORDER } from './config';
import { createHud, speedFill, type HudState } from './hud';

// the fake object has no setTexture, which a news line swaps its picture
(FakeObject.prototype as unknown as { setTexture: (key: string) => FakeObject }).setTexture = function (this: FakeObject, key: string) {
  this.texture = key;
  return this;
};

const state: HudState = { score: 0, highScore: 0, level: 1, speed: GAME_CONFIG.INITIAL_SPEED, foodEaten: 0, time: 0, timers: [] };

const made = () => {
  const made = fakeScene({ key: 'GameScene' });
  const tweens = { add: vi.fn() };
  (made.scene as unknown as { tweens: typeof tweens }).tweens = tweens;
  const hud = createHud(made.scene);
  hud.update(state);
  return { ...made, hud, tweens };
};

const box = (o: { x: number; y: number; displayWidth: number; displayHeight: number }) =>
  [o.x, o.y, Math.round(o.displayWidth), Math.round(o.displayHeight)];

describe('Snake HUD', () => {
  it('puts SCORE, HIGH and LEVEL on plates down the left column, filled when made', () => {
    const { shown } = made();
    const plates = shown('NineSlice').filter((o) => o.frame === 'plate');
    expect(plates.slice(0, 3).map(box)).toEqual([[20, 46, 124, 23], [20, 102, 124, 23], [20, 158, 124, 23]]);
    const words = shown('Text').map((t) => t.text);
    expect(words).toEqual(expect.arrayContaining(['SCORE', 'HIGH', 'LEVEL', '00000', '1']));
  });

  it('keeps a five-digit score and a six-digit one inside the slashes', () => {
    const w = window as Window & { __TEST__?: boolean; __UI_ELEMENTS__?: Array<{ name: string; textWidth: number; innerWidth: number }> };
    w.__TEST__ = true;
    w.__UI_ELEMENTS__ = [];
    const { hud } = made();
    hud.update({ ...state, score: 99999, highScore: 123456 });
    for (const e of w.__UI_ELEMENTS__) expect(e.textWidth, e.name).toBeLessThanOrEqual(e.innerWidth);
    delete w.__TEST__;
  });

  it('writes the score, high score, level and food as they change', () => {
    const { hud, shown } = made();
    hud.update({ ...state, score: 130, highScore: 420, level: 3, foodEaten: 13 });
    const words = shown('Text').map((t) => t.text);
    expect(words).toEqual(expect.arrayContaining(['00130', '00420', '3', 'FOOD 13']));
  });

  it('shows the speed as a bar that fills as the snake quickens, floored at a fifth, and as steps a second', () => {
    expect(speedFill(GAME_CONFIG.INITIAL_SPEED)).toBe(0.2);
    expect(speedFill(GAME_CONFIG.MIN_SPEED)).toBe(1);
    expect(speedFill(GAME_CONFIG.INITIAL_SPEED + GAME_CONFIG.SPEED_POWERUP_BONUS)).toBe(0.2);
    const { hud, shown } = made();
    const fill = shown('Image').find((o) => o.frame === 'bar.energy.full')!;
    expect(fill.crop?.w).toBeCloseTo(fill.width * 0.2);
    expect(shown('Text').map((t) => t.text)).toContain('6.7/S');
    hud.update({ ...state, speed: 100 });
    expect(fill.crop?.w).toBeCloseTo(fill.width * 0.5);
    expect(shown('Text').map((t) => t.text)).toContain('10.0/S');
  });

  it('keeps every left-column part left of the wall at x164 and the right column right of x516', () => {
    const { shown } = made();
    const parts = [...shown('NineSlice'), ...shown('Image')];
    for (const o of parts) {
      const inLeft = o.x + o.displayWidth <= 164;
      const inRight = o.x >= 516;
      expect(inLeft || inRight, `${o.frame ?? o.texture} at ${o.x}`).toBe(true);
      expect(o.x + o.displayWidth).toBeLessThanOrEqual(GAME_CONFIG.WIDTH);
    }
  });

  it('lists all seven power-ups as rows of one 16 px picture each, dim until they run, with no timer bar', () => {
    const { shown } = made();
    const pictures = shown('Image').filter((o) => o.texture?.startsWith('powerup_') && o.x > 516);
    expect(pictures.map((o) => o.texture)).toEqual(POWERUP_ORDER.map((t) => `powerup_${t}`));
    expect(pictures.map((o) => [o.x, Math.round(o.displayWidth)])).toEqual(POWERUP_ORDER.map(() => [530, 16]));
    expect(pictures.map((o) => o.alpha)).toEqual(POWERUP_ORDER.map(() => 0.35));
    expect(pictures.map((o) => o.y)).toEqual([58, 96, 134, 172, 210, 248, 286]);
    // the speed bar is the only energy bar
    expect(shown('Image').filter((o) => o.frame === 'bar.energy.frame')).toHaveLength(1);
  });

  it('lights a running power-up row in its own colour with a bar that drains, and puts it out when it ends', () => {
    const { hud, shown } = made();
    hud.update({ ...state, timers: [{ type: 'ghost', left: 0.5, ending: false }] });
    const bars = shown('Image').filter((o) => o.frame === 'bar.energy.frame');
    const fills = shown('Image').filter((o) => o.frame === 'bar.energy.full');
    expect(bars).toHaveLength(2);
    // the fourth row starts at y160, its bar 16 below and 8 tall
    expect(box(bars[1])).toEqual([546, 176, 79, 8]);
    expect(fills[1].crop?.w).toBeCloseTo(fills[1].width * 0.5);
    const name = shown('Text').find((t) => t.text === 'GHOST')!;
    expect(name.colour).toBe(`#${POWERUP_DEFS.ghost.color.toString(16).toUpperCase().padStart(6, '0')}`);
    expect(name.alpha).toBe(1);
    hud.update({ ...state, timers: [{ type: 'ghost', left: 0.25, ending: false }] });
    expect(fills[1].crop?.w).toBeCloseTo(fills[1].width * 0.25);
    hud.update(state);
    expect(shown('Image').filter((o) => o.frame === 'bar.energy.frame')).toHaveLength(1);
    expect(shown('Text').find((t) => t.text === 'GHOST')!.alpha).toBe(0.6);
  });

  it('shows how many 2X pickups are left in its row, and goes back to its name', () => {
    const { hud, shown } = made();
    hud.update({ ...state, timers: [{ type: 'double', left: 1, ending: false, text: '2X x3' }] });
    expect(shown('Text').map((t) => t.text)).toContain('2X x3');
    hud.update({ ...state, timers: [{ type: 'double', left: 1 / 3, ending: true, text: '2X x1' }] });
    expect(shown('Text').map((t) => t.text)).toContain('2X x1');
    hud.update(state);
    expect(shown('Text').map((t) => t.text)).toContain('2X');
  });

  it('blinks a power-up about to end, 150 ms on and 150 ms at 0.3, picture, name and bar together', () => {
    const { hud, shown } = made();
    const ending = [{ type: 'reverse' as const, left: 0.1, ending: true }];
    const looks = () => [
      shown('Image').find((o) => o.texture === 'powerup_reverse' && o.x > 516)!.alpha,
      shown('Text').find((t) => t.text === 'REVERSE')!.alpha,
      shown('Image').filter((o) => o.frame === 'bar.energy.full')[1].alpha,
    ];
    hud.update({ ...state, time: 100, timers: ending });
    expect(looks()).toEqual([1, 1, 1]);
    hud.update({ ...state, time: 200, timers: ending });
    expect(looks()).toEqual([0.3, 0.3, 0.3]);
    hud.update({ ...state, time: 200, timers: [{ ...ending[0], ending: false }] });
    expect(looks()).toEqual([1, 1, 1]);
  });

  it('builds its text once: running power-ups and news make no new Text', () => {
    const { hud, shown } = made();
    const before = shown('Text').length;
    hud.update({ ...state, time: 50, timers: [{ type: 'hyper', left: 1, ending: false }] });
    hud.update({ ...state, time: 90, timers: [{ type: 'hyper', left: 0.9, ending: false }, { type: 'glitch', left: 1, ending: false }] });
    hud.ate(10, false, 1);
    hud.pickedUp('ghost');
    hud.levelUp(2);
    hud.crashed();
    expect(shown('Text')).toHaveLength(before);
  });

  it('has no news up until something happens, then says it in the left column gap, off the board', () => {
    const { hud, shown } = made();
    const line = () => shown('Text').find((t) => t.visible && t.text.startsWith('+'));
    expect(line()).toBeUndefined();
    hud.ate(10, false, 1);
    expect(line()?.text).toBe('+10');
    expect(line()?.colour).toBe(TOKENS.primary);
    const back = shown('NineSlice').filter((o) => o.frame === 'plate' && o.visible && o.y === 254);
    expect(back.map(box)).toEqual([[6, 254, 152, 23]]);
    expect(back[0].x + back[0].displayWidth).toBeLessThan(164);
  });

  it.each([
    ['a plain eat', (h: ReturnType<typeof createHud>) => h.ate(20, false, 2), '+20', TOKENS.primary, 600],
    ['a bonus eat', (h: ReturnType<typeof createHud>) => h.ate(20, true, 5), 'BONUS +20', TOKENS.accent, 900],
    ['a streak of five', (h: ReturnType<typeof createHud>) => h.ate(10, false, 10), 'STREAK 10', TOKENS.warning, 900],
    ['a level up', (h: ReturnType<typeof createHud>) => h.levelUp(4), 'LEVEL 4', TOKENS.accent, 1800],
    ['a crash', (h: ReturnType<typeof createHud>) => h.crashed(), 'CRASH', TOKENS.error, 1500],
    ['a broken shield', (h: ReturnType<typeof createHud>) => h.shieldBroke(), 'SHIELD GONE', TOKENS.light, 1200],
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

  it('says a pickup by name in its own colour with its picture, and the newest news replaces the last', () => {
    const { hud, shown } = made();
    hud.pickedUp('shield');
    const badge = () => shown('Image').find((o) => o.texture === 'powerup_shield' && o.x < 164)!;
    expect(badge().visible).toBe(true);
    const line = shown('Text').find((t) => t.text === 'SHIELD' && t.x < 164)!;
    expect(line.colour).toBe(`#${POWERUP_DEFS.shield.color.toString(16).toUpperCase()}`);
    hud.ate(10, false, 1);
    expect(shown('Image').filter((o) => o.x < 164 && o.visible && o.texture?.startsWith('powerup_'))).toEqual([]);
    expect(line.text).toBe('+10');
  });

  it('pops the LEVEL label when the level goes up, as the old number did', () => {
    const { hud, tweens, shown } = made();
    hud.levelUp(2);
    const label = shown('Text').find((t) => t.text === 'LEVEL')!;
    expect(tweens.add).toHaveBeenCalledWith(expect.objectContaining({ targets: label, scale: { from: 1.5, to: 1 }, duration: 300 }));
  });
});
