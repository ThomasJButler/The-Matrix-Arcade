import type Phaser from 'phaser';
import { MUTED, PANEL_FILL, TOKENS, toNumber } from '@/lib/phaser/ui/tokens';

export type PlatformKind = 'normal' | 'moving' | 'spring' | 'disappearing' | 'breakable';

export const PLATFORM_KINDS: PlatformKind[] = ['normal', 'moving', 'spring', 'disappearing', 'breakable'];

export const COLOUR = {
  primary: toNumber(TOKENS.primary),
  accent: toNumber(TOKENS.accent),
  warning: toNumber(TOKENS.warning),
  error: toNumber(TOKENS.error),
  light: toNumber(TOKENS.light),
  dark: toNumber(TOKENS.dark),
  secondary: toNumber(TOKENS.secondary),
  panel: toNumber(PANEL_FILL),
  muted: toNumber(MUTED),
};

// what each platform is drawn in: the menu names and the effects borrow these
export const KIND_HEX: Record<PlatformKind, string> = {
  normal: TOKENS.primary,
  moving: TOKENS.accent,
  spring: TOKENS.warning,
  disappearing: MUTED,
  breakable: TOKENS.error,
};

export const KIND_COLOUR: Record<PlatformKind, number> = {
  normal: toNumber(KIND_HEX.normal),
  moving: toNumber(KIND_HEX.moving),
  spring: toNumber(KIND_HEX.spring),
  disappearing: toNumber(KIND_HEX.disappearing),
  breakable: toNumber(KIND_HEX.breakable),
};

// the backdrop sits at a green tint no brighter than this
export const BACKDROP_ALPHA = 0.14;

type Pen = Phaser.GameObjects.Graphics;

// a texture is drawn in the size it is shown, then squeezed into the
// size of the old file so every scale, and with it every hit area, stays
const paint = (scene: Phaser.Scene, key: string, file: [number, number], shown: [number, number], draw: (g: Pen) => void): void => {
  const g = scene.add.graphics();
  g.scaleCanvas(file[0] / shown[0], file[1] / shown[1]);
  draw(g);
  g.generateTexture(key, file[0], file[1]);
  g.destroy();
};

const slab = (g: Pen, colour: number): void => {
  g.fillStyle(colour, 1).fillRect(0, 0, 80, 16);
  g.fillStyle(COLOUR.light, 0.6).fillRect(0, 0, 80, 2);
  g.fillStyle(COLOUR.dark, 0.5).fillRect(0, 12, 80, 4);
  g.fillStyle(COLOUR.dark, 0.5).fillRect(0, 0, 2, 16).fillRect(78, 0, 2, 16);
};

const drawPlatform = (g: Pen, kind: PlatformKind): void => {
  if (kind === 'normal') {
    slab(g, COLOUR.primary);
    g.fillStyle(COLOUR.dark, 0.35);
    for (const x of [20, 40, 60]) g.fillRect(x, 3, 2, 9);
  }
  if (kind === 'moving') {
    slab(g, COLOUR.accent);
    g.fillStyle(COLOUR.dark, 0.85);
    g.fillTriangle(5, 7, 13, 2, 13, 12).fillTriangle(75, 7, 67, 2, 67, 12);
    g.fillRect(24, 5, 32, 3);
  }
  if (kind === 'spring') {
    slab(g, COLOUR.warning);
    g.lineStyle(2, COLOUR.dark, 0.9);
    g.beginPath().moveTo(22, 11).lineTo(30, 3).lineTo(38, 11).lineTo(46, 3).lineTo(54, 11).lineTo(60, 5).strokePath();
  }
  if (kind === 'disappearing') {
    g.fillStyle(COLOUR.panel, 0.9).fillRect(0, 0, 80, 16);
    g.fillStyle(COLOUR.light, 0.9);
    for (let x = 0; x < 80; x += 10) g.fillRect(x, 0, 6, 2).fillRect(x, 14, 6, 2);
    g.fillRect(0, 0, 2, 16).fillRect(78, 0, 2, 16);
    g.fillStyle(COLOUR.muted, 0.8);
    for (let x = 8; x < 72; x += 12) g.fillRect(x, 7, 6, 2);
  }
  if (kind === 'breakable') {
    slab(g, COLOUR.error);
    g.lineStyle(2, COLOUR.dark, 1);
    g.beginPath().moveTo(26, 0).lineTo(31, 5).lineTo(25, 9).lineTo(32, 16).strokePath();
    g.beginPath().moveTo(54, 0).lineTo(49, 6).lineTo(55, 10).lineTo(50, 16).strokePath();
  }
};

