import { describe, expect, it, vi } from 'vitest';
import { fakeScene } from '@/lib/phaser/ui/fake-scene';
import { TOKENS } from '@/lib/phaser/ui/tokens';
import { createIntro } from './intro';

// a UUID per Text, one draw each here: the real one takes many
vi.mock('phaser', () => ({ default: { Utils: { String: { UUID: () => Math.random().toString() } } } }));

// the bird is 28 x 32 at x80, starting at y180, with room for a 4 px bob
const BIRD = { left: 66, right: 94, top: 160, bottom: 200 };

describe('Matrix Bird intro', () => {
  it('counts TAKE CONTROL IN 5 down on one plate, the flap keys beside it as the menu writes them', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const intro = createIntro(scene);
    intro.count(5, 0);
    const texts = () => shown('Text').filter((t) => t.visible);
    expect(texts().map((t) => [t.text, t.colour])).toEqual([
      ['TAKE CONTROL IN 5', TOKENS.primary],
      ['SPACE / CLICK', TOKENS.accent],
      ['FLAP', TOKENS.primary],
    ]);
    const made = shown('Text').length;
    intro.count(2, 3000);
    expect(texts()[0].text).toBe('TAKE CONTROL IN 2');
    expect(shown('Text')).toHaveLength(made);
    expect(shown('NineSlice').filter((o) => o.frame === 'plate')).toHaveLength(1);
  });

  it('takes from the seeded stream only what the old countdown Text took', () => {
    const { scene } = fakeScene({ key: 'GameScene' });
    const draws = vi.spyOn(Math, 'random');
    createIntro(scene);
    expect(draws).toHaveBeenCalledTimes(1);
    draws.mockRestore();
  });

  it('never covers the bird', () => {
    const { scene, made } = fakeScene({ key: 'GameScene' });
    createIntro(scene).count(5, 0);
    for (const o of made) {
      const left = o.x - o.displayWidth * o.originX;
      const top = o.y - o.displayHeight * o.originY;
      const apart = left >= BIRD.right || left + o.displayWidth <= BIRD.left || top >= BIRD.bottom || top + o.displayHeight <= BIRD.top;
      expect(apart, `${o.type} ${o.text}`).toBe(true);
    }
  });

  it('pulses the count without a flash, and never brighter than the bird at full alpha', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const intro = createIntro(scene);
    const seen: number[] = [];
    for (let ms = 0; ms <= 5000; ms += 16) {
      intro.count(5 - Math.floor(ms / 1000), ms);
      seen.push(shown('Text')[0].alpha);
    }
    expect(Math.max(...seen)).toBeLessThanOrEqual(0.8);
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(0.5);
    // no jump of more than 0.05 between two frames 16 ms apart
    for (let i = 1; i < seen.length; i++) expect(Math.abs(seen[i] - seen[i - 1])).toBeLessThan(0.05);
  });

  it('goes when control passes', () => {
    const { scene, made } = fakeScene({ key: 'GameScene' });
    const intro = createIntro(scene);
    intro.count(3, 0);
    intro.destroy();
    expect(made.filter((o) => !o.destroyed)).toEqual([]);
  });
});
