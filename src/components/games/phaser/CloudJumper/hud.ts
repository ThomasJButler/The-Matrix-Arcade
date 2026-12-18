import type Phaser from 'phaser';
import { MATRIX_FONTS } from '@/lib/phaser/types';
import { bar } from '@/lib/phaser/ui/bar';
import { insetsOf } from '@/lib/phaser/ui/parts';
import { plate } from '@/lib/phaser/ui/plate';
import { TOKENS, toNumber } from '@/lib/phaser/ui/tokens';
import { PICKUP_NAMES, type PickupKind } from './look';

// over the backdrop (-3 to -1), under every cloud (5): the clouds and the
// player draw above the plates, so nothing ever hides them
const DEPTH = 4;

// the top band is y0 to 30 and the highest cloud top is y60
const ROW = { y: 6, h: 22 };
const SCORE = { x: 6, w: 176 };
const DISTANCE = { x: 188, w: 236 };
const NEWS = { x: 436, w: 168 };
const STREAK = { x: 616, w: 178 };
// the streak bar fills up to the ten bounces the achievement asks for; a
// bar is ten times as wide as it is tall, and ends at the plate's edge
const STREAK_BAR = { h: 10, y: 31, full: 10 };

const PICTURE = 16;

// the floor warning breathes about twice a second, never flashes
const breathe = (time: number): number => 0.7 + 0.3 * Math.sin(time * 0.012);

const hex = (colour: string): number => toNumber(colour);

export interface HudState {
  score: number;
  distance: number;
  streak: number;
  time: number;
  // the player's centre, for its halo
  x: number;
  y: number;
  // below the lowest cloud and still dropping
  falling: boolean;
}

export interface CloudJumperHud {
  update: (state: HudState) => void;
  landed: (x: number, y: number, colour: number, streak: number) => void;
  pickedUp: (kind: PickupKind, x: number, y: number) => void;
  stormed: (x: number, y: number, lost: number) => void;
  closeCall: () => void;
  died: (x: number, y: number, hit: boolean) => void;
}

// a held free-pack strip played once; nothing when this checkout has none
const playHeld = (scene: Phaser.Scene, key: string, x: number, y: number): Phaser.GameObjects.Sprite | undefined => {
  if (!scene.textures.exists(key)) return undefined;
  if (!scene.anims.exists(key)) {
    scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(key, { start: 0, end: 3 }), frameRate: 14 });
  }
  const sprite = scene.add.sprite(x, y, key).setDepth(11);
  sprite.play(key);
  sprite.once('animationcomplete', () => sprite.destroy());
  return sprite;
};

// squares thrown out evenly from a point, each one gone in `ms`
const burst = (scene: Phaser.Scene, x: number, y: number, colour: number, count: number, reach: number, ms: number): void => {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const dot = scene.add.rectangle(x, y, 4, 4, colour).setDepth(11);
    scene.tweens.add({
      targets: dot,
      x: x + Math.cos(angle) * reach,
      y: y + Math.sin(angle) * reach,
      alpha: 0,
      duration: ms,
      onComplete: () => dot.destroy(),
    });
  }
};

// a flat ring spreading under the feet, in the cloud's own colour
const ring = (scene: Phaser.Scene, x: number, y: number, colour: number): void => {
  const flat = scene.add.ellipse(x, y, 20, 8).setStrokeStyle(2, colour).setDepth(7);
  scene.tweens.add({ targets: flat, scaleX: 3, scaleY: 2, alpha: 0, duration: 280, onComplete: () => flat.destroy() });
};

const words = (scene: Phaser.Scene, x: number, y: number, text: string, colour: string): Phaser.GameObjects.Text =>
  scene.add.text(x, y, text, { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '10px', color: colour }).setOrigin(0.5).setDepth(DEPTH);

