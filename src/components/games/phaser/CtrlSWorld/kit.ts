import type Phaser from 'phaser';
import { UI_TEXTURE } from '../../../../lib/phaser/ui/parts';
import { track, untrack } from '../../../../lib/phaser/ui/registry';
import { MUTED } from '../../../../lib/phaser/ui/tokens';
import { MATRIX_FONTS } from '../../../../lib/phaser/types';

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

// the kit's slot frame alone, for a number, a lock or a portrait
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
  // a rebuilt portrait must leave the registry with its slot
  image.once('destroy', () => untrack(entry));
  return image;
};

export type KeyHint = [key: string, action: string];

// one way to write keys on every screen: KEY action, two spaces apart
export const keyHintCopy = (pairs: KeyHint[]): string =>
  pairs.map(([key, action]) => `${key.toUpperCase()} ${action}`).join('  ');

export const KEY_HINT_STYLE = {
  fontFamily: MATRIX_FONTS.PRIMARY,
  fontSize: '8px',
  color: MUTED,
};

// the hint line itself, centred on x
export const keyHint = (scene: Phaser.Scene, x: number, y: number, pairs: KeyHint[]): Phaser.GameObjects.Text =>
  scene.add.text(x, y, keyHintCopy(pairs), KEY_HINT_STYLE).setOrigin(0.5, 0.5).setResolution(2);

// capture, so ESC gets here before the portal, which exits the game on it
export const windowKeys = (scene: Phaser.Scene, onKey: (event: KeyboardEvent) => void): (() => void) => {
  const hear = (event: KeyboardEvent) => {
    // a modal over the game has the keys while it is open
    if (document.querySelector('[aria-modal="true"]')) return;
    onKey(event);
  };
  const release = () => {
    window.removeEventListener('keydown', hear, true);
    scene.events.off('shutdown', release);
    scene.events.off('destroy', release);
  };
  window.addEventListener('keydown', hear, true);
  // EXIT destroys the whole game and sends no shutdown
  scene.events.once('shutdown', release);
  scene.events.once('destroy', release);
  return release;
};
