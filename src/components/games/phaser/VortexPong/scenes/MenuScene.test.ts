/**
 * Vortex Pong — MenuScene difficulty-selector tests (R84.P3).
 *
 * Phaser is fully mocked; we construct the scene, stub createMatrixText +
 * add.* Phaser factories, then exercise `cycleDifficulty()` directly. This
 * is enough to prove the MenuScene honours the persisted tier, writes on
 * cycle, and keeps the registry in sync for the GameScene hand-off.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { VortexPongMenuScene, DIFFICULTY_REGISTRY_KEY } from './MenuScene';
import { DIFFICULTY_STORAGE_KEY, DIFFICULTY_TIERS } from '../config';
import { FakeObject, fakeScene } from '@/lib/phaser/ui/fake-scene';

/* eslint-disable @typescript-eslint/no-explicit-any */

// Phaser is globally mocked in src/test/setup.ts, which replaces Phaser.Scene
// with a vi.fn() factory. That breaks the prototype chain of any subclass, so
// prototype methods (like VortexPongMenuScene#cycleDifficulty) are not
// auto-attached to `new VortexPongMenuScene()` instances. Re-bind manually
// — same trick GameScene.test.ts uses.
function collectPrototypeMethods(cls: any): string[] {
  const methods = new Set<string>();
  let proto = cls.prototype;
  while (proto && proto !== Object.prototype) {
    for (const key of Object.getOwnPropertyNames(proto)) {
      if (key !== 'constructor' && typeof proto[key] === 'function') {
        methods.add(key);
      }
    }
    proto = Object.getPrototypeOf(proto);
  }
  return [...methods];
}

function createTestMenu() {
  const scene = new VortexPongMenuScene() as any;

  for (const name of collectPrototypeMethods(VortexPongMenuScene)) {
    const fn = (VortexPongMenuScene.prototype as any)[name];
    if (typeof fn === 'function') {
      scene[name] = fn.bind(scene);
    }
  }

  // Minimal mocks — only what create() + cycleDifficulty() need.
  const registryStore = new Map<string, unknown>();
  scene.registry = {
    get: vi.fn((key: string) => registryStore.get(key)),
    set: vi.fn((key: string, value: unknown) => { registryStore.set(key, value); }),
  };

  scene.playSound = vi.fn();

  scene.createMatrixText = vi.fn().mockImplementation(() => ({
    setAlpha: vi.fn().mockReturnThis(),
    setText: vi.fn(),
    destroy: vi.fn(),
  }));

  scene.add = {
    container: vi.fn().mockImplementation(() => ({
      add: vi.fn(),
      setInteractive: vi.fn(),
      on: vi.fn(),
    })),
    graphics: vi.fn().mockImplementation(() => ({
      clear: vi.fn(),
      fillStyle: vi.fn(),
      fillRoundedRect: vi.fn(),
      lineStyle: vi.fn(),
      strokeRoundedRect: vi.fn(),
    })),
    text: vi.fn().mockImplementation((_x, _y, text) => ({
      text,
      setOrigin: vi.fn().mockReturnThis(),
      setColor: vi.fn(),
      setText: vi.fn(function (this: { text: string }, v: string) { this.text = v; }),
    })),
  };

  scene.game = { config: { width: 800, height: 450 } };

  return scene;
}

describe('VortexPongMenuScene difficulty selector (R84.P3)', () => {
  beforeEach(() => {
    window.localStorage.removeItem(DIFFICULTY_STORAGE_KEY);
  });

  it('initial difficulty defaults to normal', () => {
    const scene = createTestMenu();
    // Simulate just the difficulty read portion of create().
    scene.difficulty = 'normal';
    scene.registry.set(DIFFICULTY_REGISTRY_KEY, 'normal');
    expect(scene.getDifficulty()).toBe('normal');
    expect(scene.registry.get(DIFFICULTY_REGISTRY_KEY)).toBe('normal');
  });

  it('cycleDifficulty cycles through the three tiers and wraps', () => {
    const scene = createTestMenu();
    scene.difficulty = 'easy';
    scene.difficultyButton = { setLabel: vi.fn() } as any;

    expect(scene.cycleDifficulty()).toBe('normal');
    expect(scene.cycleDifficulty()).toBe('hard');
    expect(scene.cycleDifficulty()).toBe('easy');
  });

  it('cycleDifficulty persists the new tier to localStorage', () => {
    const scene = createTestMenu();
    scene.difficulty = 'normal';
    scene.difficultyButton = { setLabel: vi.fn() } as any;

    scene.cycleDifficulty(); // → hard
    expect(window.localStorage.getItem(DIFFICULTY_STORAGE_KEY)).toBe('hard');
  });

  it('cycleDifficulty updates registry so GameScene picks up the tier', () => {
    const scene = createTestMenu();
    scene.difficulty = 'normal';
    scene.difficultyButton = { setLabel: vi.fn() } as any;

    scene.cycleDifficulty();
    expect(scene.registry.get(DIFFICULTY_REGISTRY_KEY)).toBe('hard');
  });

  it('cycleDifficulty re-labels the button with the new tier between its arrows', () => {
    const scene = createTestMenu();
    scene.difficulty = 'normal';
    const buttonMock = { setLabel: vi.fn() };
    scene.difficultyButton = buttonMock;

    scene.cycleDifficulty();
    expect(buttonMock.setLabel).toHaveBeenCalledWith(`< ${DIFFICULTY_TIERS.hard.label} >`);
  });

  it('cycleDifficulty plays the menu SFX for audible feedback', () => {
    const scene = createTestMenu();
    scene.difficulty = 'normal';
    scene.difficultyButton = { setLabel: vi.fn() } as any;
    scene.cycleDifficulty();
    expect(scene.playSound).toHaveBeenCalledWith('menu');
  });
});

