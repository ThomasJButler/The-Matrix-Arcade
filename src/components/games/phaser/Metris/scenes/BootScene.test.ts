import { describe, expect, it, vi } from 'vitest';
import { MetrisBootScene } from './BootScene';

describe('MetrisBootScene', () => {
  it('loads the seven tiles and the kit\'s terminal room, and none of the old panel PNGs', () => {
    const image = vi.fn();
    const scene = { load: { image, spritesheet: vi.fn() } };
    // the Phaser mock keeps subclass methods on the prototype only
    (MetrisBootScene.prototype as unknown as { loadCommonAssets: () => void }).loadCommonAssets.call(scene);
    const keys = image.mock.calls.map((c) => c[0]);
    expect(keys).toEqual(['tile_i', 'tile_o', 'tile_t', 'tile_s', 'tile_z', 'tile_j', 'tile_l', 'bg_terminal_room']);
    expect(image).toHaveBeenCalledWith('bg_terminal_room', '/assets/skin/backdrops/bg_hacker_terminal_room.png');
  });
});
