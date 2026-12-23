import { describe, expect, it, vi } from 'vitest';
import { CloudJumperBootScene } from './BootScene';

describe('Cloud Jumper boot', () => {
  it('asks for the clouds and the backdrop only, never the missing cloud_base or the art it now draws', () => {
    const image = vi.fn();
    const scene = { load: { image, spritesheet: vi.fn() } };
    // the Phaser mock keeps subclass methods on the prototype only
    (CloudJumperBootScene.prototype as unknown as { loadCommonAssets: () => void }).loadCommonAssets.call(scene);
    const keys = image.mock.calls.map((c) => c[0]);
    expect(keys).toEqual([
      'cloud_sprite_normal', 'cloud_sprite_moving', 'cloud_sprite_disappearing', 'cloud_sprite_storm',
      'obstacle_sprite_bird', 'obstacle_sprite_plane', 'bg_sprite_cloud1', 'bg_sprite_cloud2',
    ]);
    const paths = image.mock.calls.map((c) => String(c[1]));
    expect(paths.filter((p) => p.includes('Treasure Hunters'))).toEqual([]);
    expect(keys).not.toContain('cloud_base');
  });
});
