import { describe, expect, it } from 'vitest';
import { fakeScene } from './fake-scene';
import { icon } from './icon';

describe('icon', () => {
  it('draws icon.<name> centred at x, y, size px square, 24 unless asked', () => {
    const { scene, shown } = fakeScene();
    icon(scene, { name: 'grenade', x: 100, y: 200 });
    icon(scene, { name: 'smg', x: 140, y: 200, size: 20 });
    const [grenade, smg] = shown('Image');
    expect([grenade.frame, grenade.x, grenade.y, grenade.originX, grenade.displayWidth, grenade.displayHeight]).toEqual(['icon.grenade', 100, 200, 0.5, 24, 24]);
    expect([smg.frame, smg.displayWidth, smg.displayHeight]).toEqual(['icon.smg', 20, 20]);
  });

  it('sits the icon in its slot, the slot size px and the icon 70% of it, both centred on x, y', () => {
    const { scene, shown } = fakeScene();
    icon(scene, { name: 'chip', x: 100, y: 200, size: 40, slot: 'selected' });
    const [box] = shown('Container');
    expect([box.x, box.y]).toEqual([100, 200]);
    expect(box.children.map((c) => [c.frame, c.x, c.y, Math.round(c.displayWidth), Math.round(c.displayHeight)])).toEqual([
      ['slot.selected', 0, 0, 40, 40],
      ['icon.chip', 0, 0, 28, 28],
    ]);
  });
});
