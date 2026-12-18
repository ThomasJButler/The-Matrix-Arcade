import { describe, expect, it } from 'vitest';
import { fakeScene } from './fake-scene';
import { plate } from './plate';

describe('plate', () => {
  it('draws the plate part w wide from its top-left, with label and value on one line inside the slashes', () => {
    const { scene, shown } = fakeScene();
    plate(scene, { x: 6, y: 3, w: 160, label: 'SCORE', value: 120 });
    const [slice] = shown('NineSlice');
    expect([slice.frame, slice.x, slice.y, slice.originX, slice.originY, slice.displayWidth]).toEqual(['plate', 6, 3, 0, 0, 160]);
    const [text] = shown('Text');
    expect([text.text, text.originX, text.y, text.originY]).toEqual(['SCORE 120', 0, 3 + 11, 0.5]);
    // the manifest's plate inset is l76 at unit 0.4, rounded in the atlas
    expect(text.x).toBeCloseTo(6 + 30.4, 0);
  });

  it('rewrites its line on setValue and setLabel', () => {
    const { scene, shown } = fakeScene();
    const score = plate(scene, { x: 6, y: 3, w: 160, label: 'SCORE', value: 120 });
    score.setValue(4500);
    expect(shown('Text')[0].text).toBe('SCORE 4500');
    score.setLabel('HI');
    expect(shown('Text')[0].text).toBe('HI 4500');
  });

  it.each([
    ['right', 1, 634 + 160 - 22.4],
    ['center', 0.5, 634 + (30.4 + 160 - 22.4) / 2],
  ] as const)('aligns its line %s inside the insets', (align, originX, x) => {
    const { scene, shown } = fakeScene();
    plate(scene, { x: 634, y: 3, w: 160, label: 'HI', value: 9000, align });
    const [text] = shown('Text');
    expect(text.originX).toBe(originX);
    // manifest plate insets l76 r56 at unit 0.4, rounded in the atlas
    expect(text.x).toBeCloseTo(x, 0);
  });

  it('draws as a plain rect under Canvas, the way a panel does', () => {
    const { scene, shown } = fakeScene({ renderer: 'canvas' });
    plate(scene, { x: 6, y: 3, w: 160, label: 'SCORE', value: 0 });
    expect(shown('NineSlice')).toEqual([]);
    const [rect] = shown('Rectangle');
    expect([rect.x, rect.y, rect.width, rect.height, rect.originX, rect.fill, rect.stroke]).toEqual([6, 3, 160, 22, 0, 0x001400, { width: 2, colour: 0x00ff00 }]);
  });

  it('draws everything at the depth it is given, so a HUD sits above play', () => {
    const { scene, made } = fakeScene();
    plate(scene, { x: 6, y: 3, w: 160, label: 'SCORE', value: 0, depth: 100 });
    expect(made.map((o) => o.depth)).toEqual([100, 100]);
  });

  it('hides and shows everything it drew on setVisible', () => {
    const { scene, made } = fakeScene();
    plate(scene, { x: 6, y: 3, w: 160, label: 'COMBO', value: 0 }).setVisible(false);
    expect(made.map((o) => o.visible)).toEqual([false, false]);
  });

  it('goes for good on destroy: what it drew, and its line in the test registry', () => {
    const w = window as Window & { __TEST__?: boolean; __UI_ELEMENTS__?: unknown[] };
    w.__TEST__ = true;
    w.__UI_ELEMENTS__ = [];
    const { scene, made } = fakeScene();
    const intro = plate(scene, { x: 260, y: 170, w: 280, label: 'TAKE CONTROL IN', value: 5 });
    expect(w.__UI_ELEMENTS__).toHaveLength(1);
    intro.destroy();
    expect(made.map((o) => o.destroyed)).toEqual([true, true]);
    expect(w.__UI_ELEMENTS__).toEqual([]);
    delete w.__TEST__;
  });

  it('writes its line in the colour it is given, so a warning can be red', () => {
    const { scene, shown } = fakeScene();
    plate(scene, { x: 6, y: 3, w: 160, label: 'BOSS', colour: '#FF3366' });
    expect(shown('Text')[0].colour).toBe('#FF3366');
  });

  it('fades everything it drew together on setAlpha', () => {
    const { scene, made } = fakeScene();
    plate(scene, { x: 6, y: 3, w: 160, label: 'BOSS' }).setAlpha(0.7);
    expect(made.map((o) => o.alpha)).toEqual([0.7, 0.7]);
  });

  it('changes the colour of its line after it is made, so a danger can turn it red', () => {
    const { scene, shown } = fakeScene();
    const clock = plate(scene, { x: 6, y: 3, w: 160, label: 'TIME', value: '0:09' });
    clock.setColour('#FF3366');
    expect(shown('Text')[0].colour).toBe('#FF3366');
    clock.setColour('#00FF00');
    expect(shown('Text')[0].colour).toBe('#00FF00');
  });
});
