import { describe, it, expect } from 'vitest';
import { stackOptions } from './puzzleLayout';

describe('laying out a CTRL-S puzzle dialog', () => {
  it('puts each answer under the one before by its own height, so a wrapped one never runs into the next', () => {
    expect(stackOptions([11, 26, 11, 11])).toEqual([0, 26, 67, 93]);
  });
});
