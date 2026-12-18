import type Phaser from 'phaser';
import { MATRIX_FONTS } from '@/lib/phaser/types';
import { bar } from '@/lib/phaser/ui/bar';
import { panel } from '@/lib/phaser/ui/panel';
import { plate, type Plate } from '@/lib/phaser/ui/plate';
import { MUTED, TOKENS } from '@/lib/phaser/ui/tokens';
import { TETROMINO_DEFS, type TetrominoType } from './config';

// the columns either side of the board, mirrored about it
const LEFT = 150;
const RIGHT = 650;

// the kit's slashes take 53 px, so 190 holds 13 characters of 10 px
const PLATE = { w: 190, chars: 13 };
const ROWS = [146, 170, 194, 218];

// label left, value padded right, so the four numbers line up
const row = (label: string, value: string | number): string => String(value).padStart(PLATE.chars - label.length - 1);

const statPlate = (scene: Phaser.Scene, x: number, y: number, label: string, value: string | number): Plate =>
  plate(scene, { x: x - PLATE.w / 2, y, w: PLATE.w, label, value: row(label, value) });

// the previews use the board's 20 px cells, so a piece looks the same
const PREVIEW = { w: 112, h: 96, top: 38, cell: 20, unit: 0.3 };

// a held piece you can't swap again this drop sits back
const SPENT = 0.35;

interface Preview {
  show: (type: TetrominoType | null, alpha: number) => void;
}

const preview = (scene: Phaser.Scene, cx: number): Preview => {
  panel(scene, { name: 'panel.small', x: cx - PREVIEW.w / 2, y: PREVIEW.top, w: PREVIEW.w, h: PREVIEW.h, unit: PREVIEW.unit });
  const cy = PREVIEW.top + PREVIEW.h / 2;
  let shown: TetrominoType | null = null;
  let tiles: Phaser.GameObjects.Image[] = [];
  return {
    show: (type, alpha) => {
      if (type !== shown) {
        tiles.forEach((t) => t.destroy());
        tiles = type ? cellsOf(type).map(([c, r]) => scene.add.image(cx + c * PREVIEW.cell, cy + r * PREVIEW.cell, `tile_${type.toLowerCase()}`)
          .setDisplaySize(PREVIEW.cell - 2, PREVIEW.cell - 2)) : [];
        shown = type;
      }
      tiles.forEach((t) => t.setAlpha(alpha));
    },
  };
};

// each filled cell's centre, in cells from the middle of what it fills
const cellsOf = (type: TetrominoType): Array<[number, number]> => {
  const filled = TETROMINO_DEFS[type].shape.flatMap((cells, r) => cells.flatMap((on, c) => (on ? [[c, r] as [number, number]] : [])));
  const mid = (axis: 0 | 1) => (Math.min(...filled.map((f) => f[axis])) + Math.max(...filled.map((f) => f[axis]))) / 2;
  const [mc, mr] = [mid(0), mid(1)];
  return filled.map(([c, r]) => [c - mc, r - mr]);
};

// bullet time under the plates: its label, a 14 px bar, then its state
const METER = { label: 248, bar: 260, h: 14, state: 280 };

// a full meter breathes about once a second until B is pressed
const pulse = (time: number): number => 0.7 + 0.3 * Math.sin(time * 0.006);

// a high stack pulses about once a second and never drops below half
const warn = (time: number): number => 0.75 + 0.25 * Math.sin(time * 0.006);

const words = (scene: Phaser.Scene, x: number, y: number, text: string, size = 8, colour: string = TOKENS.primary): Phaser.GameObjects.Text =>
  scene.add.text(x, y, text, { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: `${size}px`, color: colour }).setOrigin(0.5, 0);

// keys right-aligned against their actions, in a panel under HIGH
const SHEET = { x: 565, y: 176, w: 170, h: 108, keys: 622, actions: 630, first: 188, step: 12 };
const KEYS: Array<[string, string]> = [
  ['←→', 'MOVE'],
  ['↑ X', 'ROTATE'],
  ['Z', 'ROTATE BACK'],
  ['↓', 'SOFT DROP'],
  ['SPACE', 'HARD DROP'],
  ['C', 'HOLD'],
  ['B', 'BULLET TIME'],
];

const cheatSheet = (scene: Phaser.Scene): void => {
  panel(scene, { name: 'panel.small', x: SHEET.x, y: SHEET.y, w: SHEET.w, h: SHEET.h, unit: PREVIEW.unit });
  KEYS.forEach(([key, action], i) => {
    const y = SHEET.first + i * SHEET.step;
    words(scene, SHEET.keys, y, key, 8, TOKENS.accent).setOrigin(1, 0);
    words(scene, SHEET.actions, y, action, 8, MUTED).setOrigin(0, 0);
  });
};

