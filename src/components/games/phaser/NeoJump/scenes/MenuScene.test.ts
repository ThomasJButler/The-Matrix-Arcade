import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NeoJumpMenuScene, CONTROLS_ITEMS, KEYS, LEGEND, LEGEND_NAMES } from './MenuScene';
import { MenuScene as BaseMenuScene } from '@/lib/phaser/scenes/MenuScene';
import { PLATFORM_KINDS, KIND_HEX } from '../look';
import { TOKENS } from '@/lib/phaser/ui/tokens';

/* eslint-disable @typescript-eslint/no-explicit-any */

// the shared START button: centre at 0.75 of 600, 40 px tall
const BUTTON_TOP = 600 * 0.75 - 20;
const WIDTH = 400;

interface Said {
  x: number;
  y: number;
  text: string;
  style: { fontSize: string; color: string };
  origin: number[];
}

const makeMenu = () => {
  const scene = new NeoJumpMenuScene() as any;
  scene.create = NeoJumpMenuScene.prototype.create.bind(scene);
  scene.scale = { width: WIDTH, height: 600 };
  const said: Said[] = [];
  const pictures: Array<{ x: number; y: number; key: string; size: number[] }> = [];
  scene.add = {
    text: (x: number, y: number, text: string, style: Said['style']) => {
      const entry: Said = { x, y, text, style, origin: [0, 0] };
      said.push(entry);
      return { setOrigin: (ox: number, oy = ox) => { entry.origin = [ox, oy]; return {}; } };
    },
    image: (x: number, y: number, key: string) => {
      const entry = { x, y, key, size: [0, 0] };
      pictures.push(entry);
      return { setDisplaySize: (w: number, h: number) => { entry.size = [w, h]; return {}; } };
    },
  };
  return { scene, said, pictures };
};

describe('NeoJumpMenuScene', () => {
  let original: typeof BaseMenuScene.prototype.create;

  beforeEach(() => {
    original = BaseMenuScene.prototype.create;
    BaseMenuScene.prototype.create = vi.fn();
  });

  afterEach(() => {
    BaseMenuScene.prototype.create = original;
  });

  it('lists move, jetpack and shoot; pause, mute and exit stay on the shared hint line', () => {
    expect(CONTROLS_ITEMS.map((c) => [c.key, c.action])).toEqual([
      ['\u2190 \u2192', 'MOVE'],
      ['\u2191 / W', 'JETPACK'],
      ['SPACE', 'SHOOT'],
    ]);
  });

  it('right-aligns every key and left-aligns its action 20 px apart, so no key can reach its action', () => {
    const { scene, said } = makeMenu();
    scene.create();
    CONTROLS_ITEMS.forEach((item, i) => {
      const key = said.find((s) => s.text === item.key)!;
      const action = said.find((s) => s.text === item.action)!;
      expect(key.origin[0], `${item.key} right-aligned`).toBe(1);
      expect(action.origin[0], `${item.action} left-aligned`).toBe(0);
      expect(action.x - key.x).toBe(KEYS.gap * 2);
      expect(key.y).toBe(KEYS.y + KEYS.step * i);
      expect(action.y).toBe(key.y);
      // a key is as wide as its letters, and it ends where its text starts
      expect(key.text.length * KEYS.font).toBeLessThanOrEqual(key.x);
    });
  });

  it('colours the keys the accent and the actions the primary, both tokens', () => {
    const { scene, said } = makeMenu();
    scene.create();
    for (const item of CONTROLS_ITEMS) {
      expect(said.find((s) => s.text === item.key)!.style.color).toBe(TOKENS.accent);
      expect(said.find((s) => s.text === item.action)!.style.color).toBe(TOKENS.primary);
    }
  });

  it('draws the five platforms from their own textures, each named under in its colour, apart from each other', () => {
    const { scene, said, pictures } = makeMenu();
    scene.create();
    expect(pictures.map((p) => p.key)).toEqual(PLATFORM_KINDS.map((k) => `platform_sprite_${k}`));
    for (const p of pictures) expect(p.size).toEqual([LEGEND.picture.w, LEGEND.picture.h]);
    const names = said.filter((s) => Object.values(LEGEND_NAMES).includes(s.text));
    expect(names.map((n) => n.text)).toEqual(PLATFORM_KINDS.map((k) => LEGEND_NAMES[k]));
    expect(names.map((n) => n.style.color)).toEqual(PLATFORM_KINDS.map((k) => KIND_HEX[k]));
    pictures.forEach((p, i) => {
      expect(names[i].x).toBe(p.x);
      // a name is 8 px a letter and sits in its own column
      expect(names[i].text.length * LEGEND.name).toBeLessThanOrEqual(LEGEND.column);
      if (i > 0) expect(p.x - pictures[i - 1].x).toBe(LEGEND.column);
    });
    expect(pictures[0].x - LEGEND.picture.w / 2).toBeGreaterThanOrEqual(0);
    expect(pictures[4].x + LEGEND.picture.w / 2).toBeLessThanOrEqual(WIDTH);
  });

  it('keeps the keys above the legend and the legend 10 px above the START button', () => {
    const lastKey = KEYS.y + KEYS.step * (CONTROLS_ITEMS.length - 1) + KEYS.font / 2;
    expect(lastKey).toBeLessThan(LEGEND.y - LEGEND.picture.h / 2);
    expect(LEGEND.y + 18 + LEGEND.name / 2 + 10).toBeLessThanOrEqual(BUTTON_TOP);
  });

  it('makes eleven Text objects, as before, so the seeded platform order does not move', () => {
    const { scene, said } = makeMenu();
    scene.create();
    expect(said).toHaveLength(11);
  });

  it('draws in no colour outside the tokens and the platform names', () => {
    const { scene, said } = makeMenu();
    scene.create();
    const allowed: string[] = [...Object.values(TOKENS), ...Object.values(KIND_HEX)];
    for (const s of said) expect(allowed).toContain(s.style.color);
  });
});
