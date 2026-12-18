import type Phaser from 'phaser';
import { MATRIX_FONTS } from '@/lib/phaser/types';
import { bar, type Bar } from '@/lib/phaser/ui/bar';
import { insetsOf } from '@/lib/phaser/ui/parts';
import { plate } from '@/lib/phaser/ui/plate';
import { MUTED, TOKENS } from '@/lib/phaser/ui/tokens';
import { GAME_CONFIG, POWERUP_DEFS, POWERUP_ORDER, type PowerUpType } from './config';

// above the board's walls and rain, under the scanlines at 100
const DEPTH = 10;

// the left column is x0 to 164: four stats down it, news below, FOOD last
const LEFT = { centre: 82, w: 124, stat: 24 };
const STATS = { score: 38, high: 94, level: 150, speed: 206 };
const NEWS = { x: 6, y: 254, w: 152, h: 24 };
const FOOD = { x: 6, y: 286, w: 152, h: 24 };

// the right column is x516 to 640: seven rows, one for each power-up
const RIGHT = { x: 518, w: 114, header: 34, first: 46, step: 38 };
// a row's picture, then its name over a draining bar
const ROW = { picture: 16, name: 28, bar: 8, barY: 16 };

// a timer about to end blinks, 150 ms on and 150 ms dim
const blink = (time: number): number => (Math.floor(time / 150) % 2 ? 0.3 : 1);

const hex = (colour: number): string => `#${colour.toString(16).padStart(6, '0').toUpperCase()}`;

const words = (scene: Phaser.Scene, x: number, y: number, text: string, colour: string = MUTED, originX = 0.5): Phaser.GameObjects.Text =>
  scene.add.text(x, y, text, { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '8px', color: colour }).setOrigin(originX, 0.5).setDepth(DEPTH);

const five = (n: number): string => String(n).padStart(5, '0');

export interface Timer {
  type: PowerUpType;
  // 0 to 1 of its time left
  left: number;
  ending: boolean;
  // what its row says; the power-up's own name when empty
  text?: string;
}

export interface HudState {
  score: number;
  highScore: number;
  level: number;
  // ms a step takes: the lower, the faster
  speed: number;
  foodEaten: number;
  time: number;
  timers: Timer[];
}

// 0 to 1 of the speed bar: the old fill, with its floor of a fifth
export const speedFill = (speed: number): number => {
  const range = GAME_CONFIG.INITIAL_SPEED - GAME_CONFIG.MIN_SPEED;
  return Math.max(0.2, 1 - (speed - GAME_CONFIG.MIN_SPEED) / range);
};

interface Row {
  type: PowerUpType;
  picture: Phaser.GameObjects.Image;
  name: Phaser.GameObjects.Text;
  timer?: Bar;
  said: string;
  y: number;
}

const makeRow = (scene: Phaser.Scene, type: PowerUpType, i: number): Row => {
  const y = RIGHT.first + i * RIGHT.step;
  const picture = scene.add.image(RIGHT.x + ROW.picture / 2 + 4, y + 12, `powerup_${type}`)
    .setDisplaySize(ROW.picture, ROW.picture).setDepth(DEPTH).setAlpha(0.35);
  const name = words(scene, RIGHT.x + ROW.name, y + 8, POWERUP_DEFS[type].label, MUTED, 0).setAlpha(0.6);
  return { type, picture, name, said: POWERUP_DEFS[type].label, y };
};

// news in play sits in the left column's gap, never over the board
const newsLine = (scene: Phaser.Scene) => {
  const back = plate(scene, { ...NEWS, depth: DEPTH }).setVisible(false);
  const inset = insetsOf(scene, 'plate');
  const mid = NEWS.x + inset.left + (NEWS.w - inset.left - inset.right) / 2;
  const line = words(scene, mid, NEWS.y + NEWS.h / 2, '', TOKENS.primary).setVisible(false);
  const badge = scene.add.image(0, NEWS.y + NEWS.h / 2, 'powerup_speed').setDisplaySize(ROW.picture, ROW.picture).setDepth(DEPTH).setVisible(false);
  let hide: { remove: () => void } | undefined;
  return (text: string, colour: string, ms: number, picture?: string): void => {
    hide?.remove();
    back.setVisible(true);
    line.setText(text).setColor(colour).setVisible(true);
    // the picture sits left of the words, the pair centred
    const lead = picture ? ROW.picture + 4 : 0;
    line.setX(mid + lead / 2);
    if (picture) badge.setTexture(picture).setX(mid + lead / 2 - line.width / 2 - ROW.picture / 2 - 2).setVisible(true);
    else badge.setVisible(false);
    hide = scene.time.delayedCall(ms, () => {
      back.setVisible(false);
      line.setVisible(false);
      badge.setVisible(false);
    });
  };
};

