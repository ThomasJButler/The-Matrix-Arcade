import type Phaser from 'phaser';
import { MATRIX_FONTS } from '../types';
import { insetsOf, isCanvas, plainRect, slice } from './parts';
import { track, untrack } from './registry';
import { TOKENS } from './tokens';

export interface PlateOptions {
  x: number;
  y: number;
  w: number;
  h?: number;
  label?: string;
  value?: string | number;
  align?: 'left' | 'center' | 'right';
  depth?: number;
  colour?: string;
}

const line = (label?: string, value?: string | number): string => [label, value].filter((part) => part !== undefined).join(' ');

export interface Plate {
  setValue: (value: string | number) => Plate;
  setLabel: (label: string) => Plate;
  setVisible: (on: boolean) => Plate;
  setAlpha: (alpha: number) => Plate;
  setColour: (colour: string) => Plate;
  destroy: () => void;
}

export const plate = (scene: Phaser.Scene, o: PlateOptions): Plate => {
  const h = o.h ?? 22;
  const back = isCanvas(scene) ? plainRect(scene, o.x, o.y, o.w, h) : slice(scene, 'plate', o.x, o.y, o.w, h).setOrigin(0);
  const i = insetsOf(scene, 'plate');
  let { label, value } = o;
  const left = o.x + i.left;
  const right = o.x + o.w - i.right;
  const at = { left: [left, 0], center: [(left + right) / 2, 0.5], right: [right, 1] }[o.align ?? 'left'];
  const text = scene.add.text(at[0], o.y + h / 2, line(label, value), {
    fontFamily: MATRIX_FONTS.PRIMARY,
    fontSize: '10px',
    color: o.colour ?? TOKENS.primary,
  }).setOrigin(at[1], 0.5);
  back.setDepth(o.depth ?? 0);
  text.setDepth(o.depth ?? 0);
  const entry = track(scene, { name: label ?? 'plate', part: 'plate', bounds: { x: o.x, y: o.y, w: o.w, h }, textWidth: text.width, innerWidth: right - left });
  const write = () => {
    text.setText(line(label, value));
    entry.textWidth = text.width;
  };
  const handle: Plate = {
    setValue: (v) => { value = v; write(); return handle; },
    setLabel: (l) => { label = l; write(); return handle; },
    setVisible: (on) => { back.setVisible(on); text.setVisible(on); return handle; },
    setAlpha: (alpha) => { back.setAlpha(alpha); text.setAlpha(alpha); return handle; },
    setColour: (colour) => { text.setColor(colour); return handle; },
    destroy: () => { back.destroy(); text.destroy(); untrack(entry); },
  };
  return handle;
};
