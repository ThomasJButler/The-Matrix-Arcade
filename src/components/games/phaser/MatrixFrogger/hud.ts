import type Phaser from 'phaser';
import { MATRIX_FONTS } from '@/lib/phaser/types';
import { bar, type Bar } from '@/lib/phaser/ui/bar';
import { icon } from '@/lib/phaser/ui/icon';
import { UI_TEXTURE, insetsOf } from '@/lib/phaser/ui/parts';
import { track, untrack, type UiElement } from '@/lib/phaser/ui/registry';
import { pips } from '@/lib/phaser/ui/pips';
import { plate } from '@/lib/phaser/ui/plate';
import { TOKENS } from '@/lib/phaser/ui/tokens';

// over the lanes, the traffic and the frog's effects
export const HUD_DEPTH = 100;

// two rows in the band over the lanes; plates sized to their widest text
const ROW = { top: 3, bottom: 28, h: 22 };
const PLATES = {
  score: { x: 6, y: ROW.top, w: 176 },
  distance: { x: 188, y: ROW.top, w: 136 },
  level: { x: 654, y: ROW.top, w: 140 },
  combo: { x: 130, y: ROW.bottom, w: 156 },
  // news sits between DIST and LEVEL, hidden when there is none
  news: { x: 330, y: ROW.top, w: 318 },
};
// the katana, its three pips and the key, down the left of the lower row
const KUNG_FU = { icon: 17, size: 22, pips: 32, h: 16, key: 102, mid: ROW.bottom + ROW.h / 2 };
// slots fill the lower row from the right; the shield has no timer bar
const SLOT = { right: 794, size: 22, icon: 16, gap: 3, bar: 9, apart: 4 };
const MOST_POWERS = 5;
// a power-up with this little left blinks, about twice a second
const ENDING_MS = 1500;

const blink = (time: number): number => 0.7 + 0.3 * Math.sin(time * 0.012);

export type PowerType = 'bullet_time' | 'ghost' | 'shield' | 'magnet' | 'neo_mode';

const POWER_TYPES: PowerType[] = ['bullet_time', 'ghost', 'shield', 'magnet', 'neo_mode'];

export interface Power {
  type: PowerType;
  // share of its time left, 0 to 1
  left: number;
  ms: number;
}

const pictureOf = (type: PowerType): [string, string?] => (type === 'ghost' ? [UI_TEXTURE, 'icon.hologram'] : [`powerup_${type}`]);

export interface HudState {
  score: number;
  distance: number;
  combo: number;
  multiplier: number;
  level: number;
  charges: number;
  powers: Power[];
  time: number;
}

export interface FroggerHud {
  update: (state: HudState) => void;
  say: (text: string, colour?: string, ms?: number) => void;
}

// one news plate, built once, so nothing makes a Text mid-play
const newsLine = (scene: Phaser.Scene): FroggerHud['say'] => {
  const back = plate(scene, { ...PLATES.news, h: ROW.h, depth: HUD_DEPTH }).setVisible(false);
  const inset = insetsOf(scene, 'plate');
  const mid = PLATES.news.x + inset.left + (PLATES.news.w - inset.left - inset.right) / 2;
  const line = scene.add.text(mid, ROW.top + ROW.h / 2, '', { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '10px', color: TOKENS.primary }).setOrigin(0.5).setDepth(HUD_DEPTH).setVisible(false);
  let hide: { remove: () => void } | undefined;
  return (text, colour = TOKENS.primary, ms = 1500) => {
    hide?.remove();
    back.setVisible(true);
    line.setText(text).setColor(colour).setVisible(true);
    hide = scene.time.delayedCall(ms, () => {
      back.setVisible(false);
      line.setVisible(false);
    });
  };
};

