import { describe, expect, it } from 'vitest';
import { fakeScene } from '@/lib/phaser/ui/fake-scene';
import { createHud, type HudState } from './hud';

const froggerScene = () => fakeScene({ key: 'GameScene', width: 800, height: 640 });

const rest: HudState = { score: 0, distance: 0, combo: 0, multiplier: 1, level: 1, charges: 3, powers: [], time: 0 };

describe('Matrix Frogger HUD', () => {
  it('puts SCORE, DIST and LEVEL on plates in the band above the lanes, filled when made', () => {
    const { scene, shown } = froggerScene();
    createHud(scene);
    const plates = shown('NineSlice').filter((o) => o.frame === 'plate' && o.visible);
    expect(plates.map((o) => [o.x, o.y, o.displayWidth])).toEqual([[6, 3, 176], [188, 3, 136], [654, 3, 140]]);
    expect(shown('Text').filter((t) => t.visible).map((t) => t.text).slice(0, 3)).toEqual(['SCORE 0', 'DIST 0', 'LEVEL 1']);
    for (const p of plates) expect(p.y + p.displayHeight).toBeLessThanOrEqual(52);
  });

  it('fits the widest score, distance, combo and level inside the slashes', () => {
    const { scene, shown } = froggerScene();
    const hud = createHud(scene);
    hud.update({ ...rest, score: 999999, distance: 800, combo: 99, multiplier: 5, level: 99 });
    const width = (words: string) => shown('Text').find((t) => t.text === words)!.displayWidth;
    expect(width('SCORE 999999')).toBeLessThanOrEqual(176 - 53);
    expect(width('DIST 800')).toBeLessThanOrEqual(136 - 53);
    expect(width('COMBO 99x5')).toBeLessThanOrEqual(156 - 53);
    expect(width('LEVEL 99')).toBeLessThanOrEqual(140 - 53);
  });

  it('shows Kung Fu as a katana, three pips lit by the charges left and the K key', () => {
    const { scene, shown } = froggerScene();
    const hud = createHud(scene);
    const lit = () => shown('Image').find((o) => o.frame === 'pips.lit')!;
    expect(shown('Image').some((o) => o.frame === 'icon.katana')).toBe(true);
    expect(shown('Text').some((t) => t.text === '[K]')).toBe(true);
    // the heat bar's first three segments end at 52, 92 and 132 atlas px
    expect(lit().crop!.w).toBe(132);
    hud.update({ ...rest, charges: 1 });
    expect(lit().crop!.w).toBe(52);
    hud.update({ ...rest, charges: 0 });
    expect(lit().crop!.w).toBe(0);
  });

  it('gives each running power-up a slot and a bar that drains, clear of the LEVEL plate', () => {
    const { scene, shown } = froggerScene();
    const hud = createHud(scene);
    hud.update({ ...rest, powers: [{ type: 'magnet', left: 0.5, ms: 4000 }, { type: 'ghost', left: 0.25, ms: 750 }] });
    const slots = shown('Image').filter((o) => o.frame === 'slot.normal' && o.visible);
    const fills = shown('Image').filter((o) => o.frame === 'bar.energy.full' && o.visible);
    expect(slots).toHaveLength(2);
    expect(fills.map((f) => f.crop!.w / f.width)).toEqual([0.5, 0.25]);
    expect(shown('Image').some((o) => o.frame === 'icon.hologram' && o.visible)).toBe(true);
    for (const o of [...slots, ...fills]) {
      const top = o.y - o.displayHeight * o.originY;
      expect(top).toBeGreaterThanOrEqual(3 + 22);
      expect(top + o.displayHeight).toBeLessThanOrEqual(52);
    }
    hud.update(rest);
    expect(shown('Image').filter((o) => o.frame === 'slot.normal' && o.visible)).toHaveLength(0);
  });

  it('blinks a power-up steadily in its last 1.5 s, and not before', () => {
    const { scene, shown } = froggerScene();
    const hud = createHud(scene);
    const look = () => {
      const fill = shown('Image').find((o) => o.frame === 'bar.energy.full' && o.visible)!;
      const slot = shown('Image').find((o) => o.frame === 'slot.normal' && o.visible)!;
      return [fill.alpha, slot.alpha];
    };
    const at = (ms: number, time: number) => hud.update({ ...rest, time, powers: [{ type: 'magnet', left: ms / 8000, ms }] });
    at(1600, 0);
    expect(look()).toEqual([1, 1]);
    at(1600, 130);
    expect(look()).toEqual([1, 1]);
    const seen = [0, 65, 130, 195, 260].map((time) => { at(1400, time); return look()[0]; });
    expect(new Set(seen.map((a) => a.toFixed(2))).size).toBeGreaterThan(2);
    for (const a of seen) expect(a).toBeGreaterThanOrEqual(0.35);
  });

  it('says news on one plate in the band, built once, and takes it down after', () => {
    const { scene, shown, advance } = froggerScene();
    const hud = createHud(scene);
    const texts = shown('Text').length;
    hud.say('LEVEL 2  +500', '#00FFAA', 1000);
    hud.say('SHIELD UP');
    expect(shown('Text')).toHaveLength(texts);
    const line = shown('Text').find((t) => t.text === 'SHIELD UP')!;
    expect(line.visible).toBe(true);
    const news = shown('NineSlice').find((o) => o.visible && o.x === 330)!;
    expect([news.y, news.displayWidth]).toEqual([3, 318]);
    expect(line.displayWidth).toBeLessThanOrEqual(318 - 53);
    advance(2000);
    expect(line.visible).toBe(false);
    expect(news.visible).toBe(false);
  });

  it('shows the shield, which lasts a hit and not a time, as a slot with no bar, and all five fit', () => {
    const { scene, shown } = froggerScene();
    const hud = createHud(scene);
    const all = [
      { type: 'bullet_time', left: 1, ms: 5000 }, { type: 'ghost', left: 1, ms: 3000 }, { type: 'magnet', left: 1, ms: 8000 },
      { type: 'neo_mode', left: 1, ms: 8000 }, { type: 'shield', left: 1, ms: Infinity },
    ] as const;
    hud.update({ ...rest, combo: 99, multiplier: 5, powers: [...all] });
    expect(shown('Image').filter((o) => o.frame === 'slot.normal' && o.visible)).toHaveLength(5);
    expect(shown('Image').filter((o) => o.frame === 'bar.energy.full' && o.visible)).toHaveLength(4);
    const combo = shown('NineSlice').find((o) => o.visible && o.y === 28)!;
    const leftmost = Math.min(...shown('Image').filter((o) => (o.frame === 'slot.normal' || o.frame === 'bar.energy.frame') && o.visible).map((o) => o.x));
    expect(leftmost).toBeGreaterThan(combo.x + combo.displayWidth);
  });
});
