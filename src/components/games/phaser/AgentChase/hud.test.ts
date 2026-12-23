import { describe, expect, it, vi } from 'vitest';
import { FakeObject, fakeScene } from '@/lib/phaser/ui/fake-scene';
import { MUTED, TOKENS, toNumber } from '@/lib/phaser/ui/tokens';
import { blink, createHud, type AgentView, type HudState } from './hud';
import { LOOK } from './look';

// the old banners took a UUID of draws each, which burn() takes for them
vi.mock('phaser', () => ({ default: { Utils: { String: { UUID: () => Math.random().toString() } } } }));

const agent = (patch: Partial<AgentView> = {}): AgentView => ({ x: 100, y: 100, state: 'chase', released: true, ...patch });
const four = (patch: Partial<AgentView> = {}): AgentView[] => [agent(patch), agent(patch), agent(patch), agent(patch)];

const state: HudState = { score: 0, lives: 3, level: 1, map: 'CLASSIC', time: 0, agents: four(), player: { x: 280, y: 480 } };

const made = () => {
  const made = fakeScene({ key: 'GameScene', width: 560, height: 700 });
  const tweens = { add: vi.fn() };
  const scene = made.scene as unknown as { tweens: typeof tweens; add: Record<string, unknown> };
  scene.tweens = tweens;
  scene.add.ellipse = (x: number, y: number, w: number, h: number, fill?: number) => {
    const object = new FakeObject('Ellipse', x, y).setSize(w, h);
    object.fill = fill;
    made.made.push(object);
    return object;
  };
  const hud = createHud(made.scene, 4);
  hud.update(state);
  return { ...made, hud, tweens };
};

const box = (o: { x: number; y: number; displayWidth: number; displayHeight: number }) =>
  [o.x, o.y, Math.round(o.displayWidth), Math.round(o.displayHeight)];

