import { describe, expect, it } from 'vitest';
import { fakeScene } from './fake-scene';
import { input } from './input';

describe('input', () => {
  it('draws the field w wide and 32 tall from its top-left, with only the normal face showing', () => {
    const { scene, shown } = fakeScene();
    input(scene, { x: 100, y: 200, w: 460 });
    const faces = shown('NineSlice');
    expect(faces.map((f) => [f.frame, f.visible, f.x, f.y, f.originX])).toEqual([
      ['input.normal', true, 100, 200, 0],
      ['input.focus', false, 100, 200, 0],
    ]);
    expect(faces.every((f) => f.displayWidth === 460)).toBe(true);
  });

  it('draws its caps at the scale of its height, so a taller field keeps its proportions', () => {
    const { scene, shown } = fakeScene();
    input(scene, { x: 0, y: 0, w: 300, h: 52 });
    const [face] = shown('NineSlice');
    expect(face.scaleX).toBe(1);
    expect(shown('Text')[0].x).toBeCloseTo(36, 0);
  });

  it('writes what is typed inside the left cap and keeps the registry\'s text width true to it', () => {
    const w = window as Window & { __TEST__?: boolean; __UI_ELEMENTS__?: Array<{ part: string; textWidth: number; innerWidth: number }> };
    w.__TEST__ = true;
    w.__UI_ELEMENTS__ = [];
    const { scene, shown } = fakeScene();
    input(scene, { x: 100, y: 200, w: 460 }).setValue('open sesame');
    const [text] = shown('Text');
    expect([text.text, text.originX, text.originY, text.y]).toEqual(['open sesame', 0, 0.5, 216]);
    expect(text.x).toBeCloseTo(100 + 36 * (32 / 52), 0);
    const [entry] = w.__UI_ELEMENTS__;
    expect([entry.part, entry.textWidth]).toEqual(['input', text.width]);
    expect(entry.innerWidth).toBeCloseTo(460 - (36 + 20) * (32 / 52), 0);
    delete w.__TEST__;
  });

  it('swaps to the focus face while it has focus and back again', () => {
    const { scene, shown } = fakeScene();
    const field = input(scene, { x: 0, y: 0, w: 300 });
    const showing = () => shown('NineSlice').filter((f) => f.visible).map((f) => f.frame);
    field.setFocused(true);
    expect(showing()).toEqual(['input.focus']);
    field.setFocused(false);
    expect(showing()).toEqual(['input.normal']);
  });

  it('draws a plain rect under Canvas and lights its edge in the accent while focused', () => {
    const { scene, shown } = fakeScene({ renderer: 'canvas' });
    const field = input(scene, { x: 100, y: 200, w: 460 });
    expect(shown('NineSlice')).toEqual([]);
    const [rect] = shown('Rectangle');
    expect([rect.width, rect.height, rect.stroke]).toEqual([460, 32, { width: 2, colour: 0x00ff00 }]);
    field.setFocused(true);
    expect(rect.stroke).toEqual({ width: 2, colour: 0x00ffaa });
  });
});
