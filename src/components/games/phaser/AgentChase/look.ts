import Phaser from 'phaser';
import { PANEL_FILL, TOKENS, toNumber } from '@/lib/phaser/ui/tokens';

export type AgentKind = 'smith' | 'brown' | 'jones' | 'johnson';

// danger, danger towards the light, the kit's dark red, the light
export const AGENT_COLOURS: Record<AgentKind, string> = {
  smith: TOKENS.error,
  brown: '#F07085',
  jones: '#CC2C52',
  johnson: TOKENS.light,
};

// the colour each meaning keeps all through play
export const LOOK = {
  player: TOKENS.warning,
  power: TOKENS.accent,
  bullet: TOKENS.light,
  danger: TOKENS.error,
  // the kit's dark primary, for the rim of a wall
  rim: '#009D00',
};

const num = toNumber;

// a wall tile knows which sides face a corridor, and rims those only
export const SIDES = { up: 1, right: 2, down: 4, left: 8 } as const;

export const wallMask = (grid: readonly string[], row: number, col: number): number => {
  const open = (r: number, c: number): boolean => {
    const tile = grid[r]?.[c];
    return tile !== undefined && tile !== '1';
  };
  return (open(row - 1, col) ? SIDES.up : 0)
    | (open(row, col + 1) ? SIDES.right : 0)
    | (open(row + 1, col) ? SIDES.down : 0)
    | (open(row, col - 1) ? SIDES.left : 0);
};

export const wallKey = (mask: number): string => `wall_${mask}`;

const make = (scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void): void => {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const g = scene.add.graphics();
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
};

const ghost = (g: Phaser.GameObjects.Graphics, s: number): void => {
  g.beginPath();
  g.arc(s / 2, s * 0.45, s * 0.4, Math.PI, 0, false);
  [[0.9, 0.92], [0.77, 0.8], [0.63, 0.92], [0.5, 0.8], [0.37, 0.92], [0.23, 0.8], [0.1, 0.92]].forEach(([x, y]) => g.lineTo(s * x, s * y));
  g.closePath();
};

// a hunter: a solid body, white eyes looking ahead
const hunter = (scene: Phaser.Scene, key: string, colour: string, s: number): void => make(scene, key, s, s, (g) => {
  g.fillStyle(num(colour), 1);
  ghost(g, s);
  g.fillPath();
  g.fillStyle(num(TOKENS.light), 1);
  g.fillCircle(s * 0.36, s * 0.42, 3.2);
  g.fillCircle(s * 0.64, s * 0.42, 3.2);
  g.fillStyle(num(TOKENS.dark), 1);
  g.fillCircle(s * 0.38, s * 0.42, 1.6);
  g.fillCircle(s * 0.66, s * 0.42, 1.6);
});

// scared is hollow with a mouth that wobbles; its warning is filled
const scared = (scene: Phaser.Scene, key: string, solid: boolean, s: number): void => make(scene, key, s, s, (g) => {
  const line = num(solid ? TOKENS.light : LOOK.power);
  g.fillStyle(num(solid ? TOKENS.light : TOKENS.dark), 1);
  ghost(g, s);
  g.fillPath();
  g.lineStyle(2, line, 1);
  ghost(g, s);
  g.strokePath();
  const face = num(solid ? TOKENS.dark : LOOK.power);
  g.fillStyle(face, 1);
  g.fillRect(s * 0.3, s * 0.34, 4, 4);
  g.fillRect(s * 0.6, s * 0.34, 4, 4);
  g.lineStyle(2, face, 1);
  g.beginPath();
  [[0.25, 0.66], [0.38, 0.58], [0.5, 0.66], [0.62, 0.58], [0.75, 0.66]].forEach(([x, y], i) => (i ? g.lineTo(s * x, s * y) : g.moveTo(s * x, s * y)));
  g.strokePath();
});

const wall = (scene: Phaser.Scene, mask: number, t: number): void => make(scene, wallKey(mask), t, t, (g) => {
  g.fillStyle(num(PANEL_FILL), 1);
  g.fillRect(0, 0, t, t);
  g.fillStyle(num(LOOK.rim), 1);
  if (mask & SIDES.up) g.fillRect(0, 0, t, 2);
  if (mask & SIDES.down) g.fillRect(0, t - 2, t, 2);
  if (mask & SIDES.left) g.fillRect(0, 0, 2, t);
  if (mask & SIDES.right) g.fillRect(t - 2, 0, 2, t);
});

// the maze, player and agents on the tokens; the fruit keeps its art
export const drawLook = (scene: Phaser.Scene, player: number, tile: number): void => {
  const s = player;
  make(scene, 'player_open', s, s, (g) => {
    g.fillStyle(num(LOOK.player), 1);
    g.slice(s / 2, s / 2, s / 2 - 1, Phaser.Math.DegToRad(32), Phaser.Math.DegToRad(328), false);
    g.fillPath();
  });
  make(scene, 'player_closed', s, s, (g) => {
    g.fillStyle(num(LOOK.player), 1);
    g.fillCircle(s / 2, s / 2, s / 2 - 1);
  });
  (Object.keys(AGENT_COLOURS) as AgentKind[]).forEach((kind) => hunter(scene, `agent_${kind}`, AGENT_COLOURS[kind], s));
  scared(scene, 'agent_frightened', false, s);
  scared(scene, 'agent_frightened_warning', true, s);
  make(scene, 'agent_eyes', s, s, (g) => {
    g.fillStyle(num(TOKENS.light), 1);
    g.fillCircle(s * 0.34, s * 0.42, 4);
    g.fillCircle(s * 0.66, s * 0.42, 4);
    g.fillStyle(num(TOKENS.dark), 1);
    g.fillCircle(s * 0.34, s * 0.44, 1.8);
    g.fillCircle(s * 0.66, s * 0.44, 1.8);
  });
  make(scene, 'dot', 8, 8, (g) => {
    g.fillStyle(num(TOKENS.primary), 1);
    g.fillCircle(4, 4, 2.4);
  });
  make(scene, 'power_pellet', 16, 16, (g) => {
    g.fillStyle(num(LOOK.power), 0.3);
    g.fillCircle(8, 8, 8);
    g.fillStyle(num(LOOK.power), 1);
    g.fillCircle(8, 8, 5.5);
    g.fillStyle(num(TOKENS.light), 1);
    g.fillCircle(8, 8, 2);
  });
  make(scene, 'bullet_dot', 16, 16, (g) => {
    g.lineStyle(2, num(LOOK.bullet), 1);
    g.strokeCircle(8, 8, 6.5);
    g.fillStyle(num(LOOK.bullet), 1);
    g.fillCircle(8, 8, 3);
  });
  for (let mask = 0; mask < 16; mask++) wall(scene, mask, tile);
};
