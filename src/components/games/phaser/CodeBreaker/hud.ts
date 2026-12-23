import type Phaser from 'phaser';
import { MATRIX_FONTS } from '@/lib/phaser/types';
import { bar, type Bar } from '@/lib/phaser/ui/bar';
import { pips } from '@/lib/phaser/ui/pips';
import { plate } from '@/lib/phaser/ui/plate';
import { toast, type ToastOptions } from '@/lib/phaser/ui/toast';
import { PANEL_FILL, TOKENS, toNumber } from '@/lib/phaser/ui/tokens';
import { GAME_CONFIG, POWERUP_DEFS, type PowerUpType } from './config';

// each plate fits its label and a five-digit number inside the slashes
const TOP = { score: { x: 6, w: 164 }, level: { x: 176, w: 133 }, hi: { x: 660, w: 134 } };

// above play; the ball's ceiling is the band's foot at y24
const DEPTH = 100;
// under the ball, agents and pickups, which fall through the bottom band
const BELOW = 2;

// the old meter's flash, kept as a pulse for a ready meter
const pulse = (time: number): number => 0.75 + 0.25 * Math.sin(time * 0.008);

// a power-up about to run out blinks, so its end isn't a surprise
const blink = (time: number): number => (Math.floor(time / 150) % 2 ? 0.3 : 1);

const label = (scene: Phaser.Scene, x: number, y: number, text: string, originX: number): Phaser.GameObjects.Text =>
  scene.add.text(x, y, text, { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '8px', color: TOKENS.primary }).setOrigin(originX, 0.5).setDepth(BELOW);

export interface Timer {
  type: PowerUpType;
  // 0 to 1 of its time left
  left: number;
  ending: boolean;
}

interface Slot {
  type: PowerUpType;
  tile: Phaser.GameObjects.Rectangle;
  image: Phaser.GameObjects.Image;
  bar: Bar;
}

// one slot per running power-up: its image, then its bar, 104 px apart
const slotFor = (scene: Phaser.Scene, type: PowerUpType, i: number): Slot => {
  const x = 8 + i * 104;
  // the firewall's line crosses the band; the tile hides it under the slot
  const tile = scene.add.rectangle(x - 2, 430, 104, 20, toNumber(PANEL_FILL)).setOrigin(0, 0).setDepth(BELOW);
  const image = scene.add.image(x + 8, 440, `powerup_${type}`).setDisplaySize(16, 16).setDepth(BELOW);
  return { type, tile, image, bar: bar(scene, { kind: 'energy', x: x + 19, y: 436, h: 8, value: 1, depth: BELOW }) };
};

export interface HudState {
  score: number;
  level: number;
  highScore: number;
  combo: number;
  lives: number;
  // 0 to 1: the meter, or what is left of bullet time while it runs
  charge: number;
  ready: boolean;
  time: number;
  timers: Timer[];
}

export type Saying = PowerUpType | 'slowMo' | 'slowMoReady' | 'portal' | 'bossIncoming' | 'bossDown' | 'lifeLost' | 'levelComplete' | 'escaped';

// news in play sits in the top band's gap between LEVEL and the lives
const IN_PLAY = { x: (TOP.level.x + TOP.level.w + 588) / 2, y: 12 };

const hex = (colour: number): string => `#${colour.toString(16).padStart(6, '0').toUpperCase()}`;

const seconds = (type: PowerUpType): string => `${POWERUP_DEFS[type].duration / 1000}s`;

// built on call: config.ts imports the scenes, so it isn't ready at load
const pickups = (): Record<PowerUpType, string> => ({
  multiBall: 'MULTI +2 BALLS',
  widePaddle: `WIDE PADDLE ${seconds('widePaddle')}`,
  laser: `LASER FIRES ${seconds('laser')}`,
  bulletTime: 'BULLET TIME FULL',
  firewall: 'WALL CATCHES ONCE',
  emp: 'EMP CLEARS NEARBY',
});

