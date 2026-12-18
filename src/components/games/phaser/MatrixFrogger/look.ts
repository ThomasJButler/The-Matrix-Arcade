import type Phaser from 'phaser';
import { MUTED, PANEL_FILL, TOKENS, toNumber } from '@/lib/phaser/ui/tokens';

export const COLOUR = {
  primary: toNumber(TOKENS.primary),
  secondary: toNumber(TOKENS.secondary),
  accent: toNumber(TOKENS.accent),
  warning: toNumber(TOKENS.warning),
  error: toNumber(TOKENS.error),
  light: toNumber(TOKENS.light),
  dark: toNumber(TOKENS.dark),
  panel: toNumber(PANEL_FILL),
  muted: toNumber(MUTED),
};

// what kills is in the error token and nothing else is
export const DANGER = COLOUR.error;

// what each pickup is drawn in; the menu names them in the same colours
export const PICKUP_HEX = { red: TOKENS.warning, blue: TOKENS.accent, neo: TOKENS.primary } as const;

// the rain is backdrop: a green tint no brighter than this
export const BACKDROP_ALPHA = 0.15;

type Pen = Phaser.GameObjects.Graphics;

const paint = (scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Pen) => void): void => {
  const g = scene.add.graphics();
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
};

// a capsule with a dark seam and a pale glint, 24 px like the old pill
const drawPill = (g: Pen, colour: number): void => {
  g.fillStyle(COLOUR.dark, 1).fillRoundedRect(1, 6, 22, 12, 6);
  g.fillStyle(colour, 1).fillRoundedRect(2, 7, 20, 10, 5);
  g.fillStyle(COLOUR.dark, 0.6).fillRect(11, 7, 2, 10);
  g.fillStyle(COLOUR.light, 0.9).fillRect(5, 9, 4, 2);
};

const drawChip = (g: Pen, size: number, colour: number): void => {
  const pin = size / 8;
  g.fillStyle(colour, 1);
  for (let i = 1; i < 4; i++) {
    const at = i * size / 4 - pin / 2;
    g.fillRect(at, 0, pin, size).fillRect(0, at, size, pin);
  }
  g.fillStyle(COLOUR.dark, 1).fillRect(size / 6, size / 6, size * 2 / 3, size * 2 / 3);
  g.fillStyle(colour, 1).fillRect(size / 4, size / 4, size / 2, size / 2);
  g.fillStyle(COLOUR.dark, 1).fillRect(size * 3 / 8, size * 3 / 8, size / 4, size / 4);
};

const badge = (g: Pen, colour: number): void => {
  g.fillStyle(COLOUR.panel, 1).fillRoundedRect(1, 1, 30, 30, 5);
  g.lineStyle(2, colour, 1).strokeRoundedRect(1, 1, 30, 30, 5);
  g.fillStyle(colour, 1);
};

const drawSlowTime = (g: Pen): void => {
  badge(g, COLOUR.warning);
  g.fillTriangle(9, 7, 23, 7, 16, 16).fillTriangle(9, 25, 23, 25, 16, 16);
  g.fillRect(8, 5, 16, 2).fillRect(8, 25, 16, 2);
};

const drawShield = (g: Pen): void => {
  badge(g, COLOUR.accent);
  g.fillRect(9, 7, 14, 10).fillTriangle(9, 17, 23, 17, 16, 26);
  g.fillStyle(COLOUR.panel, 1).fillRect(14, 10, 4, 8);
};

const drawMagnet = (g: Pen): void => {
  badge(g, COLOUR.light);
  g.fillRect(8, 8, 5, 12).fillRect(19, 8, 5, 12).fillRect(8, 20, 16, 5);
  g.fillStyle(COLOUR.accent, 1).fillRect(8, 6, 5, 4).fillRect(19, 6, 5, 4);
};

const drawNeoMode = (g: Pen): void => {
  badge(g, COLOUR.primary);
  g.fillRect(9, 8, 3, 16).fillRect(20, 8, 3, 16);
  g.fillTriangle(9, 8, 12, 8, 23, 24).fillTriangle(20, 24, 23, 24, 9, 8);
};

