import type Phaser from 'phaser';
import { COLOUR, KIND_COLOUR, type PlatformKind } from './look';

// above the player (10) and the shield ring (11), under the HUD
const FX_DEPTH = 12;
const RINGS = 8;
const SHARDS = 24;

export interface Feel {
  landed: (kind: PlatformKind, x: number, y: number) => void;
  picked: (colour: number, x: number, y: number) => void;
  thrust: (x: number, y: number) => void;
  burst: (colour: number, x: number, y: number, count?: number) => void;
  died: (x: number, y: number) => void;
}

// ring and shard objects are made once and reused, so no play makes more
export const createFeel = (scene: Phaser.Scene): Feel => {
  const rings = Array.from({ length: RINGS }, () => scene.add.circle(0, 0, 10).setDepth(FX_DEPTH).setVisible(false));
  const shards = Array.from({ length: SHARDS }, () => scene.add.rectangle(0, 0, 4, 4, COLOUR.light).setDepth(FX_DEPTH).setVisible(false));
  let nextRing = 0;
  let nextShard = 0;

  const ring = (colour: number, x: number, y: number, from: number, to: number, ms: number): void => {
    const one = rings[nextRing++ % RINGS];
    scene.tweens.killTweensOf(one);
    one.setPosition(x, y).setStrokeStyle(2, colour).setVisible(true).setAlpha(1).setScale(from);
    scene.tweens.add({ targets: one, scale: to, alpha: 0, duration: ms, onComplete: () => one.setVisible(false) });
  };

  // a shard flies on a fixed heading, so nothing here draws a random number
  const shard = (colour: number, x: number, y: number, angle: number, far: number, ms: number): void => {
    const one = shards[nextShard++ % SHARDS];
    scene.tweens.killTweensOf(one);
    one.setPosition(x, y).setFillStyle(colour).setVisible(true).setAlpha(1);
    scene.tweens.add({
      targets: one,
      x: x + Math.cos(angle) * far,
      y: y + Math.sin(angle) * far,
      alpha: 0,
      duration: ms,
      onComplete: () => one.setVisible(false),
    });
  };

  const burst = (colour: number, x: number, y: number, count = 8): void => {
    for (let i = 0; i < count; i++) shard(i % 2 ? COLOUR.light : colour, x, y, (i / count) * Math.PI * 2, 16 + (i % 2) * 10, 420);
  };

  return {
    landed: (kind, x, y) => {
      const colour = KIND_COLOUR[kind];
      if (kind === 'spring') {
        ring(colour, x, y, 0.5, 2.4, 380);
        for (let i = 0; i < 6; i++) shard(colour, x - 15 + i * 6, y, -Math.PI / 2 + (i - 2.5) * 0.12, 34, 400);
        return;
      }
      ring(colour, x, y, 0.4, 1.5, 260);
      // dust off both ends of the slab
      for (const side of [-1, 1]) shard(colour, x + side * 12, y, side > 0 ? -0.3 : Math.PI + 0.3, 14, 260);
      if (kind === 'breakable') for (let i = 0; i < 6; i++) shard(colour, x - 16 + i * 6, y, Math.PI / 2, 22 + (i % 3) * 8, 400);
    },
    picked: (colour, x, y) => {
      ring(colour, x, y, 0.5, 2.6, 420);
      ring(COLOUR.light, x, y, 0.3, 1.6, 300);
      burst(colour, x, y, 8);
    },
    thrust: (x, y) => {
      shard(COLOUR.warning, x - 3, y, Math.PI / 2 + 0.25, 26, 300);
      shard(COLOUR.light, x + 3, y, Math.PI / 2 - 0.25, 20, 240);
    },
    burst,
    died: (x, y) => {
      ring(COLOUR.error, x, y, 0.5, 4, 600);
      burst(COLOUR.error, x, y, 12);
    },
  };
};
