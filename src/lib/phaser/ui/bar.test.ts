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
});
