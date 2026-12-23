import { describe, expect, it, vi } from 'vitest';
import { fakeScene } from './fake-scene';
import { button } from './button';

const start = { kind: 'primary' as const, x: 400, y: 337, w: 200, h: 40, label: 'START', onClick: () => {} };

describe('button', () => {
  it('draws the primary part w wide, centred, with only its normal state showing and a dark label', () => {
    const { scene, shown } = fakeScene();
    button(scene, start);
    const slices = shown('NineSlice');
    expect(slices.map((s) => s.frame)).toEqual(['button.primary.normal', 'button.primary.hover', 'button.primary.pressed']);
    expect(slices.map((s) => s.visible)).toEqual([true, false, false]);
    expect(slices.every((s) => s.displayWidth === 200 && s.originX === 0.5)).toBe(true);
    const [label] = shown('Text');
    expect([label.text, label.colour]).toEqual(['START', '#001100']);
  });

  it('takes clicks across the whole w x h and runs onClick', () => {
    const { scene, shown } = fakeScene();
    const onClick = vi.fn();
    button(scene, { ...start, onClick });
    const [box] = shown('Container');
    expect([box.x, box.y, box.width, box.height, box.interactive]).toEqual([400, 337, 200, 40, true]);
    box.emit('pointerdown');
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('changes its label in place and keeps the registry\'s text width true to it', () => {
    const w = window as Window & { __TEST__?: boolean; __UI_ELEMENTS__?: Array<{ name: string; textWidth: number }> };
    w.__TEST__ = true;
    w.__UI_ELEMENTS__ = [];
    const { scene, shown } = fakeScene();
    button(scene, { ...start, kind: 'secondary', label: 'NORMAL' }).setLabel('< HARD >');
    expect(shown('Text').map((t) => t.text)).toEqual(['< HARD >']);
    expect(w.__UI_ELEMENTS__.map((e) => [e.name, e.textWidth])).toEqual([['NORMAL', shown('Text')[0].width]]);
    delete w.__TEST__;
  });

  it('shows the hover frame under the pointer and while it has keyboard focus', () => {
    const { scene, shown } = fakeScene();
    const startButton = button(scene, start);
    const [box] = shown('Container');
    const showing = () => shown('NineSlice').filter((s) => s.visible).map((s) => s.frame);
    box.emit('pointerover');
    expect(showing()).toEqual(['button.primary.hover']);
    box.emit('pointerout');
    expect(showing()).toEqual(['button.primary.normal']);
    startButton.setFocused(true);
    expect(showing()).toEqual(['button.primary.hover']);
  });

  it('shows the pressed frame while it is held down', () => {
    const { scene, shown } = fakeScene();
    button(scene, start);
    const [box] = shown('Container');
    const showing = () => shown('NineSlice').filter((s) => s.visible).map((s) => s.frame);
    box.emit('pointerover');
    box.emit('pointerdown');
    expect(showing()).toEqual(['button.primary.pressed']);
    box.emit('pointerup');
    expect(showing()).toEqual(['button.primary.hover']);
  });

  it.each([
    ['primary', 'button.primary.normal', 0.4],
    ['secondary', 'button.secondary.disabled', 1],
  ] as const)('when disabled, a %s button shows %s at alpha %s and ignores clicks', (kind, frame, alpha) => {
    const { scene, shown } = fakeScene();
    const onClick = vi.fn();
    button(scene, { ...start, kind, onClick, disabled: true });
    const [box] = shown('Container');
    box.emit('pointerover');
    box.emit('pointerdown');
    const showing = shown('NineSlice').filter((s) => s.visible);
    expect(showing.map((s) => [s.frame, s.alpha])).toEqual([[frame, alpha]]);
    expect(onClick).not.toHaveBeenCalled();
  });

  it.each([
    ['primary', 0x00ff00, undefined, '#001100'],
    ['secondary', 0x001400, { width: 2, colour: 0x00ff00 }, '#00FF00'],
  ] as const)('draws a %s button under Canvas as a plain w x h rect', (kind, fill, stroke, colour) => {
    const { scene, shown } = fakeScene({ renderer: 'canvas' });
    button(scene, { ...start, kind });
    expect(shown('NineSlice')).toEqual([]);
    const [rect] = shown('Rectangle');
    expect([rect.width, rect.height, rect.originX, rect.fill, rect.stroke]).toEqual([200, 40, 0.5, fill, stroke]);
    expect(shown('Text')[0].colour).toBe(colour);
  });

  it('writes its label at the font size it is given, 14 unless asked', () => {
    const { scene, shown } = fakeScene();
    button(scene, start);
    button(scene, { ...start, kind: 'secondary', label: 'START FROM BEGINNING', fontSize: 8 });
    expect(shown('Text').map((t) => t.fontSize)).toEqual([14, 8]);
  });
});
