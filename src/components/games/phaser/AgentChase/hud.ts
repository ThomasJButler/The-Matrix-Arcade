import type Phaser from 'phaser';
import { MATRIX_FONTS } from '@/lib/phaser/types';
import { bar, type Bar } from '@/lib/phaser/ui/bar';
import { insetsOf } from '@/lib/phaser/ui/parts';
import { pips } from '@/lib/phaser/ui/pips';
import { plate } from '@/lib/phaser/ui/plate';
import { MUTED, TOKENS, toNumber } from '@/lib/phaser/ui/tokens';
import { AGENT_COLOURS, LOOK, type AgentKind } from './look';
import { burn } from './quiet';

// the plates sit over their bands; nothing here is drawn over the maze
const DEPTH = 100;

// the top band is y0 to 40 and the maze runs y40 to 660 under it
const TOP = { y: 8, h: 24 };
const SCORE = { x: 6, w: 190 };
const LEVEL = { x: 204, w: 150 };
const LIVES = { pips: { x: 470, y: 10, h: 20 }, label: 460 };

// the bottom band is y660 to 700: the status plate, then two timers
const STATUS = { x: 6, y: 668, w: 222, h: 24 };
const METER = { h: 14, y: 676, label: 669, w: 140, power: 250, bullet: 410 };

// the old banners made one Text each; the seeded dice counted them
const OLD_TEXTS = { cleared: 1, mapped: 1 };

// a timer about to end blinks 200 ms on, 200 dim, as the agents do
export const blink = (msLeft: number): number => (Math.floor(msLeft / 200) % 2 === 0 ? 1 : 0.3);

export interface Timer {
  // 0 to 1 of its time left
  left: number;
  ms: number;
  ending: boolean;
}

export interface AgentView {
  x: number;
  y: number;
  state: 'chase' | 'scatter' | 'frightened' | 'returning';
  released: boolean;
}

export interface HudState {
  score: number;
  lives: number;
  level: number;
  map: string;
  time: number;
  power?: Timer;
  bullet?: Timer;
  agents: AgentView[];
  player: { x: number; y: number };
}

export interface AgentChaseHud {
  update: (state: HudState) => void;
  ateDot: (x: number, y: number) => void;
  atePellet: (x: number, y: number) => void;
  ateAgent: (x: number, y: number, points: number, chain: number, kind: AgentKind) => void;
  ateFruit: (x: number, y: number, points: number) => void;
  ateBulletDot: (x: number, y: number) => void;
  cleared: (level: number, x: number, y: number) => void;
  mapped: (name: string) => void;
  caught: (x: number, y: number, left: number) => void;
}

const colourOf = (colour: string): number => toNumber(colour);