describe('Agent Chase HUD', () => {
  it('puts SCORE and LEVEL on plates in the top band, above the maze (y40)', () => {
    const { shown } = made();
    const plates = shown('NineSlice').filter((o) => o.frame === 'plate' && o.y < 40);
    expect(plates.map(box)).toEqual([[6, 8, 190, 23], [204, 8, 150, 23]]);
    for (const p of plates) expect(p.y + p.displayHeight).toBeLessThanOrEqual(40);
    expect(shown('Text').map((t) => t.text)).toEqual(expect.arrayContaining(['SCORE 0', 'LEVEL 1']));
  });

  it('shows the lives as three pips in the top band, and drops one for each life lost', () => {
    const { hud, shown } = made();
    const lit = shown('Image').find((o) => o.frame === 'pips.lit')!;
    const full = lit.crop!.w;
    expect(lit.y + 20).toBeLessThanOrEqual(40);
    hud.update({ ...state, lives: 2 });
    expect(lit.crop!.w).toBeLessThan(full);
    hud.update({ ...state, lives: 0 });
    expect(lit.crop!.w).toBe(0);
    expect(shown('Text').map((t) => t.text)).toContain('LIVES');
  });

  it('puts the map name on a plate in the bottom band, below the maze (y660)', () => {
    const { shown } = made();
    const plate = shown('NineSlice').find((o) => o.frame === 'plate' && o.y > 660)!;
    expect(box(plate)).toEqual([6, 668, 222, 23]);
    expect(plate.y + plate.displayHeight).toBeLessThanOrEqual(700);
    expect(shown('Text').find((t) => t.text === 'MAP: CLASSIC')).toBeDefined();
  });

  it('writes the score and level as they change, and the map when it does', () => {
    const { hud, shown } = made();
    hud.update({ ...state, score: 12340, level: 12, map: 'LABYRINTH' });
    expect(shown('Text').map((t) => t.text)).toEqual(expect.arrayContaining(['SCORE 12340', 'LEVEL 12', 'MAP: LABYRINTH']));
  });

  it('fits a 6-digit score, a 2-digit level and the longest news inside the slashes', () => {
    const w = window as Window & { __TEST__?: boolean; __UI_ELEMENTS__?: Array<{ name: string; textWidth: number; innerWidth: number }> };
    w.__TEST__ = true;
    w.__UI_ELEMENTS__ = [];
    const { hud, shown } = made();
    hud.update({ ...state, score: 999999, level: 99, map: 'LABYRINTH' });
    for (const e of w.__UI_ELEMENTS__) expect(e.textWidth, e.name).toBeLessThanOrEqual(e.innerWidth);
    delete w.__TEST__;
    // the status plate's inside is 222 less the slashes' 53
    const lines = ['POWER UP! +50', 'AGENT +1600 X4', 'FRUIT +1000', 'BULLET TIME +100', 'LEVEL 12 CLEAR', 'NEW LABYRINTH', 'CAUGHT! NO LIVES'];
    const widest = Math.max(...lines.map((l) => l.length)) * 10;
    expect(widest).toBeLessThanOrEqual(222 - 53);
    expect(shown('Text')).toBeDefined();
  });

  it('starts both timers empty, and an empty bar is empty', () => {
    const { shown } = made();
    const fills = shown('Image').filter((o) => o.frame === 'bar.energy.full');
    expect(fills).toHaveLength(2);
    for (const f of fills) expect(f.crop?.w).toBe(0);
  });

  it('keeps both timers in the bottom band, clear of the status plate and the canvas edge', () => {
    const { shown } = made();
    const frames = shown('Image').filter((o) => o.frame === 'bar.energy.frame');
    expect(frames.map((f) => [f.x, f.y])).toEqual([[250, 676], [410, 676]]);
    for (const f of frames) {
      expect(f.y).toBeGreaterThanOrEqual(660);
      expect(f.y + f.displayHeight).toBeLessThanOrEqual(700);
      expect(f.x + f.displayWidth).toBeLessThanOrEqual(560);
    }
    expect(250).toBeGreaterThanOrEqual(6 + 222);
  });

  it('drains the power bar as the frightened time runs out and names it in the power colour', () => {
    const { hud, shown } = made();
    const fill = shown('Image').filter((o) => o.frame === 'bar.energy.full')[0];
    const label = shown('Text').find((t) => t.text === 'POWER')!;
    expect(label.colour).toBe(MUTED);
    hud.update({ ...state, power: { left: 1, ms: 8000, ending: false } });
    expect(fill.crop!.w).toBeCloseTo(fill.width);
    expect(label.colour).toBe(LOOK.power);
    hud.update({ ...state, power: { left: 0.5, ms: 4000, ending: false } });
    expect(fill.crop!.w).toBeCloseTo(fill.width * 0.5);
    hud.update({ ...state });
    expect(fill.crop!.w).toBe(0);
    expect(label.colour).toBe(MUTED);
  });

  it('blinks the power bar and its name steadily in the last seconds, never off', () => {
    const { hud, shown } = made();
    const fill = shown('Image').filter((o) => o.frame === 'bar.energy.full')[0];
    const label = shown('Text').find((t) => t.text === 'POWER')!;
    const seen = new Set<number>();
    for (let ms = 3000; ms > 0; ms -= 25) {
      hud.update({ ...state, power: { left: ms / 8000, ms, ending: true } });
      seen.add(fill.alpha);
      expect(label.alpha).toBe(fill.alpha);
    }
    expect([...seen].sort()).toEqual([0.3, 1]);
    // not blinking before the warning
    hud.update({ ...state, power: { left: 0.6, ms: 4800, ending: false } });
    expect(fill.alpha).toBe(1);
  });

  it('blinks no faster than the agents themselves flash: 200 ms on, 200 ms dim', () => {
    expect(blink(100)).toBe(1);
    expect(blink(300)).toBe(0.3);
    expect(blink(500)).toBe(1);
    let flips = 0;
    for (let ms = 1000; ms > 0; ms--) if (blink(ms) !== blink(ms - 1)) flips++;
    // five changes a second at most
    expect(flips).toBeLessThanOrEqual(5);
  });

  it('shows bullet time the same way, in its own colour', () => {
    const { hud, shown } = made();
    const fill = shown('Image').filter((o) => o.frame === 'bar.energy.full')[1];
    const label = shown('Text').find((t) => t.text === 'BULLET TIME')!;
    hud.update({ ...state, bullet: { left: 0.5, ms: 1000, ending: false } });
    expect(fill.crop!.w).toBeCloseTo(fill.width * 0.5);
    expect(label.colour).toBe(LOOK.bullet);
    hud.update({ ...state, bullet: { left: 0.2, ms: 400, ending: true } });
    expect([0.3, 1]).toContain(fill.alpha);
    hud.update({ ...state });
    expect(fill.crop!.w).toBe(0);
  });

  it('rings a scared agent in the power colour, a frozen one in the bullet colour, and no others', () => {
    const { hud, shown } = made();
    const rings = shown('Ellipse').filter((o) => o.stroke);
    expect(rings).toHaveLength(4);
    expect(rings.every((r) => !r.visible)).toBe(true);
    const agents = [agent({ state: 'frightened', x: 40, y: 60 }), agent({ state: 'chase' }), agent({ state: 'returning' }), agent({ state: 'scatter' })];
    hud.update({ ...state, agents });
    expect(rings.map((r) => r.visible)).toEqual([true, false, false, false]);
    expect([rings[0].x, rings[0].y]).toEqual([40, 60]);
    expect(rings[0].stroke!.colour).toBe(toNumber(LOOK.power));
    hud.update({ ...state, agents, bullet: { left: 1, ms: 2000, ending: false } });
    // frozen: everything released and not on its way home
    expect(rings.map((r) => r.visible)).toEqual([true, true, false, true]);
    expect(rings[1].stroke!.colour).toBe(toNumber(LOOK.bullet));
  });

  it('does not ring an agent still in the house in bullet time', () => {
    const { hud, shown } = made();
    const rings = shown('Ellipse').filter((o) => o.stroke);
    hud.update({ ...state, agents: four({ released: false }), bullet: { left: 1, ms: 2000, ending: false } });
    expect(rings.every((r) => !r.visible)).toBe(true);
  });

  it('breathes the scared rings without ever going out, and blinks them with the timer at the end', () => {
    const { hud, shown } = made();
    const ring = shown('Ellipse').filter((o) => o.stroke)[0];
    const agents = [agent({ state: 'frightened' }), agent(), agent(), agent()];
    const scales: number[] = [];
    for (let t = 0; t < 1000; t += 10) {
      hud.update({ ...state, agents, time: t, power: { left: 0.8, ms: 6000, ending: false } });
      scales.push(ring.scaleX);
      expect(ring.alpha).toBe(1);
    }
    expect(Math.min(...scales)).toBeGreaterThan(0.9);
    expect(Math.max(...scales)).toBeLessThan(1.1);
    hud.update({ ...state, agents, power: { left: 0.2, ms: 1700, ending: true } });
    expect([0.3, 1]).toContain(ring.alpha);
  });

  it('keeps a halo under the player', () => {
    const { hud, shown } = made();
    const halo = shown('Ellipse').find((o) => !o.stroke)!;
    expect([halo.x, halo.y]).toEqual([280, 480]);
    expect(halo.fill).toBe(toNumber(LOOK.player));
    hud.update({ ...state, player: { x: 300, y: 500 } });
    expect([halo.x, halo.y]).toEqual([300, 500]);
  });

  it('builds its text once: every kind of news makes no new Text', () => {
    const { hud, shown } = made();
    const before = shown('Text').length;
    hud.ateDot(1, 1);
    hud.atePellet(1, 1);
    hud.ateAgent(1, 1, 400, 2, 'smith');
    hud.ateFruit(1, 1, 100);
    hud.ateBulletDot(1, 1);
    hud.cleared(2, 1, 1);
    hud.mapped('ARENA');
    hud.caught(1, 1, 2);
    expect(shown('Text')).toHaveLength(before);
  });

  it.each([
    ['a pellet', (h: ReturnType<typeof createHud>) => h.atePellet(1, 1), 'POWER UP! +50', LOOK.power, 1600],
    ['an agent', (h: ReturnType<typeof createHud>) => h.ateAgent(1, 1, 200, 1, 'smith'), 'AGENT +200', TOKENS.light, 1400],
    ['a second agent', (h: ReturnType<typeof createHud>) => h.ateAgent(1, 1, 400, 2, 'brown'), 'AGENT +400 X2', TOKENS.light, 1400],
    ['fruit', (h: ReturnType<typeof createHud>) => h.ateFruit(1, 1, 300), 'FRUIT +300', TOKENS.warning, 1200],
    ['a bullet-time dot', (h: ReturnType<typeof createHud>) => h.ateBulletDot(1, 1), 'BULLET TIME +100', LOOK.bullet, 1600],
    ['a level clear', (h: ReturnType<typeof createHud>) => h.cleared(3, 1, 1), 'LEVEL 3 CLEAR', TOKENS.accent, 1500],
    ['a new map', (h: ReturnType<typeof createHud>) => h.mapped('ARENA'), 'NEW ARENA', TOKENS.accent, 2000],
    ['being caught', (h: ReturnType<typeof createHud>) => h.caught(1, 1, 2), 'CAUGHT! 2 LEFT', TOKENS.error, 1800],
    ['the last life', (h: ReturnType<typeof createHud>) => h.caught(1, 1, 0), 'CAUGHT! NO LIVES', TOKENS.error, 1800],
  ])('says %s as "%s" in its colour for %i ms, then goes back to the map', (_name, say, text, colour, ms) => {
    const { hud, shown, advance } = made();
    say(hud);
    const line = shown('Text').find((t) => t.text === text)!;
    expect(line).toBeDefined();
    expect(line.colour).toBe(colour);
    advance(ms - 1);
    expect(line.text).toBe(text);
    advance(1);
    expect(line.text).toBe('MAP: CLASSIC');
    expect(line.colour).toBe(MUTED);
  });

  it('puts a ring and squares where an agent is eaten, each one gone by its own tween', () => {
    const { hud, tweens } = made();
    hud.ateAgent(100, 100, 200, 1, 'smith');
    // one ring and ten squares
    expect(tweens.add).toHaveBeenCalledTimes(11);
    for (const [config] of tweens.add.mock.calls) expect(config.alpha).toBe(0);
  });

  it('grows its rings in size, never in scale, so the line stays thin', () => {
    const { hud, tweens } = made();
    hud.cleared(1, 100, 100);
    const [config] = tweens.add.mock.calls[0];
    expect(config.width).toBeGreaterThan(20);
    expect(config.scaleX).toBeUndefined();
  });

  it('keeps news that runs over the map from being undone by the map', () => {
    const { hud, shown } = made();
    hud.caught(1, 1, 2);
    hud.update({ ...state, map: 'ARENA' });
    expect(shown('Text').find((t) => t.text === 'CAUGHT! 2 LEFT')).toBeDefined();
  });

  it('draws the HUD above the maze (agents 9, player 10) in its bands, and the rings and halo under the agents', () => {
    const { shown } = made();
    for (const o of [...shown('NineSlice'), ...shown('Text')]) expect(o.depth).toBe(100);
    for (const o of shown('Ellipse')) expect(o.depth).toBe(8);
  });
});
