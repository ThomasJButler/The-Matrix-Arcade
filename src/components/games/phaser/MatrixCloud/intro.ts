import Phaser from 'phaser';
import { MATRIX_FONTS } from '@/lib/phaser/types';
import { plate } from '@/lib/phaser/ui/plate';
import { TOKENS } from '@/lib/phaser/ui/tokens';

// centred on the canvas, well right of the bird at x80
const PLATE = { x: 260, y: 170, w: 280 };
// the menu's key line: keys end at x437, the word starts 16 px on
const KEYS = { x: 437, gap: 16, y: 200 };
const DEPTH = 6;

export const INTRO_SECONDS = { first: 5, retry: 3 };

// once a second, dim to less dim: below the bird, never a flash
const pulse = (ms: number): number => 0.65 + 0.15 * Math.sin((ms / 1000) * Math.PI * 2);

// a slow 4 px hover, once a second, level again on each whole second
export const bobAt = (ms: number): number => 4 * Math.sin((ms / 1000) * Math.PI * 2);

// the old countdown made one Text; these three take their draws elsewhere
let own = 7;
const ownRandom = (): number => {
  own = (own * 16807) % 2147483647;
  return own / 2147483647;
};

const quietly = <T,>(make: () => T, oldTexts: number): T => {
  const real = Math.random;
  Math.random = ownRandom;
  try {
    return make();
  } finally {
    Math.random = real;
    for (let i = 0; i < oldTexts; i++) Phaser.Utils.String.UUID();
  }
};

export interface Intro {
  count: (left: number, ms: number) => void;
  hide: () => void;
}

export const createIntro = (scene: Phaser.Scene): Intro => quietly(() => {
  const style = { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '10px' };
  const board = plate(scene, { ...PLATE, label: 'TAKE CONTROL IN', value: INTRO_SECONDS.first, align: 'center', depth: DEPTH });
  const keys = scene.add.text(KEYS.x, KEYS.y, 'SPACE / CLICK', { ...style, color: TOKENS.accent }).setOrigin(1, 0).setDepth(DEPTH);
  const word = scene.add.text(KEYS.x + KEYS.gap, KEYS.y, 'FLAP', { ...style, color: TOKENS.primary }).setOrigin(0, 0).setDepth(DEPTH);
  let shown = -1;
  return {
    count: (left, ms) => {
      if (left !== shown) board.setValue(left);
      shown = left;
      const alpha = pulse(ms);
      board.setAlpha(alpha);
      keys.setAlpha(alpha);
      word.setAlpha(alpha);
    },
    hide: () => {
      board.destroy();
      keys.destroy();
      word.destroy();
    },
  };
}, 1);
