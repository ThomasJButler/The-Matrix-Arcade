import type Phaser from 'phaser';
import { MATRIX_FONTS } from '../types';
import { insetsOf, isCanvas, plainRect, slice } from './parts';
import { track } from './registry';
import { TOKENS, toNumber } from './tokens';

export interface InputOptions {
  x: number;
  y: number;
  w: number;
  h?: number;
  value?: string;
  focused?: boolean;
  depth?: number;
}

export interface Input {
  setValue: (value: string) => Input;
  setFocused: (on: boolean) => Input;
}

const HEIGHT = 32;
const FRAME_H = 52;

// the answer box: a typed line inside the kit's field, lit while it has focus
export const input = (scene: Phaser.Scene, o: InputOptions): Input => {
  const h = o.h ?? HEIGHT;
  // the part is drawn at h tall, so its caps scale with it and nothing is stretched
  const scale = h / FRAME_H;
  const canvas = isCanvas(scene);
  const depth = o.depth ?? 0;
  const faces = canvas
    ? [plainRect(scene, o.x, o.y, o.w, h)]
    : ['input.normal', 'input.focus'].map((frame) => slice(scene, frame, o.x, o.y, o.w, h, scale).setOrigin(0));
  faces.forEach((f) => f.setDepth(depth));
  const caps = insetsOf(scene, 'input.normal', scale);
  const text = scene.add.text(o.x + caps.left, o.y + h / 2, o.value ?? '', {
    fontFamily: MATRIX_FONTS.MONO,
    fontSize: '14px',
    color: TOKENS.primary,
  }).setOrigin(0, 0.5).setDepth(depth);
  const entry = track(scene, { name: 'input', part: 'input', bounds: { x: o.x, y: o.y, w: o.w, h }, textWidth: text.width, innerWidth: o.w - caps.left - caps.right });
  const handle: Input = {
    setValue: (value) => {
      text.setText(value);
      entry.textWidth = text.width;
      return handle;
    },
    setFocused: (on) => {
      if (canvas) {
        (faces[0] as Phaser.GameObjects.Rectangle).setStrokeStyle(2, toNumber(on ? TOKENS.accent : TOKENS.primary));
        return handle;
      }
      faces[0].setVisible(!on);
      faces[1].setVisible(on);
      return handle;
    },
  };
  return handle.setFocused(o.focused ?? false);
};
