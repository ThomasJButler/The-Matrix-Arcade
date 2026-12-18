import type Phaser from 'phaser';
import { MATRIX_FONTS } from '../types';
import { insetsOf, isCanvas, slice } from './parts';
import { track } from './registry';
import { PANEL_FILL, TOKENS, toNumber } from './tokens';

export interface ButtonOptions {
  kind: 'primary' | 'secondary';
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  fontSize?: number;
}

const states = { primary: ['normal', 'hover', 'pressed'], secondary: ['normal', 'hover', 'pressed', 'disabled'] };

export type UiButton = Phaser.GameObjects.Container & {
  setFocused: (on: boolean) => UiButton;
  setDisabled: (on: boolean) => UiButton;
  setLabel: (text: string) => UiButton;
};

const plainRect = (scene: Phaser.Scene, o: ButtonOptions): Phaser.GameObjects.Rectangle => {
  if (o.kind === 'primary') return scene.add.rectangle(0, 0, o.w, o.h, toNumber(TOKENS.primary));
  return scene.add.rectangle(0, 0, o.w, o.h, toNumber(PANEL_FILL)).setStrokeStyle(2, toNumber(TOKENS.primary));
};

export const button = (scene: Phaser.Scene, o: ButtonOptions): UiButton => {
  const part = `button.${o.kind}`;
  const canvas = isCanvas(scene);
  const faces = canvas
    ? [plainRect(scene, o)]
    : states[o.kind].map((state) => slice(scene, `${part}.${state}`, 0, 0, o.w, o.h).setVisible(state === 'normal'));
  // the primary body is bright lime, so its label is dark
  const label = scene.add.text(0, 0, o.label, {
    fontFamily: MATRIX_FONTS.PRIMARY,
    fontSize: `${o.fontSize ?? 14}px`,
    color: o.kind === 'primary' ? TOKENS.dark : TOKENS.primary,
  }).setOrigin(0.5);
  const box = scene.add.container(o.x, o.y, [...faces, label]).setSize(o.w, o.h).setInteractive({ useHandCursor: true });
  let hovered = false;
  let focused = false;
  let pressed = false;
  let disabled = o.disabled ?? false;
  // one object per state: no NineSlice re-reads its borders on setFrame
  const show = () => {
    if (canvas) {
      faces[0].setAlpha(disabled ? 0.4 : 1);
      return;
    }
    // the kit has no disabled cta, so the map asks for normal at 0.4
    const off = o.kind === 'primary' ? 'normal' : 'disabled';
    const face = disabled ? off : pressed ? 'pressed' : hovered || focused ? 'hover' : 'normal';
    faces.forEach((f, i) => f.setVisible(states[o.kind][i] === face).setAlpha(disabled && o.kind === 'primary' ? 0.4 : 1));
  };
  box.on('pointerover', () => { hovered = true; show(); });
  box.on('pointerout', () => { hovered = false; pressed = false; show(); });
  box.on('pointerup', () => { pressed = false; show(); });
  box.on('pointerdown', () => {
    if (disabled) return;
    pressed = true;
    show();
    o.onClick();
  });
  const handle = Object.assign(box, {
    setFocused: (on: boolean) => { focused = on; show(); return handle; },
    setDisabled: (on: boolean) => { disabled = on; show(); return handle; },
    setLabel: (text: string) => { label.setText(text); entry.textWidth = label.width; return handle; },
  });
  const caps = insetsOf(scene, `${part}.normal`);
  const entry = track(scene, {
    name: o.label,
    part,
    bounds: { x: o.x - o.w / 2, y: o.y - o.h / 2, w: o.w, h: o.h },
    textWidth: label.width,
    innerWidth: o.w - caps.left - caps.right,
  });
  show();
  return handle;
};