const sayingFor = (saying: Saying, n: number): ToastOptions => {
  if (saying in POWERUP_DEFS) {
    const type = saying as PowerUpType;
    return { text: pickups()[type], image: `powerup_${type}`, colour: hex(POWERUP_DEFS[type].color), ...IN_PLAY };
  }
  const delay = GAME_CONFIG.LEVEL_TRANSITION_DELAY;
  const said: Record<Exclude<Saying, PowerUpType>, ToastOptions> = {
    slowMo: { text: 'BULLET TIME', colour: TOKENS.accent, ms: 1500, ...IN_PLAY },
    slowMoReady: { text: 'PRESS B: BULLET TIME', colour: TOKENS.accent, ms: 1800, ...IN_PLAY },
    portal: { text: 'HIT THE PORTAL', colour: TOKENS.accent, cut: true, ...IN_PLAY },
    bossIncoming: { text: 'BOSS INCOMING', colour: TOKENS.error, ...IN_PLAY },
    bossDown: { text: `BOSS DOWN +${GAME_CONFIG.BOSS_VALUE}`, colour: TOKENS.warning, ...IN_PLAY },
    lifeLost: { text: n === 1 ? 'LAST LIFE' : `${n} LIVES LEFT`, colour: TOKENS.error, ms: 1500, ...IN_PLAY },
    levelComplete: { text: `LEVEL ${n} COMPLETE`, ms: delay, cut: true },
    escaped: { text: 'SIMULATION ESCAPED! YOU ARE FREE', ms: delay, cut: true },
  };
  return said[saying as Exclude<Saying, PowerUpType>];
};

export interface CodeBreakerHud {
  say: (saying: Saying, n?: number) => void;
  update: (state: HudState) => void;
  showBoss: () => void;
  setBoss: (value: number, time: number) => void;
  hideBoss: () => void;
}

export const createHud = (scene: Phaser.Scene): CodeBreakerHud => {
  const score = plate(scene, { ...TOP.score, y: 1, label: 'SCORE', value: 0, depth: DEPTH });
  const level = plate(scene, { ...TOP.level, y: 1, label: 'LEVEL', value: 1, depth: DEPTH });
  const hi = plate(scene, { ...TOP.hi, y: 1, label: 'HI', value: 0, depth: DEPTH });
  // three pips are 66 px wide, so they end 6 px short of HI
  const lives = pips(scene, { x: 588, y: 4, h: 16, max: GAME_CONFIG.LIVES, count: GAME_CONFIG.LIVES, depth: DEPTH });
  // wide enough for COMBO 99x, between the boss bar and [B]
  const combo = plate(scene, { x: 474, y: 428, w: 144, label: 'COMBO', value: '0x', depth: BELOW }).setVisible(false);
  label(scene, 650, 440, '[B]', 1);
  const charge = bar(scene, { kind: 'energy', x: 654, y: 433, h: 14, value: 0, depth: BELOW });
  let boss: Bar | undefined;
  let slots: Slot[] = [];
  const showTimers = (timers: Timer[], time: number): void => {
    const same = timers.length === slots.length && timers.every((t, i) => t.type === slots[i].type);
    if (!same) {
      for (const slot of slots) {
        slot.tile.destroy();
        slot.image.destroy();
        slot.bar.destroy();
      }
      slots = timers.map((t, i) => slotFor(scene, t.type, i));
    }
    timers.forEach((t, i) => {
      const alpha = t.ending ? blink(time) : 1;
      slots[i].image.setAlpha(alpha);
      slots[i].bar.setValue(t.left).setFillAlpha(alpha);
    });
  };
  return {
    update: (state) => {
      score.setValue(state.score);
      level.setValue(state.level);
      hi.setValue(state.highScore);
      lives.setCount(state.lives);
      combo.setVisible(state.combo > 0).setValue(`${state.combo}x`);
      charge.setValue(state.charge).setFillAlpha(state.ready ? pulse(state.time) : 1);
      showTimers(state.timers, state.time);
    },
    say: (saying, n = 0) => toast(scene, sayingFor(saying, n)),
    // still, so it never follows the boss over the plates or the bricks
    showBoss: () => {
      boss = bar(scene, { kind: 'boss', x: 333, y: 432, h: 16, value: 1, depth: BELOW });
    },
    setBoss: (value, time) => {
      boss?.setValue(value).setFillAlpha(value < 0.25 ? pulse(time) : 1);
    },
    hideBoss: () => {
      boss?.destroy();
      boss = undefined;
    },
  };
};
