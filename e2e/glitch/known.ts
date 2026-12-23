import type { RegistryId } from '../../src/lib/saveKeys';

export type State = 'any' | 'menu' | 'play' | 'game over' | 'high-score entry';

export interface KnownGlitch {
  game: RegistryId;
  state: State;
  fault: string;
  reason: string;
}

// a line goes at its game's turn; the glitch run fails on a stale line
export const KNOWN_GLITCHES: KnownGlitch[] = [];
