import type Phaser from 'phaser';
import { COLOUR, GRADE_COLOUR, type Grade } from './look';

// over the notes (20), under the HUD (100)
const FX_DEPTH = 40;
const RINGS = 12;
const SHARDS = 40;

export interface Feel {
  hit: (grade: Grade, x: number, y: number) => void;
  // a ring on every lane at once, for a milestone or the end of a track
  sweep: (colour: number, xs: number[], y: number) => void;
}

// made once and reused: no random numbers, no new objects mid-track
export const createFeel = (scene: Phaser.Scene): Feel => {
  const rings = Array.from({ length: RINGS }, () => scene.add.circle(0, 0, 10).setDepth(FX_DEPTH).setVisible(false));
  const shards = Array.from({ length: SHARDS }, () => scene.add.rectangle(0, 0, 4, 4, COLOUR.light).setDepth(FX_DEPTH).setVisible(false));
  let nextRing = 0;
  let nextShard = 0;

  const ring = (colour: number, x: number, y: number, from: number, to: number, ms: number): void => {
    const one = rings[nextRing++ % RINGS];
    scene.tweens.killTweensOf(one);
    one.setPosition(x, y).setStrokeStyle(3, colour).setVisible(true).setAlpha(1).setScale(from);
    scene.tweens.add({ targets: one, scale: to, alpha: 0, duration: ms, onComplete: () => one.setVisible(false) });
  };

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

  return {
    hit: (grade, x, y) => {
      const colour = GRADE_COLOUR[grade];
      if (grade === 'miss') {
        ring(colour, x, y, 0.6, 2.4, 320);
        for (let i = 0; i < 4; i++) shard(colour, x, y, Math.PI / 2 + (i - 1.5) * 0.5, 26, 320);
        return;
      }
      const count = grade === 'perfect' ? 10 : grade === 'great' ? 7 : 5;
      ring(colour, x, y, 0.6, grade === 'perfect' ? 4 : 3, 360);
      if (grade === 'perfect') ring(COLOUR.light, x, y, 0.4, 2.4, 280);
      // a fixed fan up from the line: the shards never go under the keys
      for (let i = 0; i < count; i++) shard(i % 2 ? COLOUR.light : colour, x, y, -Math.PI + ((i + 0.5) / count) * Math.PI, 28 + (i % 3) * 10, 380);
    },
    sweep: (colour, xs, y) => {
      for (const x of xs) ring(colour, x, y, 0.6, 4, 560);
    },
  };
};