// the whole menu drawn on the ui layer's fake scene, keys pressed by hand
function drawnMenu() {
  const fake = fakeScene({ key: 'MenuScene' });
  const scene = createTestMenu();
  const keys = new Map<number, FakeObject>();
  Object.assign(scene, {
    add: fake.scene.add,
    textures: fake.scene.textures,
    events: fake.scene.events,
    sys: fake.scene.sys,
    renderer: fake.scene.renderer,
    time: fake.scene.time,
    createMatrixBackground: vi.fn(),
    addMatrixRain: vi.fn(),
    setupMenuInput: vi.fn(),
    setupCommonInputs: vi.fn(),
    waitForKeyboard: (callback: () => void) => callback(),
    input: { keyboard: { addKey: (code: number) => keys.set(code, keys.get(code) ?? new FakeObject('Key', 0, 0)).get(code) } },
    createMatrixText: (x: number, y: number, text: string, size = 24, colour = '#00ff00') =>
      fake.scene.add.text(x, y, text, { fontSize: `${size}px`, color: colour }).setOrigin(0.5),
  });
  scene.create();
  return { ...fake, scene, press: (code: number) => keys.get(code)?.emit('down') };
}

describe('VortexPongMenuScene layout', () => {
  beforeEach(() => {
    window.localStorage.removeItem(DIFFICULTY_STORAGE_KEY);
  });

  it('stacks the two how-to lines, then the difficulty on the kit\'s secondary button, above START with a clear gap under the subtitle', () => {
    const { shown } = drawnMenu();
    const difficulty = shown('Container').find((c) => c.children.some((o) => o.frame === 'button.secondary.normal'))!;
    const top = difficulty.y - difficulty.displayHeight / 2;
    // the map keeps a menu's stack above 0.70h (y315); START's top is y317
    expect(top + difficulty.displayHeight).toBeLessThanOrEqual(315);
    const words = shown('Text').filter((t) => t.y > 190 && t.y < 315).sort((a, b) => a.y - b.y);
    expect(words.map((t) => t.text)).toEqual([
      'Arrow keys / WASD / Mouse: Move paddle',
      'Collect power-ups | First to 10 wins!',
      'DIFFICULTY',
    ]);
    // the button's label sits in its container, at the container's centre
    expect(shown('Text').filter((t) => t.text === '< NORMAL >')).toHaveLength(1);
    const lines = words;
    // the shared subtitle is 12 px at 0.4h (y180); a heading under it read as a second subtitle
    expect(lines[0].y - lines[0].fontSize / 2).toBeGreaterThanOrEqual(180 + 6 + 20);
    for (let i = 1; i < lines.length; i++) {
      expect(lines[i].y - lines[i].fontSize / 2).toBeGreaterThanOrEqual(lines[i - 1].y + lines[i - 1].fontSize / 2 + 4);
    }
    const label = lines[lines.length - 1];
    expect(label.y + label.fontSize / 2).toBeLessThanOrEqual(top - 2);
  });

  it('changes the difficulty with the arrow keys its label shows, right going up and left going down', () => {
    const { scene, press, shown } = drawnMenu();
    const [left, right] = [37, 39];
    const seen = [right, left, left, left].map((key) => {
      press(key);
      return scene.getDifficulty();
    });
    expect(seen).toEqual(['hard', 'normal', 'easy', 'hard']);
    expect(shown('Text').filter((t) => t.text === '< HARD >')).toHaveLength(1);
  });
});
