import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { createFeel } from './feel';
import { COLOUR, KIND_COLOUR, PLATFORM_KINDS } from './look';

interface Piece {
  kind: string;
  visible: boolean;
  alpha: number;
  strokes: number[];
  fills: number[];
  [key: string]: unknown;
}

const stubScene = () => {
  const made: Piece[] = [];
  const object = (kind: string): Piece => {
    const o: Piece = { kind, visible: false, alpha: 1, strokes: [], fills: [] };
    const chain = (name: string, fn: (...a: number[]) => void) => { o[name] = (...a: number[]) => { fn(...a); return o; }; };
    chain('setDepth', (d) => { o.depth = d; });
    o.setVisible = (v: boolean) => { o.visible = v; return o; };
    chain('setAlpha', (a) => { o.alpha = a; });
    chain('setScale', (s) => { o.scale = s; });
    chain('setPosition', (x, y) => { o.x = x; o.y = y; });
    chain('setStrokeStyle', (_w, c) => { o.strokes.push(c); });
    chain('setFillStyle', (c) => { o.fills.push(c); });
    made.push(o);
    return o;
  };
  const tweens = { add: vi.fn(), killTweensOf: vi.fn() };
  const scene = { add: { circle: () => object('circle'), rectangle: () => object('rectangle') }, tweens };
  return { scene: scene as unknown as Phaser.Scene, made, tweens };
};

describe('Neo Jump feel', () => {
  it('makes its rings and shards once and never again, however much happens', () => {
    const { scene, made } = stubScene();
    const feel = createFeel(scene);
    const count = made.length;
    for (let i = 0; i < 200; i++) {
      feel.landed(PLATFORM_KINDS[i % 5], 100, 100);
      feel.picked(COLOUR.accent, 50, 50);
      feel.thrust(10, 10);
      feel.died(5, 5);
    }
    expect(made).toHaveLength(count);
  });

  it('draws no random number, so the seeded platform order holds', () => {
    const { scene } = stubScene();
    const random = vi.spyOn(Math, 'random');
    const feel = createFeel(scene);
    for (const kind of PLATFORM_KINDS) feel.landed(kind, 1, 1);
    feel.picked(COLOUR.warning, 1, 1);
    feel.thrust(1, 1);
    feel.burst(COLOUR.error, 1, 1);
    feel.died(1, 1);
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
  });

  it('rings a landing in the colour of the platform it is on', () => {
    const { scene, made } = stubScene();
    const feel = createFeel(scene);
    for (const kind of PLATFORM_KINDS) {
      feel.landed(kind, 40, 60);
      const rings = made.filter((o) => o.kind === 'circle' && o.visible);
      expect(rings[rings.length - 1].strokes.pop(), kind).toBe(KIND_COLOUR[kind]);
    }
  });

  it('draws only token colours', () => {
    const { scene, made } = stubScene();
    const feel = createFeel(scene);
    for (const kind of PLATFORM_KINDS) feel.landed(kind, 1, 1);
    feel.picked(COLOUR.accent, 1, 1);
    feel.thrust(1, 1);
    feel.died(1, 1);
    const allowed = new Set<number>(Object.values(COLOUR));
    for (const o of made) for (const c of [...o.strokes, ...o.fills]) expect(allowed.has(c)).toBe(true);
  });

  it('hides each piece again when its tween ends', () => {
    const { scene, made, tweens } = stubScene();
    const feel = createFeel(scene);
    feel.picked(COLOUR.accent, 1, 1);
    for (const [config] of tweens.add.mock.calls) config.onComplete();
    expect(made.filter((o) => o.visible)).toEqual([]);
  });

  it('stays under a second for every effect, so nothing lingers over the platforms', () => {
    const { scene, tweens } = stubScene();
    const feel = createFeel(scene);
    for (const kind of PLATFORM_KINDS) feel.landed(kind, 1, 1);
    feel.picked(COLOUR.accent, 1, 1);
    feel.thrust(1, 1);
    feel.died(1, 1);
    for (const [config] of tweens.add.mock.calls) expect(config.duration).toBeLessThanOrEqual(600);
  });
});
