import type Phaser from 'phaser';
import { MUTED, PANEL_FILL, TOKENS, toNumber } from '@/lib/phaser/ui/tokens';
import { GAME_CONFIG } from './config';

export const COLOUR = {
  primary: toNumber(TOKENS.primary),
  accent: toNumber(TOKENS.accent),
  warning: toNumber(TOKENS.warning),
  error: toNumber(TOKENS.error),
  light: toNumber(TOKENS.light),
  dark: toNumber(TOKENS.dark),
  panel: toNumber(PANEL_FILL),
  muted: toNumber(MUTED),
};

// one colour a lane, all on the tokens
export const LANE_COLOURS = [COLOUR.primary, COLOUR.accent, COLOUR.warning, COLOUR.light];

export type Grade = 'perfect' | 'great' | 'good' | 'miss';

// what each grade is called in, on the pop-up and on the hit's rings
export const GRADE_HEX: Record<Grade, string> = {
  perfect: TOKENS.accent,
  great: TOKENS.primary,
  good: TOKENS.warning,
  miss: TOKENS.error,
};

export const GRADE_COLOUR: Record<Grade, number> = {
  perfect: COLOUR.accent,
  great: COLOUR.primary,
  good: COLOUR.warning,
  miss: COLOUR.error,
};

export const DIFFICULTY_HEX: Record<string, string> = {
  easy: TOKENS.primary,
  normal: TOKENS.accent,
  hard: TOKENS.warning,
  insane: TOKENS.error,
};

type Pen = Phaser.GameObjects.Graphics;

const diamond = (g: Pen, cx: number, cy: number, r: number): void => {
  g.beginPath();
  g.moveTo(cx, cy - r);
  g.lineTo(cx + r, cy);
  g.lineTo(cx, cy + r);
  g.lineTo(cx - r, cy);
  g.closePath();
};

const bake = (scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Pen) => void): void => {
  const g = scene.add.graphics();
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
};

const drawNotes = (scene: Phaser.Scene): void => {
  const { NOTES } = GAME_CONFIG;
  // drawn a third larger than the 30 px the hit maths use, so the gem reads
  const size = Math.round(NOTES.HEIGHT * 1.35);
  const mid = size / 2;
  LANE_COLOURS.forEach((colour, index) => {
    // a solid gem with a pale rim: the brightest thing in its lane
    bake(scene, `note_${index}`, size, size, (g) => {
      g.fillStyle(colour, 0.2).fillCircle(mid, mid, mid);
      diamond(g, mid, mid, mid - 2);
      g.fillStyle(colour, 1).fillPath();
      g.lineStyle(2, COLOUR.light, 1).strokePath();
      diamond(g, mid, mid, 5);
      g.fillStyle(COLOUR.dark, 0.55).fillPath();
    });

    // a hold's body is a ribbon in the lane's colour
    bake(scene, `hold_${index}`, NOTES.HOLD_WIDTH, 10, (g) => {
      g.fillStyle(colour, 0.35).fillRect(0, 0, NOTES.HOLD_WIDTH, 10);
      g.fillStyle(colour, 0.8).fillRect(NOTES.HOLD_WIDTH * 0.2, 1, NOTES.HOLD_WIDTH * 0.6, 8);
      g.lineStyle(1, colour, 0.9).strokeRect(0, 0, NOTES.HOLD_WIDTH, 10);
    });

    const tail = Math.floor(size / 2);
    bake(scene, `hold_tail_${index}`, tail, tail, (g) => {
      diamond(g, tail / 2, tail / 2, tail / 2 - 1);
      g.fillStyle(colour, 1).fillPath();
      g.lineStyle(1, COLOUR.light, 1).strokePath();
    });
  });

  // a double note wears a pale ring over its gem
  bake(scene, 'double_indicator', size, size, (g) => {
    diamond(g, mid, mid, mid - 1);
    g.lineStyle(2, COLOUR.light, 1).strokePath();
    for (const [x, y] of [[mid, 2], [size - 2, mid], [mid, size - 2], [2, mid]]) g.fillStyle(COLOUR.light, 1).fillCircle(x, y, 2.5);
  });
};

const drawLanes = (scene: Phaser.Scene): void => {
  const { LANES, HEIGHT } = GAME_CONFIG;

  // each lane is a dark slab with a faint edge, so the notes stand out of it
  bake(scene, 'lane_bg', LANES.WIDTH, HEIGHT, (g) => {
    g.fillStyle(COLOUR.panel, 0.9).fillRect(0, 0, LANES.WIDTH, HEIGHT);
    g.lineStyle(1, COLOUR.primary, 0.3);
    g.lineBetween(0, 0, 0, HEIGHT);
    g.lineBetween(LANES.WIDTH - 1, 0, LANES.WIDTH - 1, HEIGHT);
  });

  // the beat's pulse is a faint wash, never a flash
  bake(scene, 'lane_flash', LANES.WIDTH, HEIGHT, (g) => {
    g.fillStyle(COLOUR.primary, 0.18).fillRect(0, 0, LANES.WIDTH, HEIGHT);
  });

  // the hit line: a thin glow round a bright core, the line the eye goes to
  const hitW = LANES.WIDTH * 4 + LANES.SPACING * 3 + 40;
  bake(scene, 'hit_line', hitW, 14, (g) => {
    g.fillStyle(COLOUR.primary, 0.18).fillRect(0, 0, hitW, 14);
    g.fillStyle(COLOUR.primary, 0.4).fillRect(0, 2, hitW, 10);
    g.fillStyle(COLOUR.primary, 1).fillRect(0, 4, hitW, 6);
    g.fillStyle(COLOUR.light, 0.7).fillRect(0, 6, hitW, 2);
  });

  bake(scene, 'lane_divider', 3, HEIGHT, (g) => {
    g.fillStyle(COLOUR.primary, 0.12).fillRect(0, 0, 3, HEIGHT);
    g.fillStyle(COLOUR.primary, 0.3).fillRect(1, 0, 1, HEIGHT);
  });

  // the four keys: a lit outline at rest, a solid lane colour when pressed
  LANE_COLOURS.forEach((colour, index) => {
    const w = LANES.WIDTH - 10;
    const h = 40;
    bake(scene, `key_${index}`, w, h, (g) => {
      g.fillStyle(COLOUR.dark, 0.9).fillRoundedRect(0, 0, w, h, 8);
      g.fillStyle(colour, 0.22).fillRoundedRect(0, 0, w, h, 8);
      g.lineStyle(3, colour, 1).strokeRoundedRect(1, 1, w - 2, h - 2, 8);
    });
    bake(scene, `key_pressed_${index}`, w, h, (g) => {
      g.fillStyle(colour, 1).fillRoundedRect(0, 0, w, h, 8);
      g.lineStyle(3, COLOUR.light, 1).strokeRoundedRect(1, 1, w - 2, h - 2, 8);
    });
  });
};

// the lanes are drawn here in the tokens; nothing is fetched
export const drawArt = (scene: Phaser.Scene): void => {
  drawNotes(scene);
  drawLanes(scene);
};
