import type Phaser from 'phaser';
import { MATRIX_FONTS } from '@/lib/phaser/types';
import { bar } from '@/lib/phaser/ui/bar';
import { panel } from '@/lib/phaser/ui/panel';
import { plate } from '@/lib/phaser/ui/plate';
import { quietly } from '@/lib/phaser/ui/quiet';
import { toast } from '@/lib/phaser/ui/toast';
import { MUTED, TOKENS } from '@/lib/phaser/ui/tokens';
import { createFeel } from './feel';
import { COLOUR, DIFFICULTY_HEX, GRADE_HEX, type Grade } from './look';

// the plates sit over their gutters; the lanes run between them
export const HUD_DEPTH = 100;

// the lanes are x177 to x622, so a gutter is 172 wide at most
const LEFT = { x: 4, w: 168 };
const RIGHT = { x: 628, w: 168 };
// a label over each plate; a plate spends 53 px on its slashes
const ROW = { score: 22, time: 68, combo: 68, mult: 116, plate: 10, h: 24 };
const HEALTH = { label: 22, y: 34, h: 18 };
const TRACK = { y: 116, h: 112 };
const NEWS = { y: 176 };

// a grade stays on its plate this long, unless a newer one comes first
const GRADE_MS = 900;
// the old pop-ups: one Text a lane, which a seeded run's draws still count
const OLD_POPS = 4;

// the last 30% of health and ten seconds blink twice a second
const LOW_HEALTH = 0.3;
const LOW_SECONDS = 10;
// the combo plate stays red this long after a miss
const MISS_MS = 700;

const blink = (time: number): number => 0.6 + 0.4 * Math.sin(time * 0.012);

export interface HudState {
  score: number;
  seconds: number;
  combo: number;
  multiplier: number;
  // 0 to 1
  health: number;
  // the game clock in ms, for the blinks
  time: number;
}

export interface TrackInfo {
  name: string;
  difficulty: string;
  bpm: number;
}

export interface RhythmHud {
  update: (state: HudState) => void;
  // a grade on its plate in the left gutter, with the rings and shards over the lane
  grade: (grade: Grade, lane: number, x: number, y: number) => void;
  // a combo milestone: news in the right gutter and a ring on every lane
  milestone: (combo: number) => void;
  // the end of the track: one toast and a ring on every lane
  complete: (ms: number) => void;
}

export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const words = (scene: Phaser.Scene, x: number, y: number, text: string, colour: string, size = 10): Phaser.GameObjects.Text =>
  scene.add.text(x, y, text, { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: `${size}px`, color: colour }).setOrigin(0, 0.5).setDepth(HUD_DEPTH);

