import type Phaser from 'phaser';
import { MATRIX_FONTS } from '@/lib/phaser/types';
import { bar, type Bar } from '@/lib/phaser/ui/bar';
import { insetsOf } from '@/lib/phaser/ui/parts';
import { plate } from '@/lib/phaser/ui/plate';
import { TOKENS, toNumber } from '@/lib/phaser/ui/tokens';
import { GAME_CONFIG } from './config';

// over the platforms the camera scrolls past, under nothing
export const HUD_DEPTH = 100;

// the top band is y0 to 52: height and score down the left, tanks on the right
const PLATES = { alt: { x: 6, y: 4, w: 160 }, score: { x: 6, y: 29, w: 176 } };
// a 14 px bar the kit's aspect makes 140 long; the shield bar is 100 long
const FUEL = { x: 254, y: 6, h: 14, label: 26 };
// the shield's mark is the pickup's own chip, so the row needs no word
const SHIELD = { x: 294, y: 35, h: 10, mark: 14 };

// news is one plate under the band, in the gap the platforms leave
const NEWS = { x: 75, y: 56, w: 250, h: 22 };
const BADGE = 16;

// the warning edge along the foot of the canvas
const EDGE = { y: 586, h: 28 };
// the last 30% of the fuel and of the shield blink, about twice a second
const LOW = 0.3;
// a fall past this share of the 50 m limit starts the warning
const WORRIED = 0.5;

const blink = (time: number): number => 0.6 + 0.4 * Math.sin(time * 0.012);
const breathe = (time: number): number => 0.7 + 0.3 * Math.sin(time * 0.008);

export interface HudState {
  altitude: number;
  score: number;
  // share of the tank left, 0 to 1
  fuel: number;
  // share of the shield left, 0 when there is none
  shield: number;
  // share of the fall limit used, 0 to 1
  fall: number;
  time: number;
}

export interface NeoHud {
  update: (state: HudState) => void;
  say: (text: string, colour?: string, ms?: number, picture?: string) => void;
}

// the camera follows Neo up, so everything the HUD makes is pinned to it
export const pin = <T>(scene: Phaser.Scene, make: () => T): T => {
  const before = scene.children.list.length;
  const made = make();
  for (const object of scene.children.list.slice(before)) (object as Phaser.GameObjects.Text).setScrollFactor(0);
  return made;
};

const words = (scene: Phaser.Scene, x: number, y: number, text: string, colour: string, originX = 0): Phaser.GameObjects.Text =>
  scene.add.text(x, y, text, { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '8px', color: colour }).setOrigin(originX, 0.5).setDepth(HUD_DEPTH);

// one news plate, built once: the words, their picture and the plate move together
const newsLine = (scene: Phaser.Scene): NeoHud['say'] => {
  const back = plate(scene, { ...NEWS, depth: HUD_DEPTH }).setVisible(false);
  const inset = insetsOf(scene, 'plate');
  const mid = NEWS.x + inset.left + (NEWS.w - inset.left - inset.right) / 2;
  const mark = NEWS.y + NEWS.h / 2;
  const line = scene.add.text(mid, mark, '', { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '10px', color: TOKENS.primary }).setOrigin(0.5).setDepth(HUD_DEPTH).setVisible(false);
  const badge = scene.add.image(0, mark, 'collectible_sprite_fuel').setDisplaySize(BADGE, BADGE).setDepth(HUD_DEPTH).setVisible(false);
  let hide: { remove: () => void } | undefined;
  return (text, colour = TOKENS.primary, ms = 1500, picture) => {
    hide?.remove();
    back.setVisible(true);
    line.setText(text).setColor(colour).setVisible(true);
    // the picture sits left of the words, the pair centred
    const lead = picture ? BADGE + 4 : 0;
    line.setX(mid + lead / 2);
    if (picture) badge.setTexture(picture).setX(mid + lead / 2 - line.width / 2 - BADGE / 2 - 2).setVisible(true);
    else badge.setVisible(false);
    hide = scene.time.delayedCall(ms, () => {
      back.setVisible(false);
      line.setVisible(false);
      badge.setVisible(false);
    });
  };
};

export const createHud = (scene: Phaser.Scene): NeoHud => {
  const alt = pin(scene, () => plate(scene, { ...PLATES.alt, label: 'ALT', value: '0M', depth: HUD_DEPTH }));
  const score = pin(scene, () => plate(scene, { ...PLATES.score, label: 'SCORE', value: 0, colour: TOKENS.accent, depth: HUD_DEPTH }));
  const fuel = pin(scene, () => bar(scene, { kind: 'energy', x: FUEL.x, y: FUEL.y, h: FUEL.h, value: 1, depth: HUD_DEPTH }));
  const fuelLabel = pin(scene, () => words(scene, FUEL.x, FUEL.label, 'JETPACK', TOKENS.primary));
  const shieldMark = pin(scene, () => scene.add.image(SHIELD.x - SHIELD.mark / 2 - 4, SHIELD.y + SHIELD.h / 2, 'collectible_sprite_shield').setDisplaySize(SHIELD.mark, SHIELD.mark).setDepth(HUD_DEPTH).setVisible(false));
  const news = pin(scene, () => newsLine(scene));
  const edge = pin(scene, () => scene.add.rectangle(200, EDGE.y, 400, EDGE.h, toNumber(TOKENS.error)).setDepth(HUD_DEPTH - 10).setAlpha(0).setVisible(false));
  let shieldBar: Bar | undefined;
  const said = { altitude: -1, score: -1, label: 'JETPACK', low: false, metres: -1 };

  const update = (state: HudState): void => {
    if (state.altitude !== said.altitude) alt.setValue(`${state.altitude}M`);
    if (state.score !== said.score) score.setValue(state.score);
    said.altitude = state.altitude;
    said.score = state.score;

    // an empty tank is an empty bar; below 30% it blinks and the label warns
    const low = state.fuel < LOW;
    fuel.setValue(state.fuel).setFillAlpha(low ? blink(state.time) : 1);
    const label = state.fuel <= 0 ? 'EMPTY' : 'JETPACK';
    if (label !== said.label) fuelLabel.setText(label);
    if (low !== said.low) fuelLabel.setColor(low ? TOKENS.error : TOKENS.primary);
    said.label = label;
    said.low = low;

    if (state.shield <= 0) {
      shieldBar?.destroy();
      shieldBar = undefined;
      shieldMark.setVisible(false);
    } else {
      if (!shieldBar) {
        const x = SHIELD.x;
        shieldBar = pin(scene, () => bar(scene, { kind: 'energy', x, y: SHIELD.y, h: SHIELD.h, value: 1, depth: HUD_DEPTH }));
        shieldMark.setVisible(true);
      }
      const ending = state.shield < LOW;
      shieldBar.setValue(state.shield).setFillAlpha(ending ? blink(state.time) : 1);
      shieldMark.setAlpha(ending ? blink(state.time) : 1);
    }

    // a long fall warns along the foot of the canvas and counts the metres
    const worried = state.fall >= WORRIED;
    edge.setVisible(worried).setAlpha(worried ? (0.15 + 0.25 * (state.fall - WORRIED) * 2) * breathe(state.time) : 0);
    const metres = Math.floor(state.fall * GAME_CONFIG.PLAYER.MAX_FALL_DISTANCE_METRES);
    if (worried && metres !== said.metres) news(`FALLING ${metres}M`, TOKENS.error, 400);
    said.metres = worried ? metres : -1;
  };

  return { update, say: news };
};
