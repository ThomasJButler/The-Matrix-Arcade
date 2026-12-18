import { afterEach, describe, expect, it, vi } from 'vitest';
import { MenuScene as BaseMenuScene } from '@/lib/phaser/scenes/MenuScene';
import { fakeScene } from '@/lib/phaser/ui/fake-scene';
import { MetrisMenuScene } from './MenuScene';

// the shared menu draws the title, subtitle, START and hint; this is the rest
const menu = () => {
  vi.spyOn(BaseMenuScene.prototype, 'create').mockImplementation(() => {});
  const fake = fakeScene({ key: 'MenuScene' });
  const scene = Object.assign(Object.create(MetrisMenuScene.prototype), fake.scene, { subtitle: '' });
  return { ...fake, scene };
};

describe('Metris menu', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists the seven keys in two columns, keys in mint against their actions in green, all above START', () => {
    const { scene, shown } = menu();
    MetrisMenuScene.prototype.create.call(scene);
    const text = (t: string) => shown('Text').find((o) => o.text === t)!;
    const keys = ['←→', '↑ X', 'Z', '↓', 'SPACE', 'C', 'B'];
    expect(keys.map((k) => text(k).colour)).toEqual(Array(7).fill('#00FFAA'));
    expect(['MOVE', 'ROTATE', 'ROTATE BACK', 'SOFT DROP', 'HARD DROP', 'HOLD', 'BULLET TIME'].map((a) => text(a).colour)).toEqual(Array(7).fill('#00FF00'));
    expect(keys.map((k) => text(k).y)).toEqual([222, 240, 258, 276, 222, 240, 258]);
    // START's top edge is 0.75h less half its 40 px
    expect(Math.max(...shown('Text').map((t) => t.y + t.fontSize))).toBeLessThan(450 * 0.75 - 20);
  });
});
