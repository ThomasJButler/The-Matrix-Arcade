import type Phaser from 'phaser';
import type { Rect } from './parts';

export interface UiElement {
  scene: string;
  name: string;
  part: string;
  bounds: Rect;
  textWidth: number;
  innerWidth: number;
}

type Listed = Window & { __TEST__?: boolean; __UI_ELEMENTS__?: UiElement[] };

const listed = (): Listed | undefined => (typeof window !== 'undefined' && (window as Listed).__TEST__ ? window : undefined);

// the glitch specs read what is on screen from window.__UI_ELEMENTS__
export const track = (scene: Phaser.Scene, entry: Omit<UiElement, 'scene'>): UiElement => {
  const element = { scene: scene.sys.settings.key, ...entry };
  const w = listed();
  if (!w) return element;
  w.__UI_ELEMENTS__ = [...(w.__UI_ELEMENTS__ ?? []), element];
  // BaseScene.shutdown() never runs, so each element listens for itself
  scene.events.once('shutdown', () => untrack(element));
  return element;
};

export const untrack = (element: UiElement): void => {
  const w = listed();
  if (w?.__UI_ELEMENTS__) w.__UI_ELEMENTS__ = w.__UI_ELEMENTS__.filter((e) => e !== element);
};
