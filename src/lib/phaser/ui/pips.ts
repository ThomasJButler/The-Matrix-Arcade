import type Phaser from 'phaser';
import { UI_TEXTURE } from './parts';
import { track } from './registry';

export interface PipsOptions {
  x: number;
  y: number;
  h: number;
  max: number;
  count: number;
  icon?: string;
  depth?: number;
}

export interface Pips {
  setCount: (n: number) => Pips;
}

// right edge of each segment in atlas px, measured into the manifest
const edgesOf = (scene: Phaser.Scene): number[] =>
  (scene.textures.getFrame(UI_TEXTURE, 'pips.lit')?.customData as { segments?: number[] } | undefined)?.segments ?? [];

// the heat bar has five segments; past that the icon repeats
const repeated = (scene: Phaser.Scene, o: PipsOptions): Pips => {
  const icons = Array.from({ length: o.max }, (_, i) =>
    scene.add.image(o.x + i * (o.h + 2), o.y, UI_TEXTURE, `icon.${o.icon}`).setOrigin(0).setDisplaySize(o.h, o.h).setDepth(o.depth ?? 0));
  const w = o.max * (o.h + 2) - 2;
  track(scene, { name: 'pips', part: `icon.${o.icon}`, bounds: { x: o.x, y: o.y, w, h: o.h }, textWidth: 0, innerWidth: w });
  const handle: Pips = {
    setCount: (n) => {
      icons.forEach((icon, i) => icon.setVisible(i < n));
      return handle;
    },
  };
  return handle.setCount(o.count);
};

export const pips = (scene: Phaser.Scene, o: PipsOptions): Pips => {
  if (o.max > 5 && o.icon) return repeated(scene, o);
  const edges = edgesOf(scene);
  const upTo = (n: number) => (n > 0 ? edges[Math.min(n, edges.length) - 1] : 0);
  const unlit = scene.add.image(o.x, o.y, UI_TEXTURE, 'pips.unlit').setOrigin(0).setDepth(o.depth ?? 0);
  unlit.setScale(o.h / unlit.height).setCrop(0, 0, upTo(o.max), unlit.height);
  const lit = scene.add.image(o.x, o.y, UI_TEXTURE, 'pips.lit').setOrigin(0).setScale(unlit.scaleX).setDepth(o.depth ?? 0);
  const w = upTo(o.max) * unlit.scaleX;
  track(scene, { name: 'pips', part: 'pips', bounds: { x: o.x, y: o.y, w, h: o.h }, textWidth: 0, innerWidth: w });
  const handle: Pips = {
    setCount: (n) => {
      lit.setCrop(0, 0, upTo(n), lit.height);
      return handle;
    },
  };
  return handle.setCount(o.count);
};
