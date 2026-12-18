import { describe, expect, it } from 'vitest';
import { fakeScene } from '@/lib/phaser/ui/fake-scene';
import { createHud, type HudState } from './hud';

// a fresh game: nothing held, the meter empty, the stack low
const calm: HudState = {
  score: 0, highScore: 0, level: 1, lines: 0, combo: 0,
  hold: null, canHold: true, next: 'T',
  charge: 0, ready: false, active: false, secondsLeft: 0,
  danger: false, time: 0,
};

describe('Metris HUD', () => {
  it('fills SCORE, LEVEL, LINES and COMBO on four plates down the left the moment it is made, values lined up on the right', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    createHud(scene);
    const plates = shown('NineSlice').filter((o) => o.frame === 'plate');
    expect(plates.slice(0, 5).map((p) => [p.x, p.y, p.displayWidth])).toEqual([[55, 146, 190], [55, 170, 190], [55, 194, 190], [55, 218, 190], [555, 146, 190]]);
    const words = shown('Text').map((t) => t.text);
    expect(words).toEqual(expect.arrayContaining(['SCORE       0', 'LEVEL       1', 'LINES       0', 'COMBO       0', 'HIGH        0']));
  });

  it('keeps a 7-digit score inside its plate\'s slashes and shows the combo as x3', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    hud.update({ ...calm, score: 1234567, level: 12, lines: 118, combo: 3, highScore: 2000000 });
    const words = shown('Text').map((t) => t.text);
    expect(words).toEqual(expect.arrayContaining(['SCORE 1234567', 'LEVEL      12', 'LINES     118', 'COMBO      x3', 'HIGH  2000000']));
    const score = shown('Text').find((t) => t.text.startsWith('SCORE'))!;
    expect(score.displayWidth).toBeLessThanOrEqual(190 - 53);
  });

  it('draws the next piece from the board\'s own tiles, 20 px a cell, centred on the cells it fills in a 112x96 panel', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    hud.update({ ...calm, next: 'I' });
    const panels = shown('NineSlice').filter((o) => o.frame === 'panel.small');
    expect(panels.slice(0, 2).map((p) => [p.x, p.y, p.displayWidth, p.displayHeight].map(Math.round))).toEqual([[94, 38, 112, 96], [594, 38, 112, 96]]);
    const tiles = shown('Image').filter((o) => o.texture === 'tile_i' && o.visible);
    expect(tiles.map((t) => [t.x, t.y, t.displayWidth])).toEqual([[620, 86, 18], [640, 86, 18], [660, 86, 18], [680, 86, 18]]);
  });

  it('dims the held piece once hold is spent for this drop, and lights it again when hold comes back', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const held = () => shown('Image').filter((o) => o.texture === 'tile_o').map((t) => [t.x, t.alpha]);
    hud.update({ ...calm, hold: 'O', canHold: false });
    expect(held()).toEqual([[140, 0.35], [160, 0.35], [140, 0.35], [160, 0.35]]);
    hud.update({ ...calm, hold: 'O', canHold: true });
    expect(held().map(([, alpha]) => alpha)).toEqual([1, 1, 1, 1]);
  });

  it('shows bullet time as a 14 px energy bar that starts empty, says PRESS B in amber when full and counts down in mint while it runs', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const [frame, fill] = shown('Image').filter((o) => o.frame?.startsWith('bar.energy'));
    expect([Math.round(frame.x), frame.y, frame.displayHeight, fill.crop?.w]).toEqual([80, 260, 14, 0]);
    const label = () => shown('Text').find((t) => t.text === 'BULLET TIME [B]')!;
    const timer = () => shown('Text').find((t) => t.y === 280)!;
    hud.update({ ...calm, charge: 1, ready: true });
    expect([label().colour, timer().text, timer().colour]).toEqual(['#FFAA00', 'PRESS B', '#FFAA00']);
    hud.update({ ...calm, charge: 0.5, active: true, secondsLeft: 4 });
    expect([label().colour, timer().text, timer().colour, fill.crop?.w]).toEqual(['#00FFAA', '4.0s', '#00FFAA', fill.width * 0.5]);
  });

  it('names the previews HOLD [C] and NEXT in 10 px over their panels, and lists the keys in a panel under HIGH', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    createHud(scene);
    const text = (t: string) => shown('Text').find((o) => o.text === t)!;
    expect([text('HOLD [C]').x, text('HOLD [C]').y, text('HOLD [C]').fontSize]).toEqual([150, 24, 10]);
    expect([text('NEXT').x, text('NEXT').y, text('NEXT').fontSize]).toEqual([650, 24, 10]);
    const sheet = shown('NineSlice').filter((o) => o.frame === 'panel.small')[2];
    expect([sheet.x, sheet.y, Math.round(sheet.displayWidth), Math.round(sheet.displayHeight)]).toEqual([565, 176, 170, 108]);
    const keys = ['←→', '↑ X', 'Z', '↓', 'SPACE', 'C', 'B'].map((k) => text(k));
    expect(keys.map((k) => [k.y, k.colour])).toEqual([188, 200, 212, 224, 236, 248, 260].map((y) => [y, '#00FFAA']));
    expect(['MOVE', 'ROTATE', 'ROTATE BACK', 'SOFT DROP', 'HARD DROP', 'HOLD', 'BULLET TIME'].map((a) => text(a).colour)).toEqual(Array(7).fill('#6EA16E'));
  });

  it('frames the board in the kit\'s screen panel, 15 px round it, behind the board', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    createHud(scene);
    const frame = shown('NineSlice').find((o) => o.frame === 'panel.screen')!;
    expect([frame.x, frame.y, Math.round(frame.displayWidth), Math.round(frame.displayHeight), frame.depth]).toEqual([285, 10, 230, 430, -1]);
  });

  it('says each clear in the gap under bullet time, never over the board: the lines and points, a combo in amber, a TETRIS in mint', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const news = () => {
      const t = shown('Text').find((o) => o.y === 330 && o.text && o.visible)!;
      return [t.x > 0 && t.x < 285, t.text, t.colour];
    };
    hud.cleared(2, 300, 1);
    expect(news()).toEqual([true, 'DOUBLE +300', '#00FF00']);
    hud.cleared(1, 200, 2);
    expect(news()).toEqual([true, 'COMBO x2 +200', '#FFAA00']);
    hud.cleared(4, 800, 1);
    expect(news()).toEqual([true, 'TETRIS +800', '#00FFAA']);
  });

  it('cuts in with LEVEL n in mint on a level up, in the same gap', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    hud.cleared(1, 100, 1);
    hud.levelUp(3);
    const news = shown('Text').filter((o) => o.y === 330 && o.text && o.visible).map((t) => [t.text, t.colour]);
    expect(news).toEqual([['LEVEL 3', '#00FFAA']]);
  });

  it('warns STACK HIGH in pink-red under the key list while the stack is near the top, pulsing steadily, and hides it when it drops', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const warning = () => shown('Text').find((o) => o.text === 'STACK HIGH')!;
    expect(warning().visible).toBe(false);
    const alphas = [0, 250, 500, 750].map((time) => {
      hud.update({ ...calm, danger: true, time });
      return warning().alpha;
    });
    expect([warning().visible, warning().colour, warning().x, warning().y]).toEqual([true, '#FF3366', 650, 300]);
    expect(Math.min(...alphas)).toBeGreaterThanOrEqual(0.5);
    expect(Math.max(...alphas) - Math.min(...alphas)).toBeGreaterThan(0.2);
    hud.update({ ...calm, danger: false });
    expect(warning().visible).toBe(false);
  });

  it('makes no new text in play: the news line is built once, so a Text\'s random id never moves the seeded bag', () => {
    const { scene, made } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const texts = made.filter((o) => o.type === 'Text').length;
    hud.cleared(1, 100, 1);
    hud.cleared(2, 600, 2);
    hud.levelUp(2);
    expect(made.filter((o) => o.type === 'Text').length).toBe(texts);
  });

  it('recolours the bullet-time words only when the state changes, since a Text redraws its canvas on every recolour', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const label = shown('Text').find((t) => t.text === 'BULLET TIME [B]')!;
    let recoloured = 0;
    const setColor = label.setColor.bind(label);
    label.setColor = (c: string) => { recoloured++; return setColor(c); };
    for (let time = 0; time < 5; time++) hud.update({ ...calm, time });
    hud.update({ ...calm, ready: true, charge: 1 });
    expect(recoloured).toBe(1);
  });
});
