import { describe, it, expect } from 'vitest';
import { GAME_REGISTRY } from './gameRegistry';
import { GAME_FACTS } from '../../e2e/support/games';

describe('the e2e games table', () => {
  it('holds facts for exactly the games in the registry', () => {
    expect(Object.keys(GAME_FACTS).sort()).toEqual(GAME_REGISTRY.map((g) => g.id).sort());
  });
});
