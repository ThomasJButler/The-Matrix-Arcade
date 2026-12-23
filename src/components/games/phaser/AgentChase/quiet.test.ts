import Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { burn, quietly } from './quiet';

vi.mock('phaser', () => {
  const draws = { n: 0 };
  return { default: { Utils: { String: { UUID: () => { draws.n++; return Math.random().toString(); } } } } };
});

describe('quietly', () => {
  it('builds from a stream of its own and then takes the draws the old Texts took', () => {
    const real = vi.spyOn(Math, 'random');
    let inside = 0;
    quietly(() => {
      inside = Math.random();
    }, 2);
    // the two UUIDs after the build are the only draws on the real stream
    expect(real).toHaveBeenCalledTimes(2);
    expect(inside).toBeGreaterThan(0);
    expect(inside).toBeLessThan(1);
    real.mockRestore();
  });

  it('gives a different stream each time, so two quiet Texts never share a key', () => {
    const first = quietly(() => Math.random(), 0);
    const second = quietly(() => Math.random(), 0);
    expect(second).not.toBe(first);
  });

  it('puts the real Math.random back even when the build throws', () => {
    const real = Math.random;
    expect(() => quietly(() => { throw new Error('no'); }, 1)).toThrow('no');
    expect(Math.random).toBe(real);
    expect(Phaser.Utils.String.UUID).toBeDefined();
  });
});

describe('burn', () => {
  it('takes the draws that many old Texts took, and no more', () => {
    const real = vi.spyOn(Math, 'random');
    burn(3);
    expect(real).toHaveBeenCalledTimes(3);
    real.mockRestore();
  });
});
