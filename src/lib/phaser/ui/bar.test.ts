import { describe, expect, it } from 'vitest';
import atlas from '../../../../public/assets/skin/ui.json';
import { fakeScene } from './fake-scene';
import { bar } from './bar';

const width = (frame: keyof typeof atlas.frames) => atlas.frames[frame].frame.w;

describe('bar', () => {
  it('scales the frame whole to height h and crops the fill to the value, never stretching it', () => {
    const { scene, shown } = fakeScene();
    bar(scene, { kind: 'health', x: 8, y: 430, h: 16, value: 0.5 });
    const [frame, fill] = shown('Image');
    expect([frame.frame, fill.frame]).toEqual(['bar.health.frame', 'bar.health.full']);
    expect([frame.x, frame.y, frame.originX, frame.displayHeight]).toEqual([8, 430, 0, 16]);
    expect(frame.scaleX).toBe(frame.scaleY);
    expect([fill.scaleX, fill.scaleY]).toEqual([frame.scaleX, frame.scaleY]);
    expect(fill.crop?.w).toBe(width('bar.health.full') / 2);
  });

  it('re-crops on setValue, and health shows its low fill below 30%', () => {
    const { scene, shown } = fakeScene();
    const health = bar(scene, { kind: 'health', x: 8, y: 430, h: 16, value: 1 });
    const [, fill] = shown('Image');
    health.setValue(0.25);
    expect([fill.frame, fill.crop?.w, fill.displayHeight]).toEqual(['bar.health.low', width('bar.health.low') / 4, 16]);
    health.setValue(0.3);
    expect([fill.frame, fill.crop?.w]).toEqual(['bar.health.full', width('bar.health.full') * 0.3]);
  });

  it('draws frame and fill at the depth it is given', () => {
    const { scene, made } = fakeScene();
    bar(scene, { kind: 'energy', x: 652, y: 432, h: 14, value: 1, depth: 100 });
    expect(made.map((o) => o.depth)).toEqual([100, 100]);
  });

  it('fades the fill alone on setFillAlpha, so a ready meter can pulse inside a steady frame', () => {
    const { scene, shown } = fakeScene();
    bar(scene, { kind: 'energy', x: 652, y: 432, h: 14, value: 1 }).setFillAlpha(0.6);
    const [frame, fill] = shown('Image');
    expect([frame.alpha, fill.alpha]).toEqual([1, 0.6]);
  });

  it('takes itself off the canvas and out of the test registry on destroy', () => {
    const w = window as Window & { __TEST__?: boolean; __UI_ELEMENTS__?: unknown[] };
    w.__TEST__ = true;
    w.__UI_ELEMENTS__ = [];
    const { scene, shown } = fakeScene();
    const boss = bar(scene, { kind: 'boss', x: 320, y: 4, h: 19, value: 1 });
    expect(w.__UI_ELEMENTS__).toHaveLength(1);
    boss.destroy();
    expect([shown('Image'), w.__UI_ELEMENTS__]).toEqual([[], []]);
    delete w.__TEST__;
  });

  it('goes into the container it is given, at positions inside it, and registers where it sits on the canvas', () => {
    const w = window as Window & { __TEST__?: boolean; __UI_ELEMENTS__?: Array<{ bounds: { x: number; y: number } }> };
    w.__TEST__ = true;
    w.__UI_ELEMENTS__ = [];
    const { scene, shown } = fakeScene();
    const tile = scene.add.container(300, 200);
    bar(scene, { kind: 'energy', x: -100, y: 20, h: 12, value: 0.5, parent: tile });
    const [box] = shown('Container');
    expect(box.children.map((c) => [c.frame, c.x, c.y])).toEqual([['bar.energy.frame', -100, 20], ['bar.energy.full', -100, 20]]);
    expect([w.__UI_ELEMENTS__[0].bounds.x, w.__UI_ELEMENTS__[0].bounds.y]).toEqual([200, 220]);
    delete w.__TEST__;
  });
});