type Pose = 'idle' | 'jump' | 'fall' | 'shoot' | 'death';

// a light part with a dark edge, so Neo is the brightest thing on screen
const part = (g: Pen, x: number, y: number, w: number, h: number): void => {
  g.fillStyle(COLOUR.dark, 1).fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle(COLOUR.light, 1).fillRect(x, y, w, h);
};

const drawPlayer = (g: Pen, pose: Pose): void => {
  // the jetpack on his back, nozzle down
  part(g, 1, 12, 8, 15);
  g.fillStyle(COLOUR.primary, 1).fillRect(3, 14, 4, 9);
  g.fillStyle(COLOUR.accent, 1).fillRect(2, 27, 6, 3);
  const arms: Record<Pose, Array<[number, number, number, number]>> = {
    idle: [[5, 14, 4, 12], [23, 14, 4, 12]],
    jump: [[4, 5, 4, 12], [24, 5, 4, 12]],
    fall: [[0, 13, 8, 4], [24, 13, 8, 4]],
    shoot: [[5, 14, 4, 12], [23, 13, 9, 4]],
    death: [[0, 11, 8, 4], [24, 17, 8, 4]],
  };
  const legs = pose === 'jump' ? [[12, 28, 8, 8]] : pose === 'idle' || pose === 'shoot' ? [[11, 28, 4, 12], [17, 28, 4, 12]] : [[9, 28, 4, 11], [19, 28, 4, 11]];
  for (const [x, y, w, h] of legs) part(g, x, y, w, h);
  part(g, 8, 11, 16, 18);
  g.fillStyle(COLOUR.dark, 1).fillRect(15, 12, 2, 16);
  g.fillRect(8, 22, 16, 2);
  for (const [x, y, w, h] of arms[pose]) part(g, x, y, w, h);
  // head and glasses
  part(g, 10, 0, 12, 11);
  if (pose === 'death') {
    g.lineStyle(2, COLOUR.error, 1);
    g.lineBetween(12, 3, 16, 8).lineBetween(16, 3, 12, 8).lineBetween(17, 3, 21, 8).lineBetween(21, 3, 17, 8);
    return;
  }
  g.fillStyle(COLOUR.dark, 1).fillRect(11, 3, 11, 4);
  g.fillStyle(COLOUR.accent, 1).fillRect(12, 4, 3, 2).fillRect(18, 4, 3, 2);
  if (pose === 'shoot') g.fillStyle(COLOUR.accent, 1).fillRect(29, 11, 3, 2);
};

// a spring that has sprung stands open: the slab on a coil, 80 by 100
const drawOpenSpring = (g: Pen): void => {
  g.fillStyle(COLOUR.panel, 1).fillRect(10, 16, 60, 84);
  g.lineStyle(4, COLOUR.warning, 1);
  g.beginPath().moveTo(18, 24);
  for (let i = 0; i < 6; i++) g.lineTo(i % 2 ? 18 : 62, 24 + i * 14 + 7);
  g.strokePath();
  g.fillStyle(COLOUR.warning, 1).fillRect(0, 96, 80, 4);
  g.fillStyle(COLOUR.warning, 1).fillRect(0, 0, 80, 16);
  g.fillStyle(COLOUR.light, 0.6).fillRect(0, 0, 80, 2);
  g.fillStyle(COLOUR.dark, 0.5).fillRect(0, 12, 80, 4);
};