export interface HudState {
  score: number;
  highScore: number;
  level: number;
  lines: number;
  combo: number;
  hold: TetrominoType | null;
  canHold: boolean;
  next: TetrominoType;
  // 0 to 1: the meter, or what is left of bullet time while it runs
  charge: number;
  ready: boolean;
  active: boolean;
  secondsLeft: number;
  danger: boolean;
  time: number;
}

export interface MetrisHud {
  update: (state: HudState) => void;
  cleared: (lines: number, points: number, combo: number) => void;
  levelUp: (level: number) => void;
}

// news in play sits in the left column's gap, under bullet time
const NEWS = { y: 330, w: 230, ms: 1200 };
const CLEARS = ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS'];

// the newest clear replaces the last, so the news never lags play
const clearNews = (lines: number, points: number, combo: number) => {
  if (combo >= 2) return { text: `COMBO x${combo} +${points}`, colour: TOKENS.warning };
  if (lines === 4) return { text: `TETRIS +${points}`, colour: TOKENS.accent };
  return { text: `${CLEARS[lines]} +${points}`, colour: TOKENS.primary };
};

// the board is x300-500, y25-425; the screen's 15 px border sits round it
const FRAME = { x: 285, y: 10, w: 230, h: 430, unit: 0.25 };

// built once: a new Text draws a random id, which would move the seeded bag
const newsLine = (scene: Phaser.Scene) => {
  const back = plate(scene, { x: LEFT - NEWS.w / 2, y: NEWS.y - 11, w: NEWS.w }).setVisible(false);
  const line = words(scene, LEFT, NEWS.y, '', 10).setOrigin(0.5).setVisible(false);
  let hide: { remove: () => void } | undefined;
  return (text: string, colour: string, ms: number): void => {
    hide?.remove();
    back.setVisible(true);
    line.setText(text).setColor(colour).setVisible(true);
    hide = scene.time.delayedCall(ms, () => {
      back.setVisible(false);
      line.setVisible(false);
    });
  };
};

export const createHud = (scene: Phaser.Scene): MetrisHud => {
  panel(scene, { name: 'panel.screen', ...FRAME, depth: -1 });
  const score = statPlate(scene, LEFT, ROWS[0], 'SCORE', 0);
  const level = statPlate(scene, LEFT, ROWS[1], 'LEVEL', 1);
  const lines = statPlate(scene, LEFT, ROWS[2], 'LINES', 0);
  const combo = statPlate(scene, LEFT, ROWS[3], 'COMBO', 0);
  const high = statPlate(scene, RIGHT, ROWS[0], 'HIGH', 0);
  words(scene, LEFT, 24, 'HOLD [C]', 10);
  words(scene, RIGHT, 24, 'NEXT', 10);
  const hold = preview(scene, LEFT);
  const next = preview(scene, RIGHT);
  cheatSheet(scene);
  const meterLabel = words(scene, LEFT, METER.label, 'BULLET TIME [B]');
  const meter = bar(scene, { kind: 'energy', x: LEFT - 70, y: METER.bar, h: METER.h, value: 0 });
  const meterState = words(scene, LEFT, METER.state, '');
  let meterColour: string = TOKENS.primary;
  const say = newsLine(scene);
  const danger = words(scene, RIGHT, 300, 'STACK HIGH', 10, TOKENS.error).setVisible(false);
  return {
    update: (state) => {
      score.setValue(row('SCORE', state.score));
      level.setValue(row('LEVEL', state.level));
      lines.setValue(row('LINES', state.lines));
      combo.setValue(row('COMBO', state.combo > 0 ? `x${state.combo}` : 0));
      high.setValue(row('HIGH', state.highScore));
      hold.show(state.hold, state.canHold ? 1 : SPENT);
      next.show(state.next, 1);
      const colour = state.active ? TOKENS.accent : state.ready ? TOKENS.warning : TOKENS.primary;
      const breathe = state.ready && !state.active ? pulse(state.time) : 1;
      // a recolour redraws the Text's canvas, so only on a change
      if (colour !== meterColour) {
        meterLabel.setColor(colour);
        meterState.setColor(colour);
        meterColour = colour;
      }
      meter.setValue(state.charge).setFillAlpha(breathe);
      meterState.setAlpha(breathe);
      meterState.setText(state.active ? `${state.secondsLeft.toFixed(1)}s` : state.ready ? 'PRESS B' : '');
      danger.setVisible(state.danger).setAlpha(warn(state.time));
    },
    cleared: (count, points, streak) => {
      const news = clearNews(count, points, streak);
      say(news.text, news.colour, NEWS.ms);
    },
    levelUp: (n) => say(`LEVEL ${n}`, TOKENS.accent, 1800),
  };
};