export interface SnakeHud {
  update: (state: HudState) => void;
  ate: (points: number, bonus: boolean, streak: number) => void;
  levelUp: (level: number) => void;
  pickedUp: (type: PowerUpType) => void;
  shieldBroke: () => void;
  crashed: () => void;
}

export const createHud = (scene: Phaser.Scene): SnakeHud => {
  const stat = (label: string, y: number) => ({
    label: words(scene, LEFT.centre, y, label),
    plate: plate(scene, { x: LEFT.centre - LEFT.w / 2, y: y + 8, w: LEFT.w, h: LEFT.stat, value: '', align: 'center', depth: DEPTH }),
  });
  const score = stat('SCORE', STATS.score).plate;
  const high = stat('HIGH', STATS.high).plate;
  const levelStat = stat('LEVEL', STATS.level);
  const [level, levelLabel] = [levelStat.plate, levelStat.label];
  words(scene, LEFT.centre - LEFT.w / 2, STATS.speed, 'SPEED', MUTED, 0);
  const speedRate = words(scene, LEFT.centre + LEFT.w / 2, STATS.speed, '', TOKENS.primary, 1);
  const speed = bar(scene, { kind: 'energy', x: LEFT.centre - LEFT.w / 2, y: STATS.speed + 12, h: 14, value: 0, depth: DEPTH });
  const food = plate(scene, { ...FOOD, label: 'FOOD', value: 0, depth: DEPTH });
  words(scene, RIGHT.x + RIGHT.w / 2, RIGHT.header, 'POWER-UPS');
  const rows = POWERUP_ORDER.map((type, i) => makeRow(scene, type, i));
  const say = newsLine(scene);
  // only what changed is set again: a Text redraws its canvas on setText
  const last = { score: -1, high: -1, level: -1, speed: -1, food: -1 };
  const update = (state: HudState): void => {
    if (state.score !== last.score) score.setValue(five(state.score));
    if (state.highScore !== last.high) high.setValue(five(state.highScore));
    if (state.level !== last.level) level.setValue(String(state.level));
    if (state.speed !== last.speed) {
      speed.setValue(speedFill(state.speed));
      speedRate.setText(`${(1000 / state.speed).toFixed(1)}/S`);
    }
    if (state.foodEaten !== last.food) food.setValue(state.foodEaten);
    last.score = state.score;
    last.high = state.highScore;
    last.level = state.level;
    last.speed = state.speed;
    last.food = state.foodEaten;
    for (const row of rows) {
      const timer = state.timers.find((t) => t.type === row.type);
      const alpha = timer?.ending ? blink(state.time) : 1;
      if (!timer) {
        row.timer?.destroy();
        row.timer = undefined;
        row.picture.setAlpha(0.35);
        row.name.setAlpha(0.6);
        if (row.said !== POWERUP_DEFS[row.type].label) row.name.setText(POWERUP_DEFS[row.type].label).setColor(MUTED);
        row.said = POWERUP_DEFS[row.type].label;
        continue;
      }
      const said = timer.text ?? POWERUP_DEFS[row.type].label;
      if (!row.timer) {
        row.timer = bar(scene, { kind: 'energy', x: RIGHT.x + ROW.name, y: row.y + ROW.barY, h: ROW.bar, value: 1, depth: DEPTH });
        row.name.setColor(hex(POWERUP_DEFS[row.type].color));
      }
      if (said !== row.said) row.name.setText(said);
      row.said = said;
      row.timer.setValue(timer.left).setFillAlpha(alpha);
      row.picture.setAlpha(alpha);
      row.name.setAlpha(alpha);
    }
  };
  // a level up pops its label, as the old number popped
  const pop = (): void => {
    scene.tweens.add({ targets: levelLabel, scale: { from: 1.5, to: 1 }, duration: 300, ease: 'Back.easeOut' });
  };
  return {
    update,
    ate: (points, bonus, streak) => {
      if (bonus) say(`BONUS +${points}`, TOKENS.accent, 900);
      else if (streak > 0 && streak % 5 === 0) say(`STREAK ${streak}`, TOKENS.warning, 900);
      else say(`+${points}`, TOKENS.primary, 600);
    },
    levelUp: (n) => {
      pop();
      say(`LEVEL ${n}`, TOKENS.accent, 1800);
    },
    pickedUp: (type) => say(POWERUP_DEFS[type].label, hex(POWERUP_DEFS[type].color), 1500, `powerup_${type}`),
    shieldBroke: () => say('SHIELD GONE', TOKENS.light, 1200, 'powerup_shield'),
    crashed: () => say('CRASH', TOKENS.error, 1500),
  };
};
