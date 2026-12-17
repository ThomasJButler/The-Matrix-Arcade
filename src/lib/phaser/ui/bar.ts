import type Phaser from 'phaser';
import { UI_TEXTURE } from './parts';
import { track, untrack } from './registry';

export interface BarOptions {
  kind: 'health' | 'energy' | 'boss';
  x: number;
  y: number;
  h: number;
  value: number;
  depth?: number;
}

export interface Bar {
  setValue: (v: number) => Bar;
  setFillAlpha: (a: number) => Bar;
  destroy: () => void;
}

const fillOf = (kind: BarOptions['kind'], v: number): string => {
  if (kind === 'boss') return 'bar.boss.fill';
  if (kind === 'health' && v < 0.3) return 'bar.health.low';
  return `bar.${kind}.full`;
};

export const bar = (scene: Phaser.Scene, o: BarOptions): Bar => {
  const frame = scene.add.image(o.x, o.y, UI_TEXTURE, `bar.${o.kind}.frame`).setOrigin(0).setDepth(o.depth ?? 0);
  frame.setScale(o.h / frame.height);
  const fill = scene.add.image(o.x, o.y, UI_TEXTURE, fillOf(o.kind, o.value)).setOrigin(0).setDepth(o.depth ?? 0);
  const handle: Bar = {
    setValue: (v) => {
      fill.setFrame(fillOf(o.kind, v)).setScale(frame.scaleX);
      // a fill is cropped by width, never stretched
      fill.setCrop(0, 0, fill.width * v, fill.height);
      return handle;
    },
    setFillAlpha: (a) => {
      fill.setAlpha(a);
      return handle;
    },
    destroy: () => {
      frame.destroy();
      fill.destroy();
      untrack(entry);
    },
  };
  const w = frame.displayWidth;
  const entry = track(scene, { name: o.kind, part: `bar.${o.kind}`, bounds: { x: o.x, y: o.y, w, h: o.h }, textWidth: 0, innerWidth: w });
  return handle.setValue(o.value);
};
