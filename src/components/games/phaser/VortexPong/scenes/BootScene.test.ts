import { describe, it, expect, vi, afterEach } from 'vitest';
import { VortexPongBootScene } from './BootScene';
import { GAME_CONFIG, POWERUP_DEFS } from '../config';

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
  it('asks for the paddles, balls and board, and not the motion ball or the old pickups, which it draws on the tokens', () => {
    const urls = asked();
    for (const name of ['paddle_player', 'paddle_ai', 'ball', 'ball_multi', 'board']) {
      expect(urls).toContain(`assets/vortex-pong/${name}.png`);
    }
    expect(urls).not.toContain('assets/vortex-pong/ball_motion.png');
    expect(urls.filter((url) => url.includes('powerup_'))).toEqual([]);
  });

  it('asks for the free pack\'s sparks only when the checkout has them', async () => {
    expect(asked().filter((url) => url.includes('skin/games'))).toEqual([]);
    vi.stubGlobal('__HELD_ART__', ['vortex-pong/sparks.png']);
    vi.resetModules();
    const { VortexPongBootScene: held } = await import('./BootScene');
    expect(asked(held).filter((url) => url.includes('skin/games'))).toEqual(['assets/skin/games/vortex-pong/sparks.png']);
  });
});

describe('Vortex Pong boot: the pickups it draws', () => {
  it('draws each pickup as a 32 px ring in its token, as wide as its catch radius, round a mark of its own', () => {
    const drawn: Record<string, string[]> = {};
    let calls: string[] = [];
    const graphics: any = new Proxy({}, {
      get: (_, name: string) => (...args: unknown[]) => {
        if (name === 'generateTexture') drawn[args[0] as string] = [...calls, `size ${args[1]}x${args[2]}`];
        else calls.push(`${name} ${args.join(' ')}`);
        if (name === 'destroy') calls = [];
        return graphics;
      },
    });
    const scene = { textures: { exists: () => false }, make: { graphics: () => graphics } } as any;
    (VortexPongBootScene.prototype as any).createPowerUpTextures.call(scene);
    const r = GAME_CONFIG.POWERUP.COLLISION_RADIUS;
    for (const [type, def] of Object.entries(POWERUP_DEFS)) {
      expect(drawn[`powerup_${type}`]).toContain(`lineStyle 2 ${def.color} 1`);
      expect(drawn[`powerup_${type}`]).toContain(`strokeCircle 16 16 ${r}`);
      expect(drawn[`powerup_${type}`].slice(-1)).toEqual(['size 32x32']);
    }
    const marks = Object.values(drawn).map((d) => d.filter((c) => !c.startsWith('lineStyle') && !c.startsWith('strokeCircle 16 16')).join('|'));
    expect(new Set(marks).size).toBe(4);
  });
});
