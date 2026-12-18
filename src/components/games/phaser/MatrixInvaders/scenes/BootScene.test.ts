import { describe, it, expect, vi, afterEach } from 'vitest';
import { MatrixInvadersBootScene } from './BootScene';

/* eslint-disable @typescript-eslint/no-explicit-any */

// phaser is mocked, so the subclass method is called off its prototype
const asked = (boot = MatrixInvadersBootScene): string[] => {
  const scene = { load: { image: vi.fn(), spritesheet: vi.fn() } } as any;
  (boot.prototype as any).loadCommonAssets.call(scene);
  return [...scene.load.image.mock.calls, ...scene.load.spritesheet.mock.calls].map((c) => c[1]);
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('Invaders boot: what it asks the loader for', () => {
  it('asks for none of the files it never draws: the enemy PNGs and the old backdrop', () => {
    const urls = asked();
    expect(urls).toContain('assets/matrix-invaders/player.png');
    for (const name of ['enemy_code', 'enemy_agent', 'enemy_sentinel', 'enemy_virus', 'backdrop']) {
      expect(urls).not.toContain(`assets/matrix-invaders/${name}.png`);
    }
  });

  it('asks for the skyline, sparks and smoke only when the checkout has them', async () => {
    expect(asked().filter((url) => url.includes('skin/games'))).toEqual([]);
    vi.stubGlobal('__HELD_ART__', ['matrix-invaders/skyline.png', 'matrix-invaders/sparks.png', 'matrix-invaders/smoke.png']);
    vi.resetModules();
    const { MatrixInvadersBootScene: held } = await import('./BootScene');
    expect(asked(held).filter((url) => url.includes('skin/games'))).toEqual([
      'assets/skin/games/matrix-invaders/skyline.png',
      'assets/skin/games/matrix-invaders/sparks.png',
      'assets/skin/games/matrix-invaders/smoke.png',
    ]);
  });
});

describe('Invaders boot: what it draws', () => {
  it('draws the bright enemy shot even when the PNG sprites are loaded, as play always uses it', () => {
    const made: string[] = [];
    const graphics = new Proxy({}, {
      get: (_, name) => (name === 'generateTexture' ? (key: string) => { made.push(key); } : () => graphics),
    });
    const scene = Object.assign(Object.create(MatrixInvadersBootScene.prototype), {
      textures: { exists: () => true },
      game: { registry: { set: vi.fn() } },
      make: { graphics: () => graphics },
    });
    const parent = Object.getPrototypeOf(MatrixInvadersBootScene.prototype);
    const create = vi.spyOn(parent, 'create').mockImplementation(() => {});
    (MatrixInvadersBootScene.prototype as any).create.call(scene);
    create.mockRestore();
    expect(made).toContain('bullet_enemy');
  });
});