export const createHud = (scene: Phaser.Scene, track: TrackInfo, lanes: number[], hitY: number): RhythmHud => {
  const feel = createFeel(scene);

  // left gutter: score, time, then the track card
  words(scene, LEFT.x + 4, ROW.score, 'SCORE', MUTED);
  const score = plate(scene, { x: LEFT.x, y: ROW.score + ROW.plate, w: LEFT.w, h: ROW.h, value: 0, depth: HUD_DEPTH });
  const timeLabel = words(scene, LEFT.x + 4, ROW.time, 'TIME', MUTED);
  const time = plate(scene, { x: LEFT.x, y: ROW.time + ROW.plate, w: LEFT.w, h: ROW.h, value: clock(0), depth: HUD_DEPTH });

  const card = panel(scene, { name: 'panel.small', ...LEFT, y: TRACK.y, h: TRACK.h, depth: HUD_DEPTH - 1 });
  const text = { fontFamily: MATRIX_FONTS.PRIMARY };
  scene.add.text(card.inner.x, card.inner.y, track.name, { ...text, fontSize: '8px', color: TOKENS.primary, lineSpacing: 6, wordWrap: { width: card.inner.w } }).setDepth(HUD_DEPTH);
  scene.add.text(card.inner.x, card.inner.y + 36, track.difficulty.toUpperCase(), { ...text, fontSize: '10px', color: DIFFICULTY_HEX[track.difficulty] ?? TOKENS.primary }).setDepth(HUD_DEPTH);
  scene.add.text(card.inner.x, card.inner.y + 54, `${track.bpm} BPM`, { ...text, fontSize: '10px', color: MUTED }).setDepth(HUD_DEPTH);

  // right gutter: health, combo, multiplier, and the news under them
  const healthLabel = words(scene, RIGHT.x + 4, HEALTH.label, 'HEALTH', MUTED);
  const health = bar(scene, { kind: 'health', x: RIGHT.x + 4, y: HEALTH.y, h: HEALTH.h, value: 1, depth: HUD_DEPTH });
  words(scene, RIGHT.x + 4, ROW.combo, 'COMBO', MUTED);
  const combo = plate(scene, { x: RIGHT.x, y: ROW.combo + ROW.plate, w: RIGHT.w, h: ROW.h, value: 0, depth: HUD_DEPTH });
  words(scene, RIGHT.x + 4, ROW.mult, 'MULTIPLIER', MUTED);
  const mult = plate(scene, { x: RIGHT.x, y: ROW.mult + ROW.plate, w: RIGHT.w, h: ROW.h, value: 'x1.0', depth: HUD_DEPTH });
  const news = plate(scene, { x: RIGHT.x, y: NEWS.y, w: RIGHT.w, h: ROW.h, value: '', colour: TOKENS.accent, depth: HUD_DEPTH }).setVisible(false);
  let hide: { remove: () => void } | undefined;
  const say = (line: string, colour: string, ms: number): void => {
    hide?.remove();
    news.setValue(line).setColour(colour).setVisible(true);
    hide = scene.time.delayedCall(ms, () => news.setVisible(false));
  };

  // a grade goes on one plate above the hit line, never over a lane's notes
  const verdict = quietly(() => plate(scene, { x: LEFT.x, y: hitY - ROW.h - 12, w: LEFT.w, h: ROW.h, value: '', align: 'center', depth: HUD_DEPTH }), OLD_POPS).setVisible(false);
  let clear: { remove: () => void } | undefined;

  // only what changed is set again: a Text redraws its canvas on setText
  const last = { score: -1, seconds: -1, combo: -1, multiplier: '', colour: '' };
  const missed = { until: -1 };
  const ends = { low: false, danger: false };

  const update = (state: HudState): void => {
    if (state.score !== last.score) score.setValue(state.score);
    last.score = state.score;

    if (state.seconds !== last.seconds) time.setValue(clock(state.seconds));
    last.seconds = state.seconds;
    const running = state.seconds <= LOW_SECONDS && state.seconds > 0;
    if (running !== ends.low) {
      time.setColour(running ? TOKENS.error : TOKENS.primary);
      timeLabel.setColor(running ? TOKENS.error : MUTED);
    }
    ends.low = running;
    time.setAlpha(running ? blink(state.time) : 1);

    // the combo plate goes red for a moment when it breaks
    if (state.combo < last.combo && last.combo > 0) missed.until = state.time + MISS_MS;
    if (state.combo !== last.combo) combo.setValue(state.combo);
    last.combo = state.combo;
    const broke = state.time < missed.until;
    const comboColour = broke ? TOKENS.error : state.combo >= 25 ? TOKENS.accent : TOKENS.primary;
    if (comboColour !== last.colour) combo.setColour(comboColour);
    last.colour = comboColour;
    combo.setAlpha(state.combo > 0 || broke ? 1 : 0.5);

    const multiplier = `x${state.multiplier.toFixed(1)}`;
    if (multiplier !== last.multiplier) {
      mult.setValue(multiplier).setColour(state.multiplier > 1 ? TOKENS.accent : TOKENS.primary);
    }
    last.multiplier = multiplier;
    mult.setAlpha(state.multiplier > 1 ? 1 : 0.5);

    // below 30% the bar turns red and blinks and the label warns
    const danger = state.health < LOW_HEALTH;
    health.setValue(state.health).setFillAlpha(danger ? blink(state.time) : 1);
    if (danger !== ends.danger) healthLabel.setText(danger ? 'DANGER' : 'HEALTH').setColor(danger ? TOKENS.error : MUTED);
    ends.danger = danger;
    healthLabel.setAlpha(danger ? blink(state.time) : 1);
  };

  return {
    update,
    grade: (grade, lane, x, y) => {
      feel.hit(grade, x, y);
      clear?.remove();
      verdict.setValue(grade.toUpperCase()).setColour(GRADE_HEX[grade]).setVisible(true);
      clear = scene.time.delayedCall(GRADE_MS, () => verdict.setVisible(false));
    },
    milestone: (n) => {
      say(`${n} COMBO!`, n >= 50 ? TOKENS.light : TOKENS.accent, 1400);
      feel.sweep(COLOUR.accent, lanes, hitY);
    },
    complete: (ms) => {
      toast(scene, { text: 'TRACK COMPLETE', colour: TOKENS.accent, ms, x: Number(scene.game.config.width) / 2, y: 250 });
      feel.sweep(COLOUR.primary, lanes, hitY);
    },
  };
};
