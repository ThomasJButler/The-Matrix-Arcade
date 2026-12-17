import type Phaser from 'phaser';
import { UI_TEXTURE } from './parts';
import { track } from './registry';

export interface IconOptions {
  name: string;
  x: number;
  y: number;
  size?: number;
  slot?: 'normal' | 'hover' | 'selected' | 'locked';
}

export const icon = (scene: Phaser.Scene, o: IconOptions): Phaser.GameObjects.Image | Phaser.GameObjects.Container => {
  const size = o.size ?? 24;
  track(scene, { name: o.name, part: `icon.${o.name}`, bounds: { x: o.x - size / 2, y: o.y - size / 2, w: size, h: size }, textWidth: 0, innerWidth: size });
  if (!o.slot) return scene.add.image(o.x, o.y, UI_TEXTURE, `icon.${o.name}`).setDisplaySize(size, size);
  const holder = scene.add.image(0, 0, UI_TEXTURE, `slot.${o.slot}`).setDisplaySize(size, size);
  const inside = scene.add.image(0, 0, UI_TEXTURE, `icon.${o.name}`).setDisplaySize(size * 0.7, size * 0.7);
  return scene.add.container(o.x, o.y, [holder, inside]);
};
