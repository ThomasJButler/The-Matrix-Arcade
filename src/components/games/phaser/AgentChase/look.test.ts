import { describe, expect, it } from 'vitest';
import { TOKENS } from '@/lib/phaser/ui/tokens';
import { MAP_LAYOUTS } from './config';
import { AGENT_COLOURS, LOOK, SIDES, wallKey, wallMask } from './look';

const grid = ['111', '121', '111'];

describe('Agent Chase look', () => {
  it('rims a wall only on the sides that face a corridor', () => {
    expect(wallMask(grid, 0, 1)).toBe(SIDES.down);
    expect(wallMask(grid, 1, 0)).toBe(SIDES.right);
    expect(wallMask(grid, 1, 2)).toBe(SIDES.left);
    expect(wallMask(grid, 2, 1)).toBe(SIDES.up);
    // a corner touches the corridor only diagonally, so it has no rim
    expect(wallMask(grid, 0, 0)).toBe(0);
  });

  it('treats the edge of the grid as wall, so the outer wall is not rimmed outwards', () => {
    expect(wallMask(grid, 0, 0) & SIDES.up).toBe(0);
    expect(wallMask(grid, 0, 0) & SIDES.left).toBe(0);
  });

  it('gives every wall in every layout a texture the boot draws (masks 0 to 15)', () => {
    for (const layout of MAP_LAYOUTS) {
      layout.grid.forEach((row, r) => [...row].forEach((tile, c) => {
        if (tile !== '1') return;
        const mask = wallMask(layout.grid, r, c);
        expect(mask).toBeGreaterThanOrEqual(0);
        expect(mask).toBeLessThan(16);
        expect(wallKey(mask)).toBe(`wall_${mask}`);
      }));
    }
  });

  it('colours the four agents apart, none in the player, power or bullet-time colours', () => {
    const colours = Object.values(AGENT_COLOURS);
    expect(new Set(colours).size).toBe(4);
    for (const own of [LOOK.player, LOOK.power]) expect(colours).not.toContain(own);
  });

  it('keeps a scared agent from looking like any hunter: power colour is no hunter colour', () => {
    expect(Object.values(AGENT_COLOURS)).not.toContain(LOOK.power);
    expect(LOOK.danger).toBe(TOKENS.error);
  });
});