// Neo from above, pale with a dark edge, so he is the brightest thing
const drawNeo = (g: Pen, hop: boolean): void => {
  const edge = (x: number, y: number, w: number, h: number) => {
    g.fillStyle(COLOUR.dark, 1).fillRect(x - 1, y - 1, w + 2, h + 2);
  };
  const legs = hop ? [[7, 17, 4, 6], [13, 15, 4, 6]] : [[7, 17, 4, 5], [13, 17, 4, 5]];
  const arms = hop ? [[2, 6, 4, 7], [18, 6, 4, 7]] : [[2, 9, 4, 8], [18, 9, 4, 8]];
  for (const [x, y, w, h] of [...legs, ...arms, [5, 8, 14, 11]]) edge(x, y, w, h);
  g.fillStyle(COLOUR.dark, 1).fillCircle(12, 6, 6);
  g.fillStyle(COLOUR.light, 1);
  for (const [x, y, w, h] of [...legs, ...arms, [5, 8, 14, 11]]) g.fillRect(x, y, w, h);
  g.fillStyle(COLOUR.primary, 1).fillRect(11, 9, 2, 10);
  g.fillStyle(COLOUR.light, 1).fillCircle(12, 6, 5);
  g.fillStyle(COLOUR.dark, 1).fillRect(8, 4, 8, 3);
};

// each keeps its old file's size: the hit boxes are measured from it
const drawCar = (g: Pen, roof: number): void => {
  g.fillStyle(COLOUR.dark, 1).fillRect(0, 4, 16, 10);
  g.fillStyle(DANGER, 1).fillRect(1, 8, 14, 5).fillRect(3 + roof, 5, 8, 4);
  g.fillStyle(COLOUR.light, 1).fillRect(9 + roof, 6, 2, 2).fillRect(14, 9, 2, 2);
  g.fillStyle(COLOUR.dark, 1).fillCircle(4, 13, 2).fillCircle(12, 13, 2);
};

const drawTractor = (g: Pen): void => {
  g.fillStyle(COLOUR.dark, 1).fillRect(0, 2, 16, 13);
  g.fillStyle(DANGER, 1).fillRect(1, 7, 14, 5).fillRect(2, 3, 6, 5);
  g.fillStyle(COLOUR.light, 1).fillRect(4, 4, 3, 2);
  g.fillStyle(COLOUR.dark, 1).fillCircle(4, 12, 3).fillCircle(13, 13, 2);
};

const drawTruck = (g: Pen): void => {
  g.fillStyle(COLOUR.dark, 1).fillRect(0, 1, 32, 14);
  g.fillStyle(DANGER, 1).fillRect(1, 2, 21, 10).fillRect(23, 5, 8, 7);
  g.fillStyle(COLOUR.dark, 0.5).fillRect(4, 4, 15, 1).fillRect(4, 8, 15, 1);
  g.fillStyle(COLOUR.light, 1).fillRect(28, 6, 2, 3);
  g.fillStyle(COLOUR.dark, 1).fillCircle(6, 13, 2).fillCircle(17, 13, 2).fillCircle(27, 13, 2);
};

// the game's own art in the tokens, under the keys it always used
export const drawArt = (scene: Phaser.Scene): void => {
  paint(scene, 'neo_idle', 24, 24, (g) => drawNeo(g, false));
  paint(scene, 'neo_hop', 24, 24, (g) => drawNeo(g, true));
  paint(scene, 'vehicle_car1', 16, 16, (g) => drawCar(g, 0));
  paint(scene, 'vehicle_car2', 16, 16, (g) => drawCar(g, 2));
  paint(scene, 'vehicle_car3', 16, 16, (g) => drawCar(g, 1));
  paint(scene, 'vehicle_tractor', 16, 16, drawTractor);
  paint(scene, 'vehicle_truck', 32, 16, drawTruck);
  paint(scene, 'red_pill', 24, 24, (g) => drawPill(g, COLOUR.warning));
  paint(scene, 'blue_pill', 24, 24, (g) => drawPill(g, COLOUR.accent));
  paint(scene, 'neo_pickup', 32, 32, (g) => drawChip(g, 32, COLOUR.primary));
  paint(scene, 'powerup_bullet_time', 32, 32, drawSlowTime);
  paint(scene, 'powerup_shield', 32, 32, drawShield);
  paint(scene, 'powerup_magnet', 32, 32, drawMagnet);
  paint(scene, 'powerup_neo_mode', 32, 32, drawNeoMode);
};