export const createHud = (scene: Phaser.Scene): FroggerHud => {
  const score = plate(scene, { ...PLATES.score, h: ROW.h, label: 'SCORE', value: 0, colour: TOKENS.light, depth: HUD_DEPTH });
  const distance = plate(scene, { ...PLATES.distance, h: ROW.h, label: 'DIST', value: 0, depth: HUD_DEPTH });
  const level = plate(scene, { ...PLATES.level, h: ROW.h, label: 'LEVEL', value: 1, depth: HUD_DEPTH });
  const combo = plate(scene, { ...PLATES.combo, h: ROW.h, label: 'COMBO', value: '0x1', colour: TOKENS.warning, depth: HUD_DEPTH }).setVisible(false);
  icon(scene, { name: 'katana', x: KUNG_FU.icon, y: KUNG_FU.mid, size: KUNG_FU.size }).setDepth(HUD_DEPTH);
  const charges = pips(scene, { x: KUNG_FU.pips, y: KUNG_FU.mid - KUNG_FU.h / 2, h: KUNG_FU.h, max: 3, count: 3, depth: HUD_DEPTH });
  scene.add.text(KUNG_FU.key, KUNG_FU.mid, '[K]', { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '8px', color: TOKENS.light }).setOrigin(0, 0.5).setDepth(HUD_DEPTH);
  const said = { score: 0, distance: 0, level: 1, combo: '', charges: 3 };

  // every slot is made now, hidden; a bar is made when its power starts
  const slots = Array.from({ length: MOST_POWERS }, () => {
    const holder = scene.add.image(0, ROW.bottom, UI_TEXTURE, 'slot.normal').setOrigin(0).setDisplaySize(SLOT.size, SLOT.size).setDepth(HUD_DEPTH).setVisible(false);
    return { left: 0, holder, type: undefined as PowerType | undefined, timer: undefined as Bar | undefined, entry: undefined as UiElement | undefined };
  });
  const frame = scene.textures.getFrame(UI_TEXTURE, 'bar.energy.frame');
  const barWidth = frame ? (frame.width / frame.height) * SLOT.bar : 0;
  const widthOf = (type: PowerType): number => (type === 'shield' ? SLOT.size : SLOT.size + SLOT.gap + barWidth);
  const pictures = Object.fromEntries(POWER_TYPES.map((type) => {
    const [key, frame] = pictureOf(type);
    return [type, scene.add.image(0, ROW.bottom + SLOT.size / 2, key, frame).setDisplaySize(SLOT.icon, SLOT.icon).setDepth(HUD_DEPTH).setVisible(false)];
  })) as Record<PowerType, Phaser.GameObjects.Image>;

  const update = (state: HudState): void => {
    if (state.score !== said.score) score.setValue(state.score);
    if (state.distance !== said.distance) distance.setValue(state.distance);
    if (state.level !== said.level) level.setValue(state.level);
    said.score = state.score;
    said.distance = state.distance;
    said.level = state.level;

    // a combo shows only while it runs
    const streak = state.combo > 0 ? `${state.combo}x${state.multiplier}` : '';
    if (streak !== said.combo) combo.setValue(streak).setVisible(streak !== '');
    said.combo = streak;

    if (state.charges !== said.charges) charges.setCount(state.charges);
    said.charges = state.charges;

    for (const type of POWER_TYPES) pictures[type].setVisible(false);
    let right = SLOT.right;
    slots.forEach((slot, i) => {
      const power = state.powers[i];
      const left = power ? right - widthOf(power.type) : 0;
      right = left - SLOT.apart;
      if (power) pictures[power.type].setX(left + SLOT.size / 2).setVisible(true);
      if (power?.type !== slot.type || left !== slot.left) {
        slot.timer?.destroy();
        slot.timer = undefined;
        slot.type = power?.type;
        slot.left = left;
        slot.holder.setX(left);
        if (slot.entry) untrack(slot.entry);
        slot.entry = power && track(scene, { name: `slot ${power.type}`, part: 'slot', bounds: { x: left, y: ROW.bottom, w: SLOT.size, h: SLOT.size }, textWidth: 0, innerWidth: SLOT.size });
        if (power && power.type !== 'shield') {
          slot.timer = bar(scene, { kind: 'energy', x: slot.left + SLOT.size + SLOT.gap, y: ROW.bottom + (SLOT.size - SLOT.bar) / 2, h: SLOT.bar, value: power.left, depth: HUD_DEPTH });
        }
      }
      slot.holder.setVisible(Boolean(power));
      if (!power) return;
      const alpha = power.ms < ENDING_MS ? blink(state.time) : 1;
      slot.timer?.setValue(power.left).setFillAlpha(alpha);
      slot.holder.setAlpha(alpha);
      pictures[power.type].setAlpha(alpha);
    });
  };

  return { update, say: newsLine(scene) };
};
