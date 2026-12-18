import { describe, expect, it } from 'vitest';
import { FakeObject, fakeScene } from '@/lib/phaser/ui/fake-scene';
import { createHud, type HudState } from './hud';

type Pictured = FakeObject & { texture?: string };

// the fake draws atlas frames only; the slow picture is the game's own
const cloudScene = () => {
  const fake = fakeScene({ key: 'GameScene' });
  const add = fake.scene.add as unknown as { image: (x: number, y: number, key: string, frame?: string) => FakeObject };
  const atlas = add.image;
  add.image = (x, y, key, frame) => {
    if (key === 'ui') return atlas(x, y, key, frame);
    const own = Object.assign(new FakeObject('Image', x, y), { texture: key }).setSize(24, 24);
    fake.made.push(own);
    return own;
  };
  return fake;
};

const state: HudState = { score: 0, highScore: 0, level: 1, lives: 3, timers: [], time: 0 };

describe('Matrix Cloud HUD', () => {
  it('puts SCORE, HI and LV on plates in the ground strip, filled the moment it is made, a six-digit score inside the slashes', () => {
    const { scene, shown } = cloudScene();
    const hud = createHud(scene);
    const plates = shown('NineSlice').filter((o) => o.frame === 'plate' && o.y > 400);
    expect(plates.map((o) => [o.x, o.y, o.displayWidth])).toEqual([[6, 419, 176], [188, 419, 146], [340, 419, 106]]);
    // the plate's 22 px land on 22.5 in the atlas; the strip runs y410-450
    for (const p of plates) expect(p.y + p.displayHeight).toBeLessThan(450);
    expect(shown('Text').slice(0, 3).map((t) => t.text)).toEqual(['SCORE 0', 'HI 0', 'LV 1']);
    hud.update({ ...state, score: 999999, highScore: 999999, level: 15 });
    const [score, hi, level] = shown('Text');
    expect([score.text, hi.text, level.text]).toEqual(['SCORE 999999', 'HI 999999', 'LV 15']);
    expect(score.displayWidth).toBeLessThanOrEqual(176 - 53);
    expect(hi.displayWidth).toBeLessThanOrEqual(146 - 53);
    expect(level.displayWidth).toBeLessThanOrEqual(106 - 53);
  });

  it('keeps every plate, the tray and the lives apart, and inside the 800 px strip', () => {
    const { scene, shown } = cloudScene();
    const hud = createHud(scene);
    hud.update({ ...state, lives: 5, timers: [{ type: 'timeSlow', left: 1 }, { type: 'doublePoints', left: 1 }] });
    const parts = shown('NineSlice').filter((o) => o.visible && o.y > 400).map((o) => [o.x, o.x + o.displayWidth])
      .concat(shown('Image').filter((o) => o.frame === 'slot.normal').map((o) => [o.x - 10, o.x + 10]))
      .concat(shown('Image').filter((o) => o.frame === 'bar.energy.frame' || o.frame === 'pips.unlit').map((o) => [o.x, o.x + (o.crop?.w ?? o.width) * o.scaleX]))
      .sort((a, b) => a[0] - b[0]);
    parts.forEach(([, right], i) => {
      if (i + 1 < parts.length) expect(right).toBeLessThanOrEqual(parts[i + 1][0]);
    });
    expect(parts[parts.length - 1][1]).toBeLessThanOrEqual(800);
  });

  it('shows lives as pips at the strip\'s right end, up to five, and drops one per life lost', () => {
    const { scene, shown } = cloudScene();
    const hud = createHud(scene);
    const [unlit, lit] = shown('Image').filter((o) => o.frame?.startsWith('pips'));
    expect([unlit.x, unlit.y, unlit.displayHeight]).toEqual([705, 424, 13]);
    const three = lit.crop!.w;
    hud.update({ ...state, lives: 2 });
    expect(lit.crop!.w).toBeLessThan(three);
    hud.update({ ...state, lives: 0 });
    expect(lit.crop!.w).toBe(0);
  });

  it('lines up a slot and a 10 px draining bar for each timed power-up, after LV', () => {
    const { scene, shown } = cloudScene();
    const hud = createHud(scene);
    expect(shown('Image').filter((o) => o.frame === 'slot.normal')).toEqual([]);
    hud.update({ ...state, timers: [{ type: 'timeSlow', left: 0.5 }, { type: 'doublePoints', left: 1 }] });
    const slots = shown('Image').filter((o) => o.frame === 'slot.normal');
    expect(slots.map((o) => [o.x, o.y, o.displayWidth])).toEqual([[460, 430, 20], [587, 430, 20]]);
    const frames = shown('Image').filter((o) => o.frame === 'bar.energy.frame');
    expect(frames.map((o) => [o.x, o.y, o.displayHeight])).toEqual([[473, 425, 10], [600, 425, 10]]);
    const pictures = (shown('Image') as Pictured[]).filter((o) => o.texture?.startsWith('powerup_') || o.frame === 'icon.credits');
    expect(pictures.map((o) => o.texture === 'ui' || !o.texture ? o.frame : o.texture)).toEqual(['powerup_timeSlow', 'icon.credits']);
    const fills = shown('Image').filter((o) => o.frame === 'bar.energy.full');
    expect(fills[0].crop!.w).toBeCloseTo(fills[0].width * 0.5);
    expect(fills[1].crop!.w).toBe(fills[1].width);
  });

  it('empties a timer bar as its time runs out, so an empty bar looks empty', () => {
    const { scene, shown } = cloudScene();
    const hud = createHud(scene);
    hud.update({ ...state, timers: [{ type: 'timeSlow', left: 0 }] });
    expect(shown('Image').find((o) => o.frame === 'bar.energy.full')!.crop!.w).toBe(0);
  });

  it('blinks a power-up steadily in its last 2 of 8 seconds, so its end never comes as a surprise', () => {
    const { scene, shown } = cloudScene();
    const hud = createHud(scene);
    // 0.6 + 0.4 * sin(time * 0.012) is lowest at 3pi/2
    const low = (3 * Math.PI) / 2 / 0.012;
    const item = () => shown('Image').filter((o) => o.frame === 'slot.normal' || o.frame === 'bar.energy.full');
    hud.update({ ...state, timers: [{ type: 'doublePoints', left: 0.5 }], time: low });
    expect(item().map((o) => o.alpha)).toEqual([1, 1]);
    hud.update({ ...state, timers: [{ type: 'doublePoints', left: 0.2 }], time: low });
    for (const o of item()) expect(o.alpha).toBeCloseTo(0.2);
  });

  it('warns of a boss on a red plate at the top before it arrives, then puts its bar beside it, and clears both after', () => {
    const { scene, shown } = cloudScene();
    const hud = createHud(scene);
    const plate = () => shown('NineSlice').find((o) => o.y === 4)!;
    const words = () => shown('Text').find((t) => t.text.startsWith('BOSS'))!;
    expect([plate().visible, words().visible]).toEqual([false, false]);
    hud.warnBoss('agent_smith');
    expect([plate().visible, words().text, words().colour]).toEqual([true, 'BOSS AGENT SMITH', '#FF3366']);
    expect(words().displayWidth).toBeLessThanOrEqual(216 - 53);
    expect(shown('Image').filter((o) => o.frame?.startsWith('bar.boss'))).toEqual([]);
    hud.showBoss();
    const [frame] = shown('Image').filter((o) => o.frame === 'bar.boss.frame');
    expect([frame.x, frame.y, frame.displayHeight]).toEqual([436, 6, 18]);
    // plate and bar together sit centred on the canvas, give or take 2 px
    expect((214 + frame.x + frame.displayWidth) / 2).toBeCloseTo(400, -0.5);
    hud.setBoss(0.4, 0);
    const fill = shown('Image').find((o) => o.frame === 'bar.boss.fill')!;
    expect(fill.crop!.w).toBeCloseTo(fill.width * 0.4);
    hud.hideBoss();
    expect([plate().visible, words().visible]).toEqual([false, false]);
    expect(shown('Image').filter((o) => o.frame?.startsWith('bar.boss'))).toEqual([]);
  });

  it('builds all its Text once, so the seeded pipes never move', () => {
    const { scene, made } = cloudScene();
    const hud = createHud(scene);
    const texts = () => made.filter((o) => o.type === 'Text').length;
    expect(texts()).toBe(4);
    hud.update({ ...state, timers: [{ type: 'timeSlow', left: 1 }] });
    hud.warnBoss('sentinel');
    hud.showBoss();
    hud.hideBoss();
    expect(texts()).toBe(4);
  });
});
