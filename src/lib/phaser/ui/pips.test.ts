import { describe, expect, it } from 'vitest';
import atlas from '../../../../public/assets/skin/ui.json';
import { fakeScene } from './fake-scene';
import { pips } from './pips';

const edges = atlas.frames['pips.lit'].segments;

describe('pips', () => {
  it('crops the unlit frame to max segments and the lit copy over it to count', () => {
    const { scene, shown } = fakeScene();
    pips(scene, { x: 8, y: 4, h: 16, max: 3, count: 2 });
    const [unlit, lit] = shown('Image');
    expect([unlit.frame, lit.frame]).toEqual(['pips.unlit', 'pips.lit']);
    expect([unlit.x, unlit.y, unlit.originX, unlit.displayHeight]).toEqual([8, 4, 0, 16]);
    expect([unlit.crop?.w, lit.crop?.w]).toEqual([edges[2], edges[1]]);
  });

  it('repeats its icon, one per count, when max is above the five segments', () => {
    const { scene, shown } = fakeScene();
    const lives = pips(scene, { x: 8, y: 4, h: 16, max: 8, count: 6, icon: 'medkit' });
    const showing = () => shown('Image').filter((i) => i.visible);
    expect(showing().map((i) => i.frame)).toEqual(Array(6).fill('icon.medkit'));
    expect(showing().every((i) => i.displayHeight === 16 && i.displayWidth === 16)).toBe(true);
    lives.setCount(3);
    expect(showing()).toHaveLength(3);
  });

  it('draws at the depth it is given, both ways, and at 0 without one', () => {
    const { scene, shown } = fakeScene();
    pips(scene, { x: 8, y: 4, h: 16, max: 3, count: 2, depth: 100 });
    pips(scene, { x: 8, y: 30, h: 16, max: 8, count: 6, icon: 'medkit', depth: 100 });
    pips(scene, { x: 8, y: 60, h: 16, max: 3, count: 3 });
    expect(shown('Image').map((i) => i.depth)).toEqual([...Array(10).fill(100), 0, 0]);
  });
});
