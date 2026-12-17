import type Phaser from 'phaser';
import { MATRIX_FONTS } from '@/lib/phaser/types';
import { bar, type Bar } from '@/lib/phaser/ui/bar';
import { plate } from '@/lib/phaser/ui/plate';
import { toast, type ToastOptions } from '@/lib/phaser/ui/toast';
import { TOKENS } from '@/lib/phaser/ui/tokens';
import { GAME_CONFIG, POWERUP_DEFS, type PowerUpType } from './config';

// each plate holds its label and a five-digit number inside the kit's slashes
const TOP = { score: { x: 6, w: 164 }, wave: { x: 176, w: 123 }, hi: { x: 660, w: 134 } };

// above play (3 to 7) and the scanlines (8); toasts draw at 150
const DEPTH = 100;

// the old meter's pulse, kept for a ready meter and an enraged boss
const pulse = (time: number): number => 0.75 + 0.25 * Math.sin(time * 0.008);

const label = (scene: Phaser.Scene, x: number, y: number, text: string, originX: number, colour: string = TOKENS.primary): Phaser.GameObjects.Text =>
  scene.add.text(x, y, text, { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '8px', color: colour }).setOrigin(originX, 0.5).setDepth(DEPTH);

export interface HudState {
  score: number;
  wave: number;
  highScore: number;
  combo: number;
  // 0 to 1
  health: number;
  charge: number;
  ready: boolean;
  time: number;
}

export type Saying = 'waveComplete' | 'bossIncoming' | 'bulletTime' | 'bulletTimeReady' | PowerUpType;

// mid-play news sits in the top band's gap, between WAVE and HI, off the action
const IN_PLAY = { x: (TOP.wave.x + TOP.wave.w + TOP.hi.x) / 2, y: 14 };

const hex = (colour: number): string => `#${colour.toString(16).padStart(6, '0').toUpperCase()}`;

const pickup = (type: PowerUpType, text: string, icon?: string): ToastOptions =>
  ({ text, icon, colour: hex(POWERUP_DEFS[type].color), ...IN_PLAY });

// built on call: config.ts imports the scenes, so GAME_CONFIG is not ready at load
const sayings = (): Record<Saying, ToastOptions> => ({
  waveComplete: { text: 'WAVE COMPLETE - HEALTH RESTORED', icon: 'medkit', ms: GAME_CONFIG.WAVE_DELAY },
  bossIncoming: { text: 'BOSS INCOMING', colour: TOKENS.error, ms: GAME_CONFIG.BOSS_WARNING_MS },
  bulletTime: { text: 'BULLET TIME', colour: TOKENS.accent, ms: 1500, ...IN_PLAY },
  bulletTimeReady: { text: 'BULLET TIME READY', colour: TOKENS.accent, ms: 1200, ...IN_PLAY },
  rapidFire: pickup('rapidFire', 'RAPID FIRE RATE 2.5X 8s', 'smg'),
  shield: pickup('shield', 'SHIELD BLOCKS 1 HIT'),
  scoreMultiplier: pickup('scoreMultiplier', '2X SCORE DOUBLE 8s'),
  bomb: pickup('bomb', 'BOMB CLEARS THE SCREEN', 'grenade'),
});

export interface InvadersHud {
  update: (state: HudState) => void;
  say: (saying: Saying) => void;
  showBoss: () => void;
  setBoss: (value: number, time: number) => void;
  hideBoss: () => void;
}

export const createHud = (scene: Phaser.Scene): InvadersHud => {
  const score = plate(scene, { ...TOP.score, y: 3, label: 'SCORE', value: 0, depth: DEPTH });
  const wave = plate(scene, { ...TOP.wave, y: 3, label: 'WAVE', value: 1, depth: DEPTH });
  const hi = plate(scene, { ...TOP.hi, y: 3, label: 'HI', value: 0, depth: DEPTH });
  // under the ship, which ends at y425; wide enough for COMBO 99x
  const combo = plate(scene, { x: 328, y: 428, w: 144, label: 'COMBO', value: '0x', depth: DEPTH }).setVisible(false);
  label(scene, 8, 438, 'HP', 0);
  const health = bar(scene, { kind: 'health', x: 26, y: 430, h: 16, value: 1, depth: DEPTH });
  label(scene, 648, 439, '[B]', 1);
  const charge = bar(scene, { kind: 'energy', x: 652, y: 432, h: 14, value: 1, depth: DEPTH });
  let boss: Bar | undefined;
  let bossWave = false;
  return {
    update: (state) => {
      score.setValue(state.score);
      wave.setValue(state.wave);
      hi.setValue(state.highScore);
      combo.setVisible(state.combo > 0).setValue(`${state.combo}x`);
      health.setValue(state.health);
      charge.setValue(state.charge).setFillAlpha(state.ready ? pulse(state.time) : 1);
    },
    say: (saying) => {
      const said = sayings()[saying];
      if (saying === 'bossIncoming') bossWave = true;
      // the boss bar holds the gap, and the meter still shows bullet time
      if (bossWave && said.y === IN_PLAY.y) return;
      toast(scene, said);
    },
    // still, so it never crosses the plates as the boss sweeps
    showBoss: () => {
      boss = bar(scene, { kind: 'boss', x: 320, y: 4, h: 19, value: 1, depth: DEPTH });
    },
    setBoss: (value, time) => {
      boss?.setValue(value).setFillAlpha(value < GAME_CONFIG.BOSS_ENRAGE_THRESHOLD ? pulse(time) : 1);
    },
    hideBoss: () => {
      boss?.destroy();
      boss = undefined;
      bossWave = false;
    },
  };
};
