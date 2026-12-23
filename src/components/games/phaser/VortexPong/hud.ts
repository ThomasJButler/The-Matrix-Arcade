import type Phaser from 'phaser';
import { MATRIX_FONTS } from '@/lib/phaser/types';
import { bar, type Bar } from '@/lib/phaser/ui/bar';
import { UI_TEXTURE } from '@/lib/phaser/ui/parts';
import { plate } from '@/lib/phaser/ui/plate';
import { track, untrack, type UiElement } from '@/lib/phaser/ui/registry';
import { toast, type ToastOptions } from '@/lib/phaser/ui/toast';
import { MUTED, TOKENS } from '@/lib/phaser/ui/tokens';
import { POWERUP_DEFS, POWERUP_LEGEND, type PowerUpType } from './config';

// above the scanlines (90); the ball, paddles and pickups draw over it
export const HUD_DEPTH = 95;

// a slot then its timer bar, 140 px apart; the map's 8 px read as a line
const ROW = { x: 12, y: 418, slot: 24, picture: 18, gap: 4, bar: 10, stride: 140 };

// the last 2 of a power-up's 10 s blink about twice a second
const ENDING = 0.2;
const blink = (time: number): number => 0.6 + 0.4 * Math.sin(time * 0.012);

export interface Running {
  type: PowerUpType;
  // share of its time still to run, 1 to 0
  left: number;
}

interface Shown {
  type: PowerUpType;
  timer: Bar;
  parts: Phaser.GameObjects.Image[];
  entry: UiElement;
}

export type Saying = PowerUpType | 'matchPoint' | 'aiMatchPoint' | 'win' | 'loss';

// news goes in the gap under RALLY, clear of the ball's busiest lanes
const NEWS_Y = 40;

const hex = (colour: number): string => `#${colour.toString(16).padStart(6, '0').toUpperCase()}`;

// built on call: config.ts imports the scenes, so it isn't ready at load
const sayings = (): Record<Saying, ToastOptions> => ({
  ...Object.fromEntries(POWERUP_LEGEND.ENTRIES.map((e) => [e.type, { text: `${e.name} ${e.effect} ${e.duration}`, colour: hex(POWERUP_DEFS[e.type].color), y: NEWS_Y }])) as Record<PowerUpType, ToastOptions>,
  matchPoint: { text: 'MATCH POINT', colour: TOKENS.warning, y: NEWS_Y },
  aiMatchPoint: { text: 'AI MATCH POINT', colour: TOKENS.error, y: NEWS_Y },
  // the match is over: it takes the toast at once and holds for 1000 ms
  win: { text: 'YOU WIN', colour: TOKENS.accent, y: NEWS_Y, ms: 1000, cut: true },
  loss: { text: 'AI WINS', colour: TOKENS.error, y: NEWS_Y, ms: 1000, cut: true },
});

export interface PongHud {
  setRally: (count: number) => void;
  setPowerUps: (running: readonly Running[], time: number) => void;
  say: (saying: Saying) => void;
}

const showOne = (scene: Phaser.Scene, type: PowerUpType, i: number): Shown => {
  const left = ROW.x + i * ROW.stride;
  const [cx, cy] = [left + ROW.slot / 2, ROW.y + ROW.slot / 2];
  const holder = scene.add.image(cx, cy, UI_TEXTURE, 'slot.normal').setDisplaySize(ROW.slot, ROW.slot).setDepth(HUD_DEPTH);
  const picture = scene.add.image(cx, cy, `powerup_${type}`).setDisplaySize(ROW.picture, ROW.picture).setDepth(HUD_DEPTH);
  const timer = bar(scene, { kind: 'energy', x: left + ROW.slot + ROW.gap, y: cy - ROW.bar / 2, h: ROW.bar, value: 1, depth: HUD_DEPTH });
  const entry = track(scene, { name: type, part: 'slot', bounds: { x: left, y: ROW.y, w: ROW.slot, h: ROW.slot }, textWidth: 0, innerWidth: ROW.slot });
  return { type, timer, parts: [holder, picture], entry };
};

export const createHud = (scene: Phaser.Scene): PongHud => {
  // the kit's slashes take 53 px, so this fits RALLY x99
  const rally = plate(scene, { x: 325, y: 4, w: 150, label: 'RALLY', value: 'x0', depth: HUD_DEPTH }).setVisible(false);
  // a new player sees at once which score is theirs
  for (const [x, text] of [[200, 'YOU'], [600, 'AI']] as const) {
    scene.add.text(x, 56, text, { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '8px', color: MUTED }).setOrigin(0.5).setDepth(HUD_DEPTH);
  }
  let row: Shown[] = [];
  return {
    setRally: (count) => {
      rally.setVisible(count > 0).setValue(`x${count}`);
    },
    setPowerUps: (running, time) => {
      const same = running.length === row.length && running.every((r, i) => r.type === row[i].type);
      if (!same) {
        for (const shown of row) {
          shown.parts.forEach((p) => p.destroy());
          shown.timer.destroy();
          untrack(shown.entry);
        }
        row = running.map((r, i) => showOne(scene, r.type, i));
      }
      running.forEach((r, i) => {
        const alpha = r.left < ENDING ? blink(time) : 1;
        row[i].timer.setValue(r.left).setFillAlpha(alpha);
        row[i].parts.forEach((p) => p.setAlpha(alpha));
      });
    },
    say: (saying) => toast(scene, sayings()[saying]),
  };
};