// squares thrown out evenly from a point, each one gone in `ms`
const burst = (scene: Phaser.Scene, x: number, y: number, colour: number, count: number, reach: number, ms: number, size = 4): void => {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const dot = scene.add.rectangle(x, y, size, size, colour).setDepth(12);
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

// a ring spreading from a point and fading as it goes
const ring = (scene: Phaser.Scene, x: number, y: number, colour: number, grow: number, ms: number): void => {
  const flat = scene.add.ellipse(x, y, 20, 20).setStrokeStyle(3, colour).setDepth(12);
  // the size grows, not the scale, so the line stays 3 px thick
  scene.tweens.add({ targets: flat, width: 20 * grow, height: 20 * grow, alpha: 0, duration: ms, onComplete: () => flat.destroy() });
};

const words = (scene: Phaser.Scene, x: number, y: number, text: string, colour: string, size = 8, originX = 0.5): Phaser.GameObjects.Text =>
  scene.add.text(x, y, text, { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: `${size}px`, color: colour }).setOrigin(originX, 0.5).setDepth(DEPTH);

// the map's name, with news over it; 16 characters of 10 px is the most
const statusLine = (scene: Phaser.Scene) => {
  plate(scene, { ...STATUS, depth: DEPTH });
  const inset = insetsOf(scene, 'plate');
  const mid = STATUS.x + inset.left + (STATUS.w - inset.left - inset.right) / 2;
  const line = words(scene, mid, STATUS.y + STATUS.h / 2, '', MUTED, 10);
  let map = '';
  let hide: { remove: () => void } | undefined;
  const rest = (): void => {
    line.setText(`MAP: ${map}`).setColor(MUTED);
  };
  return {
    map: (name: string): void => {
      if (name === map) return;
      map = name;
      if (!hide) rest();
    },
    say: (text: string, colour: string, ms: number): void => {
      hide?.remove();
      line.setText(text).setColor(colour);
      hide = scene.time.delayedCall(ms, () => {
        hide = undefined;
        rest();
      });
    },
  };
};

// a timer in the bottom band: its name over a bar that drains
const meter = (scene: Phaser.Scene, x: number, name: string, colour: string) => {
  const label = words(scene, x, METER.label, name, MUTED, 8, 0).setAlpha(0.6);
  const fill: Bar = bar(scene, { kind: 'energy', x, y: METER.y, h: METER.h, value: 0, depth: DEPTH });
  return (timer: Timer | undefined): void => {
    if (!timer) {
      fill.setValue(0).setFillAlpha(1);
      label.setColor(MUTED).setAlpha(0.6);
      return;
    }
    const alpha = timer.ending ? blink(timer.ms) : 1;
    fill.setValue(timer.left).setFillAlpha(alpha);
    label.setColor(colour).setAlpha(alpha);
  };
};

export const createHud = (scene: Phaser.Scene, agentCount: number): AgentChaseHud => {
  const score = plate(scene, { ...SCORE, y: TOP.y, h: TOP.h, label: 'SCORE', value: 0, depth: DEPTH });
  const level = plate(scene, { ...LEVEL, y: TOP.y, h: TOP.h, label: 'LEVEL', value: 1, depth: DEPTH });
  words(scene, LIVES.label, LIVES.pips.y + LIVES.pips.h / 2, 'LIVES', MUTED, 8, 1);
  const lives = pips(scene, { ...LIVES.pips, max: 3, count: 3, depth: DEPTH });
  const status = statusLine(scene);
  const power = meter(scene, METER.power, 'POWER', LOOK.power);
  const bullet = meter(scene, METER.bullet, 'BULLET TIME', LOOK.bullet);
  // a halo under the player, a ring for each agent scared or frozen
  const halo = scene.add.ellipse(0, 0, 36, 36, colourOf(LOOK.player), 0.18).setDepth(8);
  const rings = Array.from({ length: agentCount }, () => scene.add.ellipse(0, 0, 32, 32).setStrokeStyle(2, colourOf(LOOK.power)).setDepth(8).setVisible(false));
  // only what changed is set again: a Text redraws its canvas on setText
  const last = { score: -1, lives: -1, level: -1 };
  const update = (state: HudState): void => {
    if (state.score !== last.score) score.setValue(state.score);
    if (state.lives !== last.lives) lives.setCount(state.lives);
    if (state.level !== last.level) level.setValue(state.level);
    last.score = state.score;
    last.lives = state.lives;
    last.level = state.level;
    status.map(state.map);
    power(state.power);
    bullet(state.bullet);
    halo.setPosition(state.player.x, state.player.y);
    state.agents.forEach((agent, i) => {
      const ringed = rings[i];
      if (!ringed) return;
      const scared = agent.state === 'frightened';
      const frozen = Boolean(state.bullet) && agent.state !== 'returning' && agent.released;
      ringed.setVisible(scared || frozen);
      if (!scared && !frozen) return;
      ringed.setPosition(agent.x, agent.y).setStrokeStyle(2, colourOf(scared ? LOOK.power : LOOK.bullet));
      // scared agents' rings breathe; the warning blinks with the timer
      const warning = scared && state.power?.ending;
      ringed.setScale(scared ? 1 + 0.08 * Math.sin(state.time * 0.012) : 1);
      ringed.setAlpha(warning ? blink(state.power!.ms) : 1);
    });
  };
  return {
    update,
    ateDot: (x, y) => burst(scene, x, y, colourOf(TOKENS.primary), 4, 8, 180, 2),
    atePellet: (x, y) => {
      ring(scene, x, y, colourOf(LOOK.power), 3, 400);
      burst(scene, x, y, colourOf(LOOK.power), 8, 18, 350);
      status.say('POWER UP! +50', LOOK.power, 1600);
    },
    ateAgent: (x, y, points, chain, kind) => {
      ring(scene, x, y, colourOf(AGENT_COLOURS[kind]), 3.5, 450);
      burst(scene, x, y, colourOf(TOKENS.light), 10, 24, 400);
      status.say(chain > 1 ? `AGENT +${points} X${chain}` : `AGENT +${points}`, TOKENS.light, 1400);
    },
    ateFruit: (x, y, points) => {
      burst(scene, x, y, colourOf(TOKENS.warning), 8, 18, 350);
      status.say(`FRUIT +${points}`, TOKENS.warning, 1200);
    },
    ateBulletDot: (x, y) => {
      ring(scene, x, y, colourOf(LOOK.bullet), 3, 400);
      status.say('BULLET TIME +100', LOOK.bullet, 1600);
    },
    cleared: (n, x, y) => {
      burn(OLD_TEXTS.cleared);
      ring(scene, x, y, colourOf(TOKENS.primary), 12, 900);
      burst(scene, x, y, colourOf(TOKENS.primary), 16, 60, 700);
      status.say(`LEVEL ${n} CLEAR`, TOKENS.accent, 1500);
    },
    mapped: (name) => {
      burn(OLD_TEXTS.mapped);
      status.say(`NEW ${name}`, TOKENS.accent, 2000);
    },
    caught: (x, y, left) => {
      ring(scene, x, y, colourOf(LOOK.danger), 4, 500);
      burst(scene, x, y, colourOf(LOOK.danger), 12, 34, 500);
      burst(scene, x, y, colourOf(TOKENS.light), 6, 20, 400);
      status.say(left > 0 ? `CAUGHT! ${left} LEFT` : 'CAUGHT! NO LIVES', TOKENS.error, 1800);
    },
  };
};
