import type Phaser from 'phaser';
import { insetsOf, isCanvas, plainRect, scaleFor, slice, type Rect } from './parts';
import { track } from './registry';
import { TOKENS } from './tokens';

export interface PanelOptions {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  unit?: number;
  depth?: number;
  alpha?: number;
}

export interface Panel {
  object: Phaser.GameObjects.NineSlice | Phaser.GameObjects.Rectangle;
  inner: Rect;
}

export const panel = (scene: Phaser.Scene, o: PanelOptions): Panel => {
  const scale = scaleFor(o.name, o.unit);
  const edge = o.name === 'panel.alert' ? TOKENS.error : TOKENS.primary;
  const object = isCanvas(scene) ? plainRect(scene, o.x, o.y, o.w, o.h, edge) : slice(scene, o.name, o.x, o.y, o.w, o.h, scale).setOrigin(0);
  object.setDepth(o.depth ?? 0).setAlpha(o.alpha ?? 1);
  const i = insetsOf(scene, o.name, scale);
  const inner = { x: o.x + i.left, y: o.y + i.top, w: o.w - i.left - i.right, h: o.h - i.top - i.bottom };
  track(scene, { name: o.name, part: o.name, bounds: { x: o.x, y: o.y, w: o.w, h: o.h }, textWidth: 0, innerWidth: inner.w });
  return { object, inner };
};
