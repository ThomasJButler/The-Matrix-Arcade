import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { loadHeld } from './held-art';

const recorder = () => {
  const asked: unknown[][] = [];
  const scene = {
    load: {
      image: (...args: unknown[]) => { asked.push(['image', ...args]); },
      spritesheet: (...args: unknown[]) => { asked.push(['spritesheet', ...args]); },
    },
  } as unknown as Phaser.Scene;
  return { scene, asked };
};

const files = [
  { key: 'invaders_skyline', path: 'matrix-invaders/skyline.png' },
  { key: 'invaders_sparks', path: 'matrix-invaders/sparks.png', frame: 48 },
];

describe('loading held free-pack art', () => {
  it('asks for nothing that is not on disk, so a clone without the held art sees no 404', () => {
    const { scene, asked } = recorder();
    loadHeld(scene, files, []);
    expect(asked).toEqual([]);
  });

  it('loads what is on disk from the skin folder, a sheet as square frames', () => {
    const { scene, asked } = recorder();
    loadHeld(scene, files, ['matrix-invaders/sparks.png', 'matrix-invaders/skyline.png']);
    expect(asked).toEqual([
      ['image', 'invaders_skyline', 'assets/skin/games/matrix-invaders/skyline.png'],
      ['spritesheet', 'invaders_sparks', 'assets/skin/games/matrix-invaders/sparks.png', { frameWidth: 48, frameHeight: 48 }],
    ]);
  });
});
