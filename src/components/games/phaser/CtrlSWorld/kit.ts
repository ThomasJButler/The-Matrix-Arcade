import type Phaser from 'phaser';
import { UI_TEXTURE } from '../../../../lib/phaser/ui/parts';
import { track, untrack } from '../../../../lib/phaser/ui/registry';

export type SlotState = 'normal' | 'hover' | 'selected' | 'locked';

export interface SlotOptions {
  state: SlotState;
  x: number;
  y: number;
  size: number;
  name?: string;
  // x and y are then inside it, and the glitch check gets the canvas place
  parent?: Phaser.GameObjects.Container;
}

// the kit's slot frame on its own, for a number, a lock or a portrait to sit in
export const slotImage = (scene: Phaser.Scene, o: SlotOptions): Phaser.GameObjects.Image => {
  const image = scene.add.image(o.x, o.y, UI_TEXTURE, `slot.${o.state}`).setDisplaySize(o.size, o.size);
  o.parent?.add(image);
  const at = { x: (o.parent?.x ?? 0) + o.x, y: (o.parent?.y ?? 0) + o.y };
  const entry = track(scene, {
    name: o.name ?? `slot ${o.state}`,
    part: 'slot',
    bounds: { x: at.x - o.size / 2, y: at.y - o.size / 2, w: o.size, h: o.size },
    textWidth: 0,
    innerWidth: o.size,
  });
  // a portrait is rebuilt for every speaker, so a gone slot leaves the registry
  image.once('destroy', () => untrack(entry));
  return image;
};