const drawChip = (g: Pen, colour: number, glyph: (g: Pen) => void): void => {
  g.fillStyle(colour, 1).fillRoundedRect(1, 1, 22, 22, 4);
  g.fillStyle(COLOUR.panel, 1).fillRoundedRect(3, 3, 18, 18, 3);
  g.fillStyle(colour, 1);
  glyph(g);
};

const drawFuel = (g: Pen): void => {
  g.fillRect(8, 8, 8, 12).fillRect(10, 5, 4, 3);
  g.fillStyle(COLOUR.dark, 1).fillRect(10, 11, 4, 6);
};

const drawCoin = (g: Pen): void => {
  g.fillCircle(12, 12, 7);
  g.fillStyle(COLOUR.panel, 1).fillCircle(12, 12, 4);
  g.fillStyle(COLOUR.light, 1).fillRect(11, 9, 2, 6);
};

const drawShield = (g: Pen): void => {
  g.fillRect(7, 6, 10, 7).fillTriangle(7, 13, 17, 13, 12, 19);
  g.fillStyle(COLOUR.panel, 1).fillRect(10, 8, 4, 4);
};

const drawEnemy = (g: Pen): void => {
  g.fillStyle(COLOUR.error, 1);
  g.fillTriangle(14, 0, 9, 6, 19, 6).fillTriangle(14, 28, 9, 22, 19, 22);
  g.fillTriangle(0, 14, 6, 9, 6, 19).fillTriangle(28, 14, 22, 9, 22, 19);
  g.fillCircle(14, 14, 10);
  g.fillStyle(COLOUR.dark, 1).fillRect(7, 10, 14, 8);
  g.fillStyle(COLOUR.light, 1).fillRect(9, 12, 4, 4).fillRect(15, 12, 4, 4);
};

const drawFlame = (g: Pen): void => {
  g.fillStyle(COLOUR.warning, 1).fillTriangle(0, 0, 12, 0, 6, 16);
  g.fillStyle(COLOUR.light, 1).fillTriangle(3, 0, 9, 0, 6, 9);
};

const drawShot = (g: Pen): void => {
  g.fillStyle(COLOUR.accent, 1).fillCircle(4, 4, 4);
  g.fillStyle(COLOUR.light, 1).fillCircle(4, 4, 2);
};

// the game's own art, in the tokens, under the keys the sprite mode asks for
export const drawArt = (scene: Phaser.Scene): void => {
  for (const pose of ['idle', 'jump', 'fall', 'shoot', 'death'] as Pose[]) {
    paint(scene, `player_sprite_${pose}`, [24, 24], [32, 40], (g) => drawPlayer(g, pose));
  }
  for (const kind of PLATFORM_KINDS) {
    paint(scene, `platform_sprite_${kind}`, [kind === 'normal' ? 200 : 100, 100], [80, 16], (g) => drawPlatform(g, kind));
  }
  paint(scene, 'platform_sprite_spring_open', [100, 100], [80, 100], drawOpenSpring);
  paint(scene, 'collectible_sprite_fuel', [49, 50], [24, 24], (g) => drawChip(g, COLOUR.warning, drawFuel));
  paint(scene, 'collectible_sprite_score', [49, 50], [24, 24], (g) => drawChip(g, COLOUR.light, drawCoin));
  paint(scene, 'collectible_sprite_shield', [49, 50], [24, 24], (g) => drawChip(g, COLOUR.accent, drawShield));
  paint(scene, 'enemy_sprite', [71, 79], [28, 28], drawEnemy);
  paint(scene, 'jetpack_flame_sprite', [50, 53], [12, 16], drawFlame);
  paint(scene, 'projectile_sprite', [8, 8], [8, 8], drawShot);
};
