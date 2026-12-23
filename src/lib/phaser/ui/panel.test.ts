import { describe, expect, it } from 'vitest';
import { fakeScene } from './fake-scene';
import { panel } from './panel';

describe('panel', () => {
  it('draws the named part as one nine-slice at half scale, so it covers the asked rect', () => {
    const { scene, shown } = fakeScene();
    panel(scene, { name: 'panel.dialog', x: 40, y: 13, w: 720, h: 423 });
    const [slice] = shown('NineSlice');
    expect(slice.frame).toBe('panel.dialog');
    expect([slice.x, slice.y, slice.originX, slice.originY]).toEqual([40, 13, 0, 0]);
    expect([slice.displayWidth, slice.displayHeight]).toEqual([720, 423]);
    expect(slice.scaleX).toBe(0.5);
  });

  it('gives the content rect inside the insets, the map\'s t70 r70 b40 l130 at unit 0.5', () => {
    const { scene } = fakeScene();
    const dialog = panel(scene, { name: 'panel.dialog', x: 40, y: 13, w: 720, h: 423 });
    expect(dialog.inner).toEqual({ x: 105, y: 48, w: 620, h: 368 });
  });

  it('draws its corners at the unit asked for, in canvas px per kit unit', () => {
    const { scene, shown } = fakeScene();
    const dialog = panel(scene, { name: 'panel.dialog', x: 40, y: 13, w: 720, h: 423, unit: 0.25 });
    const [slice] = shown('NineSlice');
    expect([slice.displayWidth, slice.displayHeight]).toEqual([720, 423]);
    expect(dialog.inner).toEqual({ x: 72.5, y: 30.5, w: 670, h: 395.5 });
  });

  it.each(['webgl', 'canvas'] as const)('puts what it draws at the asked depth and alpha, and hands it back (%s)', (renderer) => {
    const { scene, made } = fakeScene({ renderer });
    const dialog = panel(scene, { name: 'panel.dialog', x: 40, y: 13, w: 720, h: 423, depth: 5, alpha: 0.9 });
    expect(dialog.object).toBe(made[0]);
    expect([made[0].depth, made[0].alpha]).toEqual([5, 0.9]);
  });

  it.each([
    ['panel.dialog', 0x00ff00],
    ['panel.alert', 0xff3366],
  ])('draws %s under Canvas as a plain rect, #001400 with a 2 px stroke in its colour', (name, stroke) => {
    const { scene, shown } = fakeScene({ renderer: 'canvas' });
    panel(scene, { name, x: 40, y: 13, w: 720, h: 423 });
    expect(shown('NineSlice')).toEqual([]);
    const [rect] = shown('Rectangle');
    expect([rect.x, rect.y, rect.width, rect.height, rect.originX, rect.originY]).toEqual([40, 13, 720, 423, 0, 0]);
    expect(rect.fill).toBe(0x001400);
    expect(rect.stroke).toEqual({ width: 2, colour: stroke });
  });
});
