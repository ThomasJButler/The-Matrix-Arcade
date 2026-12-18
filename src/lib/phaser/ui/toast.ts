import type Phaser from 'phaser';
import { MATRIX_FONTS } from '../types';
import { ATLAS_SCALE, UI_TEXTURE, insetsOf, isCanvas, plainRect, slice } from './parts';
import { track, untrack } from './registry';
import { TOKENS } from './tokens';

export interface ToastOptions {
  text: string;
  icon?: string;
  // a texture of the game's own, drawn where a kit icon would be
  image?: string;
  colour?: string;
  ms?: number;
  x?: number;
  y?: number;
  // news that can't wait: the toast showing goes and the queue is dropped
  cut?: boolean;
}

interface Line {
  showing: boolean;
  waiting: ToastOptions[];
  // takes the toast showing down before its ms are up
  end?: () => void;
}

// one toast at a time per scene, so nothing stacks
const lines = new WeakMap<Phaser.Scene, Line>();

const show = (scene: Phaser.Scene, line: Line): void => {
  const o = line.waiting.shift();
  line.showing = Boolean(o);
  if (!o) return;
  const centre = o.x ?? Number(scene.game.config.width) / 2;
  const y = o.y ?? Number(scene.game.config.height) * 0.38;
  const text = scene.add.text(0, y, o.text, {
    fontFamily: MATRIX_FONTS.PRIMARY,
    fontSize: '10px',
    color: o.colour ?? TOKENS.primary,
  }).setOrigin(0.5).setDepth(151);
  const lead = o.icon || o.image ? 16 + 6 : 0;
  const i = insetsOf(scene, 'plate');
  const h = (scene.textures.getFrame(UI_TEXTURE, 'plate')?.height ?? 44) * ATLAS_SCALE;
  const w = lead + text.width + i.left + i.right + 16;
  const [x, top] = [centre - w / 2, y - h / 2];
  const back = (isCanvas(scene) ? plainRect(scene, x, top, w, h) : slice(scene, 'plate', x, top, w, h).setOrigin(0)).setDepth(150);
  const start = x + i.left + 8;
  const look = o.image ? [o.image] : o.icon ? [UI_TEXTURE, `icon.${o.icon}`] : undefined;
  const badge = look ? scene.add.image(start + 8, y, look[0], look[1]).setDisplaySize(16, 16).setDepth(151) : undefined;
  text.setX(start + lead + text.width / 2);
  const entry = track(scene, { name: o.text, part: 'plate', bounds: { x, y: top, w, h }, textWidth: lead + text.width, innerWidth: w - i.left - i.right });
  const done = (): void => {
    back.destroy();
    text.destroy();
    badge?.destroy();
    untrack(entry);
  };
  const timer = scene.time.delayedCall(o.ms ?? 2000, () => {
    done();
    show(scene, line);
  });
  line.end = () => {
    timer.remove();
    done();
  };
};

export const toast = (scene: Phaser.Scene, o: ToastOptions): void => {
  let line = lines.get(scene);
  if (!line) {
    line = { showing: false, waiting: [] };
    lines.set(scene, line);
    // BaseScene.shutdown() never runs, and a restart reuses this scene
    scene.events.once('shutdown', () => lines.delete(scene));
  }
  if (o.cut && line.showing) {
    line.waiting = [];
    line.end?.();
    line.showing = false;
  }
  line.waiting.push(o);
  if (!line.showing) show(scene, line);
};