// news in play sits in the top band's gap, never over the clouds
const newsLine = (scene: Phaser.Scene) => {
  const back = plate(scene, { x: NEWS.x, y: ROW.y, w: NEWS.w, h: ROW.h, depth: DEPTH }).setVisible(false);
  const inset = insetsOf(scene, 'plate');
  const mid = NEWS.x + inset.left + (NEWS.w - inset.left - inset.right) / 2;
  const line = words(scene, mid, ROW.y + ROW.h / 2, '', TOKENS.primary).setVisible(false);
  const badge = scene.add.image(0, ROW.y + ROW.h / 2, 'collectible_sprite_gem').setDisplaySize(PICTURE, PICTURE).setDepth(DEPTH).setVisible(false);
  let hide: { remove: () => void } | undefined;
  return (text: string, colour: string, ms: number, picture?: string): void => {
    hide?.remove();
    back.setVisible(true);
    line.setText(text).setColor(colour).setVisible(true);
    // the picture sits left of the words, the pair centred
    const lead = picture ? PICTURE + 4 : 0;
    line.setX(mid + lead / 2);
    if (picture) badge.setTexture(picture).setX(mid + lead / 2 - line.width / 2 - PICTURE / 2 - 2).setVisible(true);
    else badge.setVisible(false);
    hide = scene.time.delayedCall(ms, () => {
      back.setVisible(false);
      line.setVisible(false);
      badge.setVisible(false);
    });
  };
};

export const createHud = (scene: Phaser.Scene): CloudJumperHud => {
  const score = plate(scene, { ...SCORE, y: ROW.y, h: ROW.h, label: 'SCORE', value: 0, depth: DEPTH });
  const distance = plate(scene, { ...DISTANCE, y: ROW.y, h: ROW.h, label: 'DISTANCE', value: '0m', depth: DEPTH });
  const streak = plate(scene, { ...STREAK, y: ROW.y, h: ROW.h, label: 'STREAK', value: 0, depth: DEPTH });
  const streakBar = bar(scene, { kind: 'energy', x: STREAK.x + STREAK.w - STREAK_BAR.h * 10, y: STREAK_BAR.y, h: STREAK_BAR.h, value: 0, depth: DEPTH });
  const say = newsLine(scene);
  const { width, height } = scene.game.config;
  const floor = scene.add.rectangle(Number(width) / 2, Number(height) - 6, Number(width), 12, hex(TOKENS.error)).setDepth(DEPTH).setVisible(false);
  const halo = scene.add.image(0, 0, 'cj_halo').setDepth(9).setAlpha(0.35);
  // only what changed is set again: a Text redraws its canvas on setText
  const last = { score: -1, distance: -1, streak: -1, falling: false };
  return {
    update: (state) => {
      if (state.score !== last.score) score.setValue(state.score);
      const metres = Math.floor(state.distance);
      if (metres !== last.distance) distance.setValue(`${metres}m`);
      if (state.streak !== last.streak) {
        streak.setValue(state.streak);
        streakBar.setValue(Math.min(state.streak, STREAK_BAR.full) / STREAK_BAR.full);
      }
      last.score = state.score;
      last.distance = metres;
      last.streak = state.streak;
      halo.setPosition(state.x, state.y).setAlpha(0.3 + 0.04 * Math.min(state.streak, STREAK_BAR.full));
      floor.setVisible(state.falling);
      if (state.falling) floor.setAlpha(breathe(state.time));
      if (state.falling && !last.falling) say('FALLING!', TOKENS.error, 900);
      last.falling = state.falling;
    },
    landed: (x, y, colour, count) => {
      ring(scene, x, y, colour);
      burst(scene, x, y, colour, 6, 16, 260);
      if (count > 0 && count % 5 === 0) say(`${count} BOUNCES`, TOKENS.warning, 1200);
    },
    pickedUp: (kind, x, y) => {
      burst(scene, x, y, hex(TOKENS.primary), 8, 22, 320);
      playHeld(scene, 'cloud_jumper_sparks', x, y)?.setTint(hex(TOKENS.light)).setDisplaySize(40, 40);
      say(PICKUP_NAMES[kind], TOKENS.primary, 1000, `collectible_sprite_${kind}`);
    },
    stormed: (x, y, lost) => {
      burst(scene, x, y, hex(TOKENS.error), 6, 18, 300);
      say(lost >= 3 ? 'STREAK LOST' : 'STORM!', TOKENS.error, 1200);
    },
    closeCall: () => say('CLOSE CALL', TOKENS.accent, 1200),
    died: (x, y, hit) => {
      halo.setVisible(false);
      floor.setVisible(false);
      burst(scene, x, y, hex(TOKENS.error), 12, 34, 500);
      burst(scene, x, y, hex(TOKENS.light), 6, 20, 400);
      say(hit ? 'HIT!' : 'FELL!', TOKENS.error, 1500);
    },
  };
};
