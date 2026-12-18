import { describe, it, expect, vi, afterEach } from 'vitest';
import { VortexPongBootScene } from './BootScene';

/* eslint-disable @typescript-eslint/no-explicit-any */

// phaser is mocked, so the subclass method is called off its prototype
const asked = (boot = VortexPongBootScene): string[] => {
  const scene = { load: { image: vi.fn(), spritesheet: vi.fn() } } as any;
  (boot.prototype as any).loadCommonAssets.call(scene);
  return [...scene.load.image.mock.calls, ...scene.load.spritesheet.mock.calls].map((c) => c[1]);
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('Vortex Pong boot: what it asks the loader for', () => {
  it('asks for the paddles, balls, board and pickups, and not the motion ball nothing draws', () => {
    const urls = asked();
    for (const name of ['paddle_player', 'paddle_ai', 'ball', 'ball_multi', 'board', 'powerup_multi_ball']) {
      expect(urls).toContain(`assets/vortex-pong/${name}.png`);
    }
    expect(urls).not.toContain('assets/vortex-pong/ball_motion.png');
  });

  it('asks for the free pack\'s sparks only when the checkout has them', async () => {
    expect(asked().filter((url) => url.includes('skin/games'))).toEqual([]);
    vi.stubGlobal('__HELD_ART__', ['vortex-pong/sparks.png']);
    vi.resetModules();
    const { VortexPongBootScene: held } = await import('./BootScene');
    expect(asked(held).filter((url) => url.includes('skin/games'))).toEqual(['assets/skin/games/vortex-pong/sparks.png']);
  });
});
