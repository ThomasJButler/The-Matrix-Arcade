import type Phaser from 'phaser';
import { bar, type Bar } from '@/lib/phaser/ui/bar';
import { UI_TEXTURE } from '@/lib/phaser/ui/parts';
import { pips } from '@/lib/phaser/ui/pips';
import { plate } from '@/lib/phaser/ui/plate';
import { TOKENS } from '@/lib/phaser/ui/tokens';
import { GAME_CONFIG, type BossType } from './config';

// the HUD lives on the 40 px ground strip, which the bird never enters
const STRIP = { y: 419, mid: 430 };

// each plate fits its label and a six-digit number inside the slashes
const PLATES = { score: { x: 6, w: 176 }, hi: { x: 188, w: 146 }, level: { x: 340, w: 106 } };

// over the ground (5), under the boss's shots (7), boss (8) and bird
export const HUD_DEPTH = 6;

// after LV: a 22 px slot, then an 8 px bar the kit's aspect makes 80 long
const TRAY = { x: 454, slot: 22, picture: 16, gap: 3, bar: 8, long: 80, space: 4 };

// five pips at 14 px end at the strip's right edge
const LIVES = { x: 700, y: 423, h: 14 };

// the boss's name on a plate, its bar beside it, centred at the top
const BOSS = { plate: { x: 214, y: 4, w: 216 }, bar: { x: 436, y: 6, h: 18 } };

// the last 2 of a power-up's 8 s blink about twice a second, never flash
const ENDING = 0.25;
const blink = (time: number): number => 0.6 + 0.4 * Math.sin(time * 0.012);

// the warning breathes about once a second until the boss is in
const pulse = (time: number): number => 0.7 + 0.3 * Math.sin(time * 0.006);

export type Timed = 'timeSlow' | 'doublePoints';

export interface Timer {
  type: Timed;
  // share of its time still to run, 1 to 0
  left: number;
}

export interface HudState {
  score: number;
  highScore: number;
  level: number;
  lives: number;
  shield: boolean;
  timers: Timer[];
  time: number;
}

export interface CloudHud {
  update: (state: HudState) => void;
  warnBoss: (type: BossType) => void;
  showBoss: () => void;
  setBoss: (value: number, time: number) => void;
  hideBoss: () => void;
}

interface Item {
  key: 'shield' | Timed;
  parts: Phaser.GameObjects.Image[];
  timer?: Bar;
}

// the tray's own pictures: the kit's credits chip for double points
const pictureOf = (scene: Phaser.Scene, key: Item['key'], x: number, y: number): Phaser.GameObjects.Image => {
  if (key === 'doublePoints') return scene.add.image(x, y, UI_TEXTURE, 'icon.credits');
  return scene.add.image(x, y, `powerup_${key}`);
};

const itemFor = (scene: Phaser.Scene, key: Item['key'], left: number): Item => {
  const cx = left + TRAY.slot / 2;
  const holder = scene.add.image(cx, STRIP.mid, UI_TEXTURE, 'slot.normal').setDisplaySize(TRAY.slot, TRAY.slot).setDepth(HUD_DEPTH);
  const picture = pictureOf(scene, key, cx, STRIP.mid).setDisplaySize(TRAY.picture, TRAY.picture).setDepth(HUD_DEPTH);
  if (key === 'shield') return { key, parts: [holder, picture] };
  const timer = bar(scene, { kind: 'energy', x: left + TRAY.slot + TRAY.gap, y: STRIP.mid - TRAY.bar / 2, h: TRAY.bar, value: 1, depth: HUD_DEPTH });
  return { key, parts: [holder, picture], timer };
};

// free-pack smoke, held in public/assets/skin/games/matrix-cloud
export const SMOKE = 'cloud_smoke';

export const bossName = (type: BossType): string => type.replace('_', ' ').toUpperCase();

export const createHud = (scene: Phaser.Scene): CloudHud => {
  const score = plate(scene, { ...PLATES.score, y: STRIP.y, label: 'SCORE', value: 0, depth: HUD_DEPTH });
  const hi = plate(scene, { ...PLATES.hi, y: STRIP.y, label: 'HI', value: 0, depth: HUD_DEPTH });
  const level = plate(scene, { ...PLATES.level, y: STRIP.y, label: 'LV', value: 1, depth: HUD_DEPTH });
  const lives = pips(scene, { ...LIVES, max: GAME_CONFIG.MAX_LIVES, count: GAME_CONFIG.INITIAL_LIVES, depth: HUD_DEPTH });
  const boss = plate(scene, { ...BOSS.plate, label: 'BOSS', colour: TOKENS.error, depth: HUD_DEPTH }).setVisible(false);
  let bossBar: Bar | undefined;
  let warning = false;
  let items: Item[] = [];
  const showTray = (keys: Item['key'][]): void => {
    if (keys.length === items.length && keys.every((k, i) => k === items[i].key)) return;
    for (const item of items) {
      item.parts.forEach((p) => p.destroy());
      item.timer?.destroy();
    }
    let left = TRAY.x;
    items = keys.map((key) => {
      const item = itemFor(scene, key, left);
      left += TRAY.slot + TRAY.space + (item.timer ? TRAY.gap + TRAY.long : 0);
      return item;
    });
  };
  return {
    update: (state) => {
      score.setValue(state.score);
      hi.setValue(state.highScore);
      level.setValue(state.level);
      lives.setCount(state.lives);
      showTray([...(state.shield ? ['shield' as const] : []), ...state.timers.map((t) => t.type)]);
      for (const t of state.timers) {
        const item = items.find((i) => i.key === t.type)!;
        const alpha = t.left < ENDING ? blink(state.time) : 1;
        item.timer!.setValue(t.left).setFillAlpha(alpha);
        item.parts.forEach((p) => p.setAlpha(alpha));
      }
      if (warning) boss.setAlpha(pulse(state.time));
    },
    warnBoss: (type) => {
      boss.setValue(bossName(type)).setVisible(true);
      warning = true;
    },
    // still, so it never follows the boss over the bird
    showBoss: () => {
      warning = false;
      boss.setAlpha(1).setVisible(true);
      bossBar = bar(scene, { kind: 'boss', ...BOSS.bar, value: 1, depth: HUD_DEPTH });
    },
    setBoss: (value, time) => {
      bossBar?.setValue(value).setFillAlpha(value < 0.25 ? pulse(time) : 1);
    },
    hideBoss: () => {
      warning = false;
      boss.setVisible(false);
      bossBar?.destroy();
      bossBar = undefined;
    },
  };
};
