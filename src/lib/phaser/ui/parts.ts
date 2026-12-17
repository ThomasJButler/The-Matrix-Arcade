import Phaser from 'phaser';
import manifest from '../../../../scripts/skin/manifest.json';
import { PANEL_FILL, TOKENS, toNumber } from './tokens';

export const UI_TEXTURE = 'ui';

// the atlas holds each part at twice the size it is drawn
export const ATLAS_SCALE = 0.5;

export const isCanvas = (scene: Phaser.Scene): boolean => scene.renderer.type === Phaser.CANVAS;

// canvas px per atlas px for a part drawn at `unit` canvas px per kit unit
export const scaleFor = (part: string, unit?: number): number => {
  const own = manifest.parts.find((p) => p.name === part)?.unit;
  if (!own || unit === undefined) return ATLAS_SCALE;
  return (ATLAS_SCALE * unit) / own;
};

export const slice = (scene: Phaser.Scene, frame: string, x: number, y: number, w: number, h: number, scale = ATLAS_SCALE): Phaser.GameObjects.NineSlice =>
  scene.add.nineslice(x, y, UI_TEXTURE, frame, w / scale, h / scale).setScale(scale);

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Insets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

// insets in canvas px, from the scale9Borders the skin build wrote
export const insetsOf = (scene: Phaser.Scene, frame: string, scale = ATLAS_SCALE): Insets => {
  const found = scene.textures.getFrame(UI_TEXTURE, frame);
  const b = (found?.customData as { scale9Borders?: Rect } | undefined)?.scale9Borders;
  if (!found || !b) return { left: 0, right: 0, top: 0, bottom: 0 };
  return {
    left: b.x * scale,
    right: (found.width - b.x - b.w) * scale,
    top: b.y * scale,
    bottom: (found.height - b.y - b.h) * scale,
  };
};

// what a panel-like part draws under Canvas, where NineSlice draws nothing
export const plainRect = (scene: Phaser.Scene, x: number, y: number, w: number, h: number, edge: string = TOKENS.primary): Phaser.GameObjects.Rectangle =>
  scene.add.rectangle(x, y, w, h, toNumber(PANEL_FILL)).setOrigin(0).setStrokeStyle(2, toNumber(edge));
